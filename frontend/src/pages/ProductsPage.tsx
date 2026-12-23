import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { Package, Layers, Trophy, Boxes } from "lucide-react";
import { apiFetch, buildFilterQuery } from "../lib/api";
import { BRAND_COLORS, CHART_PALETTE, formatNGN, formatNumber } from "../lib/format";
import { useFilters } from "../context/FilterContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import type { ProductResponse } from "../types";

export const ProductsPage: React.FC = () => {
  const { filters, version } = useFilters();
  const [data, setData] = useState<ProductResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"revenue" | "quantity">("revenue");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<ProductResponse>(`/api/products${buildFilterQuery(filters)}`)
      .then((res) => active && setData(res))
      .catch((err) => active && setError(err instanceof Error ? err.message : "Failed to load products."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [filters, version]);

  if (error) return <div className="fo-card border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error}</div>;

  const topCat = data?.categories[0];
  const topProd = data?.top_by_revenue[0];
  const totalUnits = (data?.categories || []).reduce((s, c) => s + (c.category === "Discounts & Adjustments" ? 0 : c.quantity), 0);
  const tableRows = tab === "revenue" ? data?.top_by_revenue || [] : data?.top_by_quantity || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Top Product Category"
          value={loading ? "..." : topCat?.category || "—"}
          subtitle={topCat ? `${formatNGN(topCat.revenue, true)} (${topCat.contribution_pct.toFixed(1)}%)` : undefined}
          icon={<Layers className="h-5 w-5" />}
          accent="topaz"
        />
        <KpiCard
          title="Best-Selling Item"
          value={loading ? "..." : topProd?.product ? (topProd.product.length > 22 ? topProd.product.slice(0, 22) + "…" : topProd.product) : "—"}
          subtitle={topProd ? formatNGN(topProd.revenue) : undefined}
          icon={<Trophy className="h-5 w-5" />}
          accent="navy"
        />
        <KpiCard
          title="Distinct Products"
          value={loading ? "..." : formatNumber(data?.total_products)}
          subtitle={`Across ${data?.categories.length || 0} solar categories`}
          icon={<Package className="h-5 w-5" />}
          accent="teal"
        />
        <KpiCard
          title="Total Units Sold"
          value={loading ? "..." : formatNumber(totalUnits, totalUnits % 1 ? 1 : 0)}
          subtitle="Excludes discount lines"
          icon={<Boxes className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Revenue by Product Category"
          subtitle="Rule-based solar energy classification"
          loading={loading}
          empty={!data?.categories.length}
        >
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.categories || []} layout="vertical" margin={{ top: 4, right: 24, left: 10, bottom: 4 }}>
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
                  dataKey="category"
                  width={150}
                  tick={{ fontSize: 11, fill: "#1E293B", fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  formatter={(v: number) => [formatNGN(v), "Revenue"]}
                />
                <Bar dataKey="revenue" radius={[0, 6, 6, 0]} maxBarSize={26}>
                  {(data?.categories || []).map((_, idx) => (
                    <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Top 10 Products by Revenue"
          subtitle="Highest revenue-generating items"
          loading={loading}
          empty={!data?.top_by_revenue.length}
        >
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(data?.top_by_revenue || []).slice(0, 10).map((p) => ({
                  ...p,
                  shortName: p.product.length > 26 ? p.product.slice(0, 26) + "…" : p.product,
                }))}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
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
                  dataKey="shortName"
                  width={165}
                  tick={{ fontSize: 10.5, fill: "#1E293B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.product || ""}
                  formatter={(v: number) => [formatNGN(v), "Revenue"]}
                />
                <Bar dataKey="revenue" fill={BRAND_COLORS.topaz} radius={[0, 6, 6, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Category Table */}
      <ChartCard
        title="Category Summary"
        subtitle="Revenue contribution, SKU count and quantities per solar category"
        loading={loading}
        empty={!data?.categories.length}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">Category</th>
                <th className="py-3 pr-3 text-right">SKUs</th>
                <th className="py-3 pr-3 text-right">Invoices</th>
                <th className="py-3 pr-3 text-right">Qty Sold</th>
                <th className="py-3 pr-3 text-right">Revenue</th>
                <th className="py-3 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.categories || []).map((c) => (
                <tr key={c.category} className="hover:bg-topaz-50/40">
                  <td className="py-3 pr-3 font-semibold text-navy-900">{c.category}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-600">{formatNumber(c.sku_count)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-600">{formatNumber(c.invoices)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-700">{formatNumber(c.quantity, c.quantity % 1 ? 1 : 0)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right font-bold text-navy-900">{formatNGN(c.revenue)}</td>
                  <td className="tabular-nums py-3 text-right font-medium text-topaz-700">{c.contribution_pct.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Top 20 Products Table */}
      <ChartCard
        title="Top 20 Products"
        subtitle="Switch between highest revenue and highest unit volume"
        loading={loading}
        empty={!tableRows.length}
        action={
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab("revenue")}
              className={`rounded-md px-3 py-1 transition ${tab === "revenue" ? "bg-navy-800 text-white" : "text-slate-600"}`}
            >
              By Revenue
            </button>
            <button
              type="button"
              onClick={() => setTab("quantity")}
              className={`rounded-md px-3 py-1 transition ${tab === "quantity" ? "bg-navy-800 text-white" : "text-slate-600"}`}
            >
              By Units
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">#</th>
                <th className="py-3 pr-3">Product</th>
                <th className="py-3 pr-3">Category</th>
                <th className="py-3 pr-3 text-right">Qty</th>
                <th className="py-3 pr-3 text-right">Avg Rate</th>
                <th className="py-3 pr-3 text-right">Invoices</th>
                <th className="py-3 pr-3 text-right">Revenue</th>
                <th className="py-3 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableRows.map((p, idx) => (
                <tr key={p.product} className="hover:bg-topaz-50/40">
                  <td className="tabular-nums py-3 pr-3 text-xs font-semibold text-slate-500">{idx + 1}</td>
                  <td className="py-3 pr-3 font-medium text-navy-900">{p.product}</td>
                  <td className="py-3 pr-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {p.category}
                    </span>
                  </td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-700">{formatNumber(p.quantity, p.quantity % 1 ? 1 : 0)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-600">{formatNGN(p.avg_rate)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-600">{formatNumber(p.invoices)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right font-bold text-navy-900">{formatNGN(p.revenue)}</td>
                  <td className="tabular-nums py-3 text-right text-xs font-semibold text-topaz-700">{p.contribution_pct.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
};
