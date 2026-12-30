from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# AI Copilot Schemas
# ---------------------------------------------------------------------------


class CopilotSessionCreate(BaseModel):
    title: str = Field(default="New Copilot Session", max_length=200)
    language_pref: str = Field(default="auto", max_length=16)


class CopilotChatRequest(BaseModel):
    session_no: int | None = None
    prompt: str = Field(..., min_length=1, max_length=4000)
    language: str = Field(default="auto", max_length=16)


class CopilotToolExecution(BaseModel):
    tool_name: str
    permission_checked: str
    allowed: bool
    summary: str
    records_count: int = 0


class CopilotSuggestedAction(BaseModel):
    label: str
    href: str | None = None
    prompt: str | None = None
    kind: str = "navigate"  # navigate | prompt | action


class CopilotMessageOut(BaseModel):
    message_no: int
    session_no: int
    role: str
    content: str
    provider: str | None = None
    model_name: str | None = None
    tool_calls: list[CopilotToolExecution] = []
    citations: list[dict[str, Any]] = []
    suggested_actions: list[CopilotSuggestedAction] = []
    rbac_scope: dict[str, Any] = {}
    latency_ms: int | None = None
    created_at: datetime | None = None


class CopilotSessionOut(BaseModel):
    session_no: int
    title: str
    provider: str
    model_name: str
    language_pref: str
    last_message_at: datetime | None = None
    message_count: int = 0


class CopilotChatResponse(BaseModel):
    session: CopilotSessionOut
    user_message: CopilotMessageOut
    assistant_message: CopilotMessageOut
    ai_status: dict[str, Any]


# ---------------------------------------------------------------------------
# AI Invoice OCR & 3-Way Matching Schemas
# ---------------------------------------------------------------------------


class InvoiceLineInput(BaseModel):
    item_code: str | None = None
    item_name: str
    qty: float = Field(..., ge=0)
    unit_price: float = Field(..., ge=0)
    line_total: float | None = None


class InvoiceOcrAnalyzeRequest(BaseModel):
    po_no: int | None = None
    po_code: str | None = None
    invoice_number: str | None = None
    supplier_name: str | None = None
    invoice_date: str | None = None
    currency_code: str = "USD"
    raw_text: str | None = None
    source_filename: str | None = None
    extracted_lines: list[InvoiceLineInput] | None = None
    tax_amount: float | None = None


class InvoiceMatchDecisionRequest(BaseModel):
    decision: str = Field(..., pattern="^(APPROVED|DISPUTED)$")
    notes: str | None = Field(default=None, max_length=1000)


class PurchaseOrderSummaryOut(BaseModel):
    po_no: int
    po_code: str
    supplier_no: int | None = None
    supplier_name: str
    currency_code: str
    subtotal_amount: float
    tax_amount: float
    total_amount: float
    status: str
    grn_no: int | None = None
    grn_code: str | None = None
    grn_qa_status: str | None = None
    lines: list[dict[str, Any]] = []


class InvoiceMatchOut(BaseModel):
    match_no: int
    invoice_number: str
    po_no: int | None = None
    po_code: str | None = None
    grn_no: int | None = None
    grn_code: str | None = None
    supplier_no: int | None = None
    supplier_name: str | None = None
    invoice_date: str | None = None
    currency_code: str
    extracted_subtotal: float
    extracted_tax: float
    extracted_total: float
    po_total: float
    grn_total: float
    variance_amount: float
    variance_percent: float
    ocr_confidence: float
    ocr_engine: str
    source_filename: str | None = None
    match_status: str
    approval_status: str
    approved_by: int | None = None
    approved_at: datetime | None = None
    discrepancies: list[dict[str, Any]] = []
    line_comparison: list[dict[str, Any]] = []
    raw_ocr_text: str | None = None
    notes: str | None = None
    created_at: datetime | None = None
