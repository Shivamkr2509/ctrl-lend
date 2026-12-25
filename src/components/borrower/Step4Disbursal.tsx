import { useState } from 'react';
import {
  ArrowRight,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Landmark,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import { useLend } from '../../context/LendContext';
import { calculateCoolingOffSettlement } from '../../lib/math';
import { formatDateTime, formatINR } from '../../lib/format';
import { ConfirmModal } from '../ConfirmModal';

export function Step4Disbursal() {
  const {
    state,
    goToStep,
    setCoolingOffElapsedDays,
    exerciseCoolingOffExit,
  } = useLend();
  const [exitModalOpen, setExitModalOpen] = useState(false);

  const loan = state.activeLoan;
  if (!loan) {
    return (
      <div className="rounded-2xl border border-[#262D24] bg-[#111411] p-8 text-center">
        <p className="text-sm text-[#9CA698]">No loan has been disbursed yet.</p>
        <button
          type="button"
          onClick={() => goToStep(1)}
          className="mt-4 rounded-xl bg-[#CCFF00] px-4 py-2 text-sm font-bold text-[#060706]"
        >
          Start Loan Application
        </button>
      </div>
    );
  }

  const isCoolingExited = loan.status === 'cooling_off_exited';
  const daysRemaining = Math.max(0, loan.coolingOffDays - loan.coolingOffElapsedDays);
  const settlement = calculateCoolingOffSettlement(
    loan.principal,
    loan.annualRatePct,
    loan.coolingOffElapsedDays,
  );

  return (
    <div className="space-y-6">
      {/* Direct Bank-to-Bank Disbursal Rail */}
      <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#00E599]/40 bg-[#00E599]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#00E599]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isCoolingExited ? 'Cooling-Off Exit Completed' : 'Disbursal Successful'}
              </span>
              <span className="font-mono text-xs text-[#9CA698]">{loan.loanId}</span>
            </div>
            <h2 className="mt-2 text-xl font-bold text-[#F7F8F5]">
              Direct Bank-to-Bank Disbursal Rail
            </h2>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-[#CCFF00]/30 bg-[#060706]/80 px-3.5 py-2 text-xs font-semibold text-[#CCFF00]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Zero intermediate / third-party pool account
          </div>
        </div>

        {/* Animated Rail Visualizer */}
        <div className="mt-6 grid items-center gap-4 rounded-2xl border border-[#262D24] bg-[#060706]/80 p-5 md:grid-cols-11">
          {/* Source: RE */}
          <div className="flex flex-col items-center rounded-xl border border-[#CCFF00]/30 bg-[#111411] p-4 text-center md:col-span-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#CCFF00]/15 text-[#CCFF00]">
              <Building2 className="h-6 w-6" />
            </div>
            <p className="mt-2.5 text-xs font-bold uppercase tracking-wider text-[#CCFF00]">
              Regulated Entity
            </p>
            <p className="mt-1 text-xs font-medium text-[#F7F8F5]">{loan.reEntityName}</p>
            <p className="mt-1 font-mono text-[11px] text-[#9CA698]">IMPS / NEFT Core</p>
          </div>

          {/* Animated Flow Pipe */}
          <div className="flex flex-col items-center justify-center md:col-span-5">
            <div className="mb-2 flex items-center gap-1.5 rounded-full border border-[#FF3366]/30 bg-[#FF3366]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#FF3366]">
              <Ban className="h-3 w-3" />
              LSP Pool / Nodal Account Bypassed
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#262D24]">
              <div className="animate-rail-flow absolute inset-y-0 w-1/4 rounded-full bg-gradient-to-r from-transparent via-[#CCFF00] to-[#00E599]" />
            </div>
            <div className="mt-2.5 flex items-center gap-2 font-mono text-sm font-bold text-[#00E599] tabular-nums">
              <span>{formatINR(loan.fees.netDisbursed, 2)}</span>
              <ArrowRight className="h-4 w-4" />
              <span className="text-[11px] font-normal text-[#9CA698]">Direct Credit</span>
            </div>
            <p className="mt-1 text-[11px] text-[#9CA698]">
              Disbursed {formatDateTime(loan.disbursedAt)}
            </p>
          </div>

          {/* Destination: Borrower Bank */}
          <div className="flex flex-col items-center rounded-xl border border-[#00E599]/40 bg-[#111411] p-4 text-center md:col-span-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#00E599]/15 text-[#00E599]">
              <Landmark className="h-6 w-6" />
            </div>
            <p className="mt-2.5 text-xs font-bold uppercase tracking-wider text-[#00E599]">
              Borrower Bank A/C
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-[#F7F8F5]">
              XXXX ••{loan.bankAccountLast4}
            </p>
            <p className="mt-1 text-[11px] text-[#9CA698]">{state.profile.fullName}</p>
          </div>
        </div>
      </section>

      {/* Live Cooling-Off Window Banner */}
      {isCoolingExited ? (
        <section className="rounded-2xl border border-[#00E599]/40 bg-[#00E599]/10 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 text-[#00E599]" />
              <div>
                <h3 className="text-base font-bold text-[#F7F8F5]">
                  Loan Cancelled Cleanly via Cooling-Off Right
                </h3>
                <p className="mt-1 text-sm text-[#F7F8F5]/80">
                  Final settlement paid:{' '}
                  <span className="font-mono font-bold text-[#00E599]">
                    {formatINR(loan.coolingOffSettlementAmount ?? settlement.totalSettlement, 2)}
                  </span>{' '}
                  (Principal + {loan.coolingOffElapsedDays} days proportionate interest ·{' '}
                  <strong>₹0 foreclosure penalty</strong>).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => goToStep(5)}
              className="flex items-center gap-2 rounded-xl border border-[#262D24] bg-[#060706]/80 px-4 py-2.5 text-sm font-semibold text-[#F7F8F5] hover:border-[#CCFF00]/50"
            >
              View Closed Schedule
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      ) : (
        <section className="animate-subtle-glow rounded-2xl border border-[#CCFF00]/40 bg-gradient-to-r from-[#111411] to-[#16220D] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#CCFF00]/40 bg-[#CCFF00]/15 text-[#CCFF00]">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#F7F8F5]">
                    Cooling-Off Window Active
                  </h3>
                  <span className="rounded-full bg-[#CCFF00]/15 px-2.5 py-0.5 font-mono text-xs font-bold text-[#CCFF00]">
                    {daysRemaining}d remaining
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9CA698]">
                  RBI Digital Lending Guidelines guarantee a {loan.coolingOffDays}-day exit period with zero foreclosure penalty. Simulate elapsed days below:
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={loan.status !== 'disbursed'}
              onClick={() => setExitModalOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-[#FF9F1C]/60 bg-[#FF9F1C]/15 px-4 py-2.5 text-sm font-bold text-[#FF9F1C] transition hover:bg-[#FF9F1C] hover:text-[#060706]"
            >
              <Undo2 className="h-4 w-4" />
              Exercise Cooling-Off Exit
            </button>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-12">
            {/* Day Stepper */}
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-4 md:col-span-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#9CA698]">Simulate Days Elapsed</span>
                <span className="font-mono font-bold text-[#F7F8F5]">
                  Day {loan.coolingOffElapsedDays} of {loan.coolingOffDays}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={loan.coolingOffDays}
                step={1}
                value={loan.coolingOffElapsedDays}
                onChange={(e) => setCoolingOffElapsedDays(Number(e.target.value))}
                className="ctrl-slider mt-3"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#9CA698]">
                <span>Day 0</span>
                <span>Day {loan.coolingOffDays}</span>
              </div>
            </div>

            {/* Live Settlement Calculation */}
            <div className="grid grid-cols-3 gap-3 md:col-span-7">
              <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
                <p className="text-[11px] text-[#9CA698]">Principal</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#F7F8F5] tabular-nums">
                  {formatINR(settlement.principal)}
                </p>
              </div>
              <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
                <p className="text-[11px] text-[#9CA698]">
                  Proportionate Int ({loan.coolingOffElapsedDays}d)
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-[#FF9F1C] tabular-nums">
                  {formatINR(settlement.accruedInterest, 2)}
                </p>
              </div>
              <div className="rounded-xl border border-[#00E599]/40 bg-[#00E599]/10 p-3.5">
                <p className="text-[11px] text-[#00E599]">Exit Settlement</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#00E599] tabular-nums">
                  {formatINR(settlement.totalSettlement, 2)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => goToStep(5)}
              className="flex items-center gap-2 rounded-xl bg-[#CCFF00] px-5 py-2.5 text-sm font-bold text-[#060706] transition hover:bg-[#A3E635]"
            >
              Continue to Repayment Schedule
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      <ConfirmModal
        open={exitModalOpen}
        title="Exercise Cooling-Off Exit?"
        description={
          <div className="space-y-2">
            <p>
              Under RBI Digital Lending Guidelines, you can exit this loan within{' '}
              {loan.coolingOffDays} days with <strong>zero foreclosure penalty</strong>.
            </p>
            <div className="rounded-xl border border-[#262D24] bg-[#060706] p-3 font-mono text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#9CA698]">Principal:</span>
                <span className="text-[#F7F8F5]">{formatINR(settlement.principal, 2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA698]">Proportionate Interest ({loan.coolingOffElapsedDays}d):</span>
                <span className="text-[#CCFF00]">{formatINR(settlement.accruedInterest, 2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA698]">Foreclosure Penalty:</span>
                <span className="text-[#00E599]">₹0.00</span>
              </div>
              <div className="flex justify-between border-t border-[#262D24] pt-1 font-bold">
                <span className="text-[#F7F8F5]">Total Settlement:</span>
                <span className="text-[#CCFF00]">{formatINR(settlement.totalSettlement, 2)}</span>
              </div>
            </div>
          </div>
        }
        confirmLabel="Exit & Close Loan"
        tone="warning"
        onConfirm={() => {
          exerciseCoolingOffExit();
          setExitModalOpen(false);
        }}
        onCancel={() => setExitModalOpen(false)}
      />
    </div>
  );
}
