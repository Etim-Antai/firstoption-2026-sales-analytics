from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import date
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Query, Session

from .models import MonthlyTarget, SaleRecord


MONTH_NAMES = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


@dataclass
class SalesFilters:
    date_from: date | None = None
    date_to: date | None = None
    year: int | None = None
    branch: str | None = None
    sales_person: str | None = None
    product: str | None = None
    product_category: str | None = None
    customer_category: str | None = None
    customer_status: str | None = None
    include_sample: bool = False  # False = strictly real business records
    only_sample: bool = False
    search: str | None = None


def apply_filters(query: Query, f: SalesFilters, user_branch_scope: str | None = None) -> Query:
    if f.only_sample:
        query = query.filter(SaleRecord.is_sample.is_(True))
    elif not f.include_sample:
        query = query.filter(SaleRecord.is_sample.is_(False))

    effective_branch = user_branch_scope or f.branch
    if effective_branch:
        query = query.filter(SaleRecord.branch == effective_branch)
    if f.date_from:
        query = query.filter(SaleRecord.sale_date >= f.date_from)
    if f.date_to:
        query = query.filter(SaleRecord.sale_date <= f.date_to)
    if f.year:
        query = query.filter(SaleRecord.year == f.year)
    if f.sales_person:
        query = query.filter(SaleRecord.sales_person == f.sales_person)
    if f.product:
        query = query.filter(SaleRecord.item_display == f.product)
    if f.product_category:
        query = query.filter(SaleRecord.product_category == f.product_category)
    if f.customer_category:
        query = query.filter(SaleRecord.customer_category == f.customer_category)
    if f.customer_status:
        query = query.filter(SaleRecord.customer_status == f.customer_status)
    if f.search:
        term = f"%{f.search.strip()}%"
        query = query.filter(
            SaleRecord.customer.ilike(term)
            | SaleRecord.invoice_number.ilike(term)
            | SaleRecord.item_display.ilike(term)
            | SaleRecord.sales_person.ilike(term)
            | SaleRecord.branch.ilike(term)
        )
    return query


def _invoice_key(r: SaleRecord) -> str:
    inv = (r.invoice_number or "").strip()
    if inv:
        return f"INV:{r.branch}:{inv}"
    # Blank invoice number: treat each row as its own un-numbered receipt so we never merge unrelated customers
    return f"ROW:{r.id}"


def _pct_change(current: float, previous: float) -> float | None:
    if previous == 0:
        return None
    return round(((current - previous) / abs(previous)) * 100.0, 2)


def get_filter_options(db: Session, include_sample: bool = False, only_sample: bool = False, user_branch_scope: str | None = None) -> dict[str, Any]:
    q = apply_filters(db.query(SaleRecord), SalesFilters(include_sample=include_sample, only_sample=only_sample), user_branch_scope)
    rows = q.with_entities(
        SaleRecord.year,
        SaleRecord.branch,
        SaleRecord.sales_person,
        SaleRecord.item_display,
        SaleRecord.product_category,
        SaleRecord.customer_category,
        SaleRecord.customer_status,
        SaleRecord.sale_date,
    ).all()

    years = sorted({r[0] for r in rows})
    branches = sorted({r[1] for r in rows})
    salespersons = sorted({r[2] for r in rows})
    products = sorted({r[3] for r in rows})
    product_categories = sorted({r[4] for r in rows})
    customer_categories = sorted({r[5] for r in rows})
    customer_statuses = sorted({r[6] for r in rows})
    dates = [r[7] for r in rows if r[7] is not None]

    sample_count = db.query(func.count(SaleRecord.id)).filter(SaleRecord.is_sample.is_(True)).scalar() or 0
    real_count = db.query(func.count(SaleRecord.id)).filter(SaleRecord.is_sample.is_(False)).scalar() or 0

    return {
        "years": years,
        "branches": branches,
        "salespersons": salespersons,
        "products": products,
        "product_categories": product_categories,
        "customer_categories": customer_categories,
        "customer_statuses": customer_statuses,
        "min_date": min(dates).isoformat() if dates else None,
        "max_date": max(dates).isoformat() if dates else None,
        "real_record_count": real_count,
        "sample_record_count": sample_count,
    }


