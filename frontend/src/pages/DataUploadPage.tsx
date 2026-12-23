import React, { useEffect, useState } from "react";
import { UploadCloud, CheckCircle2, AlertTriangle, XCircle, History, FileCheck2 } from "lucide-react";
import { apiFetch } from "../lib/api";
import { formatDate, formatNGN, formatNumber } from "../lib/format";
import { useFilters } from "../context/FilterContext";
import { ChartCard } from "../components/ChartCard";

interface PreviewResponse {
  filename: string;
  is_sample: boolean;
  detected_headers: string[];
  total_scanned: number;
  valid_count: number;
  duplicate_count: number;
  error_count: number;
  warning_count: number;
  errors: Array<{ row_number: number; errors: string[]; customer: string; item: string }>;
  duplicates: Array<{ row_number: number; sale_date: string; invoice_number: string; customer: string; item: string; total: number }>;
  warnings: Array<{ row_number: number; invoice_number: string; customer: string; item: string; flags: string[] }>;
  rows: Array<Record<string, unknown>>;
}

interface BatchItem {
  id: number;
  filename: string;
  source_type: string;
  is_sample: boolean;
  total_rows: number;
  inserted_rows: number;
  skipped_duplicates: number;
  error_rows: number;
  warning_rows: number;
  uploaded_by: string;
  created_at: string;
}

interface DataQualitySummary {
  total_records: number;
  flagged_records: number;
  flag_counts: Record<string, number>;
  raw_status_distribution: Record<string, number>;
  raw_category_distribution: Record<string, number>;
  future_date_rows: Array<{ id: number; date: string; branch: string; invoice: string; item: string; total: number }>;
  blank_invoice_rows: Array<{ id: number; date: string; branch: string; customer: string; total: number }>;
  blank_item_rows: Array<{ id: number; date: string; branch: string; invoice: string; total: number }>;
  discount_rows: Array<{ id: number; date: string; branch: string; invoice: string; total: number }>;
}

