from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.modules.ai_copilot import copilot_service, ocr_service, schemas
from app.modules.user_access_control.services.authorization import require_permission

router = APIRouter(prefix="/ai", tags=["AI Copilot & Invoice OCR"])


# ---------------------------------------------------------------------------
# LLM-Powered RBAC-Aware Nova Copilot
# ---------------------------------------------------------------------------


@router.get("/status")
def get_ai_status(
    _current_user: User = Depends(get_current_user),
):
    return copilot_service.get_ai_runtime_status()


@router.get("/copilot/sessions", response_model=list[schemas.CopilotSessionOut])
def list_copilot_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return copilot_service.list_sessions(db, current_user)


@router.post("/copilot/sessions", response_model=schemas.CopilotSessionOut, status_code=status.HTTP_201_CREATED)
def create_copilot_session(
    payload: schemas.CopilotSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return copilot_service.create_session(
        db,
        current_user,
        title=payload.title,
        language_pref=payload.language_pref,
    )


@router.get("/copilot/sessions/{session_no}/messages", response_model=list[schemas.CopilotMessageOut])
def get_copilot_messages(
    session_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return copilot_service.get_session_messages(db, current_user, session_no)


@router.post("/copilot/chat", response_model=schemas.CopilotChatResponse)
def send_copilot_prompt(
    payload: schemas.CopilotChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return copilot_service.run_copilot_turn(
        db,
        current_user,
        prompt=payload.prompt,
        session_no=payload.session_no,
        language=payload.language,
    )


# ---------------------------------------------------------------------------
# AI Invoice OCR & Automated 3-Way Matching
# ---------------------------------------------------------------------------


@router.get("/invoice-ocr/purchase-orders", response_model=list[schemas.PurchaseOrderSummaryOut])
def list_matchable_purchase_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pr.invoice-entry", "VIEW")),
):
    return ocr_service.list_purchase_orders_for_matching(db, current_user.company_no, current_user.user_no)


@router.get("/invoice-ocr/matches", response_model=list[schemas.InvoiceMatchOut])
def list_invoice_ocr_matches(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pr.invoice-entry", "VIEW")),
):
    return ocr_service.list_invoice_matches(db, current_user.company_no, current_user.user_no)


@router.post("/invoice-ocr/analyze", response_model=schemas.InvoiceMatchOut, status_code=status.HTTP_201_CREATED)
def analyze_invoice_json(
    payload: schemas.InvoiceOcrAnalyzeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pr.invoice-entry", "ADD")),
):
    lines = [ln.model_dump() for ln in payload.extracted_lines] if payload.extracted_lines else None
    return ocr_service.analyze_and_match_invoice(
        db,
        current_user,
        po_no=payload.po_no,
        po_code=payload.po_code,
        invoice_number=payload.invoice_number,
        supplier_name=payload.supplier_name,
        invoice_date=payload.invoice_date,
        currency_code=payload.currency_code,
        raw_text=payload.raw_text,
        source_filename=payload.source_filename,
        extracted_lines=lines,
        tax_amount=payload.tax_amount,
    )


@router.post("/invoice-ocr/upload", response_model=schemas.InvoiceMatchOut, status_code=status.HTTP_201_CREATED)
async def upload_invoice_for_ocr(
    file: UploadFile = File(...),
    po_no: int | None = Form(default=None),
    po_code: str | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pr.invoice-entry", "ADD")),
):
    raw_bytes = await file.read()
    if len(raw_bytes) > 10 * 1024 * 1024:
        from fastapi import HTTPException

        raise HTTPException(status_code=413, detail="Invoice file exceeds 10 MB limit")

    return ocr_service.analyze_and_match_invoice(
        db,
        current_user,
        po_no=po_no,
        po_code=po_code,
        source_filename=file.filename or "uploaded-invoice",
        file_bytes=raw_bytes,
        content_type=file.content_type or "application/octet-stream",
    )


@router.post("/invoice-ocr/matches/{match_no}/decide", response_model=schemas.InvoiceMatchOut)
def decide_invoice_match(
    match_no: int,
    payload: schemas.InvoiceMatchDecisionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pr.invoice-entry", "APPROVE")),
):
    return ocr_service.decide_invoice_match(
        db,
        current_user,
        match_no,
        decision=payload.decision,
        notes=payload.notes,
    )
