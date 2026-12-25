import { useMemo } from 'react';
import { RotateCcw, SlidersHorizontal, TrendingDown, TrendingUp } from 'lucide-react';
import { useLend } from '../../context/LendContext';
import { DEFAULT_POLICY, type RiskTier } from '../../types/lend';
import { calculateFeeBreakdown, calculateTrueAPR, evaluateUnderwriting } from '../../lib/math';
import { formatINR, formatPct, formatSignedINR } from '../../lib/format';

export function PolicyLevers() {
  const { state, underwriting, fees, trueAprPct, updatePolicy, updateTierRate, resetPolicy } =
    useLend();
  const { policy } = state;

  // Baseline evaluation under DEFAULT_POLICY for exact ₹ deltas
  const baseline = useMemo(() => {
    const uw = evaluateUnderwriting(
      state.loanAmount,
      state.tenureMonths,
      state.profile,
      DEFAULT_POLICY,
    );
    const feeBreak = calculateFeeBreakdown(
      state.loanAmount,
      DEFAULT_POLICY.processingFeePct,
      DEFAULT_POLICY.minProcessingFee,
      DEFAULT_POLICY.gstPct,
    );
    const apr = calculateTrueAPR(feeBreak.netDisbursed, uw.proposedEmi, state.tenureMonths);
    const totalInterest = Math.max(0, uw.proposedEmi * state.tenureMonths - state.loanAmount);
    return { uw, feeBreak, apr, totalInterest };
  }, [state.loanAmount, state.tenureMonths, state.profile]);

  const currentTotalInterest = Math.max(
    0,
    underwriting.proposedEmi * state.tenureMonths - state.loanAmount,
  );
  const emiDelta = underwriting.proposedEmi - baseline.uw.proposedEmi;
  const netDisbursedDelta = fees.netDisbursed - baseline.feeBreak.netDisbursed;
  const interestDelta = currentTotalInterest - baseline.totalInterest;
  const maxEligibleDelta = underwriting.maxEligibleAmount - baseline.uw.maxEligibleAmount;
  const decisionChanged = underwriting.decision !== baseline.uw.decision;

  const isModified =
    JSON.stringify(policy) !== JSON.stringify(DEFAULT_POLICY);

  const renderDeltaBadge = (val: number, invertGood = false) => {
    if (Math.abs(val) < 0.5) {
      return <span className="font-mono text-[11px] text-[#9CA698]">₹0 vs default</span>;
    }
    const isPositive = val > 0;
    const isGood = invertGood ? !isPositive : isPositive;
    return (
      <span
        className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold ${
          isGood ? 'text-[#00E599]' : 'text-[#FF3366]'
        }`}
      >
        {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
        {formatSignedINR(val)} vs default
      </span>
    );
  };

  const tierLabels: Record<RiskTier, string> = {
    prime: 'Prime Tier (≥ Approve Score)',
    near_prime: 'Near-Prime Tier (Review Band)',
    ntc: 'NTC / High-Risk Tier',
  };

  return (
    <section className="space-y-5">
      {/* Live Impact Strip */}
      <div className="rounded-2xl border border-[#262D24] bg-[#111411] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-[#CCFF00]" />
            <div>
              <h2 className="text-base font-bold text-[#F7F8F5]">
                Live Underwriting Policy Impact
              </h2>
              <p className="text-xs text-[#9CA698]">
                Every slider re-evaluates the Borrower Flow ({state.profile.fullName} · {formatINR(state.loanAmount)} / {state.tenureMonths}m) in real time.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!isModified}
            onClick={resetPolicy}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              isModified
                ? 'border-[#CCFF00]/50 bg-[#CCFF00]/10 text-[#CCFF00] hover:bg-[#CCFF00]/20'
                : 'cursor-not-allowed border-[#262D24] text-[#9CA698]/50'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Policy
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
            <p className="text-[11px] text-[#9CA698]">Decision</p>
            <p
              className={`mt-1 text-sm font-extrabold ${
                underwriting.decision === 'APPROVE'
                  ? 'text-[#00E599]'
                  : underwriting.decision === 'MANUAL_REVIEW'
                    ? 'text-[#FF9F1C]'
                    : 'text-[#FF3366]'
              }`}
            >
              {underwriting.decision}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-[#9CA698]">
              {decisionChanged ? `Was ${baseline.uw.decision}` : `Unchanged (${baseline.uw.decision})`}
            </p>
          </div>
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
            <p className="text-[11px] text-[#9CA698]">Proposed EMI</p>
            <p className="mt-1 font-mono text-sm font-bold text-[#F7F8F5] tabular-nums">
              {formatINR(underwriting.proposedEmi)}
            </p>
            <div className="mt-0.5">{renderDeltaBadge(emiDelta, true)}</div>
          </div>
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
            <p className="text-[11px] text-[#9CA698]">Net Disbursed</p>
            <p className="mt-1 font-mono text-sm font-bold text-[#F7F8F5] tabular-nums">
              {formatINR(fees.netDisbursed)}
            </p>
            <div className="mt-0.5">{renderDeltaBadge(netDisbursedDelta, false)}</div>
          </div>
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
            <p className="text-[11px] text-[#9CA698]">Total Interest</p>
            <p className="mt-1 font-mono text-sm font-bold text-[#F7F8F5] tabular-nums">
              {formatINR(currentTotalInterest)}
            </p>
            <div className="mt-0.5">{renderDeltaBadge(interestDelta, true)}</div>
          </div>
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
            <p className="text-[11px] text-[#9CA698]">Max Eligible (Auto)</p>
            <p className="mt-1 font-mono text-sm font-bold text-[#CCFF00] tabular-nums">
              {formatINR(underwriting.maxEligibleAmount)}
            </p>
            <div className="mt-0.5">{renderDeltaBadge(maxEligibleDelta, false)}</div>
          </div>
        </div>
      </div>

      {/* Sliders Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Credit Guardrails */}
        <div className="rounded-2xl border border-[#262D24] bg-[#111411] p-5 space-y-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#CCFF00]">
            FOIR &amp; Bureau Score Cutoffs
          </h3>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="pol-foir-approve" className="text-[#F7F8F5] font-medium">
                maxFoirApprove
              </label>
              <span className="font-mono font-bold text-[#00E599]">
                {policy.maxFoirApprove}%{' '}
                <span className="text-[#9CA698] font-normal">(default {DEFAULT_POLICY.maxFoirApprove}%)</span>
              </span>
            </div>
            <input
              id="pol-foir-approve"
              type="range"
              min={25}
              max={75}
              step={1}
              value={policy.maxFoirApprove}
              onChange={(e) => updatePolicy({ maxFoirApprove: Number(e.target.value) })}
              className="ctrl-slider mt-2"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="pol-foir-review" className="text-[#F7F8F5] font-medium">
                maxFoirReview
              </label>
              <span className="font-mono font-bold text-[#FF9F1C]">
                {policy.maxFoirReview}%{' '}
                <span className="text-[#9CA698] font-normal">(default {DEFAULT_POLICY.maxFoirReview}%)</span>
              </span>
            </div>
            <input
              id="pol-foir-review"
              type="range"
              min={30}
              max={85}
              step={1}
              value={policy.maxFoirReview}
              onChange={(e) => updatePolicy({ maxFoirReview: Number(e.target.value) })}
              className="ctrl-slider mt-2"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="pol-score-approve" className="text-[#F7F8F5] font-medium">
                minScoreApprove
              </label>
              <span className="font-mono font-bold text-[#00E599]">
                {policy.minScoreApprove}{' '}
                <span className="text-[#9CA698] font-normal">(default {DEFAULT_POLICY.minScoreApprove})</span>
              </span>
            </div>
            <input
              id="pol-score-approve"
              type="range"
              min={600}
              max={820}
              step={5}
              value={policy.minScoreApprove}
              onChange={(e) => updatePolicy({ minScoreApprove: Number(e.target.value) })}
              className="ctrl-slider mt-2"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="pol-score-review" className="text-[#F7F8F5] font-medium">
                minScoreReview
              </label>
              <span className="font-mono font-bold text-[#FF9F1C]">
                {policy.minScoreReview}{' '}
                <span className="text-[#9CA698] font-normal">(default {DEFAULT_POLICY.minScoreReview})</span>
              </span>
            </div>
            <input
              id="pol-score-review"
              type="range"
              min={520}
              max={760}
              step={5}
              value={policy.minScoreReview}
              onChange={(e) => updatePolicy({ minScoreReview: Number(e.target.value) })}
              className="ctrl-slider mt-2"
            />
          </div>
        </div>

        {/* Pricing, Fees & Cooling-Off */}
        <div className="rounded-2xl border border-[#262D24] bg-[#111411] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#CCFF00]">
              Tier Pricing, Fees &amp; Cooling-Off
            </h3>
            <span className="font-mono text-[11px] text-[#9CA698]">
              Live APR: <strong className="text-[#CCFF00]">{formatPct(trueAprPct, 2)}</strong>
            </span>
          </div>

          {(['prime', 'near_prime', 'ntc'] as RiskTier[]).map((tier) => (
            <div key={tier}>
              <div className="flex justify-between text-xs">
                <label htmlFor={`pol-rate-${tier}`} className="text-[#F7F8F5] font-medium">
                  baseInterestRate.{tier} — <span className="text-[#9CA698]">{tierLabels[tier]}</span>
                </label>
                <span className="font-mono font-bold text-[#CCFF00]">
                  {policy.baseInterestRate[tier].toFixed(1)}%
                </span>
              </div>
              <input
                id={`pol-rate-${tier}`}
                type="range"
                min={8}
                max={36}
                step={0.5}
                value={policy.baseInterestRate[tier]}
                onChange={(e) => updateTierRate(tier, Number(e.target.value))}
                className="ctrl-slider mt-2"
              />
            </div>
          ))}

          <div className="grid gap-4 pt-1 sm:grid-cols-2">
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="pol-fee-pct" className="text-[#F7F8F5] font-medium">
                  processingFeePct
                </label>
                <span className="font-mono font-bold text-[#CCFF00]">
                  {policy.processingFeePct.toFixed(1)}%
                </span>
              </div>
              <input
                id="pol-fee-pct"
                type="range"
                min={0}
                max={5}
                step={0.1}
                value={policy.processingFeePct}
                onChange={(e) => updatePolicy({ processingFeePct: Number(e.target.value) })}
                className="ctrl-slider mt-2"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="pol-cooling" className="text-[#F7F8F5] font-medium">
                  coolingOffDays
                </label>
                <span className="font-mono font-bold text-[#00E599]">
                  {policy.coolingOffDays} days
                </span>
              </div>
              <input
                id="pol-cooling"
                type="range"
                min={1}
                max={14}
                step={1}
                value={policy.coolingOffDays}
                onChange={(e) => updatePolicy({ coolingOffDays: Number(e.target.value) })}
                className="ctrl-slider mt-2"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
