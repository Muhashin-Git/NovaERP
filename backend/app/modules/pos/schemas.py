from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class PosShiftSyncItem(BaseModel):
    shiftId: str
    terminalId: str
    branchName: str
    cashierName: str = "Cashier"
    openingFloat: float = 0
    closingCounted: float | None = None
    status: str = "OPEN"
    openedAt: str | None = None
    closedAt: str | None = None
    events: list[dict[str, Any]] = Field(default_factory=list)


class PosReceiptSyncItem(BaseModel):
    id: str
    receiptNumber: str
    shiftId: str | None = None
    branchId: str | None = None
    branchName: str | None = None
    cashierName: str | None = None
    customerName: str | None = None
    channel: str = "IN_STORE"
    subtotal: float = 0
    discountTotal: float = 0
    taxTotal: float = 0
    deliveryFee: float = 0
    grandTotal: float = 0
    paidTotal: float = 0
    changeDue: float = 0
    status: str = "PAID"
    syncedFromOffline: bool = False
    items: list[dict[str, Any]] = Field(default_factory=list)
    tenders: list[dict[str, Any]] = Field(default_factory=list)
    refunds: list[dict[str, Any]] = Field(default_factory=list)
    fulfillment: dict[str, Any] | None = None
    issuedAt: str | None = None


class PosBatchSyncRequest(BaseModel):
    receipts: list[PosReceiptSyncItem] = Field(default_factory=list)
    shifts: list[PosShiftSyncItem] = Field(default_factory=list)
