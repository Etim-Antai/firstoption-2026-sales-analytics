from __future__ import annotations

import csv
import hashlib
import io
import re
from datetime import date, datetime
from typing import Any

from openpyxl import load_workbook


# Canonical mapping from flexible CSV/Excel header names (lowercased, stripped of punctuation)
def _norm_header(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (name or "").lower()).strip()


COLUMN_ALIASES: dict[str, list[str]] = {
    "year": ["year", "yr", "sales year"],
    "date": ["date", "sale date", "sales date", "transaction date", "invoice date"],
    "sales_person": ["sales person", "salesperson", "sales rep", "rep", "staff", "agent"],
    "branch": ["branch", "location", "office", "store"],
    "customer": ["customer", "customer name", "client", "buyer"],
    "status": [
        "status",
        "customer status",
        "status new or returning",
        "staus new or returning",
        "staus",
        "new or returning",
    ],
    "category": [
        "customer category",
        "category",
        "customer category installers end users corporate online",
        "client category",
        "segment",
    ],
    "invoice_number": ["invoice number", "invoice no", "invoice", "inv no", "receipt number"],
    "item": ["item", "product", "product name", "description", "sku"],
    "quantity": ["quantity", "qty", "units"],
    "rate": ["rate", "unit price", "price", "unit rate"],
    "total": ["total", "amount", "line total", "total amount", "revenue"],
}


def map_headers(raw_headers: list[str]) -> dict[str, int]:
    """Map canonical field names to the first matching column index."""
    normalized = [_norm_header(h) for h in raw_headers]
    mapping: dict[str, int] = {}
    for canonical, aliases in COLUMN_ALIASES.items():
        for idx, h in enumerate(normalized):
            if not h:
                continue
            if h in aliases:
                mapping[canonical] = idx
                break
        if canonical not in mapping:
            for idx, h in enumerate(normalized):
                if not h:
                    continue
                if any(h.startswith(a) for a in aliases if len(a) >= 4):
                    if idx not in mapping.values():
                        mapping[canonical] = idx
                        break
    return mapping


def parse_number(value: Any) -> float | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).strip()
    if not text:
        return None
    cleaned = (
        text.replace(",", "")
        .replace("₦", "")
        .replace("NGN", "")
        .replace("ngn", "")
        .replace("$", "")
        .replace(" ", "")
    )
    if cleaned.startswith("(") and cleaned.endswith(")"):
        cleaned = "-" + cleaned[1:-1]
    try:
        return float(cleaned)
    except ValueError:
        return None


def parse_date_value(value: Any) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value).strip()
    if not text:
        return None
    # Try common formats (US M/D/Y first because sales data 2026.csv uses M/D/YYYY e.g. 1/25/2026, 12/18/2026)
    for fmt in (
        "%m/%d/%Y",
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%m-%d-%Y",
        "%Y/%m/%d",
        "%m/%d/%y",
        "%d/%m/%Y",
        "%d %b %Y",
        "%d %B %Y",
        "%b %d, %Y",
    ):
        try:
            return datetime.strptime(text.split(" ")[0] if " " in text and fmt in ("%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y") else text, fmt).date()
        except ValueError:
            continue
    return None


def normalize_status(raw: str) -> tuple[str, list[str]]:
    """Map raw status to canonical New | Returning | Unclassified without hiding anomalies."""
    clean = (raw or "").strip()
    low = re.sub(r"\s+", " ", clean.lower())
    flags: list[str] = []
    if not low:
        flags.append("missing_status")
        return "Unclassified", flags
    if low == "new" or low == "new customer":
        return "New", flags
    if low in ("returning", "returning customer", "rturning customer", "existing", "exiating"):
        if low in ("rturning customer", "exiating"):
            flags.append("status_typo_normalized")
        return "Returning", flags
    if low in ("partner", "staff"):
        flags.append(f"status_mapped_from_{low.replace(' ', '_')}")
        return "Returning", flags
    flags.append("non_standard_status")
    return "Unclassified", flags


