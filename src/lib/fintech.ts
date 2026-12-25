import type { AmortizationRow, BorrowerProfile, RiskTier } from '../types/lend';
import { calculateEMI } from './math';

/**
 * 1. FLDG (First Loss Default Guarantee) 5% Statutory Cap Waterfall.
 * Under RBI FLDG Directions (June 2023), LSP guarantee cannot exceed 5% of loan portfolio.
 */
export interface FldgWaterfallResult {
  portfolioPrincipal: number;
  grossLossAmount: number;
  grossLossPct: number;
  requestedFldgPct: number;
  statutoryCapPct: number;
  effectiveFldgPct: number;
  isCapBreached: boolean;
  lspAbsorbedInr: number;
  reAbsorbedInr: number;
  lspSharePctOfLoss: number;
  reSharePctOfLoss: number;
}

export function calculateFldgWaterfall(
  portfolioPrincipal: number,
  grossLossPct: number,
  requestedFldgPct: number,
  statutoryCapPct = 5.0,
): FldgWaterfallResult {
  const safeP = Math.max(0, Number.isFinite(portfolioPrincipal) ? portfolioPrincipal : 0);
  const safeLossPct = Math.max(0, Number.isFinite(grossLossPct) ? grossLossPct : 0);
  const safeFldg = Math.max(0, Number.isFinite(requestedFldgPct) ? requestedFldgPct : 0);
  const isCapBreached = safeFldg > statutoryCapPct;
  const effectiveFldgPct = Math.min(safeFldg, statutoryCapPct);

  const grossLossAmount = safeP * (safeLossPct / 100);
  const lspCapInr = safeP * (effectiveFldgPct / 100);
  const lspAbsorbedInr = Math.min(grossLossAmount, lspCapInr);
  const reAbsorbedInr = Math.max(0, grossLossAmount - lspAbsorbedInr);

  return {
    portfolioPrincipal: safeP,
    grossLossAmount,
    grossLossPct: safeLossPct,
    requestedFldgPct: safeFldg,
    statutoryCapPct,
    effectiveFldgPct,
    isCapBreached,
    lspAbsorbedInr,
    reAbsorbedInr,
    lspSharePctOfLoss: grossLossAmount > 0 ? (lspAbsorbedInr / grossLossAmount) * 100 : 0,
    reSharePctOfLoss: grossLossAmount > 0 ? (reAbsorbedInr / grossLossAmount) * 100 : 0,
  };
}

/**
 * 2. Simulated Account Aggregator (Sahamati / AA) Cashflow Underwriting Pull.
 */
export interface AaCashflowReport {
  aaHandle: string;
  pulledAt: string;
  verifiedMonthlyInflow: number;
  averageMonthlyBalance: number;
  salaryRegularityScore: number; // 0-100
  ecsBouncesLast6m: number;
  upiDiscretionaryPct: number;
  essentialSpendPct: number;
  savingsSurplusInr: number;
  cashflowRiskBand: 'STRONG' | 'MODERATE' | 'ELEVATED';
  unlockedStarterAmount: number | null;
  verdict: string;
}

