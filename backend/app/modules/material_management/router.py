from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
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


# ---------------------------------------------------------------------------
# MM_UOMINFO CRUD
# ---------------------------------------------------------------------------


@router.get("/uoms", response_model=list[service.MMUomInfoOut])
def list_mm_uoms(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_uoms(db, current_user)


@router.post(
    "/uoms",
    response_model=service.MMUomInfoOut,
    status_code=status.HTTP_201_CREATED,
)
def create_mm_uom(
    payload: service.MMUomInfoPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_uom(db, payload, current_user)


@router.put("/uoms/{uom_no}", response_model=service.MMUomInfoOut)
def update_mm_uom(
    uom_no: int,
    payload: service.MMUomInfoPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_uom(db, uom_no, payload, current_user)


@router.delete("/uoms/{uom_no}")
def delete_mm_uom(
    uom_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.delete_uom(db, uom_no, current_user)


# ---------------------------------------------------------------------------
# MM_ITEMGROUP CRUD
# ---------------------------------------------------------------------------


@router.get("/groups", response_model=list[service.MMItemGroupOut])
def list_mm_groups(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_groups(db, current_user)


@router.post(
    "/groups",
    response_model=service.MMItemGroupOut,
    status_code=status.HTTP_201_CREATED,
)
def create_mm_group(
    payload: service.MMItemGroupPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_group(db, payload, current_user)


@router.put("/groups/{group_no}", response_model=service.MMItemGroupOut)
def update_mm_group(
    group_no: int,
    payload: service.MMItemGroupPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_group(db, group_no, payload, current_user)


@router.delete("/groups/{group_no}")
def delete_mm_group(
    group_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.delete_group(db, group_no, current_user)


# ---------------------------------------------------------------------------
# MM_ITEMTYPE CRUD
# ---------------------------------------------------------------------------


@router.get("/item-types", response_model=list[service.MMItemTypeOut])
def list_mm_item_types(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_item_types(db, current_user)


@router.post(
    "/item-types",
    response_model=service.MMItemTypeOut,
    status_code=status.HTTP_201_CREATED,
)
def create_mm_item_type(
    payload: service.MMItemTypePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_item_type(db, payload, current_user)


@router.put("/item-types/{type_no}", response_model=service.MMItemTypeOut)
def update_mm_item_type(
    type_no: int,
    payload: service.MMItemTypePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_item_type(db, type_no, payload, current_user)


@router.delete("/item-types/{type_no}")
def delete_mm_item_type(
    type_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.delete_item_type(db, type_no, current_user)


# ---------------------------------------------------------------------------
# MM_RETURNTYPE CRUD
# ---------------------------------------------------------------------------


@router.get("/return-types", response_model=list[service.MMReturnTypeOut])
def list_mm_return_types(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_return_types(db, current_user)


@router.post(
    "/return-types",
    response_model=service.MMReturnTypeOut,
    status_code=status.HTTP_201_CREATED,
)
def create_mm_return_type(
    payload: service.MMReturnTypePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_return_type(db, payload, current_user)


@router.put("/return-types/{rettype_no}", response_model=service.MMReturnTypeOut)
def update_mm_return_type(
    rettype_no: int,
    payload: service.MMReturnTypePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_return_type(db, rettype_no, payload, current_user)


@router.delete("/return-types/{rettype_no}")
def delete_mm_return_type(
    rettype_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.delete_return_type(db, rettype_no, current_user)


# ---------------------------------------------------------------------------
# HR_DEPTINFO (Store Setup) CRUD
# ---------------------------------------------------------------------------


@router.get("/stores", response_model=list[service.HRDeptInfoOut])
def list_mm_stores(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_stores(db, current_user)


@router.post(
    "/stores",
    response_model=service.HRDeptInfoOut,
    status_code=status.HTTP_201_CREATED,
)
def create_mm_store(
    payload: service.HRDeptInfoPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_store(db, payload, current_user)


@router.put("/stores/{dept_no}", response_model=service.HRDeptInfoOut)
def update_mm_store(
    dept_no: int,
    payload: service.HRDeptInfoPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_store(db, dept_no, payload, current_user)


@router.delete("/stores/{dept_no}")
def delete_mm_store(
    dept_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.delete_store(db, dept_no, current_user)


# ---------------------------------------------------------------------------
# MM_ITEMINFO CRUD
# ---------------------------------------------------------------------------


@router.get("/items", response_model=list[service.MMItemInfoOut])
def list_mm_items(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_items(db, current_user)


@router.post(
    "/items",
    response_model=service.MMItemInfoOut,
    status_code=status.HTTP_201_CREATED,
)
def create_mm_item(
    payload: service.MMItemInfoPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_item(db, payload, current_user)


@router.put("/items/{item_no}", response_model=service.MMItemInfoOut)
def update_mm_item(
    item_no: int,
    payload: service.MMItemInfoPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_item(db, item_no, payload, current_user)


@router.delete("/items/{item_no}")
def delete_mm_item(
    item_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.delete_item(db, item_no, current_user)
