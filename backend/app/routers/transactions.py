from __future__ import annotations

import csv
import io
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from sqlalchemy import asc, desc
from sqlalchemy.orm import Session

from ..analytics import SalesFilters, apply_filters
from ..auth import get_current_user, require_roles
from ..data_utils import classify_product, normalize_customer_key
from ..database import get_db
from ..models import SaleRecord, User
from ..schemas import SaleRecordPatch

router = APIRouter(prefix="/api/transactions", tags=["Transactions"])

SORT_FIELDS = {
    "sale_date": SaleRecord.sale_date,
    "branch": SaleRecord.branch,
    "sales_person": SaleRecord.sales_person,
    "customer": SaleRecord.customer,
    "invoice_number": SaleRecord.invoice_number,
    "item_display": SaleRecord.item_display,
    "quantity": SaleRecord.quantity,
    "rate": SaleRecord.rate,
    "total": SaleRecord.total,
}


def _tx_filters(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    year: int | None = Query(default=None),
    branch: str | None = Query(default=None),
    sales_person: str | None = Query(default=None),
    product: str | None = Query(default=None),
    product_category: str | None = Query(default=None),
    customer_category: str | None = Query(default=None),
    customer_status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    include_sample: bool = Query(default=False),
    only_sample: bool = Query(default=False),
) -> SalesFilters:
    return SalesFilters(
        date_from=date_from,
        date_to=date_to,
        year=year,
        branch=branch or None,
        sales_person=sales_person or None,
        product=product or None,
        product_category=product_category or None,
        customer_category=customer_category or None,
        customer_status=customer_status or None,
        search=search or None,
        include_sample=include_sample,
        only_sample=only_sample,
    )


def _serialize(r: SaleRecord) -> dict:
    return {
        "id": r.id,
        "year": r.year,
        "month": r.month,
        "sale_date": r.sale_date.isoformat(),
        "sales_person": r.sales_person,
        "branch": r.branch,
        "customer": r.customer,
        "raw_status": r.raw_status,
        "customer_status": r.customer_status,
        "raw_category": r.raw_category,
        "customer_category": r.customer_category,
        "invoice_number": r.invoice_number,
        "item": r.item,
        "item_display": r.item_display,
        "product_category": r.product_category,
        "quantity": float(r.quantity),
        "rate": float(r.rate),
        "total": float(r.total),
        "is_discount": r.is_discount,
        "is_sample": r.is_sample,
        "data_flags": [fl for fl in r.data_flags.split(",") if fl],
    }