def normalize_category(raw: str) -> tuple[str, list[str]]:
    clean = (raw or "").strip()
    low = re.sub(r"\s+", " ", clean.lower())
    flags: list[str] = []
    if not low:
        flags.append("missing_category")
        return "Unclassified", flags
    if low in ("installer", "installers"):
        return "Installer", flags
    if low in ("end user", "end users", "enduser"):
        return "End User", flags
    if low in ("corporate", "corp", "company", "business"):
        return "Corporate", flags
    if low in ("online", "online store", "ecommerce", "e-commerce", "konga", "jumia"):
        return "Online", flags
    if low in ("partner", "partners", "dealer", "reseller"):
        return "Partner", flags
    flags.append("other_category")
    return clean.title(), flags


def normalize_branch(raw: str) -> str:
    clean = re.sub(r"\s+", " ", (raw or "").strip())
    low = clean.lower()
    mapping = {
        "lagos": "Lagos",
        "lag": "Lagos",
        "abuja": "Abuja",
        "abj": "Abuja",
        "ibadan": "Ibadan",
        "ibd": "Ibadan",
        "port harcourt": "Port Harcourt",
        "portharcourt": "Port Harcourt",
        "ph": "Port Harcourt",
    }
    return mapping.get(low, clean.title() if clean else "Unspecified")


def normalize_sales_person(raw: str) -> str:
    clean = re.sub(r"\s+", " ", (raw or "").strip())
    return clean.title() if clean else "Unspecified"


def normalize_customer_key(name: str) -> str:
    return re.sub(r"\s+", " ", (name or "").strip()).lower()


def classify_product(item: str) -> str:
    low = (item or "").strip().lower()
    if not low:
        return "Unspecified"
    if "discount" in low:
        return "Discounts & Adjustments"
    if any(k in low for k in ("air condition", "multi split", "multi-27k", "btu", "ac/dc", "dc/ac")):
        return "Solar Air Conditioners"
    if any(k in low for k in ("repair", "call out", "diagnosis", "installation", "install ", "logistic", "delivery", "transport", "maintenance", "workmanship", "commissioning", "labour", "labor", "service charge", "fee")):
        return "Services & Repairs"
    if any(k in low for k in ("solar panel", "panel", "longi", "jinko", "qcell", "canadian", "trina", "bifacial", "mono", "poly", "leaf 300w")):
        return "Solar Panels"
    if any(k in low for k in ("inverter", "hybride", "hybrid", "radiant", "tbb", "kva", "felicity inv", "deye 12kw", "deye 5kw", "deye 6kw", "deye 8kw", "deye 10kw", "deye 3kw", "mppt", "charge controller", "controller")):
        return "Inverters & Controllers"
    if any(k in low for k in ("battery", "batteries", "lithium", "kwh", "tubular", "lifepo4", "gel ", "deep cycle", "agm")):
        return "Batteries"
    if any(k in low for k in ("fan", "streetlight", "street light", "floodlight", "flood light", "lamb", "lamp", "bulb", "light", "torch", "solar kit")):
        return "Solar Fans & Lighting"
    if any(k in low for k in ("cable", "mc4", "lug", "wire", "connector", "ferrule", "trunking", "conduit")):
        return "Cables & Connectors"
    if any(k in low for k in ("breaker", "surge", "mcb", "mccb", "rccd", "rcbo", "spd", "switch", "enclosure", "box", "avr", "stabilizer", "stability", "bypass", "isolator", "busbar", "fuse", "earth", "changeover", "protector", "meter", "socket", "contactor", "relay", "timer", "distribution", "db ", "combiner")):
        return "Protection & Electrical"
    if any(k in low for k in ("rail", "clamp", "mounting", "bolt", "nut", "washer", "bracket", "distilled water", "rack", "stand", "roof", "hook", "screw", "silicon", "sealant", "glue", "tape", "tie", "gland", "frame", "tray")):
        return "Mounting & Accessories"
    return "Other Accessories"


