from __future__ import annotations

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=1)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    role: str
    branch_scope: str | None = None
    is_active: bool
    created_at: datetime


class UserCreate(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    role: str = Field(default="viewer", pattern="^(admin|manager|analyst|viewer)$")
    branch_scope: str | None = None


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=255)
    role: str | None = Field(default=None, pattern="^(admin|manager|analyst|viewer)$")
    branch_scope: str | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class TargetUpsert(BaseModel):
    year: int = Field(..., ge=2020, le=2100)
    month: int = Field(..., ge=1, le=12)
    scope_type: str = Field(..., pattern="^(branch|salesperson)$")
    scope_name: str = Field(..., min_length=1, max_length=120)
    target_revenue: float = Field(..., ge=0)
    target_invoices: int | None = Field(default=None, ge=0)
    target_new_customers: int | None = Field(default=None, ge=0)
    is_sample: bool = False
    notes: str | None = Field(default=None, max_length=500)


class TargetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    year: int
    month: int
    scope_type: str
    scope_name: str
    target_revenue: float
    target_invoices: int | None
    target_new_customers: int | None
    is_sample: bool
    notes: str | None
    updated_at: datetime


class SaleRecordPatch(BaseModel):
    sale_date: date | None = None
    sales_person: str | None = None
    branch: str | None = None
    customer: str | None = None
    customer_status: str | None = Field(default=None, pattern="^(New|Returning|Unclassified)$")
    customer_category: str | None = None
    invoice_number: str | None = None
    item: str | None = None
    quantity: float | None = Field(default=None, gt=0)
    rate: float | None = Field(default=None, ge=0)
    total: float | None = None


class UploadCommitRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    is_sample: bool = False
    skip_warnings: bool = False
    rows: list[dict]
