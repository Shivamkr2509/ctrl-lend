import { describe, expect, it } from 'vitest';
import {
  calculateCoolingOffSettlement,
  calculateEMI,
  calculateFeeBreakdown,
  calculateFOIR,
  calculateMaxPrincipalForEMI,
  calculateTrueAPR,
  calculateUnitEconomics,
  evaluateUnderwriting,
  generateAmortizationSchedule,
} from './math';
import { DEFAULT_POLICY, type BorrowerProfile } from '../types/lend';

describe('CTRL Lend Core Financial Math', () => {
  describe('calculateEMI (Reducing-Balance)', () => {
    it('computes accurate EMI for standard personal loan', () => {
      // ₹1,00,000 at 12% p.a. for 12 months -> ₹8,884.88
      const emi = calculateEMI(100_000, 12, 12);
      expect(emi).toBeCloseTo(8884.878867, 2);
    });

    it('handles zero interest rate gracefully', () => {
      const emi = calculateEMI(120_000, 0, 12);
      expect(emi).toBeCloseTo(10_000, 4);
    });

    it('returns 0 for zero/negative/NaN inputs', () => {
      expect(calculateEMI(0, 14, 12)).toBe(0);
      expect(calculateEMI(-50_000, 14, 12)).toBe(0);
      expect(calculateEMI(100_000, 14, 0)).toBe(0);
      expect(calculateEMI(Number.NaN, 14, 12)).toBe(0);
    });

    it('inverts accurately with calculateMaxPrincipalForEMI', () => {
      const emi = calculateEMI(250_000, 16.5, 18);
      const recovered = calculateMaxPrincipalForEMI(emi, 16.5, 18);
      expect(recovered).toBeCloseTo(250_000, 2);
    });
  });

  describe('calculateFOIR', () => {
    it('computes (existingEmis + proposedEmi) / netMonthlyIncome', () => {
      const foir = calculateFOIR(12_000, 13_500, 85_000);
      expect(foir).toBeCloseTo(0.3, 4);
    });

    it('returns Infinity for zero or negative monthly income', () => {
      expect(calculateFOIR(10_000, 5_000, 0)).toBe(Infinity);
      expect(calculateFOIR(10_000, 5_000, -1000)).toBe(Infinity);
    });

    it('clamps negative EMIs to zero safely', () => {
      expect(calculateFOIR(-5000, 10_000, 50_000)).toBeCloseTo(0.2, 4);
    });
  });

  describe('calculateCoolingOffSettlement', () => {
    it('charges principal plus exact proportionate interest with zero penalty', () => {
      // ₹1,50,000 @ 14.5% p.a. for 2 days
      const result = calculateCoolingOffSettlement(150_000, 14.5, 2);
      const expectedInterest = 150_000 * 0.145 * (2 / 365);
      expect(result.principal).toBe(150_000);
      expect(result.accruedInterest).toBeCloseTo(expectedInterest, 4);
      expect(result.totalSettlement).toBeCloseTo(150_000 + expectedInterest, 4);
    });

    it('returns exact principal for 0 elapsed days', () => {
      const result = calculateCoolingOffSettlement(100_000, 18, 0);
      expect(result.accruedInterest).toBe(0);
      expect(result.totalSettlement).toBe(100_000);
    });
  });

  describe('calculateFeeBreakdown', () => {
    it('applies minimum processing fee of ₹499 plus 18% GST', () => {
      // 2% of ₹10,000 = ₹200 -> floored to ₹499
      const fees = calculateFeeBreakdown(10_000, 2, 499, 18);
      expect(fees.processingFee).toBe(499);
      expect(fees.gstOnFee).toBeCloseTo(499 * 0.18, 2);
      expect(fees.netDisbursed).toBeCloseTo(10_000 - 499 * 1.18, 2);
    });

    it('uses percentage fee when above minimum', () => {
      // 2% of ₹1,50,000 = ₹3,000 + 18% GST (₹540) = ₹3,540
      const fees = calculateFeeBreakdown(150_000, 2, 499, 18);
      expect(fees.processingFee).toBe(3_000);
      expect(fees.gstOnFee).toBeCloseTo(540, 2);
      expect(fees.totalUpfrontDeduction).toBeCloseTo(3_540, 2);
      expect(fees.netDisbursed).toBeCloseTo(146_460, 2);
    });
  });

  describe('calculateTrueAPR (IRR / Newton-Raphson)', () => {
    it('equals nominal rate when upfront fee is zero', () => {
      const principal = 200_000;
      const annualRate = 15;
      const tenure = 12;
      const emi = calculateEMI(principal, annualRate, tenure);
      const apr = calculateTrueAPR(principal, emi, tenure);
      expect(apr).toBeCloseTo(annualRate, 4);
    });

    it('exceeds nominal rate when upfront processing fee + GST are deducted', () => {
      const principal = 150_000;
      const annualRate = 14.5;
      const tenure = 12;
      const emi = calculateEMI(principal, annualRate, tenure);
      const fees = calculateFeeBreakdown(principal, 2, 499, 18);
      const apr = calculateTrueAPR(fees.netDisbursed, emi, tenure);
      expect(apr).toBeGreaterThan(annualRate);
      // 2.36% upfront over 12-month reducing loan adds roughly ~4.4% to APR
      expect(apr).toBeGreaterThan(18.0);
      expect(apr).toBeLessThan(21.0);
    });

    it('converges accurately for short 3-month and long 24-month tenures', () => {
      for (const tenure of [3, 6, 9, 12, 18, 24]) {
        const emi = calculateEMI(100_000, 18, tenure);
        const aprNoFee = calculateTrueAPR(100_000, emi, tenure);
        expect(aprNoFee).toBeCloseTo(18, 3);
      }
    });

    it('returns 0 safely for invalid inputs', () => {
      expect(calculateTrueAPR(0, 5000, 12)).toBe(0);
      expect(calculateTrueAPR(100_000, 0, 12)).toBe(0);
      expect(calculateTrueAPR(Number.NaN, 5000, 12)).toBe(0);
    });
  });

  describe('generateAmortizationSchedule', () => {
    it('closes balance to 0 and sums principal components to original loan amount', () => {
      const schedule = generateAmortizationSchedule(150_000, 14.5, 12);
      expect(schedule).toHaveLength(12);
      const sumPrincipal = schedule.reduce((s, r) => s + r.principalComponent, 0);
      expect(sumPrincipal).toBeCloseTo(150_000, 2);
      expect(schedule[schedule.length - 1].closingBalance).toBe(0);
      expect(schedule[0].interestComponent).toBeGreaterThan(schedule[11].interestComponent);
    });
  });

  describe('evaluateUnderwriting', () => {
    const primeProfile: BorrowerProfile = {
      presetId: 'salaried_prime',
      fullName: 'Aarav Mehta',
      monthlyIncome: 85_000,
      existingEmis: 12_000,
      bureauScore: 780,
      bankAccountLast4: '4821',
    };

    const nearPrimeProfile: BorrowerProfile = {
      presetId: 'near_prime',
      fullName: 'Priya Nair',
      monthlyIncome: 42_000,
      existingEmis: 14_000,
      bureauScore: 690,
      bankAccountLast4: '4821',
    };

    const highRiskProfile: BorrowerProfile = {
      presetId: 'high_risk',
      fullName: 'Rohan Verma',
      monthlyIncome: 28_000,
      existingEmis: 16_000,
      bureauScore: 610,
      bankAccountLast4: '4821',
    };

    it('approves Salaried Prime with healthy FOIR', () => {
      const res = evaluateUnderwriting(150_000, 12, primeProfile, DEFAULT_POLICY);
      expect(res.decision).toBe('APPROVE');
      expect(res.foirPct).toBeLessThanOrEqual(50);
    });

    it('flags Near-Prime for Manual Review', () => {
      const res = evaluateUnderwriting(100_000, 12, nearPrimeProfile, DEFAULT_POLICY);
      expect(res.decision).toBe('MANUAL_REVIEW');
    });

    it('rejects High-Risk / Thin-File applicant', () => {
      const res = evaluateUnderwriting(150_000, 12, highRiskProfile, DEFAULT_POLICY);
      expect(res.decision).toBe('REJECT');
    });

    it('suggests a lower qualifying loan amount when rejected purely on FOIR', () => {
      // ₹5,00,000 @ 14.5% / 12m -> EMI ~₹45,011 -> FOIR ~67.1% (> 60% REJECT)
      const res = evaluateUnderwriting(500_000, 12, primeProfile, DEFAULT_POLICY);
      expect(res.decision).toBe('REJECT');
      expect(res.suggestedLoanAmount).not.toBeNull();
      expect(res.suggestedLoanAmount!).toBeGreaterThanOrEqual(10_000);
      expect(res.suggestedLoanAmount!).toBeLessThan(500_000);
    });

    it('handles zero income and existingEmis >= income cleanly', () => {
      const zeroInc = evaluateUnderwriting(
        100_000,
        12,
        { ...primeProfile, monthlyIncome: 0 },
        DEFAULT_POLICY,
      );
      expect(zeroInc.decision).toBe('REJECT');
      expect(zeroInc.validationError).toBeTruthy();

      const overLev = evaluateUnderwriting(
        100_000,
        12,
        { ...primeProfile, existingEmis: 90_000 },
        DEFAULT_POLICY,
      );
      expect(overLev.decision).toBe('REJECT');
      expect(overLev.validationError).toBeTruthy();
    });
  });

  describe('calculateUnitEconomics', () => {
    it('reduces net margin under Default Shock and CoF Spike stress tests', () => {
      const base = calculateUnitEconomics(150_000, 12, 14.5, DEFAULT_POLICY, 'base');
      const shock = calculateUnitEconomics(150_000, 12, 14.5, DEFAULT_POLICY, 'default_shock');
      const cof = calculateUnitEconomics(150_000, 12, 14.5, DEFAULT_POLICY, 'cof_spike');

      expect(base.netMargin).toBeGreaterThan(shock.netMargin);
      expect(base.netMargin).toBeGreaterThan(cof.netMargin);
      expect(base.perLakh.netMargin).toBeCloseTo((base.netMargin / 150_000) * 100_000, 2);
    });
  });
});
