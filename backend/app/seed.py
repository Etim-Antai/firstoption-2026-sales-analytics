"""
Seed / import utility for FirstOption Sales Intelligence Dashboard.

Usage (from backend/):
  python -m app.seed --real-csv ../data/sales_data_2026.csv
  python -m app.seed --sample-demo   # optional clearly-marked sample data (is_sample=True)
"""
from __future__ import annotations

import argparse
from datetime import date
from pathlib import Path

from sqlalchemy.orm import Session

from .auth import ensure_admin_user
from .config import get_settings
from .data_utils import (
    classify_product,
    compute_row_hash,
    normalize_customer_key,
    parse_and_validate_rows,
    read_tabular_bytes,
)
from .database import Base, SessionLocal, engine
from .models import MonthlyTarget, SaleRecord, UploadBatch


def import_real_csv(db: Session, csv_path: Path) -> dict:
    if not csv_path.exists():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    existing_hashes = {
        r[0]
        for r in db.query(SaleRecord.row_hash).filter(SaleRecord.is_sample.is_(False)).all()
    }
    content = csv_path.read_bytes()
    headers, raw_rows = read_tabular_bytes(content, csv_path.name)
    result = parse_and_validate_rows(headers, raw_rows, existing_hashes=existing_hashes, reference_year=2026)

    batch = UploadBatch(
        filename=csv_path.name,
        source_type="initial_import",
        is_sample=False,
        total_rows=result["total_scanned"],
        inserted_rows=result["valid_count"],
        skipped_duplicates=result["duplicate_count"],
        error_rows=result["error_count"],
        warning_rows=result["warning_count"],
        notes="Initial import of official FirstOption sales report CSV. Original values preserved; anomalies flagged.",
    )
    db.add(batch)
    db.flush()

    for row in result["rows"]:
        db.add(
            SaleRecord(
                year=row["year"],
                month=row["month"],
                sale_date=date.fromisoformat(row["sale_date"]),
                sales_person=row["sales_person"],
                branch=row["branch"],
                customer=row["customer"],
                customer_key=row["customer_key"],
                raw_status=row["raw_status"],
                customer_status=row["customer_status"],
                raw_category=row["raw_category"],
                customer_category=row["customer_category"],
                invoice_number=row["invoice_number"],
                item=row["item"],
                item_display=row["item_display"],
                product_category=row["product_category"],
                quantity=row["quantity"],
                rate=row["rate"],
                total=row["total"],
                is_discount=row["is_discount"],
                is_sample=False,
                data_flags=row["data_flags"],
                row_hash=row["row_hash"],
                upload_batch_id=batch.id,
            )
        )
    db.commit()
    return {
        "inserted": result["valid_count"],
        "duplicates": result["duplicate_count"],
        "errors": result["error_count"],
        "warnings": result["warning_count"],
    }


