from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class SupplierCreatePayload(BaseModel):
    supplier_code: str = Field(..., min_length=2, max_length=30)
    supplier_name: str = Field(..., min_length=2, max_length=180)
    contact_person: str | None = None
    email: str | None = None
    phone: str | None = None
    tax_id: str | None = None
    address: str | None = None
    category: str | None = None
    payment_terms: str = "Net 30"


class RfqLineInput(BaseModel):
    item_code: str | None = None
    item_name: str
    uom: str = "PCS"
    qty: float = Field(..., gt=0)
    target_price: float = Field(default=0, ge=0)


class RfqCreatePayload(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    department_name: str = "Central Procurement"
    description: str | None = None
    currency_code: str = "USD"
    closing_days: int = Field(default=10, ge=1, le=90)
    items: list[RfqLineInput] = Field(..., min_length=1)


class VendorBidCreatePayload(BaseModel):
    supplier_no: int
    quoted_total: float = Field(..., gt=0)
    tax_amount: float = Field(default=0, ge=0)
    discount_amount: float = Field(default=0, ge=0)
    delivery_lead_days: int = Field(default=7, ge=1, le=120)
    warranty_terms: str | None = "12 Months Standard"
    notes: str | None = None
    items: list[dict[str, Any]] = Field(default_factory=list)


class VendorPortalInvoiceSubmit(BaseModel):
    po_no: int
    invoice_number: str = Field(..., min_length=3, max_length=80)
    invoice_date: str | None = None
    tax_amount: float | None = None
    lines: list[dict[str, Any]] | None = None
    notes: str | None = None
