from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.modules.procurement import schemas, service

router = APIRouter(prefix="/procurement", tags=["Procurement"])


@router.get("/overview", response_model=schemas.ProcurementOverview)
def read_procurement_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.get_overview(db=db, company_no=current_user.company_no)


@router.get("/menu")
def read_procurement_menu(
    _current_user: User = Depends(get_current_user),
):
    return {
        "module": "Procurement",
        "code": "PR",
        "structure": service.PROCUREMENT_MENU,
    }