def _fetch_records(db: Session, f: SalesFilters, user_branch_scope: str | None = None) -> list[SaleRecord]:
    return apply_filters(db.query(SaleRecord), f, user_branch_scope).all()


def get_overview(db: Session, f: SalesFilters, user_branch_scope: str | None = None) -> dict[str, Any]:
    rows = _fetch_records(db, f, user_branch_scope)

    total_revenue = sum(float(r.total) for r in rows)
    total_units = sum(float(r.quantity) for r in rows if not r.is_discount)
    discount_amount = sum(float(r.total) for r in rows if r.is_discount)
    discount_lines = sum(1 for r in rows if r.is_discount)
    invoice_keys = {_invoice_key(r) for r in rows}
    named_invoices = {r.invoice_number for r in rows if r.invoice_number.strip()}
    blank_invoice_rows = sum(1 for r in rows if not r.invoice_number.strip())
    customers = {r.customer_key for r in rows}

    total_invoices = len(invoice_keys)
    avg_tx_value = (total_revenue / total_invoices) if total_invoices else 0.0

    # Monthly trend sorted chronologically
    monthly_map: dict[tuple[int, int], dict[str, Any]] = {}
    for r in rows:
        k = (r.year, r.month)
        if k not in monthly_map:
            monthly_map[k] = {
                "year": r.year,
                "month": r.month,
                "period": f"{r.year}-{r.month:02d}",
                "label": f"{MONTH_NAMES[r.month]} {r.year}",
                "revenue": 0.0,
                "units": 0.0,
                "invoices": set(),
                "customers": set(),
            }
        m = monthly_map[k]
        m["revenue"] += float(r.total)
        if not r.is_discount:
            m["units"] += float(r.quantity)
        m["invoices"].add(_invoice_key(r))
        m["customers"].add(r.customer_key)

    monthly_trend = []
    prev_rev: float | None = None
    for k in sorted(monthly_map.keys()):
        m = monthly_map[k]
        rev = round(m["revenue"], 2)
        mom = _pct_change(rev, prev_rev) if prev_rev is not None else None
        monthly_trend.append({
            "year": m["year"],
            "month": m["month"],
            "period": m["period"],
            "label": m["label"],
            "revenue": rev,
            "units": round(m["units"], 2),
            "invoices": len(m["invoices"]),
            "customers": len(m["customers"]),
            "mom_growth_pct": mom,
        })
        prev_rev = rev

    # Year-on-Year monthly comparison (if >=2 years exist in filtered data OR comparing against prior year in DB)
    yoy_filter = SalesFilters(
        branch=f.branch,
        sales_person=f.sales_person,
        product=f.product,
        product_category=f.product_category,
        customer_category=f.customer_category,
        customer_status=f.customer_status,
        include_sample=f.include_sample,
        only_sample=f.only_sample,
    )
    all_scope_rows = _fetch_records(db, yoy_filter, user_branch_scope)
    year_totals: dict[int, float] = defaultdict(float)
    year_month_totals: dict[tuple[int, int], float] = defaultdict(float)
    year_branches: dict[int, set[str]] = defaultdict(set)
    for r in all_scope_rows:
        year_totals[r.year] += float(r.total)
        year_month_totals[(r.year, r.month)] += float(r.total)
        year_branches[r.year].add(r.branch)

    available_years = sorted(year_totals.keys())
    focus_year = f.year if f.year else (max((y for y in available_years if y <= date.today().year), default=max(available_years)) if available_years else None)
    prior_year = (focus_year - 1) if (focus_year and (focus_year - 1) in year_totals) else None

    yoy_comparison = []
    if focus_year:
        for m in range(1, 13):
            cur = round(year_month_totals.get((focus_year, m), 0.0), 2)
            prev = round(year_month_totals.get((prior_year, m), 0.0), 2) if prior_year else None
            yoy_comparison.append({
                "month": m,
                "label": MONTH_NAMES[m],
                "current_year": focus_year,
                "current_revenue": cur,
                "prior_year": prior_year,
                "prior_revenue": prev,
                "yoy_growth_pct": _pct_change(cur, prev) if (prev is not None) else None,
            })

    yoy_growth_pct = None
    yoy_note = None
    if focus_year and prior_year:
        yoy_growth_pct = _pct_change(year_totals[focus_year], year_totals[prior_year])
        if sorted(year_branches[focus_year]) != sorted(year_branches[prior_year]):
            yoy_note = (
                f"{prior_year} covers {', '.join(sorted(year_branches[prior_year]))}; "
                f"{focus_year} covers {', '.join(sorted(year_branches[focus_year]))}."
            )

    # Latest complete MoM (last two months present in filtered trend)
    latest_mom_pct = None
    latest_mom_label = None
    if len(monthly_trend) >= 2:
        # Avoid comparing a future anomaly month like 2027-12 as "latest" when earlier months exist
        non_future = [t for t in monthly_trend if t["year"] <= date.today().year]
        series = non_future if len(non_future) >= 2 else monthly_trend
        latest_mom_pct = series[-1]["mom_growth_pct"]
        latest_mom_label = f"{series[-1]['label']} vs {series[-2]['label']}"

    # Branch summary snapshot for overview
    br_totals: dict[str, float] = defaultdict(float)
    cat_totals: dict[str, float] = defaultdict(float)
    status_totals: dict[str, float] = defaultdict(float)
    flagged_count = 0
    for r in rows:
        br_totals[r.branch] += float(r.total)
        cat_totals[r.customer_category] += float(r.total)
        status_totals[r.customer_status] += float(r.total)
        if r.data_flags:
            flagged_count += 1

    branch_mix = [
        {
            "branch": b,
            "revenue": round(v, 2),
            "share_pct": round((v / total_revenue) * 100, 2) if total_revenue else 0.0,
        }
        for b, v in sorted(br_totals.items(), key=lambda x: -x[1])
    ]
    category_mix = [
        {
            "category": c,
            "revenue": round(v, 2),
            "share_pct": round((v / total_revenue) * 100, 2) if total_revenue else 0.0,
        }
        for c, v in sorted(cat_totals.items(), key=lambda x: -x[1])
    ]
    status_mix = [
        {
            "status": s,
            "revenue": round(v, 2),
            "share_pct": round((v / total_revenue) * 100, 2) if total_revenue else 0.0,
        }
        for s, v in sorted(status_totals.items(), key=lambda x: -x[1])
    ]

    return {
        "kpis": {
            "total_revenue": round(total_revenue, 2),
            "total_invoices": total_invoices,
            "named_invoices": len(named_invoices),
            "blank_invoice_rows": blank_invoice_rows,
            "total_records": len(rows),
            "total_units": round(total_units, 2),
            "unique_customers": len(customers),
            "avg_transaction_value": round(avg_tx_value, 2),
            "latest_mom_growth_pct": latest_mom_pct,
            "latest_mom_label": latest_mom_label,
            "yoy_growth_pct": yoy_growth_pct,
            "yoy_focus_year": focus_year,
            "yoy_prior_year": prior_year,
            "yoy_note": yoy_note,
            "discount_lines": discount_lines,
            "discount_amount": round(discount_amount, 2),
            "flagged_records": flagged_count,
        },
        "monthly_trend": monthly_trend,
        "yoy_comparison": yoy_comparison,
        "branch_mix": branch_mix,
        "category_mix": category_mix,
        "status_mix": status_mix,
    }


