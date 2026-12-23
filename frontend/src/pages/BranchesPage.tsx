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
  Cell,
} from "recharts";
import { Award, Building2, FileText, Users } from "lucide-react";
import { apiFetch, buildFilterQuery } from "../lib/api";
import { CHART_PALETTE, formatNGN, formatNumber } from "../lib/format";
import { useFilters } from "../context/FilterContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import type { BranchPerformanceResponse } from "../types";

export const BranchesPage: React.FC = () => {
  const { filters, version } = useFilters();
  const [data, setData] = useState<BranchPerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<BranchPerformanceResponse>(`/api/branches${buildFilterQuery(filters)}`)
      .then((res) => active && setData(res))
      .catch((err) => active && setError(err instanceof Error ? err.message : "Failed to load branches."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [filters, version]);

  if (error) return <div className="fo-card border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error}</div>;

  const leader = data?.branches[0];
  const totalInvoices = (data?.branches || []).reduce((s, b) => s + b.invoices, 0);
  const totalNewCust = (data?.branches || []).reduce((s, b) => s + b.new_customers, 0);
  const branchNames = (data?.branches || []).map((b) => b.branch);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Top Performing Branch"
          value={loading ? "..." : leader?.branch || "—"}
          subtitle={leader ? `${leader.contribution_pct.toFixed(1)}% of total revenue` : undefined}
          icon={<Award className="h-5 w-5" />}
          accent="topaz"
        />
        <KpiCard
          title="Active Branches"
          value={loading ? "..." : String(data?.branches.length || 0)}
          subtitle="Lagos, Port Harcourt, Abuja, Ibadan"
          icon={<Building2 className="h-5 w-5" />}
          accent="navy"
        />
        <KpiCard
          title="Branch Invoices"
          value={loading ? "..." : formatNumber(totalInvoices)}
          subtitle={`Total Revenue: ${formatNGN(data?.total_revenue, true)}`}
          icon={<FileText className="h-5 w-5" />}
          accent="teal"
        />
        <KpiCard
          title="New Customers Acquired"
          value={loading ? "..." : formatNumber(totalNewCust)}
          subtitle="Across active branches"
          icon={<Users className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Branch Revenue Ranking"
          subtitle="Total sales revenue comparison across branches"
          loading={loading}
          empty={!data?.branches.length}
        >
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.branches || []} layout="vertical" margin={{ top: 5, right: 24, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatNGN(v, true)}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="branch"
                  tick={{ fontSize: 12, fill: "#1E293B", fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                  width={110}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  formatter={(v: number) => [formatNGN(v), "Revenue"]}
                />
                <Bar dataKey="revenue" radius={[0, 6, 6, 0]} maxBarSize={36}>
                  {(data?.branches || []).map((_, idx) => (
                    <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Monthly Branch Revenue Trend"
          subtitle="Track branch momentum month by month"
          loading={loading}
          empty={!data?.monthly_comparison.length}
        >
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.monthly_comparison || []} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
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
                {branchNames.map((name, idx) => (
                  <Line
                    key={name}
                    type="monotone"
                    dataKey={name}
                    stroke={CHART_PALETTE[idx % CHART_PALETTE.length]}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Detailed Branch Table */}
      <ChartCard title="Branch Leaderboard & Metrics" subtitle="Full breakdown including contribution share, average invoice value and customer acquisition" loading={loading} empty={!data?.branches.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">Rank</th>
                <th className="py-3 pr-3">Branch</th>
                <th className="py-3 pr-3">Salesperson(s)</th>
                <th className="py-3 pr-3 text-right">Revenue</th>
                <th className="py-3 pr-3 text-right">Contribution</th>
                <th className="py-3 pr-3 text-right">Invoices</th>
                <th className="py-3 pr-3 text-right">Units</th>
                <th className="py-3 pr-3 text-right">Customers</th>
                <th className="py-3 pr-3 text-right">New</th>
                <th className="py-3 text-right">Avg Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.branches || []).map((b) => (
                <tr key={b.branch} className="transition hover:bg-topaz-50/40">
                  <td className="py-3.5 pr-3">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        b.rank === 1 ? "bg-navy-800 text-white" : b.rank === 2 ? "bg-topaz-500 text-white" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {b.rank}
                    </span>
                  </td>
                  <td className="py-3.5 pr-3 font-bold text-navy-900">{b.branch}</td>
                  <td className="py-3.5 pr-3 text-xs text-slate-600">{b.salespersons.join(", ")}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right font-bold text-navy-900">{formatNGN(b.revenue)}</td>
                  <td className="py-3.5 pr-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="hidden h-2 w-16 overflow-hidden rounded-full bg-slate-100 sm:block">
                        <div className="h-full rounded-full bg-topaz-500" style={{ width: `${Math.min(100, b.contribution_pct)}%` }} />
                      </div>
                      <span className="tabular-nums text-xs font-semibold text-slate-700">{b.contribution_pct.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="tabular-nums py-3.5 pr-3 text-right text-slate-700">{formatNumber(b.invoices)}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right text-slate-700">{formatNumber(b.units, b.units % 1 ? 1 : 0)}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right text-slate-700">{formatNumber(b.customers)}</td>
                  <td className="tabular-nums py-3.5 pr-3 text-right font-medium text-emerald-700">{formatNumber(b.new_customers)}</td>
                  <td className="tabular-nums py-3.5 text-right text-slate-700">{formatNGN(b.avg_transaction_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
};
