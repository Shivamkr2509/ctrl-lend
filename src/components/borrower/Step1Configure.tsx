import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useLend } from '../../context/LendContext';
import {
  ALLOWED_TENURES,
  LOAN_STEP,
  MAX_LOAN_AMOUNT,
  MIN_LOAN_AMOUNT,
  PROFILE_PRESETS,
  type ProfilePresetId,
} from '../../types/lend';
import { formatINR, formatPct } from '../../lib/format';

const PRESET_ORDER: Array<Exclude<ProfilePresetId, 'custom'>> = [
  'salaried_prime',
  'near_prime',
  'high_risk',
];

export function Step1Configure() {
  const {
    state,
    underwriting,
    fees,
    trueAprPct,
    canProceedFromStep1,
    setLoanAmount,
    setTenureMonths,
    selectProfilePreset,
    updateProfile,
    setConsentField,
    submitConsentAndProceed,
  } = useLend();

  const handleNumericChange = (
    field: 'monthlyIncome' | 'existingEmis' | 'bureauScore',
    raw: string,
    min: number,
    max: number,
  ) => {
    const parsed = Number(raw);
    if (raw === '' || Number.isNaN(parsed)) {
      updateProfile({ [field]: 0 });
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    updateProfile({ [field]: clamped });
  };

  const incomeInvalid = state.profile.monthlyIncome <= 0;
  const emiExceedsIncome =
    state.profile.monthlyIncome > 0 && state.profile.existingEmis >= state.profile.monthlyIncome;

  const foirColor =
    !Number.isFinite(underwriting.foirPct) || underwriting.foirPct > state.policy.maxFoirReview
      ? 'text-[#FF3366]'
      : underwriting.foirPct > state.policy.maxFoirApprove
        ? 'text-[#FF9F1C]'
        : 'text-[#00E599]';

  const allConsentsChecked =
    state.consent.dataPull && state.consent.directDisbursal && state.consent.purposeLimitation;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Column: Configurator + Borrower Profile */}
      <div className="space-y-6 lg:col-span-7">
        {/* Loan Amount & Tenure */}
        <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#F7F8F5]">1. Configure Your Personal Loan</h2>
              <p className="mt-0.5 text-sm text-[#9CA698]">
                Zero hidden charges · Direct NBFC disbursal to your bank account
              </p>
            </div>
            <span className="rounded-full border border-[#CCFF00]/30 bg-[#CCFF00]/10 px-2.5 py-1 text-[11px] font-semibold text-[#CCFF00]">
              {underwriting.tierLabel} Tier
            </span>
          </div>

          {/* Amount Slider */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <label htmlFor="loan-amount-slider" className="text-xs font-semibold uppercase tracking-wider text-[#9CA698]">
                Loan Amount
              </label>
              <span className="font-mono text-2xl font-bold text-[#CCFF00] tabular-nums">
                {formatINR(state.loanAmount)}
              </span>
            </div>
            <input
              id="loan-amount-slider"
              type="range"
              min={MIN_LOAN_AMOUNT}
              max={MAX_LOAN_AMOUNT}
              step={LOAN_STEP}
              value={state.loanAmount}
              onChange={(e) => setLoanAmount(Number(e.target.value))}
              className="ctrl-slider mt-3"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#9CA698]">
              <span>{formatINR(MIN_LOAN_AMOUNT)}</span>
              <span>₹2,50,000</span>
              <span>{formatINR(MAX_LOAN_AMOUNT)}</span>
            </div>
          </div>

          {/* Tenure Pills */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9CA698]">
                Repayment Tenure
              </span>
              <span className="font-mono text-sm font-semibold text-[#F7F8F5]">
                {state.tenureMonths} Months
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {ALLOWED_TENURES.map((months) => {
                const active = state.tenureMonths === months;
                return (
                  <button
                    key={months}
                    type="button"
                    onClick={() => setTenureMonths(months)}
                    className={`rounded-xl border py-2.5 font-mono text-sm font-semibold transition ${
                      active
                        ? 'border-[#CCFF00] bg-[#CCFF00]/15 text-[#CCFF00] shadow-[0_0_12px_rgba(204,255,0,0.18)]'
                        : 'border-[#262D24] bg-[#060706]/60 text-[#9CA698] hover:border-[#CCFF00]/40 hover:text-[#F7F8F5]'
                    }`}
                  >
                    {months}m
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Borrower Profile Selector */}
        <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#CCFF00]" />
              <h3 className="text-base font-bold text-[#F7F8F5]">Borrower Profile Simulator</h3>
            </div>
            {state.profile.presetId === 'custom' && (
              <span className="rounded-full border border-[#CCFF00]/40 bg-[#CCFF00]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#CCFF00]">
                Custom Inputs
              </span>
            )}
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
            {PRESET_ORDER.map((id) => {
              const preset = PROFILE_PRESETS[id];
              const isActive = state.profile.presetId === id;
              const badgeColor =
                id === 'salaried_prime'
                  ? 'border-[#00E599]/30 bg-[#00E599]/10 text-[#00E599]'
                  : id === 'near_prime'
                    ? 'border-[#FF9F1C]/35 bg-[#FF9F1C]/10 text-[#FF9F1C]'
                    : 'border-[#FF3366]/35 bg-[#FF3366]/10 text-[#FF3366]';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectProfilePreset(id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    isActive
                      ? 'border-[#CCFF00] bg-[#CCFF00]/10 shadow-[0_0_16px_rgba(204,255,0,0.12)]'
                      : 'border-[#262D24] bg-[#060706]/50 hover:border-[#CCFF00]/40'
                  }`}
                >
                  <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeColor}`}>
                    {preset.badge}
                  </span>
                  <span className="mt-2 text-sm font-semibold text-[#F7F8F5]">
                    {id === 'salaried_prime'
                      ? 'Salaried Prime'
                      : id === 'near_prime'
                        ? 'Near-Prime'
                        : 'High-Risk / Thin-File'}
                  </span>
                  <span className="mt-1 font-mono text-[11px] text-[#9CA698] tabular-nums">
                    Inc {formatINR(preset.monthlyIncome)} · Score {preset.bureauScore}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Editable Inputs */}
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="input-income" className="block text-xs font-medium text-[#9CA698]">
                Net Monthly Income (₹)
              </label>
              <input
                id="input-income"
                type="number"
                min={0}
                max={2_000_000}
                step={1000}
                value={state.profile.monthlyIncome}
                onChange={(e) => handleNumericChange('monthlyIncome', e.target.value, 0, 2_000_000)}
                className={`mt-1.5 w-full rounded-xl border bg-[#060706] px-3 py-2 font-mono text-sm text-[#F7F8F5] tabular-nums outline-none transition focus:ring-2 focus:ring-[#CCFF00]/40 ${
                  incomeInvalid ? 'border-[#FF3366]' : 'border-[#262D24] focus:border-[#CCFF00]'
                }`}
              />
            </div>
            <div>
              <label htmlFor="input-emis" className="block text-xs font-medium text-[#9CA698]">
                Existing Monthly EMIs (₹)
              </label>
              <input
                id="input-emis"
                type="number"
                min={0}
                max={2_000_000}
                step={500}
                value={state.profile.existingEmis}
                onChange={(e) => handleNumericChange('existingEmis', e.target.value, 0, 2_000_000)}
                className={`mt-1.5 w-full rounded-xl border bg-[#060706] px-3 py-2 font-mono text-sm text-[#F7F8F5] tabular-nums outline-none transition focus:ring-2 focus:ring-[#CCFF00]/40 ${
                  emiExceedsIncome ? 'border-[#FF3366]' : 'border-[#262D24] focus:border-[#CCFF00]'
                }`}
              />
            </div>
            <div>
              <label htmlFor="input-score" className="block text-xs font-medium text-[#9CA698]">
                Bureau Score (300–900)
              </label>
              <input
                id="input-score"
                type="number"
                min={300}
                max={900}
                step={5}
                value={state.profile.bureauScore}
                onChange={(e) => handleNumericChange('bureauScore', e.target.value, 300, 900)}
                className="mt-1.5 w-full rounded-xl border border-[#262D24] bg-[#060706] px-3 py-2 font-mono text-sm text-[#F7F8F5] tabular-nums outline-none transition focus:border-[#CCFF00] focus:ring-2 focus:ring-[#CCFF00]/40"
              />
            </div>
          </div>

          {(incomeInvalid || emiExceedsIncome) && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FF3366]/40 bg-[#FF3366]/10 p-3 text-xs text-[#FF3366]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {incomeInvalid
                  ? 'Net monthly income must be greater than ₹0 to calculate FOIR and proceed with underwriting.'
                  : 'Existing monthly EMIs equal or exceed net monthly income (FOIR ≥ 100%). Reduce existing obligations or adjust income to proceed.'}
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Live Estimate & Explicit Consent Hard Gate */}
      <div className="space-y-6 lg:col-span-5">
        {/* Live Quote Card */}
        <section className="rounded-2xl border border-[#262D24] bg-gradient-to-b from-[#111411] to-[#0B0D0B] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#CCFF00]">
              <Sparkles className="h-3.5 w-3.5" />
              Live Loan Estimate
            </span>
            <span className="font-mono text-xs text-[#9CA698]">
              {underwriting.annualRatePct.toFixed(1)}% p.a. nominal
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[#9CA698]">Estimated EMI</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#F7F8F5] tabular-nums">
                {formatINR(underwriting.proposedEmi)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#9CA698]">per month</p>
            </div>
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[#9CA698]">Projected FOIR</p>
              <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${foirColor}`}>
                {Number.isFinite(underwriting.foirPct) ? formatPct(underwriting.foirPct) : 'N/A'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#9CA698]">
                Target ≤ {state.policy.maxFoirApprove}%
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2 border-t border-[#262D24]/80 pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[#9CA698]">Processing Fee ({state.policy.processingFeePct}%) + {state.policy.gstPct}% GST</span>
              <span className="font-mono text-[#F7F8F5] tabular-nums">
                {formatINR(fees.totalUpfrontDeduction)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9CA698]">Net Disbursed Amount</span>
              <span className="font-mono font-semibold text-[#00E599] tabular-nums">
                {formatINR(fees.netDisbursed)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9CA698]">Indicative True APR</span>
              <span className="font-mono font-semibold text-[#CCFF00] tabular-nums">
                {formatPct(trueAprPct, 2)} p.a.
              </span>
            </div>
          </div>
        </section>

        {/* Explicit Consent Checkboxes (Hard Gate) */}
        <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#CCFF00]" />
              <h3 className="text-base font-bold text-[#F7F8F5]">Explicit Consent Gate</h3>
            </div>
            <span className="rounded-md border border-[#262D24] bg-[#060706] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#9CA698]">
              RBI Hard Gate
            </span>
          </div>
          <p className="mt-1 text-xs text-[#9CA698]">
            Unbundled, auditable consent required before accessing bureau data or underwriting.
          </p>

          <div className="mt-4 space-y-3">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#262D24] bg-[#060706]/60 p-3 transition hover:border-[#CCFF00]/50">
              <input
                type="checkbox"
                checked={state.consent.dataPull}
                onChange={(e) => setConsentField('dataPull', e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#CCFF00]"
              />
              <span className="text-xs leading-relaxed text-[#F7F8F5]">
                <strong>Data Pull Consent:</strong> I authorize one-time Account Aggregator &amp; credit bureau score pull (simulation) solely for underwriting this loan.
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#262D24] bg-[#060706]/60 p-3 transition hover:border-[#CCFF00]/50">
              <input
                type="checkbox"
                checked={state.consent.directDisbursal}
                onChange={(e) => setConsentField('directDisbursal', e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#CCFF00]"
              />
              <span className="text-xs leading-relaxed text-[#F7F8F5]">
                <strong>Direct Bank-to-Bank Terms:</strong> I agree that funds will be disbursed directly from the Regulated Entity (NBFC) to my bank account (••{state.profile.bankAccountLast4}) with zero intermediate pool account.
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#262D24] bg-[#060706]/60 p-3 transition hover:border-[#CCFF00]/50">
              <input
                type="checkbox"
                checked={state.consent.purposeLimitation}
                onChange={(e) => setConsentField('purposeLimitation', e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#CCFF00]"
              />
              <span className="text-xs leading-relaxed text-[#F7F8F5]">
                <strong>Purpose Limitation:</strong> I confirm this loan is strictly for personal / consumption use and not for speculative trading or prohibited activities.
              </span>
            </label>
          </div>

          <button
            type="button"
            disabled={!canProceedFromStep1}
            onClick={submitConsentAndProceed}
            className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
              canProceedFromStep1
                ? 'bg-[#CCFF00] text-[#060706] shadow-[0_0_20px_rgba(204,255,0,0.28)] hover:bg-[#A3E635]'
                : 'cursor-not-allowed border border-[#262D24] bg-[#060706]/50 text-[#9CA698]/60'
            }`}
          >
            {canProceedFromStep1 ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Grant Consent &amp; Run Underwriting
                <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                {allConsentsChecked
                  ? 'Fix validation error to continue'
                  : 'Accept all 3 consents to unlock underwriting'}
              </>
            )}
          </button>
        </section>
      </div>
    </div>
  );
}
