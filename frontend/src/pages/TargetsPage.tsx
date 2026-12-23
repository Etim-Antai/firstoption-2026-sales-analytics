import React, { useEffect, useState, useCallback } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Target, CheckCircle2, TrendingUp, AlertCircle, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "../lib/api";
import { BRAND_COLORS, formatNGN, formatPct } from "../lib/format";
import { useAuth } from "../context/AuthContext";
import { useFilters } from "../context/FilterContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import type { TargetMonitoringResponse } from "../types";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DEFAULT_BRANCHES = ["Lagos", "Port Harcourt", "Abuja", "Ibadan"];
const DEFAULT_SALES = ["Grace", "Dumbari", "Habib", "Matthew"];

export const TargetsPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { options, filters } = useFilters();
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState("");
  const [scopeType, setScopeType] = useState<"" | "branch" | "salesperson">("branch");
  const [data, setData] = useState<TargetMonitoringResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Form state
  const [formScope, setFormScope] = useState<"branch" | "salesperson">("branch");
  const [formName, setFormName] = useState("Lagos");
  const [formMonth, setFormMonth] = useState(12);
  const [formRevenue, setFormRevenue] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const canManage = hasRole("admin", "manager");
  const isSampleMode = filters.data_mode === "sample";

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ year: String(year) });
      if (month) qs.set("month", month);
      if (scopeType) qs.set("scope_type", scopeType);
      if (isSampleMode) qs.set("only_sample", "true");
      else if (filters.data_mode === "all") qs.set("include_sample", "true");
      const res = await apiFetch<TargetMonitoringResponse>(`/api/targets/monitoring?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load targets.");
    } finally {
      setLoading(false);
    }
  }, [year, month, scopeType, isSampleMode, filters.data_mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const scopeNames =
    formScope === "branch"
      ? options?.branches?.length
        ? options.branches
        : DEFAULT_BRANCHES
      : options?.salespersons?.length
      ? options.salespersons
      : DEFAULT_SALES;

  useEffect(() => {
    if (!scopeNames.includes(formName)) setFormName(scopeNames[0] || "");
  }, [formScope]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/targets", {
        method: "POST",
        body: JSON.stringify({
          year,
          month: formMonth,
          scope_type: formScope,
          scope_name: formName,
          target_revenue: Number(formRevenue),
          is_sample: isSampleMode,
          notes: formNotes || null,
        }),
      });
      setFormRevenue("");
      setFormNotes("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save target.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/targets/${id}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete target.");
    }
  };

  const s = data?.summary;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="fo-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select className="fo-input py-1.5 text-xs font-semibold" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select className="fo-input py-1.5 text-xs font-semibold" value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">All Months</option>
            {MONTHS.map((m, idx) => (
              <option key={m} value={String(idx + 1)}>{m}</option>
            ))}
          </select>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
            {(
              [
                ["branch", "Branches"],
                ["salesperson", "Salespersons"],
                ["", "All"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setScopeType(val)}
                className={`rounded-md px-3 py-1 transition ${scopeType === val ? "bg-navy-800 text-white" : "text-slate-600"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="text-xs text-slate-500">
          Mode: <strong className="text-navy-900">{isSampleMode ? "Sample Demo Targets" : "Live Business Targets"}</strong>
        </div>
      </div>

      {error && <div className="fo-card border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Configured Targets"
          value={loading ? "..." : formatNGN(s?.total_target)}
          subtitle={data?.has_targets ? `${data.items.length} target entries` : "No official targets set yet"}
          icon={<Target className="h-5 w-5" />}
          accent="navy"
        />
        <KpiCard
          title="Actual Sales (Matched)"
          value={loading ? "..." : formatNGN(s?.total_actual)}
          subtitle={`Total period sales: ${formatNGN(s?.period_total_sales, true)}`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="topaz"
        />
        <KpiCard
          title="Overall Achievement"
          value={loading ? "..." : s?.overall_achievement_pct !== null && s?.overall_achievement_pct !== undefined ? formatPct(s.overall_achievement_pct) : "N/A"}
          subtitle="Matched actual ÷ configured target"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="teal"
        />
        <KpiCard
          title="Target Status"
          value={loading ? "..." : `${s?.achieved_count ?? 0} Hit / ${s?.below_target_count ?? 0} Behind`}
          subtitle={`${s?.on_track_count ?? 0} on track (80%–99%)`}
          icon={<AlertCircle className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      {/* Add Target Form */}
      {canManage && (
        <div className="fo-card p-5">
          <h3 className="mb-1 text-sm font-bold text-navy-900">Set / Update Monthly Target</h3>
          <p className="mb-4 text-xs text-slate-500">
            FirstOption does not fabricate official targets — enter approved management targets here.
          </p>
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <select
              className="fo-input text-xs"
              value={formScope}
              onChange={(e) => setFormScope(e.target.value as "branch" | "salesperson")}
            >
              <option value="branch">Branch</option>
              <option value="salesperson">Salesperson</option>
            </select>
            <select className="fo-input text-xs" value={formName} onChange={(e) => setFormName(e.target.value)}>
              {scopeNames.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <select className="fo-input text-xs" value={formMonth} onChange={(e) => setFormMonth(Number(e.target.value))}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m} {year}</option>
              ))}
            </select>
            <input
              type="number"
              required
              min="0"
              step="1000"
              placeholder="Target Revenue (₦)"
              value={formRevenue}
              onChange={(e) => setFormRevenue(e.target.value)}
              className="fo-input text-xs"
            />
            <input
              type="text"
              placeholder="Optional note"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              className="fo-input text-xs"
            />
            <button type="submit" disabled={saving} className="fo-btn-primary text-xs">
              <Plus className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Target"}
            </button>
          </form>
        </div>
      )}

      {/* Chart */}
      <ChartCard
        title="Target vs Actual Sales"
        subtitle="Direct comparison of approved targets against recorded revenue"
        loading={loading}
        empty={!data?.has_targets}
        emptyMessage="No official targets have been configured for this year/filter yet. Use the form above to add monthly branch or salesperson targets."
      >
        <div className="h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={(data?.items || []).map((i) => ({
                ...i,
                label: `${i.scope_name} (${i.month_label.split(" ")[0]})`,
              }))}
              margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
            >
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
              <Bar dataKey="target_revenue" name="Target" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar dataKey="actual_revenue" name="Actual" fill={BRAND_COLORS.topaz} radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Targets Table */}
      <ChartCard
        title="Target Achievement Detail"
        subtitle="Variance, percentage attainment and status"
        loading={loading}
        empty={!data?.has_targets}
        emptyMessage="No targets configured for this period."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">Month</th>
                <th className="py-3 pr-3">Type</th>
                <th className="py-3 pr-3">Name</th>
                <th className="py-3 pr-3 text-right">Target</th>
                <th className="py-3 pr-3 text-right">Actual</th>
                <th className="py-3 pr-3 text-right">Variance</th>
                <th className="py-3 pr-3 text-right">Attainment</th>
                <th className="py-3 pr-3">Status</th>
                {canManage && <th className="py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.items || []).map((item) => (
                <tr key={item.id} className="hover:bg-topaz-50/40">
                  <td className="py-3 pr-3 text-xs font-medium text-slate-600">{item.month_label}</td>
                  <td className="py-3 pr-3 text-xs capitalize text-slate-500">{item.scope_type}</td>
                  <td className="py-3 pr-3 font-bold text-navy-900">
                    {item.scope_name}
                    {item.is_sample && (
                      <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        DEMO
                      </span>
                    )}
                  </td>
                  <td className="tabular-nums py-3 pr-3 text-right text-slate-600">{formatNGN(item.target_revenue)}</td>
                  <td className="tabular-nums py-3 pr-3 text-right font-bold text-navy-900">{formatNGN(item.actual_revenue)}</td>
                  <td className={`tabular-nums py-3 pr-3 text-right text-xs font-semibold ${item.variance >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                    {item.variance >= 0 ? "+" : ""}{formatNGN(item.variance)}
                  </td>
                  <td className="tabular-nums py-3 pr-3 text-right font-bold text-topaz-700">
                    {item.achievement_pct !== null ? `${item.achievement_pct.toFixed(1)}%` : "—"}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        item.status === "Achieved"
                          ? "bg-emerald-50 text-emerald-700"
                          : item.status === "On Track"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  {canManage && (
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete target"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
};