export const DataUploadPage: React.FC = () => {
  const { bumpDataVersion, refreshOptions } = useFilters();
  const [file, setFile] = useState<File | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [uploading, setUploading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [dq, setDq] = useState<DataQualitySummary | null>(null);

  const loadMeta = async () => {
    try {
      const [b, q] = await Promise.all([
        apiFetch<BatchItem[]>("/api/uploads/batches"),
        apiFetch<DataQualitySummary>("/api/data-quality"),
      ]);
      setBatches(b);
      setDq(q);
    } catch {
      // ignore initial meta error
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setError("");
    setMessage("");
    setUploading(true);
    setPreview(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("is_sample", String(isSample));
      const res = await apiFetch<PreviewResponse>("/api/uploads/preview", {
        method: "POST",
        body: fd,
      });
      setPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Validation failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleCommit = async () => {
    if (!preview || !preview.rows.length) return;
    setCommitting(true);
    setError("");
    try {
      const res = await apiFetch<{ inserted_rows: number; skipped_duplicates: number; filename: string }>(
        "/api/uploads/commit",
        {
          method: "POST",
          body: JSON.stringify({
            filename: preview.filename,
            is_sample: preview.is_sample,
            rows: preview.rows,
          }),
        }
      );
      setMessage(`Imported ${res.inserted_rows} new row(s) from ${res.filename}. Skipped ${res.skipped_duplicates} duplicate(s).`);
      setPreview(null);
      setFile(null);
      bumpDataVersion();
      await refreshOptions();
      await loadMeta();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import commit failed.");
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="fo-card p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-topaz-50 text-topaz-600">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-navy-900">Upload Daily Sales Report (CSV / Excel)</h3>
            <p className="text-xs text-slate-500">
              Automatically maps headers, checks missing values, detects duplicate rows and preserves historical records.
            </p>
          </div>
        </div>

        <form onSubmit={handlePreview} className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <input
              type="file"
              accept=".csv,.xlsx,.xlsm"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full max-w-md cursor-pointer rounded-lg border border-dashed border-topaz-300 bg-topaz-50/30 p-3 text-xs text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-navy-800 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-navy-700"
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isSample}
                onChange={(e) => setIsSample(e.target.checked)}
                className="accent-amber-500"
              />
              Mark as SAMPLE / Test Data (isolated from live business KPIs)
            </label>
            <button type="submit" disabled={!file || uploading} className="fo-btn-navy">
              <FileCheck2 className="h-4 w-4" />
              {uploading ? "Validating..." : "Validate & Preview"}
            </button>
          </div>
        </form>

        {error && <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">{error}</div>}
        {message && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            {message}
          </div>
        )}

        {/* Preview Summary */}
        {preview && (
          <div className="mt-6 space-y-4 border-t border-slate-200 pt-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-emerald-50 p-3">
                <div className="text-[11px] font-semibold text-emerald-700">Valid New Rows</div>
                <div className="tabular-nums text-2xl font-extrabold text-emerald-800">{formatNumber(preview.valid_count)}</div>
              </div>
              <div className="rounded-lg bg-slate-100 p-3">
                <div className="text-[11px] font-semibold text-slate-600">Duplicates Skipped</div>
                <div className="tabular-nums text-2xl font-extrabold text-slate-800">{formatNumber(preview.duplicate_count)}</div>
              </div>
              <div className="rounded-lg bg-amber-50 p-3">
                <div className="text-[11px] font-semibold text-amber-700">Warnings Flagged</div>
                <div className="tabular-nums text-2xl font-extrabold text-amber-800">{formatNumber(preview.warning_count)}</div>
              </div>
              <div className="rounded-lg bg-rose-50 p-3">
                <div className="text-[11px] font-semibold text-rose-700">Blocking Errors</div>
                <div className="tabular-nums text-2xl font-extrabold text-rose-800">{formatNumber(preview.error_count)}</div>
              </div>
            </div>

            {preview.errors.length > 0 && (
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 text-xs">
                <div className="mb-1.5 flex items-center gap-1.5 font-bold text-rose-800">
                  <XCircle className="h-4 w-4" /> Sample Error Rows (will NOT be imported)
                </div>
                <ul className="space-y-1 text-rose-700">
                  {preview.errors.slice(0, 8).map((er) => (
                    <li key={er.row_number}>Row {er.row_number}: {er.errors.join("; ")}</li>
                  ))}
                </ul>
              </div>
            )}

            {preview.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs">
                <div className="mb-1.5 flex items-center gap-1.5 font-bold text-amber-800">
                  <AlertTriangle className="h-4 w-4" /> Flagged Rows (imported with audit flags preserved)
                </div>
                <ul className="space-y-1 text-amber-800">
                  {preview.warnings.slice(0, 6).map((w) => (
                    <li key={w.row_number}>Row {w.row_number} ({w.customer}): {w.flags.join(", ")}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button type="button" onClick={() => setPreview(null)} className="fo-btn-outline">
                Cancel
              </button>
              <button
                type="button"
                disabled={committing || preview.valid_count === 0}
                onClick={handleCommit}
                className="fo-btn-primary"
              >
                {committing ? "Importing..." : `Import ${formatNumber(preview.valid_count)} Valid Row(s)`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Dataset Data Quality Audit */}
      {dq && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <ChartCard
            title="Live Dataset Quality Audit"
            subtitle={`${formatNumber(dq.flagged_records)} of ${formatNumber(dq.total_records)} live rows carry audit flags (zero revenue dropped)`}
          >
            <div className="space-y-2 text-xs">
              {Object.entries(dq.flag_counts).map(([flag, count]) => (
                <div key={flag} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span className="font-mono text-slate-700">{flag}</span>
                  <span className="tabular-nums rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                    {formatNumber(count)}
                  </span>
                </div>
              ))}
              {dq.future_date_rows.length > 0 && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div className="font-bold text-amber-900">Future Date Entries to Verify</div>
                  {dq.future_date_rows.map((r) => (
                    <div key={r.id} className="mt-1 flex justify-between text-amber-800">
                      <span>{r.date} • Inv {r.invoice} • {r.item}</span>
                      <span className="tabular-nums font-semibold">{formatNGN(r.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ChartCard>

          <ChartCard title="Raw Status & Category Values" subtitle="Original spreadsheet labels preserved alongside normalized values">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Raw Status Column</h4>
                <div className="space-y-1.5 text-xs">
                  {Object.entries(dq.raw_status_distribution).map(([k, v]) => (
                    <div key={k} className="flex justify-between rounded bg-slate-50 px-2.5 py-1.5">
                      <span className="text-slate-700">{k}</span>
                      <span className="tabular-nums font-bold text-navy-900">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Raw Category Column</h4>
                <div className="space-y-1.5 text-xs">
                  {Object.entries(dq.raw_category_distribution).map(([k, v]) => (
                    <div key={k} className="flex justify-between rounded bg-slate-50 px-2.5 py-1.5">
                      <span className="text-slate-700">{k}</span>
                      <span className="tabular-nums font-bold text-navy-900">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </ChartCard>
        </div>
      )}

      {/* Batch History */}
      <ChartCard
        title="Import History"
        subtitle="Audit trail of every CSV/Excel upload and seed batch"
        empty={!batches.length}
        action={<History className="h-4 w-4 text-slate-400" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Batch</th>
                <th className="py-2.5 pr-3">Filename</th>
                <th className="py-2.5 pr-3">Dataset</th>
                <th className="py-2.5 pr-3 text-right">Inserted</th>
                <th className="py-2.5 pr-3 text-right">Duplicates</th>
                <th className="py-2.5 pr-3 text-right">Warnings</th>
                <th className="py-2.5 pr-3">Uploaded By</th>
                <th className="py-2.5 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.id} className="hover:bg-topaz-50/40">
                  <td className="tabular-nums py-2.5 pr-3 font-mono text-slate-500">#{b.id}</td>
                  <td className="py-2.5 pr-3 font-semibold text-navy-900">{b.filename}</td>
                  <td className="py-2.5 pr-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${b.is_sample ? "bg-amber-100 text-amber-800" : "bg-topaz-50 text-topaz-700"}`}>
                      {b.is_sample ? "Sample" : "Live"}
                    </span>
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right font-bold text-emerald-700">{b.inserted_rows}</td>
                  <td className="tabular-nums py-2.5 pr-3 text-right text-slate-500">{b.skipped_duplicates}</td>
                  <td className="tabular-nums py-2.5 pr-3 text-right text-amber-700">{b.warning_rows}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{b.uploaded_by}</td>
                  <td className="tabular-nums py-2.5 text-right text-slate-500">{formatDate(b.created_at.slice(0, 10))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
};
