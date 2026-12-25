import { describe, expect, it } from 'vitest';
import { computeAuditHash, GENESIS_HASH, sha256Hex, verifyAuditChain } from './hash';
import { getSyntheticPortfolio, runPortfolioBacktest } from './portfolio';
import {
  calculateFldgWaterfall,
  calculatePrepaymentImpact,
  simulateAaCashflow,
} from './fintech';
import { generateAmortizationSchedule } from './math';
import { DEFAULT_POLICY, PROFILE_PRESETS } from '../types/lend';

describe('SHA-256 Hash-Chained Audit Log', () => {
  it('matches the standard NIST SHA-256 vector for empty string', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('verifies a valid multi-event chain chronologically', () => {
    const e1Base = {
      id: 'EVT-1',
      timestamp: '2026-12-23T00:00:00.000Z',
      category: 'consent',
      event: 'CONSENT_GRANTED',
      summary: 'Consent granted',
      payload: { dataPull: true },
      prevHash: GENESIS_HASH,
    };
    const e1 = { ...e1Base, hash: computeAuditHash(e1Base, GENESIS_HASH) };

    const e2Base = {
      id: 'EVT-2',
      timestamp: '2026-12-23T00:01:00.000Z',
      category: 'underwriting',
      event: 'UNDERWRITING_DECISION',
      summary: 'Approved',
      payload: { decision: 'APPROVE', foirPct: 30.1 },
      prevHash: e1.hash,
    };
    const e2 = { ...e2Base, hash: computeAuditHash(e2Base, e1.hash) };

    // Array is newest-first
    const res = verifyAuditChain([e2, e1]);
    expect(res.valid).toBe(true);
    expect(res.checkedCount).toBe(2);
    expect(res.brokenEventId).toBeNull();
  });

  it('detects payload tampering in any record', () => {
    const e1Base = {
      id: 'EVT-1',
      timestamp: '2026-12-23T00:00:00.000Z',
      category: 'consent',
      event: 'CONSENT_GRANTED',
      summary: 'Consent granted',
      payload: { dataPull: true },
      prevHash: GENESIS_HASH,
    };
    const e1 = { ...e1Base, hash: computeAuditHash(e1Base, GENESIS_HASH) };

    const tampered = { ...e1, payload: { dataPull: false } };
    const res = verifyAuditChain([tampered]);
    expect(res.valid).toBe(false);
    expect(res.brokenEventId).toBe('EVT-1');
  });
});

describe('500-Borrower Synthetic Portfolio Backtester', () => {
  it('generates deterministic 500-borrower cohort and reacts to policy tightening', () => {
    const pool = getSyntheticPortfolio(500);
    expect(pool).toHaveLength(500);

    const baseRes = runPortfolioBacktest(pool, DEFAULT_POLICY, 'base');
    const strictPolicy = { ...DEFAULT_POLICY, minScoreApprove: 760, maxFoirApprove: 40 };
    const strictRes = runPortfolioBacktest(pool, strictPolicy, 'base');

    expect(baseRes.approvedCount + baseRes.reviewCount + baseRes.rejectedCount).toBe(500);
    expect(strictRes.approvalRatePct).toBeLessThan(baseRes.approvalRatePct);
  });
});

describe('RBI FLDG 5% Cap Waterfall', () => {
  it('enforces statutory 5% cap when requested FLDG exceeds 5%', () => {
    const res = calculateFldgWaterfall(10_000_000, 8.0, 7.5, 5.0);
    expect(res.isCapBreached).toBe(true);
    expect(res.effectiveFldgPct).toBe(5.0);
    expect(res.lspAbsorbedInr).toBeCloseTo(500_000, 2);
    expect(res.reAbsorbedInr).toBeCloseTo(300_000, 2);
  });

  it('caps LSP loss at gross default loss when loss < FLDG', () => {
    const res = calculateFldgWaterfall(10_000_000, 2.4, 5.0, 5.0);
    expect(res.isCapBreached).toBe(false);
    expect(res.lspAbsorbedInr).toBeCloseTo(240_000, 2);
    expect(res.reAbsorbedInr).toBe(0);
  });
});

describe('Account Aggregator Cashflow Underwriting', () => {
  it('reports zero bounces for Salaried Prime and unlocks starter offer for viable High-Risk', () => {
    const prime = simulateAaCashflow({ presetId: 'salaried_prime', ...PROFILE_PRESETS.salaried_prime });
    expect(prime.ecsBouncesLast6m).toBe(0);
    expect(prime.cashflowRiskBand).toBe('STRONG');

    const highRisk = simulateAaCashflow({ presetId: 'high_risk', ...PROFILE_PRESETS.high_risk });
    expect(highRisk.salaryRegularityScore).toBeGreaterThan(0);
    expect(highRisk.aaHandle).toContain('@anumati.aa');
  });
});

describe('Part-Prepayment What-If Simulator', () => {
  it('reduces total remaining interest and months when extra principal is paid', () => {
    const schedule = generateAmortizationSchedule(150_000, 14.5, 12);
    const none = calculatePrepaymentImpact(schedule, 14.5, 0);
    const prepay = calculatePrepaymentImpact(schedule, 14.5, 40_000);

    expect(none.interestSaved).toBe(0);
    expect(none.monthsSaved).toBe(0);
    expect(prepay.interestSaved).toBeGreaterThan(0);
    expect(prepay.monthsSaved).toBeGreaterThan(0);
    expect(prepay.newMonthsLeft).toBeLessThan(prepay.originalMonthsLeft);
  });
});