def get_branch_performance(db: Session, f: SalesFilters, user_branch_scope: str | None = None) -> dict[str, Any]:
    rows = _fetch_records(db, f, user_branch_scope)
    total_revenue = sum(float(r.total) for r in rows)

    by_branch: dict[str, dict[str, Any]] = {}
    monthly_by_branch: dict[str, dict[str, float]] = defaultdict(dict)
    all_periods: set[str] = set()

    for r in rows:
        b = r.branch
        if b not in by_branch:
            by_branch[b] = {
                "branch": b,
                "revenue": 0.0,
                "units": 0.0,
                "invoices": set(),
                "customers": set(),
                "new_customers": set(),
                "salespersons": set(),
                "records": 0,
            }
        entry = by_branch[b]
        entry["revenue"] += float(r.total)
        if not r.is_discount:
            entry["units"] += float(r.quantity)
        entry["invoices"].add(_invoice_key(r))
        entry["customers"].add(r.customer_key)
        if r.customer_status == "New":
            entry["new_customers"].add(r.customer_key)
        entry["salespersons"].add(r.sales_person)
        entry["records"] += 1

        period = f"{r.year}-{r.month:02d}"
        all_periods.add(period)
        monthly_by_branch[period][b] = monthly_by_branch[period].get(b, 0.0) + float(r.total)

    ranked = []
    for entry in sorted(by_branch.values(), key=lambda x: -x["revenue"]):
        inv_cnt = len(entry["invoices"])
        rev = round(entry["revenue"], 2)
        ranked.append({
            "branch": entry["branch"],
            "revenue": rev,
            "contribution_pct": round((rev / total_revenue) * 100, 2) if total_revenue else 0.0,
            "invoices": inv_cnt,
            "units": round(entry["units"], 2),
            "customers": len(entry["customers"]),
            "new_customers": len(entry["new_customers"]),
            "avg_transaction_value": round(rev / inv_cnt, 2) if inv_cnt else 0.0,
            "salespersons": sorted(entry["salespersons"]),
            "records": entry["records"],
        })
    for idx, item in enumerate(ranked, start=1):
        item["rank"] = idx

    branch_names = [x["branch"] for x in ranked]
    monthly_series = []
    for period in sorted(all_periods):
        yr, mo = period.split("-")
        row_obj: dict[str, Any] = {
            "period": period,
            "label": f"{MONTH_NAMES[int(mo)]} {yr}",
        }
        for b in branch_names:
            row_obj[b] = round(monthly_by_branch[period].get(b, 0.0), 2)
        monthly_series.append(row_obj)

    return {
        "total_revenue": round(total_revenue, 2),
        "branches": ranked,
        "monthly_comparison": monthly_series,
    }


