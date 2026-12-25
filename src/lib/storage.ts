import {
  ALLOWED_TENURES,
  DEFAULT_POLICY,
  DEFAULT_STATE,
  MAX_LOAN_AMOUNT,
  MIN_LOAN_AMOUNT,
  STORAGE_KEY,
  type CtrlLendState,
} from '../types/lend';
import { sanitizeNumber } from './math';

export function loadState(): CtrlLendState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<CtrlLendState>;

    const tenure = ALLOWED_TENURES.includes(parsed.tenureMonths as (typeof ALLOWED_TENURES)[number])
      ? (parsed.tenureMonths as number)
      : DEFAULT_STATE.tenureMonths;

    const mergedPolicy = {
      ...DEFAULT_POLICY,
      ...(parsed.policy ?? {}),
      baseInterestRate: {
        ...DEFAULT_POLICY.baseInterestRate,
        ...(parsed.policy?.baseInterestRate ?? {}),
      },
    };

    return {
      ...DEFAULT_STATE,
      ...parsed,
      loanAmount: sanitizeNumber(
        Number(parsed.loanAmount),
        MIN_LOAN_AMOUNT,
        MAX_LOAN_AMOUNT,
        DEFAULT_STATE.loanAmount,
      ),
      tenureMonths: tenure,
      profile: {
        ...DEFAULT_STATE.profile,
        ...(parsed.profile ?? {}),
      },
      consent: {
        ...DEFAULT_STATE.consent,
        ...(parsed.consent ?? {}),
      },
      policy: mergedPolicy,
      theme: parsed.theme ?? DEFAULT_STATE.theme,
      kfsLang: parsed.kfsLang === 'hi' ? 'hi' : 'en',
      aaReport: parsed.aaReport ?? null,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
      grievances: Array.isArray(parsed.grievances) ? parsed.grievances : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveState(state: CtrlLendState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors gracefully
  }
}

export function clearState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
