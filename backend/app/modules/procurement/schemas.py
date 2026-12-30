from pydantic import BaseModel


class ProcurementOverview(BaseModel):
    module: str
    code: str
    setup_count: int
    transaction_count: int
    report_count: int
    supplier_count: int = 0
    open_rfq_count: int = 0
    purchase_order_count: int = 0
    pending_invoice_matches: int = 0
    status: str