def get_salesperson_performance(db: Session, f: SalesFilters, user_branch_scope: str | None = None) -> dict[str, Any]:
    rows = _fetch_records(db, f, user_branch_scope)
    total_revenue = sum(float(r.total) for r in rows)

    # Fetch matching targets for salesperson scope
    t_query = db.query(MonthlyTarget).filter(MonthlyTarget.scope_type == "salesperson")
    if f.only_sample:
        t_query = t_query.filter(MonthlyTarget.is_sample.is_(True))
    elif not f.include_sample:
        t_query = t_query.filter(MonthlyTarget.is_sample.is_(False))
    if f.year:
        t_query = t_query.filter(MonthlyTarget.year == f.year)
    if f.date_from:
        t_query = t_query.filter((MonthlyTarget.year > f.date_from.year) | ((MonthlyTarget.year == f.date_from.year) & (MonthlyTarget.month >= f.date_from.month)))
    if f.date_to:
        t_query = t_query.filter((MonthlyTarget.year < f.date_to.year) | ((MonthlyTarget.year == f.date_to.year) & (MonthlyTarget.month <= f.date_to.month)))
    targets_by_sp: dict[str, float] = defaultdict(float)
    for t in t_query.all():
        targets_by_sp[t.scope_name] += float(t.target_revenue)

    by_sp: dict[str, dict[str, Any]] = {}
    monthly_sp: dict[str, dict[str, float]] = defaultdict(dict)
    all_periods: set[str] = set()

    for r in rows:
        sp = r.sales_person
        if sp not in by_sp:
            by_sp[sp] = {
                "sales_person": sp,
                "branches": set(),
                "revenue": 0.0,
                "units": 0.0,
                "invoices": set(),
                "customers": set(),
                "new_customers": set(),
                "returning_customers": set(),
                "records": 0,
            }
        entry = by_sp[sp]
        entry["branches"].add(r.branch)
        entry["revenue"] += float(r.total)
        if not r.is_discount:
            entry["units"] += float(r.quantity)
        entry["invoices"].add(_invoice_key(r))
        entry["customers"].add(r.customer_key)
        if r.customer_status == "New":
            entry["new_customers"].add(r.customer_key)
        elif r.customer_status == "Returning":
            entry["returning_customers"].add(r.customer_key)
        entry["records"] += 1

        period = f"{r.year}-{r.month:02d}"
        all_periods.add(period)
        monthly_sp[period][sp] = monthly_sp[period].get(sp, 0.0) + float(r.total)

    ranked = []
    for entry in sorted(by_sp.values(), key=lambda x: -x["revenue"]):
        sp = entry["sales_person"]
        rev = round(entry["revenue"], 2)
        inv_cnt = len(entry["invoices"])
        target_rev = round(targets_by_sp.get(sp, 0.0), 2)
        achievement = round((rev / target_rev) * 100, 2) if target_rev > 0 else None
        ranked.append({
            "sales_person": sp,
            "branches": sorted(entry["branches"]),
            "revenue": rev,
            "contribution_pct": round((rev / total_revenue) * 100, 2) if total_revenue else 0.0,
            "invoices": inv_cnt,
            "units": round(entry["units"], 2),
            "customers": len(entry["customers"]),
            "new_customers": len(entry["new_customers"]),
            "returning_customers": len(entry["returning_customers"]),
            "avg_transaction_value": round(rev / inv_cnt, 2) if inv_cnt else 0.0,
            "target_revenue": target_rev if target_rev > 0 else None,
            "target_achievement_pct": achievement,
            "records": entry["records"],
        })
    for idx, item in enumerate(ranked, start=1):
        item["rank"] = idx

    sp_names = [x["sales_person"] for x in ranked]
    monthly_series = []
    for period in sorted(all_periods):
        yr, mo = period.split("-")
        row_obj: dict[str, Any] = {
            "period": period,
            "label": f"{MONTH_NAMES[int(mo)]} {yr}",
        }
        for sp in sp_names:
            row_obj[sp] = round(monthly_sp[period].get(sp, 0.0), 2)
        monthly_series.append(row_obj)

    return {
        "total_revenue": round(total_revenue, 2),
        "salespersons": ranked,
        "monthly_trend": monthly_series,
    }


