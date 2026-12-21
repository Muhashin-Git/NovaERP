from pydantic import BaseModel


class ProcurementOverview(BaseModel):
    module: str
    code: str
    setup_count: int
    transaction_count: int
    report_count: int
    status: str
