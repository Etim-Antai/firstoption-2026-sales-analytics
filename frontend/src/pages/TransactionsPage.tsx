import React, { useEffect, useState, useCallback } from "react";
import {
  Search,
  Download,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  ArrowUpDown,
  Pencil,
  X,
} from "lucide-react";
import { apiDownload, apiFetch, buildFilterQuery } from "../lib/api";
import { FLAG_LABELS, formatDate, formatNGN, formatNumber } from "../lib/format";
import { useFilters } from "../context/FilterContext";
import { useAuth } from "../context/AuthContext";
import type { TransactionRecord, TransactionsResponse } from "../types";

export const TransactionsPage: React.FC = () => {
  const { filters, version, bumpDataVersion } = useFilters();
  const { hasRole } = useAuth();
  const [data, setData] = useState<TransactionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sortBy, setSortBy] = useState("sale_date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState<"csv" | "xlsx" | null>(null);

  const [editing, setEditing] = useState<TransactionRecord | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editInvoice, setEditInvoice] = useState("");
  const [editItem, setEditItem] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [filters, flaggedOnly]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildFilterQuery(filters, {
        search: debouncedSearch || undefined,
        flagged_only: flaggedOnly ? "true" : undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: 25,
      });
      const res = await apiFetch<TransactionsResponse>(`/api/transactions${qs}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load transactions.");
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearch, flaggedOnly, sortBy, sortDir, page, version]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleSort = (col: string) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  const handleExport = async (fmt: "csv" | "xlsx") => {
    setExporting(fmt);
    try {
      const qs = buildFilterQuery(filters, {
        format: fmt,
        search: debouncedSearch || undefined,
        flagged_only: flaggedOnly ? "true" : undefined,
      });
      await apiDownload(`/api/transactions/export${qs}`, `firstoption_sales.${fmt}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(null);
    }
  };

  const openEdit = (r: TransactionRecord) => {
    setEditing(r);
    setEditDate(r.sale_date);
    setEditInvoice(r.invoice_number);
    setEditItem(r.item);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await apiFetch(`/api/transactions/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          sale_date: editDate,
          invoice_number: editInvoice,
          item: editItem,
        }),
      });
      setEditing(null);
      bumpDataVersion();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  const canEdit = hasRole("admin", "manager");

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="fo-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice, customer, item..."
              className="fo-input w-full pl-9"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-amber-500"
            />
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            Flagged only
          </label>
          <span className="tabular-nums text-xs text-slate-500">
            {formatNumber(data?.total_count || 0)} record(s)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport("csv")}
            className="fo-btn-outline text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting === "csv" ? "Exporting..." : "Export CSV"}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport("xlsx")}
            className="fo-btn-primary text-xs"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {exporting === "xlsx" ? "Exporting..." : "Export Excel"}
          </button>
        </div>
      </div>

      {error && <div className="fo-card border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}

      {/* Table */}
      <div className="fo-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-xs">
            <thead className="bg-navy-900 text-[11px] font-semibold uppercase tracking-wider text-white">
              <tr>
                {[
                  ["sale_date", "Date"],
                  ["invoice_number", "Invoice"],
                  ["branch", "Branch"],
                  ["sales_person", "Rep"],
                  ["customer", "Customer"],
                  ["", "Status / Segment"],
                  ["item_display", "Item"],
                  ["quantity", "Qty"],
                  ["rate", "Rate"],
                  ["total", "Total"],
                ].map(([col, label]) => (
                  <th
                    key={label}
                    className={`px-3.5 py-3 ${["quantity", "rate", "total"].includes(col) ? "text-right" : ""}`}
                  >
                    {col ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className="inline-flex items-center gap-1 hover:text-topaz-200"
                      >
                        {label}
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                ))}
                <th className="px-3.5 py-3">Flags</th>
                {canEdit && <th className="px-3.5 py-3 text-right">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={canEdit ? 12 : 11} className="py-12 text-center text-slate-400">
                    Loading transactions...
                  </td>
                </tr>
              ) : !data?.items.length ? (
                <tr>
                  <td colSpan={canEdit ? 12 : 11} className="py-12 text-center text-slate-400">
                    No sales records match your filters.
                  </td>
                </tr>
              ) : (
                data.items.map((r) => (
                  <tr key={r.id} className="transition hover:bg-topaz-50/40">
                    <td className="tabular-nums whitespace-nowrap px-3.5 py-2.5 text-slate-700">
                      {formatDate(r.sale_date)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-3.5 py-2.5 font-mono text-slate-600">
                      {r.invoice_number || <span className="italic text-amber-600">(blank)</span>}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-navy-900">{r.branch}</td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-600">{r.sales_person}</td>
                    <td className="max-w-[180px] truncate px-3.5 py-2.5 font-medium text-slate-800" title={r.customer}>
                      {r.customer}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          r.customer_status === "New"
                            ? "bg-topaz-50 text-topaz-700"
                            : r.customer_status === "Returning"
                            ? "bg-navy-50 text-navy-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                        title={`Raw value: ${r.raw_status || "(blank)"}`}
                      >
                        {r.customer_status}
                      </span>
                      <span className="ml-1 text-[10px] text-slate-500">{r.customer_category}</span>
                    </td>
                    <td className="max-w-[240px] truncate px-3.5 py-2.5 text-slate-800" title={`${r.item_display} [${r.product_category}]`}>
                      {r.item_display}
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right text-slate-700">
                      {formatNumber(r.quantity, r.quantity % 1 ? 2 : 0)}
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right text-slate-600">{formatNGN(r.rate)}</td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right font-bold text-navy-900">{formatNGN(r.total)}</td>
                    <td className="px-3.5 py-2.5">
                      {r.data_flags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {r.data_flags.slice(0, 2).map((fl) => (
                            <span
                              key={fl}
                              title={FLAG_LABELS[fl] || fl}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                fl === "future_date_anomaly" || fl === "missing_invoice_number" || fl === "missing_item_name"
                                  ? "bg-amber-100 text-amber-800"
                                  : fl === "sample_demo_record"
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {fl.replace(/_/g, " ")}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    {canEdit && (
                      <td className="px-3.5 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(r)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-800"
                          title="Correct record"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs">
          <div className="tabular-nums text-slate-500">
            Page <strong className="text-navy-900">{data?.page || 1}</strong> of{" "}
            <strong className="text-navy-900">{data?.total_pages || 1}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={(data?.page || 1) <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="fo-btn-outline px-2.5 py-1.5 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={(data?.page || 1) >= (data?.total_pages || 1)}
              onClick={() => setPage((p) => p + 1)}
              className="fo-btn-outline px-2.5 py-1.5 text-xs"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4 backdrop-blur-sm">
          <div className="fo-card w-full max-w-md p-6 shadow-elevated">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-900">Review & Correct Transaction</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Customer: <strong>{editing.customer}</strong> &bull; Branch: <strong>{editing.branch}</strong> &bull; Total:{" "}
              <strong>{formatNGN(editing.total)}</strong>
            </p>
            <form onSubmit={saveEdit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Sale Date</label>
                <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} className="fo-input w-full" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Invoice Number</label>
                <input type="text" value={editInvoice} onChange={(e) => setEditInvoice(e.target.value)} className="fo-input w-full" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Item Description</label>
                <input type="text" value={editItem} onChange={(e) => setEditItem(e.target.value)} className="fo-input w-full" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="fo-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="fo-btn-primary">
                  {saving ? "Saving..." : "Save Correction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