def get_product_analysis(db: Session, f: SalesFilters, user_branch_scope: str | None = None) -> dict[str, Any]:
    rows = _fetch_records(db, f, user_branch_scope)
    total_revenue = sum(float(r.total) for r in rows)

    by_product: dict[str, dict[str, Any]] = {}
    by_cat: dict[str, dict[str, Any]] = {}

    for r in rows:
        name = r.item_display
        cat = r.product_category
        if name not in by_product:
            by_product[name] = {
                "product": name,
                "category": cat,
                "revenue": 0.0,
                "quantity": 0.0,
                "invoices": set(),
                "customers": set(),
                "rates": [],
                "is_discount": r.is_discount,
            }
        p = by_product[name]
        p["revenue"] += float(r.total)
        p["quantity"] += float(r.quantity)
        p["invoices"].add(_invoice_key(r))
        p["customers"].add(r.customer_key)
        p["rates"].append(float(r.rate))

        if cat not in by_cat:
            by_cat[cat] = {
                "category": cat,
                "revenue": 0.0,
                "quantity": 0.0,
                "invoices": set(),
                "products": set(),
            }
        c = by_cat[cat]
        c["revenue"] += float(r.total)
        c["quantity"] += float(r.quantity)
        c["invoices"].add(_invoice_key(r))
        c["products"].add(name)

    products = []
    for p in sorted(by_product.values(), key=lambda x: -x["revenue"]):
        rev = round(p["revenue"], 2)
        products.append({
            "product": p["product"],
            "category": p["category"],
            "revenue": rev,
            "contribution_pct": round((rev / total_revenue) * 100, 2) if total_revenue else 0.0,
            "quantity": round(p["quantity"], 2),
            "invoices": len(p["invoices"]),
            "customers": len(p["customers"]),
            "avg_rate": round(sum(p["rates"]) / len(p["rates"]), 2) if p["rates"] else 0.0,
            "is_discount": p["is_discount"],
        })

    categories = []
    for c in sorted(by_cat.values(), key=lambda x: -x["revenue"]):
        rev = round(c["revenue"], 2)
        categories.append({
            "category": c["category"],
            "revenue": rev,
            "contribution_pct": round((rev / total_revenue) * 100, 2) if total_revenue else 0.0,
            "quantity": round(c["quantity"], 2),
            "invoices": len(c["invoices"]),
            "sku_count": len(c["products"]),
        })

    return {
        "total_revenue": round(total_revenue, 2),
        "total_products": len(products),
        "categories": categories,
        "top_by_revenue": products[:20],
        "top_by_quantity": sorted([p for p in products if not p["is_discount"]], key=lambda x: -x["quantity"])[:20],
        "all_products": products[:200],
    }


