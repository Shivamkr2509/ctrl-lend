import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_POLICY,
  DEFAULT_STATE,
  GRO_DETAILS,
  MAX_LOAN_AMOUNT,
  MIN_LOAN_AMOUNT,
  PROFILE_PRESETS,
  RE_ENTITY_NAME,
  type ActiveLoan,
  type AppMode,
  type AuditCategory,
  type AuditEvent,
  type BorrowerProfile,
  type BorrowerStep,
  type ConsentState,
  type CtrlLendState,
  type FeeBreakdown,
  type GrievanceTicket,
  type KfsLanguage,
  type PolicyConfig,
  type ProfilePresetId,
  type RiskTier,
  type StressScenarioId,
  type ThemeId,
  type UnderwritingResult,
} from '../types/lend';
import {
  calculateCoolingOffSettlement,
  calculateFeeBreakdown,
  calculateTrueAPR,
  evaluateUnderwriting,
  generateAmortizationSchedule,
  sanitizeNumber,
} from '../lib/math';
import { clearState, loadState, saveState } from '../lib/storage';
import { formatINR, generateId } from '../lib/format';
import { computeAuditHash, GENESIS_HASH } from '../lib/hash';
import { simulateAaCashflow } from '../lib/fintech';
import { readUrlScenarioPatch } from '../lib/urlState';

interface LendContextValue {
  state: CtrlLendState;
  underwriting: UnderwritingResult;
  fees: FeeBreakdown;
  trueAprPct: number;
  totalInterest: number;
  totalPayable: number;
  canProceedFromStep1: boolean;
  setMode: (mode: AppMode) => void;
  setTheme: (theme: ThemeId) => void;
  setKfsLang: (lang: KfsLanguage) => void;
  goToStep: (step: BorrowerStep) => void;
  setLoanAmount: (amount: number) => void;
  setTenureMonths: (months: number) => void;
  selectProfilePreset: (presetId: Exclude<ProfilePresetId, 'custom'>) => void;
  updateProfile: (patch: Partial<BorrowerProfile>) => void;
  setConsentField: (field: keyof Omit<ConsentState, 'grantedAt'>, value: boolean) => void;
  submitConsentAndProceed: () => void;
  pullAaCashflow: () => void;
  requestOfficerReview: () => void;
  acknowledgeKfsAndDisburse: (otpCode: string) => void;
  setKfsAcknowledged: (value: boolean) => void;
  setCoolingOffElapsedDays: (days: number) => void;
  exerciseCoolingOffExit: () => void;
  payNextEmi: () => void;
  simulateLateDpd: () => void;
  forecloseLoan: () => void;
  updatePolicy: (patch: Partial<PolicyConfig>, description?: string) => void;
  updateTierRate: (tier: RiskTier, rate: number) => void;
  resetPolicy: () => void;
  setStressScenario: (scenario: StressScenarioId) => void;
  submitGrievance: (category: string, message: string) => GrievanceTicket;
  simulateAuditTamper: () => void;
  clearAuditLog: () => void;
  resetDemo: () => void;
  addAuditEvent: (
    category: AuditCategory,
    event: string,
    summary: string,
    payload: Record<string, unknown>,
  ) => void;
}

const LendContext = createContext<LendContextValue | null>(null);

function appendChainedEvents(
  existingNewestFirst: AuditEvent[],
  specs: Array<{
    category: AuditCategory;
    event: string;
    summary: string;
    payload: Record<string, unknown>;
  }>,
): AuditEvent[] {
  let prevHash =
    existingNewestFirst.length > 0
      ? existingNewestFirst[0].hash ?? GENESIS_HASH
      : GENESIS_HASH;

  const additions: AuditEvent[] = [];
  for (const spec of specs) {
    const base = {
      id: generateId('EVT'),
      timestamp: new Date().toISOString(),
      category: spec.category,
      event: spec.event,
      summary: spec.summary,
      payload: spec.payload,
      prevHash,
    };
    const hash = computeAuditHash(base, prevHash);
    const full: AuditEvent = { ...base, hash };
    additions.unshift(full); // newest first
    prevHash = hash;
  }

  return [...additions, ...existingNewestFirst].slice(0, 300);
}

