from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.models.auth import User
from app.modules.material_management import service

router = APIRouter(prefix="/material-management", tags=["Material Management"])


@router.get("/overview", response_model=service.MaterialManagementOverview)
def read_material_management_overview(
    _current_user: User = Depends(get_current_user),
):
    return service.get_overview()


@router.get("/menu")
def read_material_management_menu(
    _current_user: User = Depends(get_current_user),
):
    return {
        "module": "Material Management",
        "code": "MM",
        "structure": service.MATERIAL_MANAGEMENT_MENU,
    }