def get_customer_analysis(db: Session, f: SalesFilters, user_branch_scope: str | None = None) -> dict[str, Any]:
    rows = _fetch_records(db, f, user_branch_scope)
    total_revenue = sum(float(r.total) for r in rows)

    by_status: dict[str, dict[str, Any]] = {}
    by_cat: dict[str, dict[str, Any]] = {}
    by_customer: dict[str, dict[str, Any]] = {}
    monthly_status: dict[str, dict[str, Any]] = {}

    for r in rows:
        st = r.customer_status
        cat = r.customer_category
        ck = r.customer_key
        inv_k = _invoice_key(r)

        if st not in by_status:
            by_status[st] = {"status": st, "revenue": 0.0, "customers": set(), "invoices": set()}
        by_status[st]["revenue"] += float(r.total)
        by_status[st]["customers"].add(ck)
        by_status[st]["invoices"].add(inv_k)

        if cat not in by_cat:
            by_cat[cat] = {"category": cat, "revenue": 0.0, "customers": set(), "invoices": set(), "units": 0.0}
        by_cat[cat]["revenue"] += float(r.total)
        by_cat[cat]["customers"].add(ck)
        by_cat[cat]["invoices"].add(inv_k)
        if not r.is_discount:
            by_cat[cat]["units"] += float(r.quantity)

        if ck not in by_customer:
            by_customer[ck] = {
                "customer": r.customer,
                "branches": set(),
                "categories": set(),
                "statuses": set(),
                "revenue": 0.0,
                "units": 0.0,
                "invoices": set(),
                "first_date": r.sale_date,
                "last_date": r.sale_date,
            }
        cu = by_customer[ck]
        cu["branches"].add(r.branch)
        cu["categories"].add(cat)
        cu["statuses"].add(st)
        cu["revenue"] += float(r.total)
        if not r.is_discount:
            cu["units"] += float(r.quantity)
        cu["invoices"].add(inv_k)
        if r.sale_date < cu["first_date"]:
            cu["first_date"] = r.sale_date
        if r.sale_date > cu["last_date"]:
            cu["last_date"] = r.sale_date

        period = f"{r.year}-{r.month:02d}"
        if period not in monthly_status:
            monthly_status[period] = {
                "period": period,
                "label": f"{MONTH_NAMES[r.month]} {r.year}",
                "New": 0.0,
                "Returning": 0.0,
                "Unclassified": 0.0,
            }
        monthly_status[period][st] = monthly_status[period].get(st, 0.0) + float(r.total)

    status_breakdown = [
        {
            "status": s["status"],
            "revenue": round(s["revenue"], 2),
            "share_pct": round((s["revenue"] / total_revenue) * 100, 2) if total_revenue else 0.0,
            "customers": len(s["customers"]),
            "invoices": len(s["invoices"]),
        }
        for s in sorted(by_status.values(), key=lambda x: -x["revenue"])
    ]

    category_breakdown = [
        {
            "category": c["category"],
            "revenue": round(c["revenue"], 2),
            "share_pct": round((c["revenue"] / total_revenue) * 100, 2) if total_revenue else 0.0,
            "customers": len(c["customers"]),
            "invoices": len(c["invoices"]),
            "units": round(c["units"], 2),
            "avg_order_value": round(c["revenue"] / len(c["invoices"]), 2) if c["invoices"] else 0.0,
        }
        for c in sorted(by_cat.values(), key=lambda x: -x["revenue"])
    ]

    top_customers = []
    repeat_buyers = 0
    for cu in sorted(by_customer.values(), key=lambda x: -x["revenue"]):
        inv_cnt = len(cu["invoices"])
        if inv_cnt >= 2:
            repeat_buyers += 1
        top_customers.append({
            "customer": cu["customer"],
            "branches": sorted(cu["branches"]),
            "categories": sorted(cu["categories"]),
            "statuses": sorted(cu["statuses"]),
            "revenue": round(cu["revenue"], 2),
            "share_pct": round((cu["revenue"] / total_revenue) * 100, 2) if total_revenue else 0.0,
            "invoices": inv_cnt,
            "units": round(cu["units"], 2),
            "avg_order_value": round(cu["revenue"] / inv_cnt, 2) if inv_cnt else 0.0,
            "first_purchase": cu["first_date"].isoformat(),
            "last_purchase": cu["last_date"].isoformat(),
        })

    monthly_trend = [
        {
            "period": v["period"],
            "label": v["label"],
            "New": round(v["New"], 2),
            "Returning": round(v["Returning"], 2),
            "Unclassified": round(v["Unclassified"], 2),
        }
        for _, v in sorted(monthly_status.items())
    ]

    unique_customers = len(by_customer)
    return {
        "total_revenue": round(total_revenue, 2),
        "unique_customers": unique_customers,
        "repeat_buyers": repeat_buyers,
        "repeat_rate_pct": round((repeat_buyers / unique_customers) * 100, 2) if unique_customers else 0.0,
        "status_breakdown": status_breakdown,
        "category_breakdown": category_breakdown,
        "top_customers": top_customers[:30],
        "monthly_status_trend": monthly_trend,
    }


