import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, TrendingUp } from 'lucide-react';
import { useLend } from '../../context/LendContext';
import { STRESS_SCENARIOS, type StressScenarioId } from '../../types/lend';
import { calculateUnitEconomics, generateAmortizationSchedule } from '../../lib/math';
import { formatINR, formatPct } from '../../lib/format';

const SCENARIO_ORDER: StressScenarioId[] = ['base', 'default_shock', 'cof_spike'];

export function UnitEconomics() {
  const { state, underwriting, setStressScenario } = useLend();

  const economics = useMemo(
    () =>
      calculateUnitEconomics(
        state.loanAmount,
        state.tenureMonths,
        underwriting.annualRatePct,
        state.policy,
        state.stressScenario,
      ),
    [
      state.loanAmount,
      state.tenureMonths,
      underwriting.annualRatePct,
      state.policy,
      state.stressScenario,
    ],
  );

  const scheduleChartData = useMemo(() => {
    const rows = generateAmortizationSchedule(
      state.loanAmount,
      underwriting.annualRatePct,
      state.tenureMonths,
    );
    return rows.map((r) => ({
      name: `M${r.month}`,
      Principal: Math.round(r.principalComponent),
      Interest: Math.round(r.interestComponent),
    }));
  }, [state.loanAmount, underwriting.annualRatePct, state.tenureMonths]);

  const bridgeChartData = useMemo(
    () => [
      { name: 'Interest Yield', amount: Math.round(economics.interestYield), fill: '#CCFF00' },
      { name: 'Proc. Fee', amount: Math.round(economics.amortizedProcessingFee), fill: '#38BDF8' },
      { name: 'Cost of Funds', amount: -Math.round(economics.costOfFunds), fill: '#FF9F1C' },
      { name: 'ECL Reserve', amount: -Math.round(economics.eclReserve), fill: '#FF3366' },
      { name: 'KYC / Orig.', amount: -Math.round(economics.originationCost), fill: '#FB7185' },
      {
        name: 'Net Margin',
        amount: Math.round(economics.netMargin),
        fill: economics.netMargin >= 0 ? '#00E599' : '#FF3366',
      },
    ],
    [economics],
  );

  const isHealthy = economics.netMargin >= 0;

  return (
    <section className="space-y-5">
      {/* Stress Test Toggle Bar */}
      <div className="rounded-2xl border border-[#262D24] bg-[#111411] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-[#CCFF00]" />
            <div>
              <h2 className="text-base font-bold text-[#F7F8F5]">
                Portfolio Unit Economics &amp; Stress Tests
              </h2>
              <p className="text-xs text-[#9CA698]">
                Net Margin = (Interest Yield + Processing Fee) − (Cost of Funds + ECL Reserve + Origination/KYC Cost)
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
              isHealthy
                ? 'border-[#00E599]/40 bg-[#00E599]/10 text-[#00E599]'
                : 'border-[#FF3366]/40 bg-[#FF3366]/10 text-[#FF3366]'
            }`}
          >
            {isHealthy ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {formatPct(economics.netMarginPct, 2)} Margin on Principal
          </span>
        </div>

        {/* 3 One-Click Stress Test Buttons */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {SCENARIO_ORDER.map((id) => {
            const sc = STRESS_SCENARIOS[id];
            const active = state.stressScenario === id;
            const toneClass =
              id === 'base'
                ? 'border-[#CCFF00] bg-[#CCFF00]/12 text-[#CCFF00]'
                : id === 'default_shock'
                  ? 'border-[#FF3366] bg-[#FF3366]/12 text-[#FF3366]'
                  : 'border-[#FF9F1C] bg-[#FF9F1C]/12 text-[#FF9F1C]';
            return (
              <button
                key={id}
                type="button"
                onClick={() => setStressScenario(id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? toneClass
                    : 'border-[#262D24] bg-[#060706]/60 text-[#9CA698] hover:border-[#CCFF00]/40 hover:text-[#F7F8F5]'
                }`}
              >
                <p className="text-xs font-bold">{sc.label}</p>
                <p className="mt-1 text-[11px] opacity-80">{sc.description}</p>
              </button>
            );
          })}
        </div>

        {/* Per Loan vs Per ₹1,00,000 Disbursed Table */}
        <div className="mt-5 overflow-x-auto rounded-xl border border-[#262D24]">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#262D24] bg-[#060706]/90 text-[11px] uppercase tracking-wider text-[#9CA698]">
                <th className="px-4 py-2.5">Component</th>
                <th className="px-4 py-2.5 text-right">Per Loan ({formatINR(state.loanAmount)})</th>
                <th className="px-4 py-2.5 text-right">Per ₹1,00,000 Disbursed</th>
                <th className="px-4 py-2.5">Driver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262D24]/60 font-mono">
              <tr>
                <td className="px-4 py-2.5 font-sans text-[#F7F8F5]">Interest Yield</td>
                <td className="px-4 py-2.5 text-right text-[#CCFF00] tabular-nums">
                  +{formatINR(economics.interestYield)}
                </td>
                <td className="px-4 py-2.5 text-right text-[#CCFF00] tabular-nums">
                  +{formatINR(economics.perLakh.interestYield)}
                </td>
                <td className="px-4 py-2.5 font-sans text-xs text-[#9CA698]">
                  {underwriting.annualRatePct.toFixed(1)}% p.a. over {state.tenureMonths}m
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-sans text-[#F7F8F5]">Processing Fee (ex-GST)</td>
                <td className="px-4 py-2.5 text-right text-[#CCFF00] tabular-nums">
                  +{formatINR(economics.amortizedProcessingFee)}
                </td>
                <td className="px-4 py-2.5 text-right text-[#CCFF00] tabular-nums">
                  +{formatINR(economics.perLakh.amortizedProcessingFee)}
                </td>
                <td className="px-4 py-2.5 font-sans text-xs text-[#9CA698]">
                  {state.policy.processingFeePct.toFixed(1)}% (min ₹{state.policy.minProcessingFee})
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-sans text-[#F7F8F5]">Cost of Funds</td>
                <td className="px-4 py-2.5 text-right text-[#FF9F1C] tabular-nums">
                  −{formatINR(economics.costOfFunds)}
                </td>
                <td className="px-4 py-2.5 text-right text-[#FF9F1C] tabular-nums">
                  −{formatINR(economics.perLakh.costOfFunds)}
                </td>
                <td className="px-4 py-2.5 font-sans text-xs text-[#9CA698]">
                  {economics.cofPctApplied.toFixed(1)}% p.a. on reducing balance
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-sans text-[#F7F8F5]">ECL Reserve (Credit Loss)</td>
                <td className="px-4 py-2.5 text-right text-[#FF3366] tabular-nums">
                  −{formatINR(economics.eclReserve)}
                </td>
                <td className="px-4 py-2.5 text-right text-[#FF3366] tabular-nums">
                  −{formatINR(economics.perLakh.eclReserve)}
                </td>
                <td className="px-4 py-2.5 font-sans text-xs text-[#9CA698]">
                  {economics.eclPctApplied.toFixed(1)}% of principal
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-sans text-[#F7F8F5]">Origination / KYC / AA Cost</td>
                <td className="px-4 py-2.5 text-right text-[#FF3366] tabular-nums">
                  −{formatINR(economics.originationCost)}
                </td>
                <td className="px-4 py-2.5 text-right text-[#FF3366] tabular-nums">
                  −{formatINR(economics.perLakh.originationCost)}
                </td>
                <td className="px-4 py-2.5 font-sans text-xs text-[#9CA698]">
                  Fixed per-loan onboarding
                </td>
              </tr>
              <tr className="bg-[#060706]/80 font-bold">
                <td className="px-4 py-3 font-sans text-[#F7F8F5]">Net Contribution Margin</td>
                <td
                  className={`px-4 py-3 text-right tabular-nums ${
                    isHealthy ? 'text-[#00E599]' : 'text-[#FF3366]'
                  }`}
                >
                  {formatINR(economics.netMargin)}
                </td>
                <td
                  className={`px-4 py-3 text-right tabular-nums ${
                    isHealthy ? 'text-[#00E599]' : 'text-[#FF3366]'
                  }`}
                >
                  {formatINR(economics.perLakh.netMargin)}
                </td>
                <td className="px-4 py-3 font-sans text-xs font-normal text-[#9CA698]">
                  {STRESS_SCENARIOS[state.stressScenario].label}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Two Recharts Visualizations */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Chart 1: Principal vs Interest Breakdown */}
        <div className="rounded-2xl border border-[#262D24] bg-[#111411] p-5">
          <h3 className="text-sm font-bold text-[#F7F8F5]">
            Principal vs. Interest Breakdown (Over Tenor)
          </h3>
          <p className="mt-0.5 text-xs text-[#9CA698]">
            Reducing-balance monthly amortization composition
          </p>
          <div className="mt-4 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scheduleChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262D24" vertical={false} />
                <XAxis dataKey="name" stroke="#9CA698" fontSize={11} tickLine={false} />
                <YAxis
                  stroke="#9CA698"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060706',
                    border: '1px solid #262D24',
                    borderRadius: '10px',
                    color: '#F7F8F5',
                    fontSize: '12px',
                  }}
                  formatter={(value) => formatINR(Number(value ?? 0))}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#9CA698' }} />
                <Bar dataKey="Principal" stackId="a" fill="#CCFF00" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Interest" stackId="a" fill="#38BDF8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Unit Economics Bridge */}
        <div className="rounded-2xl border border-[#262D24] bg-[#111411] p-5">
          <h3 className="text-sm font-bold text-[#F7F8F5]">
            Unit Economics Bridge (Revenue vs. Cost vs. Net Margin)
          </h3>
          <p className="mt-0.5 text-xs text-[#9CA698]">
            Per-loan ₹ contribution under {STRESS_SCENARIOS[state.stressScenario].label}
          </p>
          <div className="mt-4 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bridgeChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262D24" vertical={false} />
                <XAxis dataKey="name" stroke="#9CA698" fontSize={10} tickLine={false} />
                <YAxis
                  stroke="#9CA698"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(v) => `₹${(Number(v) / 1000).toFixed(0)}k`}
                />
                <ReferenceLine y={0} stroke="#9CA698" strokeOpacity={0.5} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060706',
                    border: '1px solid #262D24',
                    borderRadius: '10px',
                    color: '#F7F8F5',
                    fontSize: '12px',
                  }}
                  formatter={(value) => formatINR(Number(value ?? 0))}
                />
                <Bar dataKey="amount" name="Amount (₹)" radius={[4, 4, 0, 0]}>
                  {bridgeChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