def seed_sample_demo(db: Session) -> dict:
    """
    Insert clearly labeled DEVELOPMENT/DEMO sample records (is_sample=True).
    Never mixed with real business figures unless the user explicitly switches to Sample mode.
    """
    existing = db.query(SaleRecord).filter(SaleRecord.is_sample.is_(True)).count()
    existing_targets = db.query(MonthlyTarget).filter(MonthlyTarget.is_sample.is_(True)).count()
    inserted_sales = 0
    inserted_targets = 0

    if existing == 0:
        batch = UploadBatch(
            filename="sample_demo_dataset.internal",
            source_type="sample_seed",
            is_sample=True,
            notes="Synthetic development/testing records strictly separated from real business figures (is_sample=true).",
        )
        db.add(batch)
        db.flush()

        samples = [
            (date(2026, 1, 10), "Grace", "Lagos", "DEMO - Helios Energy Ltd", "New", "Corporate", "DEMO-1001", "DEMO DEYE 12KW HYBRID INVERTER", 2, 1650000.0),
            (date(2026, 2, 14), "Dumbari", "Port Harcourt", "DEMO - Rivers Solar Hub", "Returning", "Installer", "DEMO-1002", "DEMO LONGI 615W SOLAR PANEL", 20, 140000.0),
            (date(2026, 3, 20), "Habib", "Abuja", "DEMO - Capital Suites", "New", "Corporate", "DEMO-1003", "DEMO DEYE 10KWH LITHIUM BATTERY", 3, 1850000.0),
            (date(2026, 4, 12), "Matthew", "Ibadan", "DEMO - Oyo Homes", "Returning", "End User", "DEMO-1004", "DEMO SOLAR STANDING FAN", 12, 55000.0),
            (date(2026, 5, 18), "Grace", "Lagos", "DEMO - Konga Demo Store", "Returning", "Online", "DEMO-1005", "DEMO JINKO 610W SOLAR PANEL", 10, 138000.0),
            (date(2026, 6, 22), "Dumbari", "Port Harcourt", "DEMO - Niger Delta Builders", "New", "Corporate", "DEMO-1006", "DEMO DEYE SOLAR AIR CONDITIONER", 4, 720000.0),
        ]
        for s_date, sp, br, cust, st, cat, inv, item, qty, rate in samples:
            tot = round(qty * rate, 2)
            ck = normalize_customer_key(cust)
            rh = compute_row_hash(s_date, sp, br, ck, inv, item, qty, rate, tot, 0)
            db.add(
                SaleRecord(
                    year=s_date.year,
                    month=s_date.month,
                    sale_date=s_date,
                    sales_person=sp,
                    branch=br,
                    customer=cust,
                    customer_key=ck,
                    raw_status=st,
                    customer_status=st,
                    raw_category=cat,
                    customer_category=cat,
                    invoice_number=inv,
                    item=item,
                    item_display=item,
                    product_category=classify_product(item),
                    quantity=qty,
                    rate=rate,
                    total=tot,
                    is_discount=False,
                    is_sample=True,
                    data_flags="sample_demo_record",
                    row_hash=rh,
                    upload_batch_id=batch.id,
                )
            )
            inserted_sales += 1
        batch.total_rows = inserted_sales
        batch.inserted_rows = inserted_sales

    if existing_targets == 0:
        demo_targets = [
            (2026, 1, "branch", "Lagos", 8000000.0),
            (2026, 2, "branch", "Port Harcourt", 5500000.0),
            (2026, 3, "branch", "Abuja", 2000000.0),
            (2026, 4, "branch", "Ibadan", 1000000.0),
            (2026, 1, "salesperson", "Grace", 8000000.0),
            (2026, 2, "salesperson", "Dumbari", 5500000.0),
        ]
        for yr, mo, st, sn, rev in demo_targets:
            db.add(
                MonthlyTarget(
                    year=yr,
                    month=mo,
                    scope_type=st,
                    scope_name=sn,
                    target_revenue=rev,
                    is_sample=True,
                    notes="DEMO target for testing only — not an official company target.",
                )
            )
            inserted_targets += 1

    db.commit()
    return {"inserted_sample_sales": inserted_sales, "inserted_sample_targets": inserted_targets}


def main():
    parser = argparse.ArgumentParser(description="FirstOption database seed & real CSV importer")
    parser.add_argument("--real-csv", type=str, default=None, help="Path to real business CSV file")
    parser.add_argument("--sample-demo", action="store_true", help="Seed isolated sample demo records (is_sample=True)")
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_admin_user(db)
        if args.real_csv:
            stats = import_real_csv(db, Path(args.real_csv))
            print("Real CSV import result:", stats)
        elif Path(get_settings().REAL_CSV_PATH).exists() and not args.sample_demo:
            stats = import_real_csv(db, Path(get_settings().REAL_CSV_PATH))
            print("Real CSV import result:", stats)
        if args.sample_demo:
            stats = seed_sample_demo(db)
            print("Sample demo seed result:", stats)
    finally:
        db.close()


if __name__ == "__main__":
    main()
