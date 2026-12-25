import {
  MIN_LOAN_AMOUNT,
  MAX_LOAN_AMOUNT,
  type AmortizationRow,
  type BorrowerProfile,
  type FeeBreakdown,
  type PolicyConfig,
  type RiskTier,
  type StressScenarioId,
  STRESS_SCENARIOS,
  type UnderwritingResult,
  type UnitEconomicsResult,
} from '../types/lend';

/**
 * Clamp a numeric input safely; returns fallback if NaN/Infinity.
 */
export function sanitizeNumber(
  value: number,
  min: number,
  max: number,
  fallback: number,
): number {
  if (!Number.isFinite(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * 1. Reducing-Balance EMI Formula:
 *    EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
 *    where r = annualRatePct / 1200, n = tenureMonths.
 */
export function calculateEMI(
  principal: number,
  annualRatePct: number,
  tenureMonths: number,
): number {
  if (!Number.isFinite(principal) || !Number.isFinite(annualRatePct) || !Number.isFinite(tenureMonths)) {
    return 0;
  }
  if (principal <= 0 || tenureMonths <= 0) {
    return 0;
  }
  const n = Math.round(tenureMonths);
  const r = annualRatePct / 1200;
  if (r <= 0) {
    return principal / n;
  }
  const factor = Math.pow(1 + r, n);
  return (principal * r * factor) / (factor - 1);
}

/**
 * Inverse of Reducing-Balance EMI: maximum principal supportable for a given EMI.
 */
export function calculateMaxPrincipalForEMI(
  maxEmi: number,
  annualRatePct: number,
  tenureMonths: number,
): number {
  if (!Number.isFinite(maxEmi) || !Number.isFinite(annualRatePct) || !Number.isFinite(tenureMonths)) {
    return 0;
  }
  if (maxEmi <= 0 || tenureMonths <= 0) {
    return 0;
  }
  const n = Math.round(tenureMonths);
  const r = annualRatePct / 1200;
  if (r <= 0) {
    return maxEmi * n;
  }
  const factor = Math.pow(1 + r, n);
  return (maxEmi * (factor - 1)) / (r * factor);
}

/**
 * 2. FOIR (Fixed Obligation to Income Ratio):
 *    FOIR = (existingEmis + proposedEmi) / netMonthlyIncome
 *    Returns Infinity when netMonthlyIncome <= 0 (caller handles validation).
 */
export function calculateFOIR(
  existingEmis: number,
  proposedEmi: number,
  netMonthlyIncome: number,
): number {
  if (!Number.isFinite(netMonthlyIncome) || netMonthlyIncome <= 0) {
    return Infinity;
  }
  const safeExisting = Number.isFinite(existingEmis) && existingEmis > 0 ? existingEmis : 0;
  const safeProposed = Number.isFinite(proposedEmi) && proposedEmi > 0 ? proposedEmi : 0;
  return (safeExisting + safeProposed) / netMonthlyIncome;
}

/**
 * 3. Cooling-Off Settlement Amount (Zero foreclosure penalty):
 *    Principal + (Principal * (annualRate / 100) * (daysElapsed / 365))
 */
export function calculateCoolingOffSettlement(
  principal: number,
  annualRatePct: number,
  daysElapsed: number,
): { principal: number; accruedInterest: number; totalSettlement: number } {
  const safeP = Math.max(0, Number.isFinite(principal) ? principal : 0);
  const safeRate = Math.max(0, Number.isFinite(annualRatePct) ? annualRatePct : 0);
  const safeDays = Math.max(0, Number.isFinite(daysElapsed) ? daysElapsed : 0);
  const accruedInterest = safeP * (safeRate / 100) * (safeDays / 365);
  return {
    principal: safeP,
    accruedInterest,
    totalSettlement: safeP + accruedInterest,
  };
}

/**
 * Processing Fee + GST upfront deduction breakdown.
 */
export function calculateFeeBreakdown(
  principal: number,
  processingFeePct: number,
  minProcessingFee = 499,
  gstPct = 18,
): FeeBreakdown {
  const safeP = Math.max(0, Number.isFinite(principal) ? principal : 0);
  const safeFeePct = Math.max(0, Number.isFinite(processingFeePct) ? processingFeePct : 0);
  const safeMin = Math.max(0, Number.isFinite(minProcessingFee) ? minProcessingFee : 0);
  const safeGstPct = Math.max(0, Number.isFinite(gstPct) ? gstPct : 0);

  const rawFee = safeP * (safeFeePct / 100);
  const processingFee = safeP > 0 ? Math.max(safeMin, rawFee) : 0;
  const gstOnFee = processingFee * (safeGstPct / 100);
  const totalUpfrontDeduction = processingFee + gstOnFee;
  const netDisbursed = Math.max(0, safeP - totalUpfrontDeduction);

  return {
    principal: safeP,
    processingFee,
    gstOnFee,
    totalUpfrontDeduction,
    netDisbursed,
  };
}

/**
 * 4. Approximate True APR via IRR / Newton-Raphson solver:
 *    Cash flows: +netDisbursed at t=0, -EMI for t=1..n
 *    Solves NPV(r_monthly) = netDisbursed - sum_{t=1..n} EMI / (1 + r_monthly)^t = 0
 *    Returns annualized nominal percentage: r_monthly * 12 * 100.
 *    (Falls back to bisection if Newton-Raphson drifts or hits low slope.)
 */
export function calculateTrueAPR(
  netDisbursed: number,
  emi: number,
  tenureMonths: number,
  maxIterations = 100,
  tolerance = 1e-10,
): number {
  if (
    !Number.isFinite(netDisbursed) ||
    !Number.isFinite(emi) ||
    !Number.isFinite(tenureMonths) ||
    netDisbursed <= 0 ||
    emi <= 0 ||
    tenureMonths <= 0
  ) {
    return 0;
  }

  const n = Math.round(tenureMonths);
  const totalPaid = emi * n;
  // If total paid equals or is below net disbursed, effective APR is 0 or negative.
  if (Math.abs(totalPaid - netDisbursed) < 1e-6) {
    return 0;
  }

  const npv = (r: number): number => {
    if (Math.abs(r) < 1e-12) {
      return netDisbursed - emi * n;
    }
    const factor = Math.pow(1 + r, -n);
    return netDisbursed - emi * ((1 - factor) / r);
  };

  const dNpv = (r: number): number => {
    if (Math.abs(r) < 1e-12) {
      return emi * ((n * (n + 1)) / 2);
    }
    const powNegN = Math.pow(1 + r, -n);
    const powNegN1 = powNegN / (1 + r);
    // d/dr [ -EMI * (1 - (1+r)^-n) / r ]
    const term1 = (1 - powNegN) / (r * r);
    const term2 = (n * powNegN1) / r;
    return emi * (term1 - term2);
  };

  // Newton-Raphson starting guess
  let r = 0.015; // 18% p.a. nominal
  let converged = false;

  for (let i = 0; i < maxIterations; i++) {
    const f = npv(r);
    if (Math.abs(f) < tolerance) {
      converged = true;
      break;
    }
    const df = dNpv(r);
    if (!Number.isFinite(df) || Math.abs(df) < 1e-12) {
      break;
    }
    const nextR = r - f / df;
    if (!Number.isFinite(nextR) || nextR <= -0.95 || nextR > 5) {
      break;
    }
    if (Math.abs(nextR - r) < tolerance) {
      r = nextR;
      converged = true;
      break;
    }
    r = nextR;
  }

  if (!converged) {
    // Robust bisection fallback
    let low = -0.5;
    let high = 2.0;
    for (let i = 0; i < 120; i++) {
      const mid = (low + high) / 2;
      const val = npv(mid);
      if (Math.abs(val) < tolerance || high - low < tolerance) {
        r = mid;
        break;
      }
      // NPV increases as r increases (discounting outflows more)
      if (val < 0) {
        low = mid;
      } else {
        high = mid;
      }
      r = mid;
    }
  }

  // Annualized percentage rate (monthly IRR * 12) as per RBI APR disclosure convention
  return Math.max(0, r * 12 * 100);
}

/**
 * Resolve risk tier and label from bureau score and policy thresholds.
 */
export function resolveRiskTier(
  score: number,
  policy: PolicyConfig,
): { tier: RiskTier; tierLabel: string } {
  if (score >= policy.minScoreApprove) {
    return { tier: 'prime', tierLabel: 'Prime' };
  }
  if (score >= policy.minScoreReview) {
    return { tier: 'near_prime', tierLabel: 'Near-Prime' };
  }
  return { tier: 'ntc', tierLabel: 'Thin-File / High-Risk' };
}

/**
 * Full Reducing-Balance Amortization Schedule.
 */
export function generateAmortizationSchedule(
  principal: number,
  annualRatePct: number,
  tenureMonths: number,
): AmortizationRow[] {
  const n = Math.max(1, Math.round(tenureMonths));
  const emi = calculateEMI(principal, annualRatePct, n);
  const r = annualRatePct / 1200;

  let balance = principal;
  const rows: AmortizationRow[] = [];

  for (let month = 1; month <= n; month++) {
    const openingBalance = Math.max(0, balance);
    const interestComponent = openingBalance * r;
    const isLast = month === n;
    const principalComponent = isLast
      ? openingBalance
      : Math.min(openingBalance, Math.max(0, emi - interestComponent));
    const actualEmi = isLast ? principalComponent + interestComponent : emi;
    const closingBalance = Math.max(0, openingBalance - principalComponent);

    rows.push({
      month,
      openingBalance,
      emi: actualEmi,
      principalComponent,
      interestComponent,
      closingBalance: closingBalance < 0.01 ? 0 : closingBalance,
      status: 'due',
      lateFee: 0,
    });

    balance = closingBalance;
  }

  return rows;
}

/**
 * Real-time Underwriting & FOIR Decision Engine.
 */
export function evaluateUnderwriting(
  loanAmount: number,
  tenureMonths: number,
  profile: BorrowerProfile,
  policy: PolicyConfig,
): UnderwritingResult {
  const score = sanitizeNumber(profile.bureauScore, 300, 900, 650);
  const income = Number.isFinite(profile.monthlyIncome) ? profile.monthlyIncome : 0;
  const existingEmis = Number.isFinite(profile.existingEmis) ? profile.existingEmis : 0;
  const safeAmount = sanitizeNumber(loanAmount, MIN_LOAN_AMOUNT, MAX_LOAN_AMOUNT, 100_000);
  const { tier, tierLabel } = resolveRiskTier(score, policy);
  const annualRatePct = policy.baseInterestRate[tier];
  const proposedEmi = calculateEMI(safeAmount, annualRatePct, tenureMonths);

  // Edge case validation: zero/negative income or existing EMIs >= income
  if (income <= 0) {
    return {
      decision: 'REJECT',
      tier,
      tierLabel,
      annualRatePct,
      proposedEmi,
      foir: Infinity,
      foirPct: Infinity,
      score,
      reasons: ['Net monthly income must be greater than ₹0 to assess repayment capacity.'],
      primaryReason: 'Net monthly income must be greater than ₹0 to assess repayment capacity.',
      suggestedLoanAmount: null,
      maxEligibleAmount: 0,
      validationError: 'Enter a valid net monthly income greater than ₹0.',
    };
  }

  if (existingEmis < 0) {
    return {
      decision: 'REJECT',
      tier,
      tierLabel,
      annualRatePct,
      proposedEmi,
      foir: 0,
      foirPct: 0,
      score,
      reasons: ['Existing monthly EMIs cannot be negative.'],
      primaryReason: 'Existing monthly EMIs cannot be negative.',
      suggestedLoanAmount: null,
      maxEligibleAmount: 0,
      validationError: 'Existing monthly EMIs cannot be negative.',
    };
  }

  const foir = calculateFOIR(existingEmis, proposedEmi, income);
  const foirPct = foir * 100;

  // Max eligible loan amount under maxFoirApprove & maxFoirReview
  const maxEmiApprove = Math.max(0, income * (policy.maxFoirApprove / 100) - existingEmis);
  const maxEmiReview = Math.max(0, income * (policy.maxFoirReview / 100) - existingEmis);
  const rawMaxApprove = calculateMaxPrincipalForEMI(maxEmiApprove, annualRatePct, tenureMonths);
  const rawMaxReview = calculateMaxPrincipalForEMI(maxEmiReview, annualRatePct, tenureMonths);

  const floorToStep = (amt: number) => Math.floor(amt / 5_000) * 5_000;
  const maxEligibleAmount = Math.min(MAX_LOAN_AMOUNT, Math.max(0, floorToStep(rawMaxApprove)));
  const maxReviewAmount = Math.min(MAX_LOAN_AMOUNT, Math.max(0, floorToStep(rawMaxReview)));

  if (existingEmis >= income) {
    return {
      decision: 'REJECT',
      tier,
      tierLabel,
      annualRatePct,
      proposedEmi,
      foir,
      foirPct,
      score,
      reasons: [
        'Your existing monthly EMIs already equal or exceed 100% of your net monthly income.',
      ],
      primaryReason:
        'Your existing monthly EMIs already equal or exceed 100% of your net monthly income.',
      suggestedLoanAmount: null,
      maxEligibleAmount: 0,
      validationError: 'Existing monthly EMIs meet or exceed net monthly income.',
    };
  }

  const reasons: string[] = [];

  const isScoreReject = score < policy.minScoreReview;
  const isFoirReject = foirPct > policy.maxFoirReview;
  const isScoreReview = score >= policy.minScoreReview && score < policy.minScoreApprove;
  const isFoirReview = foirPct > policy.maxFoirApprove && foirPct <= policy.maxFoirReview;

  let decision: UnderwritingResult['decision'];
  let suggestedLoanAmount: number | null = null;

  if (isScoreReject || isFoirReject) {
    decision = 'REJECT';
    if (isFoirReject) {
      reasons.push(
        `Your total EMI burden (${foirPct.toFixed(1)}%) would exceed ${policy.maxFoirReview}% of monthly income.`,
      );
    }
    if (isScoreReject) {
      reasons.push(
        `Bureau score (${Math.round(score)}) is below the minimum eligible threshold of ${policy.minScoreReview}.`,
      );
    }
    if (isFoirReject) {
      if (maxEligibleAmount >= MIN_LOAN_AMOUNT) {
        suggestedLoanAmount = maxEligibleAmount;
      } else if (maxReviewAmount >= MIN_LOAN_AMOUNT) {
        suggestedLoanAmount = maxReviewAmount;
      }
    }
  } else if (isScoreReview || isFoirReview) {
    decision = 'MANUAL_REVIEW';
    if (isScoreReview) {
      reasons.push(
        `Bureau score (${Math.round(score)}) is in the manual review band (${policy.minScoreReview}–${policy.minScoreApprove - 1}).`,
      );
    }
    if (isFoirReview) {
      reasons.push(
        `Projected FOIR (${foirPct.toFixed(1)}%) is within the elevated review band (${policy.maxFoirApprove}%–${policy.maxFoirReview}%).`,
      );
      if (maxEligibleAmount >= MIN_LOAN_AMOUNT && maxEligibleAmount < safeAmount) {
        suggestedLoanAmount = maxEligibleAmount;
      }
    }
  } else {
    decision = 'APPROVE';
    reasons.push(
      `Strong bureau score (${Math.round(score)} ≥ ${policy.minScoreApprove}) and healthy FOIR (${foirPct.toFixed(1)}% ≤ ${policy.maxFoirApprove}%).`,
    );
  }

  return {
    decision,
    tier,
    tierLabel,
    annualRatePct,
    proposedEmi,
    foir,
    foirPct,
    score,
    reasons,
    primaryReason: reasons[0],
    suggestedLoanAmount,
    maxEligibleAmount,
    validationError: null,
  };
}

/**
 * Portfolio Unit Economics & Stress Test Calculator.
 * Net Margin = (Interest Yield + Amortized Processing Fee)
 *              − (Cost of Funds + ECL Reserve + Origination/KYC Cost)
 */
export function calculateUnitEconomics(
  loanAmount: number,
  tenureMonths: number,
  annualRatePct: number,
  policy: PolicyConfig,
  scenario: StressScenarioId,
): UnitEconomicsResult {
  const safeP = Math.max(MIN_LOAN_AMOUNT, Number.isFinite(loanAmount) ? loanAmount : 150_000);
  const safeTenure = Math.max(1, Math.round(tenureMonths));
  const schedule = generateAmortizationSchedule(safeP, annualRatePct, safeTenure);

  const interestYield = schedule.reduce((sum, row) => sum + row.interestComponent, 0);
  const feeBreakdown = calculateFeeBreakdown(
    safeP,
    policy.processingFeePct,
    policy.minProcessingFee,
    policy.gstPct,
  );
  // Processing fee excluding GST (GST is remitted to Govt, not lender revenue)
  const amortizedProcessingFee = feeBreakdown.processingFee;
  const grossRevenue = interestYield + amortizedProcessingFee;

  const shock = STRESS_SCENARIOS[scenario];
  const eclPctApplied = Math.max(0, policy.eclBasePct + shock.eclDeltaPct);
  const cofPctApplied = Math.max(0, policy.costOfFundsPct + shock.cofDeltaPct);

  // Cost of funds calculated over average outstanding principal balance (exact reducing-balance base)
  const totalBalanceMonths = schedule.reduce((sum, row) => sum + row.openingBalance, 0);
  const costOfFunds = totalBalanceMonths * (cofPctApplied / 1200);
  const eclReserve = safeP * (eclPctApplied / 100);
  const originationCost = policy.originationCostInr;
  const totalCost = costOfFunds + eclReserve + originationCost;

  const netMargin = grossRevenue - totalCost;
  const netMarginPct = safeP > 0 ? (netMargin / safeP) * 100 : 0;

  const scaleToLakh = 100_000 / safeP;

  return {
    loanAmount: safeP,
    tenureMonths: safeTenure,
    interestYield,
    amortizedProcessingFee,
    grossRevenue,
    costOfFunds,
    eclReserve,
    originationCost,
    totalCost,
    netMargin,
    netMarginPct,
    perLakh: {
      interestYield: interestYield * scaleToLakh,
      amortizedProcessingFee: amortizedProcessingFee * scaleToLakh,
      grossRevenue: grossRevenue * scaleToLakh,
      costOfFunds: costOfFunds * scaleToLakh,
      eclReserve: eclReserve * scaleToLakh,
      originationCost: originationCost * scaleToLakh,
      totalCost: totalCost * scaleToLakh,
      netMargin: netMargin * scaleToLakh,
    },
    scenario,
    eclPctApplied,
    cofPctApplied,
  };
}
