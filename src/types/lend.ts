export type AppMode = 'borrower' | 'inspector';

export type ThemeId = 'acid_volt' | 'royal_indigo' | 'warm_copper' | 'swiss_light';

export type KfsLanguage = 'en' | 'hi';

export type BorrowerStep = 1 | 2 | 3 | 4 | 5;

export type RiskTier = 'prime' | 'near_prime' | 'ntc';

export type ProfilePresetId = 'salaried_prime' | 'near_prime' | 'high_risk' | 'custom';

export type UnderwritingStatus = 'APPROVE' | 'MANUAL_REVIEW' | 'REJECT';

export type LoanLifecycleStatus =
  | 'draft'
  | 'underwriting'
  | 'officer_review_requested'
  | 'kfs_pending'
  | 'disbursed'
  | 'cooling_off_exited'
  | 'foreclosed'
  | 'closed';

export type AuditCategory =
  | 'consent'
  | 'underwriting'
  | 'kfs'
  | 'disbursal'
  | 'repayment'
  | 'policy'
  | 'grievance';

export type StressScenarioId = 'base' | 'default_shock' | 'cof_spike';

export interface BorrowerProfile {
  presetId: ProfilePresetId;
  fullName: string;
  monthlyIncome: number;
  existingEmis: number;
  bureauScore: number;
  bankAccountLast4: string;
}

export interface ConsentState {
  dataPull: boolean;
  directDisbursal: boolean;
  purposeLimitation: boolean;
  grantedAt: string | null;
}

export interface PolicyConfig {
  maxFoirApprove: number; // % e.g. 50
  maxFoirReview: number; // % e.g. 60
  minScoreApprove: number; // e.g. 700
  minScoreReview: number; // e.g. 640
  baseInterestRate: Record<RiskTier, number>; // % p.a.
  processingFeePct: number; // % e.g. 2.0
  minProcessingFee: number; // INR e.g. 499
  gstPct: number; // % e.g. 18
  latePenaltyFee: number; // INR e.g. 500
  coolingOffDays: number; // days e.g. 3
  costOfFundsPct: number; // % p.a. e.g. 9.2
  eclBasePct: number; // % of principal e.g. 2.4
  originationCostInr: number; // INR per loan e.g. 650
  fldgPct: number; // RBI FLDG statutory cap is 5.0%
}

export interface UnderwritingResult {
  decision: UnderwritingStatus;
  tier: RiskTier;
  tierLabel: string;
  annualRatePct: number;
  proposedEmi: number;
  foir: number; // ratio e.g. 0.42
  foirPct: number; // % e.g. 42.0
  score: number;
  reasons: string[];
  primaryReason: string;
  suggestedLoanAmount: number | null;
  maxEligibleAmount: number;
  validationError: string | null;
}

export interface FeeBreakdown {
  principal: number;
  processingFee: number;
  gstOnFee: number;
  totalUpfrontDeduction: number;
  netDisbursed: number;
}

export interface AmortizationRow {
  month: number;
  openingBalance: number;
  emi: number;
  principalComponent: number;
  interestComponent: number;
  closingBalance: number;
  status: 'paid' | 'due' | 'late' | 'waived' | 'foreclosed';
  lateFee: number;
  paidAt?: string;
}

export interface ActiveLoan {
  loanId: string;
  principal: number;
  tenureMonths: number;
  annualRatePct: number;
  tier: RiskTier;
  emi: number;
  trueAprPct: number;
  fees: FeeBreakdown;
  totalPayable: number;
  totalInterest: number;
  disbursedAt: string;
  coolingOffDays: number;
  coolingOffElapsedDays: number;
  kfsAcknowledgedAt: string;
  eSignOtpVerified: boolean;
  bankAccountLast4: string;
  reEntityName: string;
  status: LoanLifecycleStatus;
  schedule: AmortizationRow[];
  lateFeesTotal: number;
  coolingOffSettlementAmount?: number;
  foreclosureSettlementAmount?: number;
  closedAt?: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  category: AuditCategory;
  event: string;
  summary: string;
  payload: Record<string, unknown>;
  prevHash?: string;
  hash?: string;
}

export interface GrievanceTicket {
  ticketId: string;
  createdAt: string;
  category: string;
  message: string;
  status: 'OPEN' | 'ACKNOWLEDGED';
  slaAckHours: number;
  slaResolveDays: number;
}

export interface UnitEconomicsResult {
  loanAmount: number;
  tenureMonths: number;
  interestYield: number;
  amortizedProcessingFee: number;
  grossRevenue: number;
  costOfFunds: number;
  eclReserve: number;
  originationCost: number;
  totalCost: number;
  netMargin: number;
  netMarginPct: number;
  perLakh: {
    interestYield: number;
    amortizedProcessingFee: number;
    grossRevenue: number;
    costOfFunds: number;
    eclReserve: number;
    originationCost: number;
    totalCost: number;
    netMargin: number;
  };
  scenario: StressScenarioId;
  eclPctApplied: number;
  cofPctApplied: number;
}

export interface CtrlLendState {
  mode: AppMode;
  theme: ThemeId;
  kfsLang: KfsLanguage;
  currentStep: BorrowerStep;
  loanAmount: number;
  tenureMonths: number;
  profile: BorrowerProfile;
  consent: ConsentState;
  policy: PolicyConfig;
  kfsAcknowledged: boolean;
  officerReviewRequested: boolean;
  aaReport: {
    aaHandle: string;
    pulledAt: string;
    verifiedMonthlyInflow: number;
    averageMonthlyBalance: number;
    salaryRegularityScore: number;
    ecsBouncesLast6m: number;
    upiDiscretionaryPct: number;
    essentialSpendPct: number;
    savingsSurplusInr: number;
    cashflowRiskBand: 'STRONG' | 'MODERATE' | 'ELEVATED';
    unlockedStarterAmount: number | null;
    verdict: string;
  } | null;
  activeLoan: ActiveLoan | null;
  stressScenario: StressScenarioId;
  auditLog: AuditEvent[];
  grievances: GrievanceTicket[];
  lastPolicyDecisionLogKey: string | null;
  lastUnderwritingLogKey: string | null;
}