@router.get("")
def list_transactions(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    f: Annotated[SalesFilters, Depends(_tx_filters)],
    flagged_only: bool = Query(default=False),
    sort_by: str = Query(default="sale_date"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=200),
):
    q = apply_filters(db.query(SaleRecord), f, user.branch_scope)
    if flagged_only:
        q = q.filter(SaleRecord.data_flags != "")

    total_count = q.count()
    col = SORT_FIELDS.get(sort_by, SaleRecord.sale_date)
    order = asc(col) if sort_dir == "asc" else desc(col)
    rows = q.order_by(order, desc(SaleRecord.id)).offset((page - 1) * page_size).limit(page_size).all()

    return {
        "page": page,
        "page_size": page_size,
        "total_count": total_count,
        "total_pages": max(1, (total_count + page_size - 1) // page_size),
        "items": [_serialize(r) for r in rows],
    }


@router.get("/export")
def export_transactions(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    f: Annotated[SalesFilters, Depends(_tx_filters)],
    format: str = Query(default="csv", pattern="^(csv|xlsx)$"),
    flagged_only: bool = Query(default=False),
):
    q = apply_filters(db.query(SaleRecord), f, user.branch_scope)
    if flagged_only:
        q = q.filter(SaleRecord.data_flags != "")
    rows = q.order_by(desc(SaleRecord.sale_date), desc(SaleRecord.id)).all()

    headers = [
        "Year",
        "Date",
        "Sales Person",
        "Branch",
        "Customer",
        "Customer Status",
        "Raw Status",
        "Customer Category",
        "Invoice Number",
        "Item",
        "Product Category",
        "Quantity",
        "Rate (NGN)",
        "Total (NGN)",
        "Data Flags",
        "Dataset",
    ]

    def row_values(r: SaleRecord):
        return [
            r.year,
            r.sale_date.isoformat(),
            r.sales_person,
            r.branch,
            r.customer,
            r.customer_status,
            r.raw_status,
            r.customer_category,
            r.invoice_number,
            r.item_display,
            r.product_category,
            float(r.quantity),
            float(r.rate),
            float(r.total),
            r.data_flags,
            "Sample" if r.is_sample else "Live",
        ]

    if format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(headers)
        for r in rows:
            writer.writerow(row_values(r))
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="firstoption_sales_export.csv"'},
        )

    wb = Workbook()
    ws = wb.active
    ws.title = "Sales Transactions"
    ws.append(headers)

    header_fill = PatternFill(start_color="24135A", end_color="24135A", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font

    for r in rows:
        ws.append(row_values(r))

    for col_letter, width in zip(
        ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P"],
        [8, 13, 14, 15, 28, 16, 16, 18, 15, 38, 22, 10, 14, 16, 28, 10],
    ):
        ws.column_dimensions[col_letter].width = width

    out = io.BytesIO()
    wb.save(out)
    out.seek(0)
    return StreamingResponse(
        out,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="firstoption_sales_export.xlsx"'},
    )


@router.patch("/{record_id}")
def update_transaction(
    record_id: int,
    payload: SaleRecordPatch,
    _user: Annotated[User, Depends(require_roles("admin", "manager"))],
    db: Annotated[Session, Depends(get_db)],
):
    rec = db.get(SaleRecord, record_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Transaction record not found.")

    if payload.sale_date is not None:
        rec.sale_date = payload.sale_date
        rec.year = payload.sale_date.year
        rec.month = payload.sale_date.month
        # Re-evaluate future_date_anomaly flag
        flags = [fl for fl in rec.data_flags.split(",") if fl and fl != "future_date_anomaly"]
        if payload.sale_date.year > date.today().year:
            flags.append("future_date_anomaly")
        rec.data_flags = ",".join(sorted(set(flags)))
    if payload.sales_person is not None:
        rec.sales_person = payload.sales_person.strip()
    if payload.branch is not None:
        rec.branch = payload.branch.strip()
    if payload.customer is not None:
        rec.customer = payload.customer.strip()
        rec.customer_key = normalize_customer_key(rec.customer)
    if payload.customer_status is not None:
        rec.customer_status = payload.customer_status
    if payload.customer_category is not None:
        rec.customer_category = payload.customer_category.strip()
    if payload.invoice_number is not None:
        rec.invoice_number = payload.invoice_number.strip()
        flags = [fl for fl in rec.data_flags.split(",") if fl and fl != "missing_invoice_number"]
        if not rec.invoice_number:
            flags.append("missing_invoice_number")
        rec.data_flags = ",".join(sorted(set(flags)))
    if payload.item is not None:
        rec.item = payload.item.strip()
        rec.item_display = rec.item if rec.item else "(Unspecified Item)"
        rec.product_category = classify_product(rec.item)
        rec.is_discount = "discount" in rec.item.lower()
    if payload.quantity is not None:
        rec.quantity = payload.quantity
    if payload.rate is not None:
        rec.rate = payload.rate
    if payload.total is not None:
        rec.total = payload.total
    elif payload.quantity is not None or payload.rate is not None:
        rec.total = round(float(rec.quantity) * float(rec.rate), 2)

    db.commit()
    db.refresh(rec)
    return _serialize(rec)


@router.delete("/{record_id}")
def delete_transaction(
    record_id: int,
    _user: Annotated[User, Depends(require_roles("admin"))],
    db: Annotated[Session, Depends(get_db)],
):
    rec = db.get(SaleRecord, record_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Transaction record not found.")
    db.delete(rec)
    db.commit()
    return {"deleted": True, "id": record_id}