export function simulateAaCashflow(profile: BorrowerProfile): AaCashflowReport {
  const income = Math.max(0, profile.monthlyIncome);
  const existing = Math.max(0, profile.existingEmis);
  const score = Math.min(900, Math.max(300, profile.bureauScore));

  // Deterministic cashflow metrics derived from borrower profile
  const isPrime = score >= 700;
  const isNear = score >= 640 && score < 700;

  const verifiedMonthlyInflow = Math.round(income * (isPrime ? 1.03 : isNear ? 0.98 : 0.94));
  const avgBalMultiplier = isPrime ? 0.9 : isNear ? 0.45 : 0.3;
  const averageMonthlyBalance = Math.round(income * avgBalMultiplier);
  const salaryRegularityScore = isPrime ? 96 : isNear ? 84 : 76;
  const ecsBouncesLast6m = isPrime ? 0 : isNear ? 0 : existing >= income ? 2 : 1;
  const essentialSpendPct = isPrime ? 38 : isNear ? 46 : 52;
  const upiDiscretionaryPct = isPrime ? 24 : isNear ? 28 : 22;
  const savingsSurplusInr = Math.max(
    0,
    Math.round(verifiedMonthlyInflow - existing - verifiedMonthlyInflow * ((essentialSpendPct + upiDiscretionaryPct) / 100)),
  );

  let cashflowRiskBand: AaCashflowReport['cashflowRiskBand'] = 'STRONG';
  if (ecsBouncesLast6m >= 2 || savingsSurplusInr < 2500) {
    cashflowRiskBand = 'ELEVATED';
  } else if (!isPrime || ecsBouncesLast6m === 1) {
    cashflowRiskBand = 'MODERATE';
  }

  // Thin-file / high-risk applicants with positive cashflow can unlock a starter credit line!
  const starterRaw = Math.min(50_000, Math.max(25_000, Math.floor((savingsSurplusInr * 4) / 5000) * 5000));
  const unlockedStarterAmount =
    cashflowRiskBand !== 'ELEVATED' && income >= 15_000 && existing < income ? starterRaw : null;

  const verdict =
    isPrime
      ? 'Strong recurring salary credits & zero ECS bounces corroborate Prime eligibility.'
      : unlockedStarterAmount
        ? `Alternative cashflow (${salaryRegularityScore}/100 regularity) unlocks a ₹${unlockedStarterAmount.toLocaleString('en-IN')} starter credit line.`
        : 'Insufficient monthly cashflow surplus after essential spends & existing EMIs.';

  return {
    aaHandle: `${profile.fullName.toLowerCase().replace(/\s+/g, '.')}@anumati.aa`,
    pulledAt: new Date().toISOString(),
    verifiedMonthlyInflow,
    averageMonthlyBalance,
    salaryRegularityScore,
    ecsBouncesLast6m,
    upiDiscretionaryPct,
    essentialSpendPct,
    savingsSurplusInr,
    cashflowRiskBand,
    unlockedStarterAmount,
    verdict,
  };
}

/**
 * 3. Part-Prepayment "What-If" Simulator (Step 5 Repayment).
 * Computes interest saved and months shaved off when applying an extra principal payment.
 */
export interface PrepaymentImpactResult {
  originalMonthsLeft: number;
  newMonthsLeft: number;
  monthsSaved: number;
  originalInterestLeft: number;
  newInterestLeft: number;
  interestSaved: number;
  extraPaymentApplied: number;
  newClosingBalance: number;
}

export function calculatePrepaymentImpact(
  schedule: AmortizationRow[],
  annualRatePct: number,
  extraPaymentInr: number,
): PrepaymentImpactResult {
  const remaining = schedule.filter((r) => r.status === 'due' || r.status === 'late');
  if (remaining.length === 0) {
    return {
      originalMonthsLeft: 0,
      newMonthsLeft: 0,
      monthsSaved: 0,
      originalInterestLeft: 0,
      newInterestLeft: 0,
      interestSaved: 0,
      extraPaymentApplied: 0,
      newClosingBalance: 0,
    };
  }

  const originalMonthsLeft = remaining.length;
  const originalInterestLeft = remaining.reduce((sum, r) => sum + r.interestComponent, 0);
  const startBalance = remaining[0].openingBalance;
  const emi = remaining[0].emi || calculateEMI(startBalance, annualRatePct, originalMonthsLeft);
  const r = annualRatePct / 1200;

  const extra = Math.max(0, Math.min(startBalance, Number.isFinite(extraPaymentInr) ? extraPaymentInr : 0));
  if (extra < 1) {
    return {
      originalMonthsLeft,
      newMonthsLeft: originalMonthsLeft,
      monthsSaved: 0,
      originalInterestLeft,
      newInterestLeft: originalInterestLeft,
      interestSaved: 0,
      extraPaymentApplied: 0,
      newClosingBalance: startBalance,
    };
  }

  let balance = Math.max(0, startBalance - extra);
  let newMonthsLeft = 0;
  let newInterestLeft = 0;

  while (balance > 0.01 && newMonthsLeft < 120) {
    const interest = balance * r;
    const principalPaid = Math.min(balance, Math.max(0.01, emi - interest));
    newInterestLeft += interest;
    balance = Math.max(0, balance - principalPaid);
    newMonthsLeft++;
  }

  return {
    originalMonthsLeft,
    newMonthsLeft,
    monthsSaved: Math.max(0, originalMonthsLeft - newMonthsLeft),
    originalInterestLeft,
    newInterestLeft,
    interestSaved: Math.max(0, originalInterestLeft - newInterestLeft),
    extraPaymentApplied: extra,
    newClosingBalance: Math.max(0, startBalance - extra),
  };
}

export const TIER_DISPLAY: Record<RiskTier, string> = {
  prime: 'Prime',
  near_prime: 'Near-Prime',
  ntc: 'Thin-File / NTC',
};