def compute_row_hash(
    sale_date: date,
    sales_person: str,
    branch: str,
    customer_key: str,
    invoice_number: str,
    item: str,
    quantity: float,
    rate: float,
    total: float,
    occurrence_index: int = 0,
) -> str:
    payload = "|".join([
        sale_date.isoformat(),
        sales_person.strip().lower(),
        branch.strip().lower(),
        customer_key,
        invoice_number.strip().lower(),
        re.sub(r"\s+", " ", item.strip()).lower(),
        f"{quantity:.3f}",
        f"{rate:.2f}",
        f"{total:.2f}",
        str(occurrence_index),
    ])
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def read_tabular_bytes(content: bytes, filename: str) -> tuple[list[str], list[list[Any]]]:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext == "csv":
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = content.decode("latin-1", errors="replace")
        reader = csv.reader(io.StringIO(text))
        rows = list(reader)
        if not rows:
            return [], []
        return [str(h) for h in rows[0]], rows[1:]
    if ext in ("xlsx", "xlsm"):
        wb = load_workbook(io.BytesIO(content), data_only=True, read_only=True)
        ws = wb.active
        all_rows = list(ws.iter_rows(values_only=True))
        wb.close()
        if not all_rows:
            return [], []
        headers = ["" if c is None else str(c) for c in all_rows[0]]
        data_rows = [list(r) for r in all_rows[1:]]
        return headers, data_rows
    raise ValueError("Unsupported file format. Please upload a .csv or .xlsx file.")


