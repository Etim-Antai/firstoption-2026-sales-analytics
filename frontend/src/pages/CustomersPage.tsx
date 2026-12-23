import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Users, Repeat, UserCheck, Crown } from "lucide-react";
import { apiFetch, buildFilterQuery } from "../lib/api";
import { BRAND_COLORS, CHART_PALETTE, formatDate, formatNGN, formatNumber } from "../lib/format";
import { useFilters } from "../context/FilterContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import type { CustomerResponse } from "../types";

export const CustomersPage: React.FC = () => {
  const { filters, version } = useFilters();
  const [data, setData] = useState<CustomerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<CustomerResponse>(`/api/customers${buildFilterQuery(filters)}`)
      .then((res) => active && setData(res))
      .catch((err) => active && setError(err instanceof Error ? err.message : "Failed to load customer analytics."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [filters, version]);

  if (error) return <div className="fo-card border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error}</div>;

  const topCust = data?.top_customers[0];
  const returningRow = data?.status_breakdown.find((s) => s.status === "Returning");

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Unique Customers"
          value={loading ? "..." : formatNumber(data?.unique_customers)}
          subtitle="Case-insensitive customer count"
          icon={<Users className="h-5 w-5" />}
          accent="topaz"
        />
        <KpiCard
          title="Repeat Buyers (2+ Invoices)"
          value={loading ? "..." : formatNumber(data?.repeat_buyers)}
          subtitle={data ? `${data.repeat_rate_pct.toFixed(1)}% repeat rate` : undefined}
          icon={<Repeat className="h-5 w-5" />}
          accent="navy"
        />
        <KpiCard
          title="Returning Revenue Share"
          value={loading ? "..." : returningRow ? `${returningRow.share_pct.toFixed(1)}%` : "0.0%"}
          subtitle={returningRow ? formatNGN(returningRow.revenue, true) : undefined}
          icon={<UserCheck className="h-5 w-5" />}
          accent="teal"
        />
        <KpiCard
          title="Top Account"
          value={loading ? "..." : topCust ? (topCust.customer.length > 20 ? topCust.customer.slice(0, 20) + "…" : topCust.customer) : "—"}
          subtitle={topCust ? `${formatNGN(topCust.revenue, true)} (${topCust.share_pct.toFixed(1)}%)` : undefined}
          icon={<Crown className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartCard
          title="New vs Returning Monthly Trend"
          subtitle="Stacked revenue contribution by customer status"
          className="xl:col-span-2"
          loading={loading}
          empty={!data?.monthly_status_trend.length}
        >
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.monthly_status_trend || []} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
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
                <Bar dataKey="Returning" stackId="a" fill={BRAND_COLORS.navy} />
                <Bar dataKey="New" stackId="a" fill={BRAND_COLORS.topaz} />
                <Bar dataKey="Unclassified" stackId="a" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Revenue by Customer Category"
          subtitle="Installers, End Users, Corporate, Online & Partner"
          loading={loading}
          empty={!data?.category_breakdown.length}
        >
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.category_breakdown || []}
                  dataKey="revenue"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {(data?.category_breakdown || []).map((_, idx) => (
                    <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  formatter={(v: number) => [formatNGN(v), "Revenue"]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-2">
            {(data?.category_breakdown || []).map((c, idx) => (
              <div key={c.category} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_PALETTE[idx % CHART_PALETTE.length] }} />
                  <span className="font-semibold text-slate-700">{c.category}</span>
                  <span className="text-slate-400">({c.customers})</span>
                </div>
                <span className="tabular-nums font-semibold text-navy-900">
                  {formatNGN(c.revenue, true)} <span className="font-normal text-slate-500">({c.share_pct.toFixed(1)}%)</span>
                </span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Category Table */}
      <ChartCard title="Customer Segment Performance" subtitle="Average order value and invoice frequency per segment" loading={loading} empty={!data?.category_breakdown.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">Category</th>
                <th className="py-3 pr-3 text-right">Customers</th>
                <th className="py-3 pr-3 text-right">Invoices</th>
                <th className="py-3 pr-3 text-right">Units</th>
                <th className="py-3 pr-3 text-right">Avg Order Value</th>
                <th className="py-3 pr-3 text-right">Revenue</th>
                <th className="py-3 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.category_breakdown || []).map((c) => (
                <tr key={c.category} className="hover:bg-topaz-50/40">
                  <td className="py-3 pr-3 font-bold text-navy-900">{c.category}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-700">{formatNumber(c.customers)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-700">{formatNumber(c.invoices)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-700">{formatNumber(c.units, c.units % 1 ? 1 : 0)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-700">{formatNGN(c.avg_order_value)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right font-bold text-navy-900">{formatNGN(c.revenue)}</td>
                  <td className="tabular-nums py-3 text-right font-semibold text-topaz-700">{c.share_pct.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Top Customers */}
      <ChartCard title="Top 30 Customers" subtitle="Highest-value accounts and purchase timelines" loading={loading} empty={!data?.top_customers.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">#</th>
                <th className="py-3 pr-3">Customer</th>
                <th className="py-3 pr-3">Branch</th>
                <th className="py-3 pr-3">Segment</th>
                <th className="py-3 pr-3 text-right">Invoices</th>
                <th className="py-3 pr-3 text-right">Avg Order</th>
                <th className="py-3 pr-3 text-right">Revenue</th>
                <th className="py-3 pr-3 text-right">Share</th>
                <th className="py-3 text-right">Last Purchase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.top_customers || []).map((cu, idx) => (
                <tr key={cu.customer} className="hover:bg-topaz-50/40">
                  <td className="tabular-nums py-3 pr-3 text-xs font-semibold text-slate-500">{idx + 1}</td>
                  <td className="py-3 pr-3 font-semibold text-navy-900">{cu.customer}</td>
                  <td className="py-3 pr-3 text-xs text-slate-600">{cu.branches.join(", ")}</td>
                  <td className="py-3 pr-3 text-xs text-slate-600">{cu.categories.join(", ")}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-700">{formatNumber(cu.invoices)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-600">{formatNGN(cu.avg_order_value)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right font-bold text-navy-900">{formatNGN(cu.revenue)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-xs font-semibold text-topaz-700">{cu.share_pct.toFixed(2)}%</td>
                  <td className="tabular-nums py-3 text-right text-xs text-slate-500">{formatDate(cu.last_purchase)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
};
