from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_roles
from ..data_utils import parse_and_validate_rows, read_tabular_bytes
from ..database import get_db
from ..models import SaleRecord, UploadBatch, User
from ..schemas import UploadCommitRequest

router = APIRouter(prefix="/api/uploads", tags=["Data Upload & History"])


@router.post("/preview")
async def preview_upload(
    _user: Annotated[User, Depends(require_roles("admin", "manager", "analyst"))],
    db: Annotated[Session, Depends(get_db)],
    file: UploadFile = File(...),
    is_sample: bool = Form(default=False),
):
    filename = file.filename or "upload.csv"
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > 25 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 25 MB limit.")

    try:
        headers, raw_rows = read_tabular_bytes(content, filename)
        existing_hashes = {
            r[0]
            for r in db.query(SaleRecord.row_hash).filter(SaleRecord.is_sample == is_sample).all()
        }
        result = parse_and_validate_rows(headers, raw_rows, existing_hashes=existing_hashes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    result["filename"] = filename
    result["is_sample"] = is_sample
    result["detected_headers"] = [h for h in headers if h.strip()]
    return result


@router.post("/commit")
def commit_upload(
    payload: UploadCommitRequest,
    user: Annotated[User, Depends(require_roles("admin", "manager", "analyst"))],
    db: Annotated[Session, Depends(get_db)],
):
    if not payload.rows:
        raise HTTPException(status_code=400, detail="No valid rows supplied to commit.")

    existing_hashes = {
        r[0]
        for r in db.query(SaleRecord.row_hash).filter(SaleRecord.is_sample == payload.is_sample).all()
    }

    inserted = 0
    skipped = 0
    warnings = 0

    batch = UploadBatch(
        filename=payload.filename,
        source_type="sample_upload" if payload.is_sample else "upload",
        is_sample=payload.is_sample,
        total_rows=len(payload.rows),
        uploaded_by_id=user.id,
        notes=f"Uploaded via dashboard by {user.full_name} ({user.email}).",
    )
    db.add(batch)
    db.flush()

    for row in payload.rows:
        rh = str(row.get("row_hash") or "")
        if not rh or rh in existing_hashes:
            skipped += 1
            continue
        flags = str(row.get("data_flags") or "")
        if payload.skip_warnings and flags:
            warnings += 1
            continue
        if flags:
            warnings += 1
        existing_hashes.add(rh)
        db.add(
            SaleRecord(
                year=int(row["year"]),
                month=int(row["month"]),
                sale_date=date.fromisoformat(row["sale_date"]),
                sales_person=str(row["sales_person"]),
                branch=str(row["branch"]),
                customer=str(row["customer"]),
                customer_key=str(row["customer_key"]),
                raw_status=str(row.get("raw_status", "")),
                customer_status=str(row["customer_status"]),
                raw_category=str(row.get("raw_category", "")),
                customer_category=str(row["customer_category"]),
                invoice_number=str(row.get("invoice_number", "")),
                item=str(row.get("item", "")),
                item_display=str(row["item_display"]),
                product_category=str(row["product_category"]),
                quantity=float(row["quantity"]),
                rate=float(row["rate"]),
                total=float(row["total"]),
                is_discount=bool(row.get("is_discount", False)),
                is_sample=payload.is_sample,
                data_flags=flags,
                row_hash=rh,
                upload_batch_id=batch.id,
            )
        )
        inserted += 1

    batch.inserted_rows = inserted
    batch.skipped_duplicates = skipped
    batch.warning_rows = warnings
    db.commit()
    db.refresh(batch)

    return {
        "batch_id": batch.id,
        "filename": batch.filename,
        "inserted_rows": inserted,
        "skipped_duplicates": skipped,
        "warning_rows": warnings,
        "is_sample": batch.is_sample,
    }


@router.get("/batches")
def list_batches(
    _user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    limit: int = Query(default=30, ge=1, le=100),
):
    batches = db.query(UploadBatch).order_by(UploadBatch.created_at.desc()).limit(limit).all()
    return [
        {
            "id": b.id,
            "filename": b.filename,
            "source_type": b.source_type,
            "is_sample": b.is_sample,
            "total_rows": b.total_rows,
            "inserted_rows": b.inserted_rows,
            "skipped_duplicates": b.skipped_duplicates,
            "error_rows": b.error_rows,
            "warning_rows": b.warning_rows,
            "notes": b.notes,
            "uploaded_by": b.uploaded_by.full_name if b.uploaded_by else "System",
            "created_at": b.created_at.isoformat(),
        }
        for b in batches
    ]
