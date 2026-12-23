import React, { useState } from "react";
import { Filter, RotateCcw, ChevronDown, ChevronUp, Database } from "lucide-react";
import { useFilters } from "../context/FilterContext";
import { useAuth } from "../context/AuthContext";

export const GlobalFilters: React.FC = () => {
  const { filters, options, setFilter, resetFilters, activeFilterCount } = useFilters();
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="fo-card mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-800">
            <Filter className="h-3.5 w-3.5 text-topaz-500" />
            Filters
            {activeFilterCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-topaz-500 px-1.5 text-[11px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </div>

          <div className="mx-1 hidden h-4 w-px bg-slate-200 sm:block" />

          {/* Quick Year selector */}
          <select
            className="fo-input py-1.5 text-xs font-medium"
            value={filters.year}
            onChange={(e) => setFilter("year", e.target.value)}
            aria-label="Filter by Year"
          >
            <option value="">All Years</option>
            {(options?.years || []).map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          {/* Branch selector */}
          <select
            className="fo-input py-1.5 text-xs font-medium"
            value={user?.branch_scope || filters.branch}
            disabled={Boolean(user?.branch_scope)}
            onChange={(e) => setFilter("branch", e.target.value)}
            aria-label="Filter by Branch"
          >
            <option value="">All Branches</option>
            {(options?.branches || []).map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {/* Salesperson selector */}
          <select
            className="fo-input py-1.5 text-xs font-medium"
            value={filters.sales_person}
            onChange={(e) => setFilter("sales_person", e.target.value)}
            aria-label="Filter by Salesperson"
          >
            <option value="">All Salespersons</option>
            {(options?.salespersons || []).map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setExpanded((s) => !s)}
            className="fo-btn-outline px-2.5 py-1.5 text-xs"
          >
            {expanded ? "Less" : "More filters"}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        {/* Live vs Sample Dataset Switcher */}
        <div className="flex items-center gap-2">
          <Database className="h-3.5 w-3.5 text-slate-400" />
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            {(
              [
                ["live", `Live (${options?.real_record_count ?? 0})`],
                ["sample", `Sample (${options?.sample_record_count ?? 0})`],
                ["all", "Combined"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilter("data_mode", mode)}
                className={`rounded-md px-2.5 py-1 transition ${
                  filters.data_mode === mode
                    ? mode === "sample"
                      ? "bg-amber-500 text-white shadow-sm"
                      : "bg-navy-800 text-white shadow-sm"
                    : "text-slate-600 hover:text-navy-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Date From
            </label>
            <input
              type="date"
              className="fo-input w-full py-1.5 text-xs"
              value={filters.date_from}
              onChange={(e) => setFilter("date_from", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Date To
            </label>
            <input
              type="date"
              className="fo-input w-full py-1.5 text-xs"
              value={filters.date_to}
              onChange={(e) => setFilter("date_to", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Product Category
            </label>
            <select
              className="fo-input w-full py-1.5 text-xs"
              value={filters.product_category}
              onChange={(e) => setFilter("product_category", e.target.value)}
            >
              <option value="">All Categories</option>
              {(options?.product_categories || []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Product / Item
            </label>
            <select
              className="fo-input w-full py-1.5 text-xs"
              value={filters.product}
              onChange={(e) => setFilter("product", e.target.value)}
            >
              <option value="">All Products</option>
              {(options?.products || []).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Customer Category
            </label>
            <select
              className="fo-input w-full py-1.5 text-xs"
              value={filters.customer_category}
              onChange={(e) => setFilter("customer_category", e.target.value)}
            >
              <option value="">All Segments</option>
              {(options?.customer_categories || []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Customer Status
            </label>
            <select
              className="fo-input w-full py-1.5 text-xs"
              value={filters.customer_status}
              onChange={(e) => setFilter("customer_status", e.target.value)}
            >
              <option value="">All Statuses</option>
              {(options?.customer_statuses || []).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {filters.data_mode !== "live" && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-800">
          {filters.data_mode === "sample"
            ? "Viewing isolated SAMPLE demo records for development/testing — not actual FirstOption business figures."
            : "Combined view includes both LIVE business records and SAMPLE demo records."}
        </div>
      )}
    </div>
  );
};