export const STORAGE_KEY = 'ctrl_lend_v1_state';

export const ALLOWED_TENURES = [3, 6, 9, 12, 18, 24] as const;

export const MIN_LOAN_AMOUNT = 10_000;
export const MAX_LOAN_AMOUNT = 500_000;
export const LOAN_STEP = 5_000;

export const PROFILE_PRESETS: Record<
  Exclude<ProfilePresetId, 'custom'>,
  Omit<BorrowerProfile, 'presetId'> & { description: string; badge: string }
> = {
  salaried_prime: {
    fullName: 'Aarav Mehta',
    monthlyIncome: 85_000,
    existingEmis: 12_000,
    bureauScore: 780,
    bankAccountLast4: '4821',
    description: 'Salaried Prime · Low leverage, strong bureau history',
    badge: 'Prime',
  },
  near_prime: {
    fullName: 'Priya Nair',
    monthlyIncome: 42_000,
    existingEmis: 14_000,
    bureauScore: 690,
    bankAccountLast4: '4821',
    description: 'Near-Prime · Moderate FOIR, officer review candidate',
    badge: 'Near-Prime',
  },
  high_risk: {
    fullName: 'Rohan Verma',
    monthlyIncome: 28_000,
    existingEmis: 16_000,
    bureauScore: 610,
    bankAccountLast4: '4821',
    description: 'High-Risk / Thin-File · Elevated FOIR & sub-prime score',
    badge: 'High-Risk',
  },
};

export const DEFAULT_POLICY: PolicyConfig = {
  maxFoirApprove: 50,
  maxFoirReview: 60,
  minScoreApprove: 700,
  minScoreReview: 640,
  baseInterestRate: {
    prime: 14.5,
    near_prime: 20.0,
    ntc: 26.5,
  },
  processingFeePct: 2.0,
  minProcessingFee: 499,
  gstPct: 18,
  latePenaltyFee: 500,
  coolingOffDays: 3,
  costOfFundsPct: 9.2,
  eclBasePct: 2.4,
  originationCostInr: 650,
  fldgPct: 5.0,
};

export const DEFAULT_STATE: CtrlLendState = {
  mode: 'borrower',
  theme: 'acid_volt',
  kfsLang: 'en',
  currentStep: 1,
  loanAmount: 150_000,
  tenureMonths: 12,
  profile: {
    presetId: 'salaried_prime',
    fullName: 'Aarav Mehta',
    monthlyIncome: 85_000,
    existingEmis: 12_000,
    bureauScore: 780,
    bankAccountLast4: '4821',
  },
  consent: {
    dataPull: false,
    directDisbursal: false,
    purposeLimitation: false,
    grantedAt: null,
  },
  policy: DEFAULT_POLICY,
  kfsAcknowledged: false,
  officerReviewRequested: false,
  aaReport: null,
  activeLoan: null,
  stressScenario: 'base',
  auditLog: [],
  grievances: [],
  lastPolicyDecisionLogKey: null,
  lastUnderwritingLogKey: null,
};

export const THEMES: Array<{
  id: ThemeId;
  label: string;
  swatch: string;
  bg: string;
}> = [
  { id: 'acid_volt', label: 'Acid Volt', swatch: '#CCFF00', bg: '#060706' },
  { id: 'royal_indigo', label: 'Royal Indigo', swatch: '#818CF8', bg: '#0F0E1A' },
  { id: 'warm_copper', label: 'Warm Copper', swatch: '#F59E0B', bg: '#121110' },
  { id: 'swiss_light', label: 'Swiss Light', swatch: '#2563EB', bg: '#F4F7FB' },
];

export const GRO_DETAILS = {
  name: 'Meera Kulkarni',
  designation: 'Principal Nodal & Grievance Redressal Officer',
  email: 'gro@ctrllend-demo.in',
  phone: '1800-103-4821 (Mon–Sat, 9 AM – 6 PM IST)',
  address: 'Tower B, 7th Floor, Bandra Kurla Complex, Mumbai 400051',
  rbiCmsUrl: 'https://cms.rbi.org.in',
  slaAckHours: 48,
  slaResolveDays: 30,
};

export const STRESS_SCENARIOS: Record<
  StressScenarioId,
  { label: string; shortLabel: string; description: string; eclDeltaPct: number; cofDeltaPct: number }
> = {
  base: {
    label: 'Base Portfolio',
    shortLabel: 'Base',
    description: 'Current underwriting & treasury assumptions',
    eclDeltaPct: 0,
    cofDeltaPct: 0,
  },
  default_shock: {
    label: 'Default Shock (+3% ECL)',
    shortLabel: '+3% ECL',
    description: 'Macro downturn stress adding +300 bps expected credit loss',
    eclDeltaPct: 3.0,
    cofDeltaPct: 0,
  },
  cof_spike: {
    label: 'Cost of Funds Spike (+2% CoF)',
    shortLabel: '+2% CoF',
    description: 'Liquidity tightening adding +200 bps wholesale funding cost',
    eclDeltaPct: 0,
    cofDeltaPct: 2.0,
  },
};

export const RE_ENTITY_NAME = 'Bharat FinServe NBFC Ltd. (RBI Reg. CoR)';
export const LSP_NAME = 'CTRL Lend Technologies Pvt. Ltd.';
export const DEMO_OTP = '482190';
