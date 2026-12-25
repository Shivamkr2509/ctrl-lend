import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  DatabaseZap,
  Grid3X3,
  SlidersHorizontal,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useLend } from '../../context/LendContext';
import { ALLOWED_TENURES } from '../../types/lend';
import { evaluateUnderwriting } from '../../lib/math';
import { formatINR, formatPct } from '../../lib/format';

const HEATMAP_AMOUNTS = [25_000, 50_000, 100_000, 150_000, 250_000, 400_000] as const;

export function Step2Underwriting() {
  const {
    state,
    underwriting,
    setLoanAmount,
    setTenureMonths,
    goToStep,
    pullAaCashflow,
    requestOfficerReview,
    setMode,
  } = useLend();

  const aaReport = state.aaReport;
  const aaStarterUnlocked =
    aaReport?.unlockedStarterAmount !== null &&
    aaReport?.unlockedStarterAmount !== undefined;
  const usingAaStarterOffer =
    aaStarterUnlocked && state.loanAmount <= (aaReport?.unlockedStarterAmount ?? 0);

  const isApprove = underwriting.decision === 'APPROVE';
  const isReview = underwriting.decision === 'MANUAL_REVIEW';
  const isReject = underwriting.decision === 'REJECT' && !usingAaStarterOffer;

  const badgeStyle = isApprove
    ? {
        border: 'border-[#00E599]/50',
        bg: 'bg-[#00E599]/10',
        text: 'text-[#00E599]',
        label: 'APPROVED — Instant Offer Ready',
        Icon: CheckCircle2,
      }
    : isReview
      ? {
          border: 'border-[#FF9F1C]/50',
          bg: 'bg-[#FF9F1C]/10',
          text: 'text-[#FF9F1C]',
          label: 'MANUAL REVIEW — Credit Officer Gate',
          Icon: AlertTriangle,
        }
      : usingAaStarterOffer
        ? {
            border: 'border-[#38BDF8]/50',
            bg: 'bg-[#38BDF8]/10',
            text: 'text-[#38BDF8]',
            label: 'AA CASHFLOW APPROVED — Starter Credit Line',
            Icon: DatabaseZap,
          }
        : {
            border: 'border-[#FF3366]/50',
            bg: 'bg-[#FF3366]/10',
            text: 'text-[#FF3366]',
            label: 'REJECTED — Adverse Action Notice',
            Icon: XCircle,
          };

  const StatusIcon = badgeStyle.Icon;

  const clampedFoirBar = Math.min(100, Math.max(0, Number.isFinite(underwriting.foirPct) ? underwriting.foirPct : 100));
  const approveMarker = Math.min(95, state.policy.maxFoirApprove);
  const reviewMarker = Math.min(98, state.policy.maxFoirReview);

  // FOIR / Tenure Sensitivity Matrix Heatmap
  const matrix = useMemo(() => {
    return HEATMAP_AMOUNTS.map((amt) => ({
      amount: amt,
      cells: ALLOWED_TENURES.map((ten) => {
        const res = evaluateUnderwriting(amt, ten, state.profile, state.policy);
        return { tenure: ten, decision: res.decision, foirPct: res.foirPct };
      }),
    }));
  }, [state.profile, state.policy]);

  return (
    <div className="space-y-6">
      {/* Decision Banner */}
      <section className={`rounded-2xl border ${badgeStyle.border} ${badgeStyle.bg} p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${badgeStyle.border} bg-[#060706]/60 ${badgeStyle.text}`}>
              <StatusIcon className="h-6 w-6" />
            </div>
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${badgeStyle.text}`}>
                {badgeStyle.label}
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#F7F8F5]">
                {isApprove && `Congratulations, ${state.profile.fullName}! Your ${formatINR(state.loanAmount)} loan qualifies.`}
                {isReview && `Your application for ${formatINR(state.loanAmount)} requires manual credit review.`}
                {usingAaStarterOffer && `Alternative AA cashflow data unlocked your ${formatINR(state.loanAmount)} starter line!`}
                {isReject && `We cannot approve ${formatINR(state.loanAmount)} under current policy limits.`}
              </h2>
              <p className="mt-1.5 text-sm text-[#F7F8F5]/85">
                {usingAaStarterOffer
                  ? aaReport?.verdict
                  : underwriting.primaryReason}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMode('inspector')}
            className="flex items-center gap-1.5 rounded-xl border border-[#262D24] bg-[#060706]/70 px-3 py-2 text-xs font-semibold text-[#CCFF00] transition hover:border-[#CCFF00]/60"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Tune Policy in Inspector
          </button>
        </div>

        {underwriting.reasons.length > 1 && !usingAaStarterOffer && (
          <ul className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-xs text-[#F7F8F5]/85">
            {underwriting.reasons.map((reason, idx) => (
              <li key={idx} className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${badgeStyle.text.replace('text-', 'bg-')}`} />
                {reason}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Metrics & FOIR Gauge + Actions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#F7F8F5]">FOIR (Fixed Obligation to Income Ratio)</h3>
            <span className={`font-mono text-2xl font-bold tabular-nums ${badgeStyle.text}`}>
              {Number.isFinite(underwriting.foirPct) ? formatPct(underwriting.foirPct) : '∞'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#9CA698]">
            (Existing EMIs {formatINR(state.profile.existingEmis)} + Proposed EMI {formatINR(underwriting.proposedEmi)}) ÷ Net Monthly Income {formatINR(state.profile.monthlyIncome)}
          </p>

          <div className="mt-6">
            <div className="relative h-4 w-full overflow-hidden rounded-full bg-[#060706]">
              <div className="absolute inset-y-0 left-0 bg-[#00E599]/25" style={{ width: `${approveMarker}%` }} />
              <div
                className="absolute inset-y-0 bg-[#FF9F1C]/25"
                style={{ left: `${approveMarker}%`, width: `${Math.max(0, reviewMarker - approveMarker)}%` }}
              />
              <div className="absolute inset-y-0 right-0 bg-[#FF3366]/25" style={{ left: `${reviewMarker}%` }} />
              <div
                className={`absolute inset-y-0 left-0 rounded-full transition-all duration-300 ${
                  isApprove
                    ? 'bg-[#00E599]'
                    : isReview
                      ? 'bg-[#FF9F1C]'
                      : usingAaStarterOffer
                        ? 'bg-[#38BDF8]'
                        : 'bg-[#FF3366]'
                }`}
                style={{ width: `${clampedFoirBar}%` }}
              />
            </div>

            <div className="relative mt-2 flex justify-between font-mono text-[11px] text-[#9CA698]">
              <span>0%</span>
              <span className="text-[#00E599]">Approve ≤ {state.policy.maxFoirApprove}%</span>
              <span className="text-[#FF9F1C]">Review ≤ {state.policy.maxFoirReview}%</span>
              <span className="text-[#FF3366]">100%</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/60 p-3.5">
              <p className="text-[11px] text-[#9CA698]">Proposed EMI</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F7F8F5] tabular-nums">
                {formatINR(underwriting.proposedEmi)}
              </p>
            </div>
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/60 p-3.5">
              <p className="text-[11px] text-[#9CA698]">Bureau Score</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F7F8F5] tabular-nums">
                {Math.round(underwriting.score)}
              </p>
              <p className="text-[10px] text-[#9CA698]">Min {state.policy.minScoreApprove} auto</p>
            </div>
            <div className="rounded-xl border border-[#262D24] bg-[#060706]/60 p-3.5">
              <p className="text-[11px] text-[#9CA698]">Offered Rate</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#CCFF00] tabular-nums">
                {underwriting.annualRatePct.toFixed(1)}%
              </p>
              <p className="text-[10px] text-[#9CA698]">{underwriting.tierLabel}</p>
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-[#262D24] bg-[#111411] p-6 lg:col-span-5">
          <div>
            <h3 className="text-base font-bold text-[#F7F8F5]">Next Actions</h3>

            {underwriting.suggestedLoanAmount !== null && (
              <div className="mt-4 rounded-xl border border-[#CCFF00]/40 bg-[#CCFF00]/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#CCFF00]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Qualifying Loan Suggestion
                </div>
                <p className="mt-1.5 text-sm text-[#F7F8F5]">
                  Reducing your loan amount to{' '}
                  <strong className="font-mono text-[#CCFF00]">
                    {formatINR(underwriting.suggestedLoanAmount)}
                  </strong>{' '}
                  for {state.tenureMonths} months brings your FOIR into policy bounds.
                </p>
                <button
                  type="button"
                  onClick={() => setLoanAmount(underwriting.suggestedLoanAmount!)}
                  className="mt-3 rounded-lg bg-[#CCFF00] px-3.5 py-2 text-xs font-bold text-[#060706] transition hover:bg-[#A3E635]"
                >
                  Apply Suggested {formatINR(underwriting.suggestedLoanAmount)}
                </button>
              </div>
            )}

            {isReview && (
              <div className="mt-4 rounded-xl border border-[#FF9F1C]/40 bg-[#FF9F1C]/10 p-4">
                <p className="text-xs leading-relaxed text-[#F7F8F5]">
                  A senior credit officer can verify alternative income documents (bank statements / ITR) to consider approval.
                </p>
                {state.officerReviewRequested ? (
                  <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#00E599]">
                    <ClipboardCheck className="h-4 w-4" />
                    Officer review request logged in audit trail.
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={requestOfficerReview}
                    className="mt-3 rounded-lg bg-[#FF9F1C] px-3.5 py-2 text-xs font-bold text-[#060706] transition hover:bg-[#E88D0F]"
                  >
                    Request Officer Review
                  </button>
                )}
              </div>
            )}

            {(isApprove || usingAaStarterOffer) && (
              <div className="mt-4 rounded-xl border border-[#00E599]/30 bg-[#060706]/60 p-4 text-xs leading-relaxed text-[#9CA698]">
                {usingAaStarterOffer ? 'Cashflow-backed starter line approved! ' : 'All automated risk rules passed. '}
                Review the mandatory <strong className="text-[#F7F8F5]">Key Fact Statement (KFS)</strong> (with English/Hindi toggle & PDF print) before e-Signing.
              </div>
            )}

            {isReject && underwriting.suggestedLoanAmount === null && (
              <div className="mt-4 rounded-xl border border-[#FF3366]/30 bg-[#060706]/60 p-4 text-xs leading-relaxed text-[#9CA698]">
                <strong className="text-[#F7F8F5]">Thin-File / Rejected on Bureau?</strong>{' '}
                Run the <strong className="text-[#38BDF8]">Account Aggregator (AA) Cashflow Pull</strong> below to check if verified bank inflows unlock a starter credit line.
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#262D24] bg-[#060706]/70 px-4 py-2.5 text-sm font-semibold text-[#F7F8F5] transition hover:bg-[#262D24]/60"
            >
              <ArrowLeft className="h-4 w-4" />
              Edit Inputs
            </button>
            <button
              type="button"
              disabled={isReject}
              onClick={() => goToStep(3)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                !isReject
                  ? 'bg-[#CCFF00] text-[#060706] hover:bg-[#A3E635]'
                  : 'cursor-not-allowed border border-[#262D24] bg-[#060706]/40 text-[#9CA698]/50'
              }`}
            >
              {isReview ? 'Proceed to KFS (Conditional)' : 'View Key Fact Statement'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Account Aggregator (Sahamati / AA) Cashflow Underwriting Simulator */}
      <section className="rounded-2xl border border-[#38BDF8]/35 bg-[#111411] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]">
              <DatabaseZap className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F7F8F5]">
                Account Aggregator (AA) Cashflow Underwriting
              </h3>
              <p className="text-xs text-[#9CA698]">
                Simulated Sahamati / FIP bank-statement pull for alternative income &amp; thin-file credit assessment
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={pullAaCashflow}
            className="flex items-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-4 py-2 text-xs font-bold text-[#38BDF8] transition hover:bg-[#38BDF8] hover:text-[#060706]"
          >
            <DatabaseZap className="h-3.5 w-3.5" />
            {aaReport ? 'Re-Pull AA Statement' : 'Pull AA Cashflow Data'}
          </button>
        </div>

        {aaReport ? (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#9CA698]">Verified Inflow</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#F7F8F5] tabular-nums">
                  {formatINR(aaReport.verifiedMonthlyInflow)}
                </p>
              </div>
              <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#9CA698]">Avg Monthly Bal.</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#38BDF8] tabular-nums">
                  {formatINR(aaReport.averageMonthlyBalance)}
                </p>
              </div>
              <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#9CA698]">Salary Regularity</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#00E599] tabular-nums">
                  {aaReport.salaryRegularityScore}/100
                </p>
              </div>
              <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#9CA698]">ECS Bounces (6m)</p>
                <p className={`mt-1 font-mono text-sm font-bold tabular-nums ${aaReport.ecsBouncesLast6m > 0 ? 'text-[#FF9F1C]' : 'text-[#00E599]'}`}>
                  {aaReport.ecsBouncesLast6m}
                </p>
              </div>
              <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#9CA698]">UPI Discretionary</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#F7F8F5] tabular-nums">
                  {aaReport.upiDiscretionaryPct}%
                </p>
              </div>
              <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#9CA698]">Est. Surplus/mo</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#CCFF00] tabular-nums">
                  {formatINR(aaReport.savingsSurplusInr)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#38BDF8]/30 bg-[#060706]/70 px-4 py-3 text-xs">
              <div>
                <span className="font-mono text-[#38BDF8]">{aaReport.aaHandle}</span>
                <span className="mx-2 text-[#9CA698]">·</span>
                <span className="text-[#F7F8F5]">{aaReport.verdict}</span>
              </div>
              {aaReport.unlockedStarterAmount && underwriting.decision === 'REJECT' && (
                <button
                  type="button"
                  onClick={() => setLoanAmount(aaReport.unlockedStarterAmount!)}
                  className="rounded-lg bg-[#38BDF8] px-3.5 py-1.5 text-xs font-bold text-[#060706] transition hover:opacity-90"
                >
                  Apply Starter {formatINR(aaReport.unlockedStarterAmount)}
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs text-[#9CA698]">
            No AA artifact pulled yet for {state.profile.fullName}. Click <strong>Pull AA Cashflow Data</strong> to simulate a consented 6-month bank statement analysis and log <code className="font-mono text-[#38BDF8]">AA_DATA_PULLED</code>.
          </p>
        )}
      </section>

      {/* FOIR / Tenure Sensitivity Matrix Heatmap */}
      <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Grid3X3 className="h-5 w-5 text-[#CCFF00]" />
            <div>
              <h3 className="text-base font-bold text-[#F7F8F5]">
                Approval Sensitivity Matrix (Amount × Tenure)
              </h3>
              <p className="text-xs text-[#9CA698]">
                Click any cell to immediately switch loan amount &amp; tenure and test FOIR boundaries
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            <span className="flex items-center gap-1 text-[#00E599]"><span className="h-2.5 w-2.5 rounded-sm bg-[#00E599]" /> Approve</span>
            <span className="flex items-center gap-1 text-[#FF9F1C]"><span className="h-2.5 w-2.5 rounded-sm bg-[#FF9F1C]" /> Review</span>
            <span className="flex items-center gap-1 text-[#FF3366]"><span className="h-2.5 w-2.5 rounded-sm bg-[#FF3366]" /> Reject</span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] border-separate border-spacing-1.5 text-center font-mono text-xs">
            <thead>
              <tr className="text-[11px] text-[#9CA698]">
                <th className="py-1 text-left">Loan Amount</th>
                {ALLOWED_TENURES.map((ten) => (
                  <th key={ten} className="py-1">{ten}m</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row) => (
                <tr key={row.amount}>
                  <td className="pr-2 text-left font-semibold text-[#F7F8F5] tabular-nums">
                    {formatINR(row.amount)}
                  </td>
                  {row.cells.map((cell) => {
                    const isSelected =
                      state.loanAmount === row.amount && state.tenureMonths === cell.tenure;
                    const colorClass =
                      cell.decision === 'APPROVE'
                        ? 'bg-[#00E599]/18 border-[#00E599]/40 text-[#00E599] hover:bg-[#00E599]/30'
                        : cell.decision === 'MANUAL_REVIEW'
                          ? 'bg-[#FF9F1C]/18 border-[#FF9F1C]/40 text-[#FF9F1C] hover:bg-[#FF9F1C]/30'
                          : 'bg-[#FF3366]/15 border-[#FF3366]/35 text-[#FF3366] hover:bg-[#FF3366]/25';
                    return (
                      <td key={cell.tenure}>
                        <button
                          type="button"
                          onClick={() => {
                            setLoanAmount(row.amount);
                            setTenureMonths(cell.tenure);
                          }}
                          className={`w-full rounded-lg border py-2 text-[11px] font-bold transition ${colorClass} ${
                            isSelected ? 'ring-2 ring-[#CCFF00] ring-offset-1 ring-offset-[#111411]' : ''
                          }`}
                        >
                          {Number.isFinite(cell.foirPct) ? `${cell.foirPct.toFixed(0)}%` : '∞'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
