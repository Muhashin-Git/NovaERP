from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.models.auth import User
from app.modules.procurement import schemas, service

router = APIRouter(prefix="/procurement", tags=["Procurement"])


@router.get("/overview", response_model=schemas.ProcurementOverview)
def read_procurement_overview(
    _current_user: User = Depends(get_current_user),
):
    return service.get_overview()


@router.get("/menu")
def read_procurement_menu(
    _current_user: User = Depends(get_current_user),
):
    return {
        "module": "Procurement",
        "code": "PR",
        "structure": service.PROCUREMENT_MENU,
    }
