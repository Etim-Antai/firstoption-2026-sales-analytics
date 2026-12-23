export const formatNGN = (value: number | null | undefined, compact = false): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (compact) {
    const abs = Math.abs(value);
    const sign = value < 0 ? "-" : "";
    if (abs >= 1_000_000_000) return `${sign}₦${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}₦${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}₦${(abs / 1_000).toFixed(1)}K`;
    return `${sign}₦${abs.toFixed(0)}`;
  }
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(value)
    .replace("NGN", "₦");
};

export const formatNumber = (value: number | null | undefined, decimals = 0): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

export const formatPct = (value: number | null | undefined, showSign = false): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "N/A";
  const sign = showSign && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
};

export const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

export const BRAND_COLORS = {
  navy: "#24135A",
  navyDark: "#180C3D",
  topaz: "#027DC3",
  topazLight: "#299DE0",
  sky: "#63BBEB",
  indigo: "#4F46E5",
  teal: "#0D9488",
  amber: "#D97706",
  rose: "#E11D48",
  slate: "#64748B",
};

export const CHART_PALETTE = [
  "#027DC3",
  "#24135A",
  "#299DE0",
  "#0D9488",
  "#4F46E5",
  "#D97706",
  "#63BBEB",
  "#64748B",
  "#E11D48",
  "#059669",
];

export const FLAG_LABELS: Record<string, string> = {
  future_date_anomaly: "Future date (verify year)",
  missing_invoice_number: "Missing invoice number",
  missing_item_name: "Missing item description",
  discount_line: "Discount entry",
  non_standard_status: "Non-standard customer status",
  status_mapped_from_partner: "Raw status: Partner → Returning",
  status_mapped_from_staff: "Raw status: Staff → Returning",
  status_typo_normalized: "Status typo normalized",
  missing_status: "Missing status",
  missing_category: "Missing category",
  qty_rate_total_mismatch: "Qty × Rate ≠ Total",
  total_computed_from_qty_rate: "Total auto-calculated",
  sample_demo_record: "Sample demo record",
};
