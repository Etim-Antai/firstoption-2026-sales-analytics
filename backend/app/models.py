from __future__ import annotations

from datetime import date, datetime, timezone
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(50), nullable=False, default="viewer")  # admin | manager | analyst | viewer
    branch_scope: Mapped[str | None] = mapped_column(String(100), nullable=True)  # optional branch restriction for managers
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class UploadBatch(Base):
    __tablename__ = "upload_batches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    source_type: Mapped[str] = mapped_column(String(50), nullable=False, default="upload")  # initial_import | upload | sample_seed
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    total_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    inserted_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    skipped_duplicates: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    warning_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploaded_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    uploaded_by: Mapped[User | None] = relationship("User")


class SaleRecord(Base):
    __tablename__ = "sales_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    month: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    sale_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)

    sales_person: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    branch: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    customer: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    customer_key: Mapped[str] = mapped_column(String(255), nullable=False, index=True)

    raw_status: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    customer_status: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # New | Returning | Unclassified

    raw_category: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    customer_category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)  # Installer | End User | Corporate | Online | Partner | Unclassified

    invoice_number: Mapped[str] = mapped_column(String(120), nullable=False, default="", index=True)
    item: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    item_display: Mapped[str] = mapped_column(String(500), nullable=False, index=True)
    product_category: Mapped[str] = mapped_column(String(120), nullable=False, index=True)

    quantity: Mapped[float] = mapped_column(Numeric(14, 3), nullable=False)
    rate: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)
    total: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)

    is_discount: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    data_flags: Mapped[str] = mapped_column(String(500), default="", nullable=False)  # comma-separated flags
    row_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)

    upload_batch_id: Mapped[int | None] = mapped_column(ForeignKey("upload_batches.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    __table_args__ = (
        Index("ix_sales_date_branch_sample", "sale_date", "branch", "is_sample"),
        Index("ix_sales_year_month_sample", "year", "month", "is_sample"),
        UniqueConstraint("row_hash", "is_sample", name="uq_sales_row_hash_sample"),
    )


class MonthlyTarget(Base):
    __tablename__ = "monthly_targets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    month: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    scope_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)  # branch | salesperson
    scope_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    target_revenue: Mapped[float] = mapped_column(Numeric(16, 2), nullable=False)
    target_invoices: Mapped[int | None] = mapped_column(Integer, nullable=True)
    target_new_customers: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)
    updated_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    __table_args__ = (
        UniqueConstraint("year", "month", "scope_type", "scope_name", "is_sample", name="uq_monthly_target_scope"),
    )
