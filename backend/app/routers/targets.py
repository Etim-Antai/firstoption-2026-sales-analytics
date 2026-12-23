from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..analytics import get_target_monitoring
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..models import MonthlyTarget, User
from ..schemas import TargetOut, TargetUpsert

router = APIRouter(prefix="/api/targets", tags=["Targets"])


@router.get("/monitoring")
def target_monitoring(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    year: int = Query(default=2026, ge=2020, le=2100),
    month: int | None = Query(default=None, ge=1, le=12),
    scope_type: str | None = Query(default=None, pattern="^(branch|salesperson)$"),
    include_sample: bool = Query(default=False),
    only_sample: bool = Query(default=False),
):
    return get_target_monitoring(
        db,
        year=year,
        month=month,
        scope_type=scope_type,
        include_sample=include_sample,
        only_sample=only_sample,
        user_branch_scope=user.branch_scope,
    )


@router.post("", response_model=TargetOut)
def upsert_target(
    payload: TargetUpsert,
    user: Annotated[User, Depends(require_roles("admin", "manager"))],
    db: Annotated[Session, Depends(get_db)],
):
    scope_name = payload.scope_name.strip()
    existing = (
        db.query(MonthlyTarget)
        .filter(
            MonthlyTarget.year == payload.year,
            MonthlyTarget.month == payload.month,
            MonthlyTarget.scope_type == payload.scope_type,
            MonthlyTarget.scope_name == scope_name,
            MonthlyTarget.is_sample == payload.is_sample,
        )
        .first()
    )
    if existing:
        existing.target_revenue = payload.target_revenue
        existing.target_invoices = payload.target_invoices
        existing.target_new_customers = payload.target_new_customers
        existing.notes = payload.notes
        existing.updated_by_id = user.id
        db.commit()
        db.refresh(existing)
        return TargetOut.model_validate(existing)

    target = MonthlyTarget(
        year=payload.year,
        month=payload.month,
        scope_type=payload.scope_type,
        scope_name=scope_name,
        target_revenue=payload.target_revenue,
        target_invoices=payload.target_invoices,
        target_new_customers=payload.target_new_customers,
        is_sample=payload.is_sample,
        notes=payload.notes,
        updated_by_id=user.id,
    )
    db.add(target)
    db.commit()
    db.refresh(target)
    return TargetOut.model_validate(target)


@router.delete("/{target_id}")
def delete_target(
    target_id: int,
    _user: Annotated[User, Depends(require_roles("admin", "manager"))],
    db: Annotated[Session, Depends(get_db)],
):
    target = db.get(MonthlyTarget, target_id)
    if not target:
        raise HTTPException(status_code=404, detail="Target not found.")
    db.delete(target)
    db.commit()
    return {"deleted": True, "id": target_id}
