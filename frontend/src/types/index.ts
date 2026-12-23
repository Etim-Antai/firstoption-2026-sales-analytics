export type UserRole = "admin" | "manager" | "analyst" | "viewer";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  branch_scope: string | null;
  is_active: boolean;
  created_at: string;
}

export interface GlobalFilterState {
  date_from: string;
  date_to: string;
  year: string;
  branch: string;
  sales_person: string;
  product: string;
  product_category: string;
  customer_category: string;
  customer_status: string;
  data_mode: "live" | "sample" | "all";
}

export interface FilterOptions {
  years: number[];
  branches: string[];
  salespersons: string[];
  products: string[];
  product_categories: string[];
  customer_categories: string[];
  customer_statuses: string[];
  min_date: string | null;
  max_date: string | null;
  real_record_count: number;
  sample_record_count: number;
}

export interface OverviewResponse {
  kpis: {
    total_revenue: number;
    total_invoices: number;
    named_invoices: number;
    blank_invoice_rows: number;
    total_records: number;
    total_units: number;
    unique_customers: number;
    avg_transaction_value: number;
    latest_mom_growth_pct: number | null;
    latest_mom_label: string | null;
    yoy_growth_pct: number | null;
    yoy_focus_year: number | null;
    yoy_prior_year: number | null;
    yoy_note: string | null;
    discount_lines: number;
    discount_amount: number;
    flagged_records: number;
  };
  monthly_trend: Array<{
    year: number;
    month: number;
    period: string;
    label: string;
    revenue: number;
    units: number;
    invoices: number;
    customers: number;
    mom_growth_pct: number | null;
  }>;
  yoy_comparison: Array<{
    month: number;
    label: string;
    current_year: number;
    current_revenue: number;
    prior_year: number | null;
    prior_revenue: number | null;
    yoy_growth_pct: number | null;
  }>;
  branch_mix: Array<{ branch: string; revenue: number; share_pct: number }>;
  category_mix: Array<{ category: string; revenue: number; share_pct: number }>;
  status_mix: Array<{ status: string; revenue: number; share_pct: number }>;
}

export interface BranchPerformanceResponse {
  total_revenue: number;
  branches: Array<{
    rank: number;
    branch: string;
    revenue: number;
    contribution_pct: number;
    invoices: number;
    units: number;
    customers: number;
    new_customers: number;
    avg_transaction_value: number;
    salespersons: string[];
    records: number;
  }>;
  monthly_comparison: Array<Record<string, string | number>>;
}

export interface SalespersonResponse {
  total_revenue: number;
  salespersons: Array<{
    rank: number;
    sales_person: string;
    branches: string[];
    revenue: number;
    contribution_pct: number;
    invoices: number;
    units: number;
    customers: number;
    new_customers: number;
    returning_customers: number;
    avg_transaction_value: number;
    target_revenue: number | null;
    target_achievement_pct: number | null;
    records: number;
  }>;
  monthly_trend: Array<Record<string, string | number>>;
}

export interface ProductResponse {
  total_revenue: number;
  total_products: number;
  categories: Array<{
    category: string;
    revenue: number;
    contribution_pct: number;
    quantity: number;
    invoices: number;
    sku_count: number;
  }>;
  top_by_revenue: ProductItem[];
  top_by_quantity: ProductItem[];
  all_products: ProductItem[];
}

export interface ProductItem {
  product: string;
  category: string;
  revenue: number;
  contribution_pct: number;
  quantity: number;
  invoices: number;
  customers: number;
  avg_rate: number;
  is_discount: boolean;
}

export interface CustomerResponse {
  total_revenue: number;
  unique_customers: number;
  repeat_buyers: number;
  repeat_rate_pct: number;
  status_breakdown: Array<{
    status: string;
    revenue: number;
    share_pct: number;
    customers: number;
    invoices: number;
  }>;
  category_breakdown: Array<{
    category: string;
    revenue: number;
    share_pct: number;
    customers: number;
    invoices: number;
    units: number;
    avg_order_value: number;
  }>;
  top_customers: Array<{
    customer: string;
    branches: string[];
    categories: string[];
    statuses: string[];
    revenue: number;
    share_pct: number;
    invoices: number;
    units: number;
    avg_order_value: number;
    first_purchase: string;
    last_purchase: string;
  }>;
  monthly_status_trend: Array<{
    period: string;
    label: string;
    New: number;
    Returning: number;
    Unclassified: number;
  }>;
}

export interface TransactionRecord {
  id: number;
  year: number;
  month: number;
  sale_date: string;
  sales_person: string;
  branch: string;
  customer: string;
  raw_status: string;
  customer_status: string;
  raw_category: string;
  customer_category: string;
  invoice_number: string;
  item: string;
  item_display: string;
  product_category: string;
  quantity: number;
  rate: number;
  total: number;
  is_discount: boolean;
  is_sample: boolean;
  data_flags: string[];
}

export interface TransactionsResponse {
  page: number;
  page_size: number;
  total_count: number;
  total_pages: number;
  items: TransactionRecord[];
}

export interface TargetMonitoringResponse {
  year: number;
  month: number | null;
  has_targets: boolean;
  summary: {
    total_target: number;
    total_actual: number;
    period_total_sales: number;
    overall_achievement_pct: number | null;
    achieved_count: number;
    on_track_count: number;
    below_target_count: number;
  };
  items: Array<{
    id: number;
    year: number;
    month: number;
    month_label: string;
    scope_type: "branch" | "salesperson";
    scope_name: string;
    target_revenue: number;
    actual_revenue: number;
    variance: number;
    achievement_pct: number | null;
    status: string;
    target_invoices: number | null;
    actual_invoices: number;
    target_new_customers: number | null;
    actual_new_customers: number;
    is_sample: boolean;
    notes: string | null;
  }>;
}