def get_data_quality_summary(db: Session, include_sample: bool = False, only_sample: bool = False) -> dict[str, Any]:
    q = apply_filters(db.query(SaleRecord), SalesFilters(include_sample=include_sample, only_sample=only_sample))
    rows = q.all()
    flag_counts: dict[str, int] = defaultdict(int)
    raw_status_counts: dict[str, int] = defaultdict(int)
    raw_category_counts: dict[str, int] = defaultdict(int)
    future_rows = []
    blank_inv = []
    blank_item = []
    discount_rows = []

    for r in rows:
        raw_status_counts[r.raw_status or "(blank)"] += 1
        raw_category_counts[r.raw_category or "(blank)"] += 1
        if r.data_flags:
            for fl in r.data_flags.split(","):
                if fl:
                    flag_counts[fl] += 1
        if "future_date_anomaly" in r.data_flags:
            future_rows.append({"id": r.id, "date": r.sale_date.isoformat(), "branch": r.branch, "invoice": r.invoice_number, "item": r.item_display, "total": float(r.total)})
        if "missing_invoice_number" in r.data_flags:
            blank_inv.append({"id": r.id, "date": r.sale_date.isoformat(), "branch": r.branch, "customer": r.customer, "total": float(r.total)})
        if "missing_item_name" in r.data_flags:
            blank_item.append({"id": r.id, "date": r.sale_date.isoformat(), "branch": r.branch, "invoice": r.invoice_number, "total": float(r.total)})
        if r.is_discount:
            discount_rows.append({"id": r.id, "date": r.sale_date.isoformat(), "branch": r.branch, "invoice": r.invoice_number, "total": float(r.total)})

    return {
        "total_records": len(rows),
        "flagged_records": sum(1 for r in rows if r.data_flags),
        "flag_counts": dict(sorted(flag_counts.items(), key=lambda x: -x[1])),
        "raw_status_distribution": dict(sorted(raw_status_counts.items(), key=lambda x: -x[1])),
        "raw_category_distribution": dict(sorted(raw_category_counts.items(), key=lambda x: -x[1])),
        "future_date_rows": future_rows,
        "blank_invoice_rows": blank_inv,
        "blank_item_rows": blank_item,
        "discount_rows": discount_rows,
    }


