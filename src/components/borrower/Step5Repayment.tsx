import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useLend } from '../../context/LendContext';
import { calculatePrepaymentImpact } from '../../lib/fintech';
import { formatINR } from '../../lib/format';
import { ConfirmModal } from '../ConfirmModal';

export function Step5Repayment() {
  const { state, goToStep, payNextEmi, simulateLateDpd, forecloseLoan } = useLend();
  const [forecloseOpen, setForecloseOpen] = useState(false);
  const [extraPrepay, setExtraPrepay] = useState(20_000);

  const loan = state.activeLoan;

  const prepayImpact = useMemo(() => {
    if (!loan || loan.status !== 'disbursed') return null;
    return calculatePrepaymentImpact(loan.schedule, loan.annualRatePct, extraPrepay);
  }, [loan, extraPrepay]);

  if (!loan) {
    return (
      <div className="rounded-2xl border border-[#262D24] bg-[#111411] p-8 text-center">
        <p className="text-sm text-[#9CA698]">No active loan to display amortization schedule.</p>
        <button
          type="button"
          onClick={() => goToStep(1)}
          className="mt-4 rounded-xl bg-[#CCFF00] px-4 py-2 text-sm font-bold text-[#060706]"
        >
          Configure Loan
        </button>
      </div>
    );
  }

  const paidRows = loan.schedule.filter((r) => r.status === 'paid');
  const nextPayable = loan.schedule.find((r) => r.status === 'due' || r.status === 'late');
  const hasDueRow = loan.schedule.some((r) => r.status === 'due');
  const remainingPrincipal = nextPayable ? nextPayable.openingBalance : 0;
  const accruedForeclosureInterest = remainingPrincipal * (loan.annualRatePct / 100) * (15 / 365);
  const unpaidLateFees = loan.schedule
    .filter((r) => r.status === 'due' || r.status === 'late')
    .reduce((s, r) => s + r.lateFee, 0);
  const foreclosureTotal = remainingPrincipal + accruedForeclosureInterest + unpaidLateFees;
  const isClosed = loan.status !== 'disbursed';

  const statusPill = (status: string) => {
    switch (status) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#00E599]/40 bg-[#00E599]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#00E599]">
            <CheckCircle2 className="h-3 w-3" /> Paid
          </span>
        );
      case 'late':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#FF3366]/40 bg-[#FF3366]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FF3366]">
            <AlertTriangle className="h-3 w-3" /> 5+ DPD
          </span>
        );
      case 'waived':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#CCFF00]/40 bg-[#CCFF00]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#CCFF00]">
            Cooling-Off
          </span>
        );
      case 'foreclosed':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#FF9F1C]/40 bg-[#FF9F1C]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FF9F1C]">
            Foreclosed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#262D24] bg-[#060706] px-2 py-0.5 text-[10px] font-bold uppercase text-[#9CA698]">
            <Clock className="h-3 w-3" /> Due
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary & Interactive Controls */}
      <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#F7F8F5]">
                Repayment &amp; Reducing-Balance Amortization
              </h2>
              <span className="rounded-md border border-[#262D24] bg-[#060706] px-2 py-0.5 font-mono text-[11px] text-[#9CA698]">
                {loan.loanId}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#9CA698]">
              {loan.tenureMonths} monthly installments @ {loan.annualRatePct.toFixed(2)}% p.a. (True APR {loan.trueAprPct.toFixed(2)}%)
            </p>
          </div>

          {isClosed && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00E599]/40 bg-[#00E599]/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#00E599]">
              <Sparkles className="h-3.5 w-3.5" />
              {loan.status === 'cooling_off_exited'
                ? 'Closed via Cooling-Off'
                : loan.status === 'foreclosed'
                  ? 'Foreclosed Early'
                  : 'Fully Repaid'}
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
            <p className="text-[11px] text-[#9CA698]">Installments Paid</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#00E599] tabular-nums">
              {paidRows.length} / {loan.tenureMonths}
            </p>
          </div>
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
            <p className="text-[11px] text-[#9CA698]">Remaining Principal</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#F7F8F5] tabular-nums">
              {formatINR(isClosed ? 0 : remainingPrincipal)}
            </p>
          </div>
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
            <p className="text-[11px] text-[#9CA698]">Late Fees (5+ DPD)</p>
            <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${loan.lateFeesTotal > 0 ? 'text-[#FF3366]' : 'text-[#F7F8F5]'}`}>
              {formatINR(loan.lateFeesTotal)}
            </p>
          </div>
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
            <p className="text-[11px] text-[#9CA698]">Monthly EMI</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#CCFF00] tabular-nums">
              {formatINR(loan.emi, 2)}
            </p>
          </div>
        </div>

        {!isClosed && nextPayable && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#262D24]/80 pt-5">
            <button
              type="button"
              onClick={payNextEmi}
              className="flex items-center gap-2 rounded-xl bg-[#00E599] px-4 py-2.5 text-sm font-bold text-[#060706] transition hover:bg-[#00C985]"
            >
              <CreditCard className="h-4 w-4" />
              Pay EMI #{nextPayable.month} ({formatINR(nextPayable.emi + nextPayable.lateFee, 2)})
            </button>

            <button
              type="button"
              disabled={!hasDueRow}
              onClick={simulateLateDpd}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                hasDueRow
                  ? 'border-[#FF3366]/50 bg-[#FF3366]/10 text-[#FF3366] hover:bg-[#FF3366]/20'
                  : 'cursor-not-allowed border-[#262D24] bg-[#060706]/40 text-[#9CA698]/50'
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              Simulate Late (5+ DPD · +{formatINR(state.policy.latePenaltyFee)})
            </button>

            <button
              type="button"
              onClick={() => setForecloseOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-[#FF9F1C]/50 bg-[#FF9F1C]/10 px-4 py-2.5 text-sm font-semibold text-[#FF9F1C] transition hover:bg-[#FF9F1C]/20"
            >
              Foreclose Early
            </button>
          </div>
        )}
      </section>

      {/* Part-Prepayment "What-If" Simulator */}
      {!isClosed && prepayImpact && remainingPrincipal > 0 && (
        <section className="rounded-2xl border border-[#38BDF8]/35 bg-[#111411] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Calculator className="h-5 w-5 text-[#38BDF8]" />
              <div>
                <h3 className="text-base font-bold text-[#F7F8F5]">
                  Part-Prepayment &ldquo;What-If&rdquo; Simulator
                </h3>
                <p className="text-xs text-[#9CA698]">
                  See how much interest and tenure you shave off by paying extra principal today (₹0 prepayment penalty)
                </p>
              </div>
            </div>
            <span className="font-mono text-lg font-bold text-[#38BDF8] tabular-nums">
              {formatINR(Math.min(extraPrepay, Math.round(remainingPrincipal)))}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(5_000, Math.round(remainingPrincipal))}
            step={2_500}
            value={Math.min(extraPrepay, Math.round(remainingPrincipal))}
            onChange={(e) => setExtraPrepay(Number(e.target.value))}
            className="ctrl-slider mt-4"
          />

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
              <p className="text-[11px] text-[#9CA698]">Interest Saved</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#00E599] tabular-nums">
                {formatINR(prepayImpact.interestSaved, 2)}
              </p>
            </div>
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
              <p className="text-[11px] text-[#9CA698]">Months Shaved Off</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#CCFF00] tabular-nums">
                {prepayImpact.monthsSaved} mo
              </p>
            </div>
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
              <p className="text-[11px] text-[#9CA698]">New Months Left</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F7F8F5] tabular-nums">
                {prepayImpact.newMonthsLeft} / {prepayImpact.originalMonthsLeft}
              </p>
            </div>
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
              <p className="text-[11px] text-[#9CA698]">Revised Balance</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#38BDF8] tabular-nums">
                {formatINR(prepayImpact.newClosingBalance)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Amortization Table */}
      <section className="overflow-hidden rounded-2xl border border-[#262D24] bg-[#111411]">
        <div className="border-b border-[#262D24] px-5 py-4">
          <h3 className="text-sm font-bold text-[#F7F8F5]">Full Amortization Schedule</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#262D24] bg-[#060706]/90 text-[11px] uppercase tracking-wider text-[#9CA698]">
                <th className="px-4 py-3">Month #</th>
                <th className="px-4 py-3 text-right">Opening Balance</th>
                <th className="px-4 py-3 text-right">EMI</th>
                <th className="px-4 py-3 text-right">Principal</th>
                <th className="px-4 py-3 text-right">Interest</th>
                <th className="px-4 py-3 text-right">Closing Balance</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262D24]/60">
              {loan.schedule.map((row) => (
                <tr
                  key={row.month}
                  className={`transition ${
                    row.status === 'late'
                      ? 'bg-[#FF3366]/8'
                      : row.status === 'paid'
                        ? 'bg-[#00E599]/5'
                        : 'hover:bg-[#262D24]/20'
                  }`}
                >
                  <td className="px-4 py-3 font-mono font-semibold text-[#F7F8F5]">
                    #{row.month}
                    {row.lateFee > 0 && (
                      <span className="ml-2 rounded bg-[#FF3366]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#FF3366]">
                        +{formatINR(row.lateFee)} fee
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[#9CA698] tabular-nums">
                    {formatINR(row.openingBalance, 2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-[#F7F8F5] tabular-nums">
                    {formatINR(row.emi, 2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[#CCFF00] tabular-nums">
                    {formatINR(row.principalComponent, 2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[#38BDF8] tabular-nums">
                    {formatINR(row.interestComponent, 2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[#F7F8F5] tabular-nums">
                    {formatINR(row.closingBalance, 2)}
                  </td>
                  <td className="px-4 py-3 text-center">{statusPill(row.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        open={forecloseOpen}
        title="Foreclose Loan Early?"
        description={
          <div className="space-y-2">
            <p>Settle the full remaining principal plus accrued interest (15 days mid-cycle assumption) with zero foreclosure penalty.</p>
            <div className="rounded-xl border border-[#262D24] bg-[#060706] p-3 font-mono text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#9CA698]">Remaining Principal:</span>
                <span className="text-[#F7F8F5]">{formatINR(remainingPrincipal, 2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA698]">Accrued Interest (15d):</span>
                <span className="text-[#FF9F1C]">{formatINR(accruedForeclosureInterest, 2)}</span>
              </div>
              {unpaidLateFees > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#9CA698]">Unpaid Late Fees:</span>
                  <span className="text-[#FF3366]">{formatINR(unpaidLateFees, 2)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#262D24] pt-1 font-bold">
                <span className="text-[#F7F8F5]">Foreclosure Total:</span>
                <span className="text-[#CCFF00]">{formatINR(foreclosureTotal, 2)}</span>
              </div>
            </div>
          </div>
        }
        confirmLabel="Confirm Foreclosure"
        tone="warning"
        onConfirm={() => {
          forecloseLoan();
          setForecloseOpen(false);
        }}
        onCancel={() => setForecloseOpen(false)}
      />
    </div>
  );
}