function getInitialState(): CtrlLendState {
  const stored = loadState();
  const { statePatch, policyPatch, theme } = readUrlScenarioPatch();
  if (!statePatch && !policyPatch && !theme) return stored;

  return {
    ...stored,
    ...(statePatch ?? {}),
    profile: statePatch?.profile ? statePatch.profile : stored.profile,
    policy: policyPatch ? { ...stored.policy, ...policyPatch } : stored.policy,
    theme: theme ?? stored.theme,
  };
}

export function LendProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CtrlLendState>(getInitialState);

  // Sync data-theme attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  // Auto-save every state change to localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  const underwriting = useMemo(
    () => evaluateUnderwriting(state.loanAmount, state.tenureMonths, state.profile, state.policy),
    [state.loanAmount, state.tenureMonths, state.profile, state.policy],
  );

  const fees = useMemo(
    () =>
      calculateFeeBreakdown(
        state.loanAmount,
        state.policy.processingFeePct,
        state.policy.minProcessingFee,
        state.policy.gstPct,
      ),
    [state.loanAmount, state.policy.processingFeePct, state.policy.minProcessingFee, state.policy.gstPct],
  );

  const trueAprPct = useMemo(
    () => calculateTrueAPR(fees.netDisbursed, underwriting.proposedEmi, state.tenureMonths),
    [fees.netDisbursed, underwriting.proposedEmi, state.tenureMonths],
  );

  const totalPayable = underwriting.proposedEmi * state.tenureMonths;
  const totalInterest = Math.max(0, totalPayable - state.loanAmount);

  const allConsentsChecked =
    state.consent.dataPull && state.consent.directDisbursal && state.consent.purposeLimitation;

  const canProceedFromStep1 =
    allConsentsChecked &&
    !underwriting.validationError &&
    state.profile.monthlyIncome > 0 &&
    state.profile.existingEmis >= 0 &&
    state.profile.existingEmis < state.profile.monthlyIncome;

  const addAuditEvent = useCallback(
    (
      category: AuditCategory,
      event: string,
      summary: string,
      payload: Record<string, unknown>,
    ) => {
      setState((prev) => ({
        ...prev,
        auditLog: appendChainedEvents(prev.auditLog, [{ category, event, summary, payload }]),
      }));
    },
    [],
  );

  const setMode = useCallback((mode: AppMode) => {
    setState((prev) => ({ ...prev, mode }));
  }, []);

  const setTheme = useCallback((theme: ThemeId) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const setKfsLang = useCallback((kfsLang: KfsLanguage) => {
    setState((prev) => ({ ...prev, kfsLang }));
  }, []);

  const goToStep = useCallback((step: BorrowerStep) => {
    setState((prev) => ({ ...prev, currentStep: step }));
  }, []);

  const setLoanAmount = useCallback((amount: number) => {
    const safe = sanitizeNumber(Math.round(amount / 5_000) * 5_000, MIN_LOAN_AMOUNT, MAX_LOAN_AMOUNT, 150_000);
    setState((prev) => ({
      ...prev,
      loanAmount: safe,
      officerReviewRequested: false,
      kfsAcknowledged: false,
    }));
  }, []);

  const setTenureMonths = useCallback((months: number) => {
    const safe = sanitizeNumber(Math.round(months), 3, 24, 12);
    setState((prev) => ({
      ...prev,
      tenureMonths: safe,
      officerReviewRequested: false,
      kfsAcknowledged: false,
    }));
  }, []);

  const selectProfilePreset = useCallback((presetId: Exclude<ProfilePresetId, 'custom'>) => {
    const preset = PROFILE_PRESETS[presetId];
    setState((prev) => ({
      ...prev,
      profile: {
        presetId,
        fullName: preset.fullName,
        monthlyIncome: preset.monthlyIncome,
        existingEmis: preset.existingEmis,
        bureauScore: preset.bureauScore,
        bankAccountLast4: preset.bankAccountLast4,
      },
      aaReport: null,
      officerReviewRequested: false,
      kfsAcknowledged: false,
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<BorrowerProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
        presetId: 'custom',
      },
      aaReport: null,
      officerReviewRequested: false,
      kfsAcknowledged: false,
    }));
  }, []);

  const setConsentField = useCallback(
    (field: keyof Omit<ConsentState, 'grantedAt'>, value: boolean) => {
      setState((prev) => ({
        ...prev,
        consent: {
          ...prev.consent,
          [field]: value,
        },
      }));
    },
    [],
  );

  const submitConsentAndProceed = useCallback(() => {
    setState((prev) => {
      if (
        !prev.consent.dataPull ||
        !prev.consent.directDisbursal ||
        !prev.consent.purposeLimitation
      ) {
        return prev;
      }
      const uw = evaluateUnderwriting(prev.loanAmount, prev.tenureMonths, prev.profile, prev.policy);
      if (uw.validationError) return prev;

      const now = new Date().toISOString();
      return {
        ...prev,
        consent: { ...prev.consent, grantedAt: now },
        currentStep: 2,
        officerReviewRequested: false,
        kfsAcknowledged: false,
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'consent',
            event: 'CONSENT_GRANTED',
            summary: `Explicit borrower consent captured for ${prev.profile.fullName} (${formatINR(prev.loanAmount)} / ${prev.tenureMonths}m)`,
            payload: {
              borrower: prev.profile.fullName,
              dataPull: true,
              directDisbursal: true,
              purposeLimitation: true,
              purpose: 'Personal / Consumption use only',
              bureauScore: prev.profile.bureauScore,
              monthlyIncome: prev.profile.monthlyIncome,
              existingEmis: prev.profile.existingEmis,
              loanAmount: prev.loanAmount,
              tenureMonths: prev.tenureMonths,
              grantedAt: now,
            },
          },
          {
            category: 'underwriting',
            event: 'UNDERWRITING_DECISION',
            summary: `${uw.decision} · FOIR ${uw.foirPct.toFixed(1)}% · Score ${Math.round(uw.score)} (${uw.tierLabel})`,
            payload: {
              decision: uw.decision,
              foirPct: Number(uw.foirPct.toFixed(2)),
              proposedEmi: Math.round(uw.proposedEmi),
              annualRatePct: uw.annualRatePct,
              score: Math.round(uw.score),
              tier: uw.tier,
              reasons: uw.reasons,
              suggestedLoanAmount: uw.suggestedLoanAmount,
            },
          },
        ]),
      };
    });
  }, []);

  const pullAaCashflow = useCallback(() => {
    setState((prev) => {
      const report = simulateAaCashflow(prev.profile);
      return {
        ...prev,
        aaReport: report,
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'consent',
            event: 'AA_DATA_PULLED',
            summary: `Sahamati AA cashflow pull (${report.aaHandle}) · Risk: ${report.cashflowRiskBand} · Regularity ${report.salaryRegularityScore}/100`,
            payload: {
              aaHandle: report.aaHandle,
              verifiedMonthlyInflow: report.verifiedMonthlyInflow,
              averageMonthlyBalance: report.averageMonthlyBalance,
              salaryRegularityScore: report.salaryRegularityScore,
              ecsBouncesLast6m: report.ecsBouncesLast6m,
              savingsSurplusInr: report.savingsSurplusInr,
              cashflowRiskBand: report.cashflowRiskBand,
              unlockedStarterAmount: report.unlockedStarterAmount,
            },
          },
        ]),
      };
    });
  }, []);

  const requestOfficerReview = useCallback(() => {
    setState((prev) => {
      const uw = evaluateUnderwriting(prev.loanAmount, prev.tenureMonths, prev.profile, prev.policy);
      return {
        ...prev,
        officerReviewRequested: true,
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'underwriting',
            event: 'OFFICER_REVIEW_REQUESTED',
            summary: `Manual credit officer review queued for ${prev.profile.fullName} (Score ${Math.round(uw.score)}, FOIR ${uw.foirPct.toFixed(1)}%)`,
            payload: {
              borrower: prev.profile.fullName,
              loanAmount: prev.loanAmount,
              tenureMonths: prev.tenureMonths,
              foirPct: Number(uw.foirPct.toFixed(2)),
              score: Math.round(uw.score),
              reasons: uw.reasons,
            },
          },
        ]),
      };
    });
  }, []);

  const setKfsAcknowledged = useCallback((value: boolean) => {
    setState((prev) => ({ ...prev, kfsAcknowledged: value }));
  }, []);

  const acknowledgeKfsAndDisburse = useCallback((otpCode: string) => {
    setState((prev) => {
      const uw = evaluateUnderwriting(prev.loanAmount, prev.tenureMonths, prev.profile, prev.policy);
      const aaUnlocked =
        prev.aaReport?.unlockedStarterAmount !== null &&
        prev.aaReport?.unlockedStarterAmount !== undefined &&
        prev.loanAmount <= prev.aaReport.unlockedStarterAmount;
      if ((uw.decision === 'REJECT' && !aaUnlocked) || uw.validationError) return prev;

      const feeBreak = calculateFeeBreakdown(
        prev.loanAmount,
        prev.policy.processingFeePct,
        prev.policy.minProcessingFee,
        prev.policy.gstPct,
      );
      const apr = calculateTrueAPR(feeBreak.netDisbursed, uw.proposedEmi, prev.tenureMonths);
      const schedule = generateAmortizationSchedule(
        prev.loanAmount,
        uw.annualRatePct,
        prev.tenureMonths,
      );
      const totalPay = uw.proposedEmi * prev.tenureMonths;
      const totalInt = Math.max(0, totalPay - prev.loanAmount);
      const now = new Date().toISOString();
      const loanId = generateId('LN');

      const activeLoan: ActiveLoan = {
        loanId,
        principal: prev.loanAmount,
        tenureMonths: prev.tenureMonths,
        annualRatePct: uw.annualRatePct,
        tier: uw.tier,
        emi: uw.proposedEmi,
        trueAprPct: apr,
        fees: feeBreak,
        totalPayable: totalPay,
        totalInterest: totalInt,
        disbursedAt: now,
        coolingOffDays: prev.policy.coolingOffDays,
        coolingOffElapsedDays: 0,
        kfsAcknowledgedAt: now,
        eSignOtpVerified: true,
        bankAccountLast4: prev.profile.bankAccountLast4,
        reEntityName: RE_ENTITY_NAME,
        status: 'disbursed',
        schedule,
        lateFeesTotal: 0,
      };

      return {
        ...prev,
        kfsAcknowledged: true,
        activeLoan,
        currentStep: 4,
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'kfs',
            event: 'KFS_ACKNOWLEDGED',
            summary: `KFS signed via 6-digit e-Sign OTP · APR ${apr.toFixed(2)}% p.a. · Net Disbursed ${formatINR(feeBreak.netDisbursed)}`,
            payload: {
              loanId,
              principal: prev.loanAmount,
              annualNominalRatePct: uw.annualRatePct,
              processingFee: Math.round(feeBreak.processingFee),
              gstOnFee: Math.round(feeBreak.gstOnFee),
              netDisbursed: Math.round(feeBreak.netDisbursed),
              trueAprPct: Number(apr.toFixed(2)),
              emi: Math.round(uw.proposedEmi),
              coolingOffDays: prev.policy.coolingOffDays,
              otpMasked: `•••${otpCode.slice(-3)}`,
              language: prev.kfsLang,
            },
          },
          {
            category: 'disbursal',
            event: 'LOAN_DISBURSED',
            summary: `Direct RE → Borrower Bank (••${prev.profile.bankAccountLast4}) · ${formatINR(feeBreak.netDisbursed)} credited`,
            payload: {
              loanId,
              fromEntity: RE_ENTITY_NAME,
              toBankAccount: `XXXX-XXXX-${prev.profile.bankAccountLast4}`,
              intermediatePoolAccount: false,
              netDisbursed: Math.round(feeBreak.netDisbursed),
              utrReference: generateId('IMPS'),
              coolingOffExpiresInDays: prev.policy.coolingOffDays,
              aaCashflowBacked: aaUnlocked,
            },
          },
        ]),
      };
    });
  }, []);

  const setCoolingOffElapsedDays = useCallback((days: number) => {
    setState((prev) => {
      if (!prev.activeLoan) return prev;
      const safeDays = sanitizeNumber(Math.round(days), 0, prev.activeLoan.coolingOffDays, 0);
      return {
        ...prev,
        activeLoan: {
          ...prev.activeLoan,
          coolingOffElapsedDays: safeDays,
        },
      };
    });
  }, []);

  const exerciseCoolingOffExit = useCallback(() => {
    setState((prev) => {
      const loan = prev.activeLoan;
      if (!loan || loan.status !== 'disbursed') return prev;
      const settlement = calculateCoolingOffSettlement(
        loan.principal,
        loan.annualRatePct,
        loan.coolingOffElapsedDays,
      );
      const now = new Date().toISOString();

      return {
        ...prev,
        activeLoan: {
          ...loan,
          status: 'cooling_off_exited',
          coolingOffSettlementAmount: settlement.totalSettlement,
          closedAt: now,
          schedule: loan.schedule.map((row) => ({ ...row, status: 'waived' })),
        },
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'disbursal',
            event: 'COOLING_OFF_EXITED',
            summary: `Cooling-off exit completed (${loan.coolingOffElapsedDays}d elapsed) · Settlement ${formatINR(settlement.totalSettlement, 2)} (₹0 penalty)`,
            payload: {
              loanId: loan.loanId,
              principal: loan.principal,
              daysElapsed: loan.coolingOffElapsedDays,
              proportionateInterest: Number(settlement.accruedInterest.toFixed(2)),
              foreclosurePenalty: 0,
              totalSettlement: Number(settlement.totalSettlement.toFixed(2)),
              closedAt: now,
            },
          },
        ]),
      };
    });
  }, []);

  const payNextEmi = useCallback(() => {
    setState((prev) => {
      const loan = prev.activeLoan;
      if (!loan || loan.status !== 'disbursed') return prev;
      const nextIdx = loan.schedule.findIndex((r) => r.status === 'due' || r.status === 'late');
      if (nextIdx === -1) return prev;

      const now = new Date().toISOString();
      const targetRow = loan.schedule[nextIdx];
      const updatedSchedule = loan.schedule.map((row, idx) =>
        idx === nextIdx ? { ...row, status: 'paid' as const, paidAt: now } : row,
      );
      const remainingDue = updatedSchedule.some((r) => r.status === 'due' || r.status === 'late');

      return {
        ...prev,
        activeLoan: {
          ...loan,
          schedule: updatedSchedule,
          status: remainingDue ? 'disbursed' : 'closed',
          closedAt: remainingDue ? undefined : now,
        },
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'repayment',
            event: 'EMI_PAID',
            summary: `EMI #${targetRow.month} paid (${formatINR(targetRow.emi + targetRow.lateFee, 2)}) · Closing balance ${formatINR(targetRow.closingBalance)}`,
            payload: {
              loanId: loan.loanId,
              installmentMonth: targetRow.month,
              emiPaid: Number(targetRow.emi.toFixed(2)),
              principalComponent: Number(targetRow.principalComponent.toFixed(2)),
              interestComponent: Number(targetRow.interestComponent.toFixed(2)),
              lateFeePaid: targetRow.lateFee,
              remainingPrincipal: Number(targetRow.closingBalance.toFixed(2)),
              loanClosed: !remainingDue,
            },
          },
        ]),
      };
    });
  }, []);

  const simulateLateDpd = useCallback(() => {
    setState((prev) => {
      const loan = prev.activeLoan;
      if (!loan || loan.status !== 'disbursed') return prev;
      const nextIdx = loan.schedule.findIndex((r) => r.status === 'due');
      if (nextIdx === -1) return prev;

      const penalty = prev.policy.latePenaltyFee;
      const targetRow = loan.schedule[nextIdx];
      const updatedSchedule = loan.schedule.map((row, idx) =>
        idx === nextIdx
          ? { ...row, status: 'late' as const, lateFee: row.lateFee + penalty }
          : row,
      );

      return {
        ...prev,
        activeLoan: {
          ...loan,
          schedule: updatedSchedule,
          lateFeesTotal: loan.lateFeesTotal + penalty,
        },
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'repayment',
            event: 'DPD_SIMULATED',
            summary: `5+ DPD simulated on EMI #${targetRow.month} · Added ${formatINR(penalty)} late payment fee`,
            payload: {
              loanId: loan.loanId,
              installmentMonth: targetRow.month,
              dpdBucket: '5+ DPD',
              latePenaltyAdded: penalty,
              totalLateFees: loan.lateFeesTotal + penalty,
            },
          },
        ]),
      };
    });
  }, []);

  const forecloseLoan = useCallback(() => {
    setState((prev) => {
      const loan = prev.activeLoan;
      if (!loan || loan.status !== 'disbursed') return prev;
      const unpaidRows = loan.schedule.filter((r) => r.status === 'due' || r.status === 'late');
      if (unpaidRows.length === 0) return prev;

      const remainingPrincipal = unpaidRows[0].openingBalance;
      const accruedInterest = remainingPrincipal * (loan.annualRatePct / 100) * (15 / 365);
      const unpaidLateFees = unpaidRows.reduce((s, r) => s + r.lateFee, 0);
      const totalSettlement = remainingPrincipal + accruedInterest + unpaidLateFees;
      const now = new Date().toISOString();

      const updatedSchedule = loan.schedule.map((row) =>
        row.status === 'due' || row.status === 'late'
          ? { ...row, status: 'foreclosed' as const, paidAt: now }
          : row,
      );

      return {
        ...prev,
        activeLoan: {
          ...loan,
          status: 'foreclosed',
          foreclosureSettlementAmount: totalSettlement,
          closedAt: now,
          schedule: updatedSchedule,
        },
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'repayment',
            event: 'LOAN_FORECLOSED',
            summary: `Early foreclosure completed · Settlement ${formatINR(totalSettlement, 2)} (Principal + 15d accrued interest)`,
            payload: {
              loanId: loan.loanId,
              remainingPrincipal: Number(remainingPrincipal.toFixed(2)),
              accruedInterest15Days: Number(accruedInterest.toFixed(2)),
              unpaidLateFees,
              totalSettlement: Number(totalSettlement.toFixed(2)),
              foreclosurePenaltyPct: 0,
            },
          },
        ]),
      };
    });
  }, []);

  const updatePolicy = useCallback((patch: Partial<PolicyConfig>, description?: string) => {
    setState((prev) => {
      const nextPolicy: PolicyConfig = {
        ...prev.policy,
        ...patch,
      };
      if (nextPolicy.maxFoirApprove > nextPolicy.maxFoirReview) {
        if ('maxFoirApprove' in patch) {
          nextPolicy.maxFoirReview = Math.min(85, nextPolicy.maxFoirApprove);
        } else {
          nextPolicy.maxFoirApprove = Math.max(20, nextPolicy.maxFoirReview);
        }
      }
      if (nextPolicy.minScoreReview > nextPolicy.minScoreApprove) {
        if ('minScoreReview' in patch) {
          nextPolicy.minScoreApprove = Math.min(850, nextPolicy.minScoreReview);
        } else {
          nextPolicy.minScoreReview = Math.max(300, nextPolicy.minScoreApprove);
        }
      }

      const prevUw = evaluateUnderwriting(prev.loanAmount, prev.tenureMonths, prev.profile, prev.policy);
      const nextUw = evaluateUnderwriting(prev.loanAmount, prev.tenureMonths, prev.profile, nextPolicy);
      const emiDelta = nextUw.proposedEmi - prevUw.proposedEmi;
      const changedKeys = Object.keys(patch).join(', ');

      return {
        ...prev,
        policy: nextPolicy,
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'policy',
            event: 'POLICY_UPDATED',
            summary:
              description ??
              `Policy updated (${changedKeys}) · Decision: ${prevUw.decision} → ${nextUw.decision}`,
            payload: {
              changedFields: patch,
              decisionBefore: prevUw.decision,
              decisionAfter: nextUw.decision,
              foirPct: Number(nextUw.foirPct.toFixed(2)),
              emiDeltaInr: Number(emiDelta.toFixed(2)),
            },
          },
        ]),
      };
    });
  }, []);

  const updateTierRate = useCallback((tier: RiskTier, rate: number) => {
    const safeRate = sanitizeNumber(rate, 5, 42, DEFAULT_POLICY.baseInterestRate[tier]);
    setState((prev) => {
      const nextPolicy: PolicyConfig = {
        ...prev.policy,
        baseInterestRate: {
          ...prev.policy.baseInterestRate,
          [tier]: safeRate,
        },
      };
      const prevUw = evaluateUnderwriting(prev.loanAmount, prev.tenureMonths, prev.profile, prev.policy);
      const nextUw = evaluateUnderwriting(prev.loanAmount, prev.tenureMonths, prev.profile, nextPolicy);

      return {
        ...prev,
        policy: nextPolicy,
        auditLog: appendChainedEvents(prev.auditLog, [
          {
            category: 'policy',
            event: 'POLICY_UPDATED',
            summary: `Base rate for ${tier.toUpperCase()} set to ${safeRate.toFixed(1)}% p.a.`,
            payload: {
              tier,
              previousRatePct: prev.policy.baseInterestRate[tier],
              newRatePct: safeRate,
              emiDeltaInr: Number((nextUw.proposedEmi - prevUw.proposedEmi).toFixed(2)),
            },
          },
        ]),
      };
    });
  }, []);

  const resetPolicy = useCallback(() => {
    setState((prev) => ({
      ...prev,
      policy: DEFAULT_POLICY,
      auditLog: appendChainedEvents(prev.auditLog, [
        {
          category: 'policy',
          event: 'POLICY_UPDATED',
          summary: 'Underwriting policy reset to RBI demo baseline defaults',
          payload: { resetToDefaults: true, policy: DEFAULT_POLICY },
        },
      ]),
    }));
  }, []);

  const setStressScenario = useCallback((scenario: StressScenarioId) => {
    setState((prev) => ({ ...prev, stressScenario: scenario }));
  }, []);

  const submitGrievance = useCallback((category: string, message: string): GrievanceTicket => {
    const ticket: GrievanceTicket = {
      ticketId: generateId('GRO'),
      createdAt: new Date().toISOString(),
      category,
      message: message.trim(),
      status: 'ACKNOWLEDGED',
      slaAckHours: GRO_DETAILS.slaAckHours,
      slaResolveDays: GRO_DETAILS.slaResolveDays,
    };

    setState((prev) => ({
      ...prev,
      grievances: [ticket, ...prev.grievances].slice(0, 50),
      auditLog: appendChainedEvents(prev.auditLog, [
        {
          category: 'grievance',
          event: 'GRIEVANCE_RAISED',
          summary: `Ticket ${ticket.ticketId} (${category}) escalated to Nodal Officer ${GRO_DETAILS.name}`,
          payload: {
            ticketId: ticket.ticketId,
            category,
            message: ticket.message,
            assignedOfficer: GRO_DETAILS.name,
            slaAckHours: ticket.slaAckHours,
            slaResolveDays: ticket.slaResolveDays,
            rbiCmsFallbackUrl: GRO_DETAILS.rbiCmsUrl,
          },
        },
      ]),
    }));

    return ticket;
  }, []);

  const simulateAuditTamper = useCallback(() => {
    setState((prev) => {
      if (prev.auditLog.length === 0) return prev;
      const updated = [...prev.auditLog];
      updated[0] = {
        ...updated[0],
        payload: {
          ...updated[0].payload,
          _tamperedDemoField: 'UNAUTHORIZED_EDIT_DETECTED',
        },
      };
      return { ...prev, auditLog: updated };
    });
  }, []);

  const clearAuditLog = useCallback(() => {
    setState((prev) => ({ ...prev, auditLog: [] }));
  }, []);

  const resetDemo = useCallback(() => {
    clearState();
    // Clean URL search params if present
    try {
      const url = new URL(window.location.href);
      url.search = '';
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    setState(DEFAULT_STATE);
  }, []);

  const value: LendContextValue = {
    state,
    underwriting,
    fees,
    trueAprPct,
    totalInterest,
    totalPayable,
    canProceedFromStep1,
    setMode,
    setTheme,
    setKfsLang,
    goToStep,
    setLoanAmount,
    setTenureMonths,
    selectProfilePreset,
    updateProfile,
    setConsentField,
    submitConsentAndProceed,
    pullAaCashflow,
    requestOfficerReview,
    acknowledgeKfsAndDisburse,
    setKfsAcknowledged,
    setCoolingOffElapsedDays,
    exerciseCoolingOffExit,
    payNextEmi,
    simulateLateDpd,
    forecloseLoan,
    updatePolicy,
    updateTierRate,
    resetPolicy,
    setStressScenario,
    submitGrievance,
    simulateAuditTamper,
    clearAuditLog,
    resetDemo,
    addAuditEvent,
  };

  return <LendContext.Provider value={value}>{children}</LendContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLend(): LendContextValue {
  const ctx = useContext(LendContext);
  if (!ctx) throw new Error('useLend must be used inside LendProvider');
  return ctx;
}
