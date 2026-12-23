import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
import {
  Banknote,
  FileText,
  Boxes,
  Users,
  TrendingUp,
  AlertTriangle,
  Calculator,
  CalendarRange,
} from "lucide-react";
import { Link } from "react-router-dom";
import { apiFetch, buildFilterQuery } from "../lib/api";
import { BRAND_COLORS, CHART_PALETTE, formatNGN, formatNumber, formatPct } from "../lib/format";
import { useFilters } from "../context/FilterContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import type { OverviewResponse } from "../types";

export const OverviewPage: React.FC = () => {
  const { filters, version } = useFilters();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<OverviewResponse>(`/api/overview${buildFilterQuery(filters)}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load overview.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, version]);

  if (error) {
    return (
      <div className="fo-card border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error}</div>
    );
  }

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      {/* KPI Row 1 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Revenue"
          value={loading ? "..." : formatNGN(k?.total_revenue)}
          delta={k?.latest_mom_growth_pct}
          deltaLabel={k?.latest_mom_label ? `MoM: ${k.latest_mom_label}` : `${formatNumber(k?.total_records)} line items`}
          icon={<Banknote className="h-5 w-5" />}
          accent="topaz"
        />
        <KpiCard
          title="Invoices"
          value={loading ? "..." : formatNumber(k?.total_invoices)}
          subtitle={
            k?.blank_invoice_rows
              ? `${formatNumber(k.named_invoices)} numbered + ${k.blank_invoice_rows} blank receipt(s)`
              : `${formatNumber(k?.total_records)} line items recorded`
          }
          icon={<FileText className="h-5 w-5" />}
          accent="navy"
        />
        <KpiCard
          title="Units Sold"
          value={loading ? "..." : formatNumber(k?.total_units, (k?.total_units || 0) % 1 ? 1 : 0)}
          subtitle="Excludes discount adjustment lines"
          icon={<Boxes className="h-5 w-5" />}
          accent="teal"
        />
        <KpiCard
          title="Unique Customers"
          value={loading ? "..." : formatNumber(k?.unique_customers)}
          subtitle="Distinct case-insensitive accounts"
          icon={<Users className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      {/* KPI Row 2 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          title="Avg Transaction Value"
          value={loading ? "..." : formatNGN(k?.avg_transaction_value)}
          subtitle="Revenue divided by total invoices"
          icon={<Calculator className="h-5 w-5" />}
          accent="navy"
        />
        <KpiCard
          title={
            k?.yoy_prior_year && k?.yoy_focus_year
              ? `YoY Growth (${k.yoy_focus_year} vs ${k.yoy_prior_year})`
              : "Year-on-Year Growth"
          }
          value={loading ? "..." : k?.yoy_growth_pct !== null && k?.yoy_growth_pct !== undefined ? formatPct(k.yoy_growth_pct, true) : "N/A"}
          subtitle={k?.yoy_note || "Based on available historical years"}
          icon={<CalendarRange className="h-5 w-5" />}
          accent="topaz"
        />
        <KpiCard
          title="Month-on-Month Growth"
          value={loading ? "..." : k?.latest_mom_growth_pct !== null && k?.latest_mom_growth_pct !== undefined ? formatPct(k.latest_mom_growth_pct, true) : "N/A"}
          subtitle={k?.latest_mom_label || "Requires at least 2 months of data"}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="teal"
        />
      </div>

      {/* Data Quality Transparency Banner */}
      {k && k.flagged_records > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-bold">{formatNumber(k.flagged_records)} flagged record(s)</span>{" "}
              included transparently (zero revenue dropped). Includes non-standard raw status values,
              {k.blank_invoice_rows > 0 ? ` ${k.blank_invoice_rows} blank invoice(s),` : ""}
              {k.discount_lines > 0 ? ` ${k.discount_lines} positive discount line(s) totaling ${formatNGN(k.discount_amount)},` : ""}{" "}
              and any future-date entries awaiting review.
            </div>
          </div>
          <Link
            to="/transactions"
            className="rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-900 hover:bg-amber-100"
          >
            Inspect Ledger
          </Link>
        </div>
      )}

      {/* Primary Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartCard
          title="Monthly Sales Revenue Trend"
          subtitle="Chronological revenue trajectory across active filters"
          className="xl:col-span-2"
          loading={loading}
          empty={!data?.monthly_trend.length}
        >
          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.monthly_trend || []} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="foRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={BRAND_COLORS.topaz} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={BRAND_COLORS.topaz} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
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
                  formatter={(value: number, name: string) =>
                    name === "revenue" ? [formatNGN(value), "Revenue"] : [formatNumber(value), name]
                  }
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke={BRAND_COLORS.topaz}
                  strokeWidth={2.5}
                  fill="url(#foRevGrad)"
                  activeDot={{ r: 5, fill: BRAND_COLORS.navy }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Revenue by Branch"
          subtitle="Share of total filtered revenue"
          loading={loading}
          empty={!data?.branch_mix.length}
        >
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.branch_mix || []}
                  dataKey="revenue"
                  nameKey="branch"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={2}
                >
                  {(data?.branch_mix || []).map((_, idx) => (
                    <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  formatter={(value: number) => [formatNGN(value), "Revenue"]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {(data?.branch_mix || []).map((b, idx) => (
              <div key={b.branch} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                  />
                  <span className="font-medium text-slate-700">{b.branch}</span>
                </div>
                <div className="tabular-nums flex items-center gap-2">
                  <span className="font-semibold text-navy-900">{formatNGN(b.revenue, true)}</span>
                  <span className="w-12 text-right text-slate-500">{b.share_pct.toFixed(1)}%</span>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* YoY & Customer Mix Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartCard
          title="Year-on-Year Monthly Comparison"
          subtitle={
            k?.yoy_prior_year && k?.yoy_focus_year
              ? `${k.yoy_focus_year} vs ${k.yoy_prior_year}${k.yoy_note ? ` • ${k.yoy_note}` : ""}`
              : "Monthly revenue comparison"
          }
          className="xl:col-span-2"
          loading={loading}
          empty={!data?.yoy_comparison.length}
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.yoy_comparison || []} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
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
                  formatter={(value: number, name: string) => [formatNGN(value), name]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {k?.yoy_prior_year && (
                  <Bar
                    dataKey="prior_revenue"
                    name={String(k.yoy_prior_year)}
                    fill="#94A3B8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                )}
                <Bar
                  dataKey="current_revenue"
                  name={String(k?.yoy_focus_year || "Current")}
                  fill={BRAND_COLORS.navy}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Customer Segment Mix"
          subtitle="Revenue contribution by category"
          loading={loading}
          empty={!data?.category_mix.length}
        >
          <div className="space-y-3 pt-1">
            {(data?.category_mix || []).map((c, idx) => (
              <div key={c.category}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{c.category}</span>
                  <span className="tabular-nums text-slate-500">
                    <strong className="text-navy-900">{formatNGN(c.revenue, true)}</strong> ({c.share_pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(2, c.share_pct)}%`,
                      backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              New vs Returning Revenue
            </h4>
            <div className="space-y-2">
              {(data?.status_mix || []).map((s) => (
                <div key={s.status} className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        background:
                          s.status === "New"
                            ? BRAND_COLORS.topaz
                            : s.status === "Returning"
                            ? BRAND_COLORS.navy
                            : "#94A3B8",
                      }}
                    />
                    {s.status}
                  </span>
                  <span className="tabular-nums font-semibold text-navy-900">
                    {formatNGN(s.revenue, true)} <span className="font-normal text-slate-500">({s.share_pct.toFixed(1)}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>
      </div>
    </div>
  );
};
