import type { BorrowerProfile, PolicyConfig, StressScenarioId } from '../types/lend';
import { calculateUnitEconomics, evaluateUnderwriting } from './math';

export interface SyntheticApplicant {
  id: string;
  segment: 'Salaried Prime' | 'Gig / Self-Employed' | 'Near-Prime' | 'Thin-File / NTC';
  profile: BorrowerProfile;
  requestedAmount: number;
  tenureMonths: number;
}

/** Deterministic Mulberry32 PRNG so backtest results are reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TENURE_POOL = [6, 9, 12, 18, 24] as const;

let cachedPool: SyntheticApplicant[] | null = null;

export function getSyntheticPortfolio(size = 500): SyntheticApplicant[] {
  if (cachedPool && cachedPool.length === size) return cachedPool;
  const rng = mulberry32(20261223);
  const pool: SyntheticApplicant[] = [];

  for (let i = 0; i < size; i++) {
    const roll = rng();
    let segment: SyntheticApplicant['segment'];
    let income: number;
    let existingEmis: number;
    let score: number;
    let requestedAmount: number;

    if (roll < 0.34) {
      segment = 'Salaried Prime';
      income = Math.round((55_000 + rng() * 95_000) / 1000) * 1000;
      existingEmis = Math.round((income * (0.05 + rng() * 0.28)) / 500) * 500;
      score = Math.round(710 + rng() * 140);
      requestedAmount = Math.round((50_000 + rng() * 320_000) / 5000) * 5000;
    } else if (roll < 0.58) {
      segment = 'Near-Prime';
      income = Math.round((32_000 + rng() * 48_000) / 1000) * 1000;
      existingEmis = Math.round((income * (0.15 + rng() * 0.30)) / 500) * 500;
      score = Math.round(640 + rng() * 75);
      requestedAmount = Math.round((35_000 + rng() * 180_000) / 5000) * 5000;
    } else if (roll < 0.80) {
      segment = 'Gig / Self-Employed';
      income = Math.round((24_000 + rng() * 44_000) / 1000) * 1000;
      existingEmis = Math.round((income * (0.10 + rng() * 0.35)) / 500) * 500;
      score = Math.round(615 + rng() * 130);
      requestedAmount = Math.round((20_000 + rng() * 140_000) / 5000) * 5000;
    } else {
      segment = 'Thin-File / NTC';
      income = Math.round((18_000 + rng() * 28_000) / 1000) * 1000;
      existingEmis = Math.round((income * (0.12 + rng() * 0.42)) / 500) * 500;
      score = Math.round(540 + rng() * 120);
      requestedAmount = Math.round((15_000 + rng() * 110_000) / 5000) * 5000;
    }

    const tenureMonths = TENURE_POOL[Math.floor(rng() * TENURE_POOL.length)];

    pool.push({
      id: `APP-${String(i + 1).padStart(4, '0')}`,
      segment,
      requestedAmount: Math.min(500_000, Math.max(10_000, requestedAmount)),
      tenureMonths,
      profile: {
        presetId: 'custom',
        fullName: `Borrower #${i + 1}`,
        monthlyIncome: income,
        existingEmis,
        bureauScore: score,
        bankAccountLast4: String(1000 + ((i * 37) % 9000)),
      },
    });
  }

  if (size === 500) cachedPool = pool;
  return pool;
}

export interface BacktestResult {
  totalApplicants: number;
  approvedCount: number;
  reviewCount: number;
  rejectedCount: number;
  approvalRatePct: number;
  reviewRatePct: number;
  rejectRatePct: number;
  totalDisbursedInr: number;
  expectedRevenueInr: number;
  expectedLossInr: number;
  netPortfolioMarginInr: number;
  rejectReasons: {
    foirOnly: number;
    scoreOnly: number;
    both: number;
  };
  segmentApproval: Array<{
    segment: SyntheticApplicant['segment'];
    total: number;
    approved: number;
    review: number;
    rejected: number;
  }>;
}

export function runPortfolioBacktest(
  applicants: SyntheticApplicant[],
  policy: PolicyConfig,
  scenario: StressScenarioId,
): BacktestResult {
  let approvedCount = 0;
  let reviewCount = 0;
  let rejectedCount = 0;
  let totalDisbursedInr = 0;
  let expectedRevenueInr = 0;
  let expectedLossInr = 0;
  let netPortfolioMarginInr = 0;
  let foirOnly = 0;
  let scoreOnly = 0;
  let both = 0;

  const segMap = new Map<
    SyntheticApplicant['segment'],
    { segment: SyntheticApplicant['segment']; total: number; approved: number; review: number; rejected: number }
  >();

  for (const app of applicants) {
    let seg = segMap.get(app.segment);
    if (!seg) {
      seg = { segment: app.segment, total: 0, approved: 0, review: 0, rejected: 0 };
      segMap.set(app.segment, seg);
    }
    seg.total++;

    const uw = evaluateUnderwriting(app.requestedAmount, app.tenureMonths, app.profile, policy);

    if (uw.decision === 'APPROVE') {
      approvedCount++;
      seg.approved++;
      const econ = calculateUnitEconomics(
        app.requestedAmount,
        app.tenureMonths,
        uw.annualRatePct,
        policy,
        scenario,
      );
      totalDisbursedInr += app.requestedAmount;
      expectedRevenueInr += econ.grossRevenue;
      expectedLossInr += econ.eclReserve;
      netPortfolioMarginInr += econ.netMargin;
    } else if (uw.decision === 'MANUAL_REVIEW') {
      reviewCount++;
      seg.review++;
      // Assume 35% of manual reviews convert after income verification
      const econ = calculateUnitEconomics(
        app.requestedAmount,
        app.tenureMonths,
        uw.annualRatePct,
        policy,
        scenario,
      );
      totalDisbursedInr += app.requestedAmount * 0.35;
      expectedRevenueInr += econ.grossRevenue * 0.35;
      expectedLossInr += econ.eclReserve * 0.4; // slightly higher risk weight
      netPortfolioMarginInr += (econ.grossRevenue * 0.35) - (econ.costOfFunds * 0.35 + econ.eclReserve * 0.4 + econ.originationCost * 0.35);
    } else {
      rejectedCount++;
      seg.rejected++;
      const badFoir = uw.foirPct > policy.maxFoirReview;
      const badScore = uw.score < policy.minScoreReview;
      if (badFoir && badScore) both++;
      else if (badFoir) foirOnly++;
      else if (badScore) scoreOnly++;
    }
  }

  const total = Math.max(1, applicants.length);
  return {
    totalApplicants: applicants.length,
    approvedCount,
    reviewCount,
    rejectedCount,
    approvalRatePct: (approvedCount / total) * 100,
    reviewRatePct: (reviewCount / total) * 100,
    rejectRatePct: (rejectedCount / total) * 100,
    totalDisbursedInr,
    expectedRevenueInr,
    expectedLossInr,
    netPortfolioMarginInr,
    rejectReasons: { foirOnly, scoreOnly, both },
    segmentApproval: Array.from(segMap.values()),
  };
}