def get_target_monitoring(
    db: Session,
    year: int,
    month: int | None = None,
    scope_type: str | None = None,
    include_sample: bool = False,
    only_sample: bool = False,
    user_branch_scope: str | None = None,
) -> dict[str, Any]:
    t_q = db.query(MonthlyTarget).filter(MonthlyTarget.year == year)
    if only_sample:
        t_q = t_q.filter(MonthlyTarget.is_sample.is_(True))
    elif not include_sample:
        t_q = t_q.filter(MonthlyTarget.is_sample.is_(False))
    if month:
        t_q = t_q.filter(MonthlyTarget.month == month)
    if scope_type:
        t_q = t_q.filter(MonthlyTarget.scope_type == scope_type)
    if user_branch_scope and scope_type == "branch":
        t_q = t_q.filter(MonthlyTarget.scope_name == user_branch_scope)

    targets = t_q.order_by(MonthlyTarget.month, MonthlyTarget.scope_type, MonthlyTarget.scope_name).all()

    s_q = apply_filters(
        db.query(SaleRecord),
        SalesFilters(year=year, include_sample=include_sample, only_sample=only_sample),
        user_branch_scope,
    )
    if month:
        s_q = s_q.filter(SaleRecord.month == month)
    sales_rows = s_q.all()

    # Build actual lookup dicts
    actuals: dict[tuple[str, str, int], dict[str, Any]] = {}
    for r in sales_rows:
        for st, sn in (("branch", r.branch), ("salesperson", r.sales_person)):
            k = (st, sn, r.month)
            if k not in actuals:
                actuals[k] = {"revenue": 0.0, "invoices": set(), "new_customers": set()}
            actuals[k]["revenue"] += float(r.total)
            actuals[k]["invoices"].add(_invoice_key(r))
            if r.customer_status == "New":
                actuals[k]["new_customers"].add(r.customer_key)

    items = []
    total_target = 0.0
    total_actual_matched = 0.0
    for t in targets:
        act = actuals.get((t.scope_type, t.scope_name, t.month), {"revenue": 0.0, "invoices": set(), "new_customers": set()})
        target_rev = float(t.target_revenue)
        act_rev = round(act["revenue"], 2)
        variance = round(act_rev - target_rev, 2)
        ach_pct = round((act_rev / target_rev) * 100, 2) if target_rev > 0 else None
        status = "No Target" if target_rev <= 0 else ("Achieved" if act_rev >= target_rev else ("On Track" if ach_pct and ach_pct >= 80 else "Below Target"))
        total_target += target_rev
        total_actual_matched += act_rev
        items.append({
            "id": t.id,
            "year": t.year,
            "month": t.month,
            "month_label": f"{MONTH_NAMES[t.month]} {t.year}",
            "scope_type": t.scope_type,
            "scope_name": t.scope_name,
            "target_revenue": round(target_rev, 2),
            "actual_revenue": act_rev,
            "variance": variance,
            "achievement_pct": ach_pct,
            "status": status,
            "target_invoices": t.target_invoices,
            "actual_invoices": len(act["invoices"]),
            "target_new_customers": t.target_new_customers,
            "actual_new_customers": len(act["new_customers"]),
            "is_sample": t.is_sample,
            "notes": t.notes,
        })

    # Also return monthly branch actuals summary so managers can see actuals even before setting targets
    unmatched_actuals = round(sum(float(r.total) for r in sales_rows), 2)
    return {
        "year": year,
        "month": month,
        "has_targets": len(items) > 0,
        "summary": {
            "total_target": round(total_target, 2),
            "total_actual": round(total_actual_matched, 2),
            "period_total_sales": unmatched_actuals,
            "overall_achievement_pct": round((total_actual_matched / total_target) * 100, 2) if total_target > 0 else None,
            "achieved_count": sum(1 for i in items if i["status"] == "Achieved"),
            "on_track_count": sum(1 for i in items if i["status"] == "On Track"),
            "below_target_count": sum(1 for i in items if i["status"] == "Below Target"),
        },
        "items": items,
    }
