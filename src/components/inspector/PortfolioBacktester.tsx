import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Users, TrendingDown, TrendingUp } from 'lucide-react';
import { useLend } from '../../context/LendContext';
import { DEFAULT_POLICY, STRESS_SCENARIOS } from '../../types/lend';
import { getSyntheticPortfolio, runPortfolioBacktest } from '../../lib/portfolio';
import { formatINR } from '../../lib/format';

function formatLakhs(inr: number): string {
  const abs = Math.abs(inr);
  const sign = inr < 0 ? '−' : '';
  if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(2)} L`;
  return formatINR(inr);
}

export function PortfolioBacktester() {
  const { state } = useLend();

  const pool = useMemo(() => getSyntheticPortfolio(500), []);
  const live = useMemo(
    () => runPortfolioBacktest(pool, state.policy, state.stressScenario),
    [pool, state.policy, state.stressScenario],
  );
  const baseline = useMemo(
    () => runPortfolioBacktest(pool, DEFAULT_POLICY, state.stressScenario),
    [pool, state.stressScenario],
  );

  const approveDelta = live.approvalRatePct - baseline.approvalRatePct;
  const marginDelta = live.netPortfolioMarginInr - baseline.netPortfolioMarginInr;
  const lossDelta = live.expectedLossInr - baseline.expectedLossInr;

  const rejectChartData = [
    { name: 'FOIR Only', Count: live.rejectReasons.foirOnly, Baseline: baseline.rejectReasons.foirOnly },
    { name: 'Score Only', Count: live.rejectReasons.scoreOnly, Baseline: baseline.rejectReasons.scoreOnly },
    { name: 'Both FOIR & Score', Count: live.rejectReasons.both, Baseline: baseline.rejectReasons.both },
  ];

  const segmentChartData = live.segmentApproval.map((seg) => ({
    name: seg.segment.replace(' / ', '/'),
    Approved: seg.approved,
    Review: seg.review,
    Rejected: seg.rejected,
  }));

  const deltaPill = (val: number, suffix = '', invertGood = false) => {
    if (Math.abs(val) < 0.05) return <span className="font-mono text-[10px] text-[#9CA698]">0 vs default</span>;
    const isGood = invertGood ? val < 0 : val > 0;
    return (
      <span
        className={`inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold ${
          isGood ? 'text-[#00E599]' : 'text-[#FF3366]'
        }`}
      >
        {val > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
        {val > 0 ? '+' : ''}
        {val.toFixed(1)}
        {suffix} vs default
      </span>
    );
  };

  return (
    <section className="rounded-2xl border border-[#262D24] bg-[#111411] p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 text-[#CCFF00]" />
          <div>
            <h2 className="text-base font-bold text-[#F7F8F5]">
              500-Borrower Synthetic Portfolio Backtester
            </h2>
            <p className="text-xs text-[#9CA698]">
              Live policy simulation across 500 Indian borrowers (Salaried, Near-Prime, Gig, Thin-File) · Scenario:{' '}
              <span className="text-[#F7F8F5] font-semibold">{STRESS_SCENARIOS[state.stressScenario].label}</span>
            </p>
          </div>
        </div>
        <span className="rounded-full border border-[#CCFF00]/30 bg-[#CCFF00]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#CCFF00]">
          n = {live.totalApplicants} borrowers
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
          <p className="text-[11px] text-[#9CA698]">Auto-Approval Rate</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#00E599] tabular-nums">
            {live.approvalRatePct.toFixed(1)}%
          </p>
          <div className="mt-0.5 flex items-center justify-between">
            <span className="font-mono text-[10px] text-[#9CA698]">{live.approvedCount} loans</span>
            {deltaPill(approveDelta, '%')}
          </div>
        </div>
        <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
          <p className="text-[11px] text-[#9CA698]">Manual Review</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#FF9F1C] tabular-nums">
            {live.reviewRatePct.toFixed(1)}%
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-[#9CA698]">{live.reviewCount} queued (35% conv.)</p>
        </div>
        <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
          <p className="text-[11px] text-[#9CA698]">Est. Disbursed Book</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#F7F8F5] tabular-nums">
            {formatLakhs(live.totalDisbursedInr)}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-[#9CA698]">Rev {formatLakhs(live.expectedRevenueInr)}</p>
        </div>
        <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
          <p className="text-[11px] text-[#9CA698]">Expected Loss (ECL)</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#FF3366] tabular-nums">
            {formatLakhs(live.expectedLossInr)}
          </p>
          <div className="mt-0.5">{deltaPill(lossDelta / 100_000, 'L', true)}</div>
        </div>
        <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
          <p className="text-[11px] text-[#9CA698]">Net Portfolio Margin</p>
          <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${live.netPortfolioMarginInr >= 0 ? 'text-[#CCFF00]' : 'text-[#FF3366]'}`}>
            {formatLakhs(live.netPortfolioMarginInr)}
          </p>
          <div className="mt-0.5">{deltaPill(marginDelta / 100_000, 'L')}</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#262D24] bg-[#060706]/50 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#F7F8F5]">
            Decision Mix by Borrower Segment
          </h3>
          <div className="mt-3 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segmentChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262D24" vertical={false} />
                <XAxis dataKey="name" stroke="#9CA698" fontSize={10} tickLine={false} />
                <YAxis stroke="#9CA698" fontSize={10} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060706',
                    border: '1px solid #262D24',
                    borderRadius: '10px',
                    color: '#F7F8F5',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Approved" stackId="s" fill="#00E599" />
                <Bar dataKey="Review" stackId="s" fill="#FF9F1C" />
                <Bar dataKey="Rejected" stackId="s" fill="#FF3366" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#262D24] bg-[#060706]/50 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#F7F8F5]">
            Rejection Reason Breakdown (Live vs. Default)
          </h3>
          <div className="mt-3 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rejectChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262D24" vertical={false} />
                <XAxis dataKey="name" stroke="#9CA698" fontSize={10} tickLine={false} />
                <YAxis stroke="#9CA698" fontSize={10} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060706',
                    border: '1px solid #262D24',
                    borderRadius: '10px',
                    color: '#F7F8F5',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Baseline" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Count" name="Live Policy" fill="#CCFF00" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