def parse_and_validate_rows(
    headers: list[str],
    raw_rows: list[list[Any]],
    existing_hashes: set[str] | None = None,
    reference_year: int | None = None,
) -> dict[str, Any]:
    col_map = map_headers(headers)
    required = ["date", "branch", "customer", "quantity", "rate"]
    missing_cols = [c for c in required if c not in col_map]
    if missing_cols:
        raise ValueError(
            f"Missing required column(s): {', '.join(missing_cols)}. "
            f"Found headers: {', '.join(h for h in headers if h.strip())}"
        )

    seen_in_file: dict[str, int] = {}
    existing = existing_hashes or set()
    ref_year = reference_year or date.today().year

    valid_rows: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []
    warnings: list[dict[str, Any]] = []
    duplicates: list[dict[str, Any]] = []

    def cell(row: list[Any], key: str) -> Any:
        idx = col_map.get(key)
        if idx is None or idx >= len(row):
            return None
        return row[idx]

    for row_idx, row in enumerate(raw_rows, start=2):
        # Skip completely blank rows (check only mapped columns)
        if not any(
            cell(row, k) is not None and str(cell(row, k)).strip() != ""
            for k in col_map
        ):
            continue

        row_errors: list[str] = []
        row_flags: list[str] = []

        sale_date = parse_date_value(cell(row, "date"))
        if sale_date is None:
            row_errors.append(f"Invalid or missing date: {cell(row, 'date')!r}")

        year_raw = parse_number(cell(row, "year"))
        year_val = int(year_raw) if year_raw is not None else (sale_date.year if sale_date else None)
        if sale_date and year_raw is not None and int(year_raw) != sale_date.year:
            row_flags.append("year_date_mismatch")
        if sale_date and sale_date.year > ref_year:
            row_flags.append("future_date_anomaly")

        sales_person = normalize_sales_person(str(cell(row, "sales_person") or ""))
        if sales_person == "Unspecified":
            row_flags.append("missing_sales_person")

        branch = normalize_branch(str(cell(row, "branch") or ""))
        if branch == "Unspecified":
            row_errors.append("Missing branch.")

        customer = re.sub(r"\s+", " ", str(cell(row, "customer") or "").strip())
        if not customer:
            row_errors.append("Missing customer name.")
        customer_key = normalize_customer_key(customer)

        raw_status = str(cell(row, "status") or "").strip()
        customer_status, st_flags = normalize_status(raw_status)
        row_flags.extend(st_flags)

        raw_category = str(cell(row, "category") or "").strip()
        customer_category, cat_flags = normalize_category(raw_category)
        row_flags.extend(cat_flags)

        invoice_number = re.sub(r"\s+", " ", str(cell(row, "invoice_number") or "").strip())
        if not invoice_number:
            row_flags.append("missing_invoice_number")

        item = re.sub(r"\s+", " ", str(cell(row, "item") or "").strip())
        if not item:
            row_flags.append("missing_item_name")
        item_display = item if item else "(Unspecified Item)"
        is_discount = "discount" in item.lower()
        if is_discount:
            row_flags.append("discount_line")
        product_category = classify_product(item)

        qty = parse_number(cell(row, "quantity"))
        rate = parse_number(cell(row, "rate"))
        total_raw = parse_number(cell(row, "total"))

        if qty is None or qty <= 0:
            row_errors.append(f"Invalid quantity: {cell(row, 'quantity')!r}")
        if rate is None:
            row_errors.append(f"Invalid rate: {cell(row, 'rate')!r}")

        total = total_raw
        if total is None and qty is not None and rate is not None:
            total = round(qty * rate, 2)
            row_flags.append("total_computed_from_qty_rate")
        elif total is not None and qty is not None and rate is not None:
            if abs((qty * rate) - total) > 1.0:
                row_flags.append("qty_rate_total_mismatch")

        if row_errors:
            errors.append({
                "row_number": row_idx,
                "errors": row_errors,
                "invoice_number": invoice_number,
                "customer": customer,
                "item": item,
            })
            continue

        assert sale_date is not None and qty is not None and rate is not None and total is not None

        # Occurrence-aware hash: identical line items within the SAME upload remain distinct,
        # while re-uploading the same file/rows is caught as duplicate.
        base_hash = compute_row_hash(
            sale_date, sales_person, branch, customer_key, invoice_number, item, qty, rate, total, 0
        )
        occ = seen_in_file.get(base_hash, 0)
        seen_in_file[base_hash] = occ + 1
        row_hash = (
            base_hash
            if occ == 0
            else compute_row_hash(
                sale_date, sales_person, branch, customer_key, invoice_number, item, qty, rate, total, occ
            )
        )

        record = {
            "row_number": row_idx,
            "year": year_val or sale_date.year,
            "month": sale_date.month,
            "sale_date": sale_date.isoformat(),
            "sales_person": sales_person,
            "branch": branch,
            "customer": customer,
            "customer_key": customer_key,
            "raw_status": raw_status,
            "customer_status": customer_status,
            "raw_category": raw_category,
            "customer_category": customer_category,
            "invoice_number": invoice_number,
            "item": item,
            "item_display": item_display,
            "product_category": product_category,
            "quantity": round(qty, 3),
            "rate": round(rate, 2),
            "total": round(total, 2),
            "is_discount": is_discount,
            "data_flags": ",".join(sorted(set(row_flags))),
            "row_hash": row_hash,
        }

        if row_hash in existing:
            duplicates.append({
                "row_number": row_idx,
                "sale_date": record["sale_date"],
                "invoice_number": invoice_number,
                "customer": customer,
                "item": item_display,
                "total": record["total"],
                "reason": "Already exists in database",
            })
            continue

        if row_flags:
            warnings.append({
                "row_number": row_idx,
                "invoice_number": invoice_number,
                "customer": customer,
                "item": item_display,
                "flags": sorted(set(row_flags)),
            })

        valid_rows.append(record)

    return {
        "mapped_columns": col_map,
        "total_scanned": len(valid_rows) + len(errors) + len(duplicates),
        "valid_count": len(valid_rows),
        "duplicate_count": len(duplicates),
        "error_count": len(errors),
        "warning_count": len(warnings),
        "errors": errors[:100],
        "duplicates": duplicates[:100],
        "warnings": warnings[:100],
        "rows": valid_rows,
    }
