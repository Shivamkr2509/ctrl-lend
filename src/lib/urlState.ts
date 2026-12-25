import {
  ALLOWED_TENURES,
  DEFAULT_POLICY,
  MAX_LOAN_AMOUNT,
  MIN_LOAN_AMOUNT,
  type CtrlLendState,
  type PolicyConfig,
  type ThemeId,
} from '../types/lend';
import { sanitizeNumber } from './math';

export function buildShareUrl(state: CtrlLendState, theme: ThemeId): string {
  const params = new URLSearchParams();
  params.set('amt', String(state.loanAmount));
  params.set('ten', String(state.tenureMonths));
  params.set('inc', String(state.profile.monthlyIncome));
  params.set('emi', String(state.profile.existingEmis));
  params.set('scr', String(state.profile.bureauScore));
  params.set('mode', state.mode);
  params.set('scn', state.stressScenario);
  params.set('thm', theme);
  if (state.policy.maxFoirApprove !== DEFAULT_POLICY.maxFoirApprove) {
    params.set('fa', String(state.policy.maxFoirApprove));
  }
  if (state.policy.maxFoirReview !== DEFAULT_POLICY.maxFoirReview) {
    params.set('fr', String(state.policy.maxFoirReview));
  }
  if (state.policy.minScoreApprove !== DEFAULT_POLICY.minScoreApprove) {
    params.set('sa', String(state.policy.minScoreApprove));
  }
  if (state.policy.minScoreReview !== DEFAULT_POLICY.minScoreReview) {
    params.set('sr', String(state.policy.minScoreReview));
  }
  if (state.policy.processingFeePct !== DEFAULT_POLICY.processingFeePct) {
    params.set('pf', String(state.policy.processingFeePct));
  }
  if (state.policy.fldgPct !== DEFAULT_POLICY.fldgPct) {
    params.set('fldg', String(state.policy.fldgPct));
  }
  const url = new URL(window.location.href);
  url.search = params.toString();
  return url.toString();
}

export function readUrlScenarioPatch(): {
  statePatch: Partial<CtrlLendState> | null;
  policyPatch: Partial<PolicyConfig> | null;
  theme: ThemeId | null;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    if ([...params.keys()].length === 0) {
      return { statePatch: null, policyPatch: null, theme: null };
    }

    const statePatch: Partial<CtrlLendState> = {};
    const policyPatch: Partial<PolicyConfig> = {};

    const amt = Number(params.get('amt'));
    if (params.has('amt') && Number.isFinite(amt)) {
      statePatch.loanAmount = sanitizeNumber(Math.round(amt / 5000) * 5000, MIN_LOAN_AMOUNT, MAX_LOAN_AMOUNT, 150_000);
    }
    const ten = Number(params.get('ten'));
    if (params.has('ten') && ALLOWED_TENURES.includes(ten as (typeof ALLOWED_TENURES)[number])) {
      statePatch.tenureMonths = ten;
    }
    const mode = params.get('mode');
    if (mode === 'borrower' || mode === 'inspector') {
      statePatch.mode = mode;
    }
    const scn = params.get('scn');
    if (scn === 'base' || scn === 'default_shock' || scn === 'cof_spike') {
      statePatch.stressScenario = scn;
    }

    if (params.has('fa')) policyPatch.maxFoirApprove = sanitizeNumber(Number(params.get('fa')), 25, 75, 50);
    if (params.has('fr')) policyPatch.maxFoirReview = sanitizeNumber(Number(params.get('fr')), 30, 85, 60);
    if (params.has('sa')) policyPatch.minScoreApprove = sanitizeNumber(Number(params.get('sa')), 600, 820, 700);
    if (params.has('sr')) policyPatch.minScoreReview = sanitizeNumber(Number(params.get('sr')), 520, 760, 640);
    if (params.has('pf')) policyPatch.processingFeePct = sanitizeNumber(Number(params.get('pf')), 0, 5, 2);
    if (params.has('fldg')) policyPatch.fldgPct = sanitizeNumber(Number(params.get('fldg')), 0, 8, 5);

    const inc = Number(params.get('inc'));
    const emi = Number(params.get('emi'));
    const scr = Number(params.get('scr'));
    if (params.has('inc') || params.has('emi') || params.has('scr')) {
      statePatch.profile = {
        presetId: 'custom',
        fullName: 'Shared Scenario Borrower',
        monthlyIncome: Number.isFinite(inc) ? sanitizeNumber(inc, 0, 2_000_000, 85_000) : 85_000,
        existingEmis: Number.isFinite(emi) ? sanitizeNumber(emi, 0, 2_000_000, 12_000) : 12_000,
        bureauScore: Number.isFinite(scr) ? sanitizeNumber(scr, 300, 900, 780) : 780,
        bankAccountLast4: '4821',
      };
    }

    const thm = params.get('thm');
    const validTheme: ThemeId | null =
      thm === 'acid_volt' || thm === 'royal_indigo' || thm === 'warm_copper' || thm === 'swiss_light'
        ? thm
        : null;

    return {
      statePatch: Object.keys(statePatch).length > 0 ? statePatch : null,
      policyPatch: Object.keys(policyPatch).length > 0 ? policyPatch : null,
      theme: validTheme,
    };
  } catch {
    return { statePatch: null, policyPatch: null, theme: null };
  }
}
