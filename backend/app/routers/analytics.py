from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..analytics import (
    SalesFilters,
    get_branch_performance,
    get_customer_analysis,
    get_data_quality_summary,
    get_filter_options,
    get_overview,
    get_product_analysis,
    get_salesperson_performance,
)
from ..auth import get_current_user
from ..database import get_db
from ..models import User

router = APIRouter(prefix="/api", tags=["Analytics"])


def _build_filters(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    year: int | None = Query(default=None),
    branch: str | None = Query(default=None),
    sales_person: str | None = Query(default=None),
    product: str | None = Query(default=None),
    product_category: str | None = Query(default=None),
    customer_category: str | None = Query(default=None),
    customer_status: str | None = Query(default=None),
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
        include_sample=include_sample,
        only_sample=only_sample,
    )


@router.get("/filters")
def filters(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    include_sample: bool = Query(default=False),
    only_sample: bool = Query(default=False),
):
    return get_filter_options(db, include_sample=include_sample, only_sample=only_sample, user_branch_scope=user.branch_scope)


@router.get("/overview")
def overview(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    f: Annotated[SalesFilters, Depends(_build_filters)],
):
    return get_overview(db, f, user_branch_scope=user.branch_scope)


@router.get("/branches")
def branches(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    f: Annotated[SalesFilters, Depends(_build_filters)],
):
    return get_branch_performance(db, f, user_branch_scope=user.branch_scope)


@router.get("/salespersons")
def salespersons(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    f: Annotated[SalesFilters, Depends(_build_filters)],
):
    return get_salesperson_performance(db, f, user_branch_scope=user.branch_scope)


@router.get("/products")
def products(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    f: Annotated[SalesFilters, Depends(_build_filters)],
):
    return get_product_analysis(db, f, user_branch_scope=user.branch_scope)


@router.get("/customers")
def customers(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    f: Annotated[SalesFilters, Depends(_build_filters)],
):
    return get_customer_analysis(db, f, user_branch_scope=user.branch_scope)


@router.get("/data-quality")
def data_quality(
    _user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    include_sample: bool = Query(default=False),
    only_sample: bool = Query(default=False),
):
    return get_data_quality_summary(db, include_sample=include_sample, only_sample=only_sample)
