import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Award, UserPlus, Banknote, Target } from "lucide-react";
import { apiFetch, buildFilterQuery } from "../lib/api";
import { BRAND_COLORS, CHART_PALETTE, formatNGN, formatNumber } from "../lib/format";
import { useFilters } from "../context/FilterContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import type { SalespersonResponse } from "../types";

export const SalespersonsPage: React.FC = () => {
  const { filters, version } = useFilters();
  const [data, setData] = useState<SalespersonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<SalespersonResponse>(`/api/salespersons${buildFilterQuery(filters)}`)
      .then((res) => active && setData(res))
      .catch((err) => active && setError(err instanceof Error ? err.message : "Failed to load salespersons."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [filters, version]);

  if (error) return <div className="fo-card border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error}</div>;

  const topRep = data?.salespersons[0];
  const withTargets = (data?.salespersons || []).filter((s) => s.target_revenue !== null);
  const totalNew = (data?.salespersons || []).reduce((s, x) => s + x.new_customers, 0);
  const spNames = (data?.salespersons || []).map((s) => s.sales_person);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Top Salesperson"
          value={loading ? "..." : topRep?.sales_person || "—"}
          subtitle={topRep ? `${formatNGN(topRep.revenue, true)} (${topRep.contribution_pct.toFixed(1)}%)` : undefined}
          icon={<Award className="h-5 w-5" />}
          accent="topaz"
        />
        <KpiCard
          title="Team Revenue"
          value={loading ? "..." : formatNGN(data?.total_revenue)}
          subtitle={`${data?.salespersons.length || 0} active salesperson(s)`}
          icon={<Banknote className="h-5 w-5" />}
          accent="navy"
        />
        <KpiCard
          title="New Customer Acquisitions"
          value={loading ? "..." : formatNumber(totalNew)}
          subtitle="Unique accounts flagged New"
          icon={<UserPlus className="h-5 w-5" />}
          accent="teal"
        />
        <KpiCard
          title="Targets Configured"
          value={loading ? "..." : `${withTargets.length} / ${data?.salespersons.length || 0}`}
          subtitle={withTargets.length ? "Shown in leaderboard below" : "Configure targets in Target Monitoring"}
          icon={<Target className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard title="Revenue vs New Customers" subtitle="Compare revenue output and acquisition balance" loading={loading} empty={!data?.salespersons.length}>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.salespersons || []} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="sales_person" tick={{ fontSize: 12, fill: "#334155", fontWeight: 600 }} axisLine={{ stroke: "#E2E8F0" }} tickLine={false} />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v) => formatNGN(v, true)}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  formatter={(v: number, name: string) =>
                    name === "Revenue" ? [formatNGN(v), name] : [formatNumber(v), name]
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill={BRAND_COLORS.navy} radius={[5, 5, 0, 0]} maxBarSize={42} />
                <Bar yAxisId="right" dataKey="new_customers" name="New Customers" fill={BRAND_COLORS.topaz} radius={[5, 5, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Monthly Salesperson Trend" subtitle="Individual monthly revenue performance" loading={loading} empty={!data?.monthly_trend.length}>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.monthly_trend || []} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} tickLine={false} axisLine={{ stroke: "#E2E8F0" }} />
                <YAxis
                  tickFormatter={(v) => formatNGN(v, true)}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickLine={false}
                  axisLine={false}
                  width={76}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  formatter={(v: number, name: string) => [formatNGN(v), name]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {spNames.map((sp, idx) => (
                  <Line
                    key={sp}
                    type="monotone"
                    dataKey={sp}
                    stroke={CHART_PALETTE[idx % CHART_PALETTE.length]}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard title="Salesperson Leaderboard" subtitle="Individual rankings, customer acquisition and target achievement" loading={loading} empty={!data?.salespersons.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">Rank</th>
                <th className="py-3 pr-3">Salesperson</th>
                <th className="py-3 pr-3">Branch(es)</th>
                <th className="py-3 pr-3 text-right">Revenue</th>
                <th className="py-3 pr-3 text-right">Share</th>
                <th className="py-3 pr-3 text-right">Invoices</th>
                <th className="py-3 pr-3 text-right">Customers</th>
                <th className="py-3 pr-3 text-right">New</th>
                <th className="py-3 pr-3 text-right">Avg Invoice</th>
                <th className="py-3 pr-3 text-right">Target</th>
                <th className="py-3 text-right">Achievement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.salespersons || []).map((s) => (
                <tr key={s.sales_person} className="transition hover:bg-topaz-50/40">
                  <td className="py-3.5 pr-3">
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${s.rank === 1 ? "bg-navy-800 text-white" : "bg-slate-100 text-slate-700"}`}>
                      {s.rank}
                    </span>
                  </td>
                  <td className="py-3.5 pr-3 font-bold text-navy-900">{s.sales_person}</td>
                  <td className="py-3.5 pr-3 text-xs text-slate-600">{s.branches.join(", ")}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right font-bold text-navy-900">{formatNGN(s.revenue)}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right text-xs text-slate-600">{s.contribution_pct.toFixed(1)}%</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right text-slate-700">{formatNumber(s.invoices)}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right text-slate-700">{formatNumber(s.customers)}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right font-medium text-emerald-700">{formatNumber(s.new_customers)}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right text-slate-700">{formatNGN(s.avg_transaction_value)}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right text-slate-500">
                    {s.target_revenue ? formatNGN(s.target_revenue, true) : "Not set"}
                  </td>
                  <td className="py-3.5 text-right">
                    {s.target_achievement_pct !== null ? (
                      <span
                        className={`tabular-nums rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          s.target_achievement_pct >= 100
                            ? "bg-emerald-50 text-emerald-700"
                            : s.target_achievement_pct >= 80
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {s.target_achievement_pct.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
};
