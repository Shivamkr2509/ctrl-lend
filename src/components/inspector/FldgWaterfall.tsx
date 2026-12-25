import { useMemo } from 'react';
import { AlertTriangle, Building2, ShieldCheck } from 'lucide-react';
import { useLend } from '../../context/LendContext';
import { STRESS_SCENARIOS } from '../../types/lend';
import { calculateFldgWaterfall } from '../../lib/fintech';
import { formatINR } from '../../lib/format';

export function FldgWaterfall() {
  const { state, updatePolicy } = useLend();
  const shock = STRESS_SCENARIOS[state.stressScenario];
  const appliedLossPct = state.policy.eclBasePct + shock.eclDeltaPct;
  const referenceBook = 10_000_000; // ₹1,00,00,000 (₹1 Crore) reference cohort

  const waterfall = useMemo(
    () => calculateFldgWaterfall(referenceBook, appliedLossPct, state.policy.fldgPct, 5.0),
    [appliedLossPct, state.policy.fldgPct],
  );

  return (
    <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Building2 className="h-5 w-5 text-[#CCFF00]" />
          <div>
            <h2 className="text-base font-bold text-[#F7F8F5]">
              RBI FLDG 5% Cap &amp; Loss-Sharing Waterfall
            </h2>
            <p className="text-xs text-[#9CA698]">
              First Loss Default Guarantee on ₹1.00 Cr reference cohort under{' '}
              <strong className="text-[#F7F8F5]">{shock.label}</strong> ({appliedLossPct.toFixed(1)}% gross default loss)
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
            waterfall.isCapBreached
              ? 'border-[#FF3366]/50 bg-[#FF3366]/10 text-[#FF3366]'
              : 'border-[#00E599]/40 bg-[#00E599]/10 text-[#00E599]'
          }`}
        >
          {waterfall.isCapBreached ? (
            <>
              <AlertTriangle className="h-3.5 w-3.5" />
              Exceeds RBI 5% Cap (Capped at 5.0%)
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              RBI Compliant (≤ 5% FLDG)
            </>
          )}
        </span>
      </div>

      {/* FLDG Slider */}
      <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-4">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="fldg-slider" className="font-semibold text-[#F7F8F5]">
            Requested LSP FLDG Coverage (%)
          </label>
          <span className="font-mono font-bold text-[#CCFF00]">
            {state.policy.fldgPct.toFixed(1)}%{' '}
            <span className="font-normal text-[#9CA698]">(Effective: {waterfall.effectiveFldgPct.toFixed(1)}%)</span>
          </span>
        </div>
        <input
          id="fldg-slider"
          type="range"
          min={0}
          max={8}
          step={0.5}
          value={state.policy.fldgPct}
          onChange={(e) => updatePolicy({ fldgPct: Number(e.target.value) })}
          className="ctrl-slider mt-3"
        />
        <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#9CA698]">
          <span>0%</span>
          <span className="font-bold text-[#00E599]">5.0% RBI Statutory Cap</span>
          <span className="text-[#FF3366]">8.0% (Non-Compliant)</span>
        </div>
      </div>

      {/* Visual Loss Absorption Bar */}
      <div>
        <div className="flex h-6 w-full overflow-hidden rounded-full bg-[#060706]">
          <div
            className="flex items-center justify-center bg-[#CCFF00] text-[10px] font-extrabold text-[#060706] transition-all duration-300"
            style={{ width: `${waterfall.lspSharePctOfLoss}%` }}
          >
            {waterfall.lspSharePctOfLoss >= 18 ? `LSP ${waterfall.lspSharePctOfLoss.toFixed(0)}%` : ''}
          </div>
          <div
            className="flex items-center justify-center bg-[#FF3366] text-[10px] font-extrabold text-white transition-all duration-300"
            style={{ width: `${waterfall.reSharePctOfLoss}%` }}
          >
            {waterfall.reSharePctOfLoss >= 18 ? `RE ${waterfall.reSharePctOfLoss.toFixed(0)}%` : ''}
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/60 p-3">
            <p className="text-[11px] text-[#9CA698]">Gross Portfolio Loss</p>
            <p className="mt-1 font-mono text-base font-bold text-[#F7F8F5] tabular-nums">
              {formatINR(waterfall.grossLossAmount)}
            </p>
            <p className="text-[10px] text-[#9CA698]">{appliedLossPct.toFixed(1)}% of ₹1.00 Cr</p>
          </div>
          <div className="rounded-xl border border-[#CCFF00]/30 bg-[#CCFF00]/8 p-3">
            <p className="text-[11px] text-[#CCFF00]">LSP Absorbs (First Loss)</p>
            <p className="mt-1 font-mono text-base font-bold text-[#CCFF00] tabular-nums">
              {formatINR(waterfall.lspAbsorbedInr)}
            </p>
            <p className="text-[10px] text-[#9CA698]">
              {waterfall.lspSharePctOfLoss.toFixed(1)}% of loss (capped at 5%)
            </p>
          </div>
          <div className="rounded-xl border border-[#FF3366]/35 bg-[#FF3366]/8 p-3">
            <p className="text-[11px] text-[#FF3366]">RE / NBFC Residual Loss</p>
            <p className="mt-1 font-mono text-base font-bold text-[#FF3366] tabular-nums">
              {formatINR(waterfall.reAbsorbedInr)}
            </p>
            <p className="text-[10px] text-[#9CA698]">
              {waterfall.reSharePctOfLoss.toFixed(1)}% of loss borne by lender
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
