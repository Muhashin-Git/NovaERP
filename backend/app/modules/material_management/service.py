from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional

from fastapi import HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.auth import User
from app.models.material_management import (
    HRDeptInfo,
    MMItemGroup,
    MMItemInfo,
    MMItemType,
    MMReturnType,
    MMUomInfo,
)


class MaterialManagementOverview(BaseModel):
    module: str
    code: str
    setup_count: int
    transaction_count: int
    report_count: int
    status: str


MATERIAL_MANAGEMENT_MENU = {
    "forms": {
        "setup": [
            "all-setup",
            "store-setup",
        ],
        "transaction": [
            "opening-balance",
            "purchase-requisition",
            "goods-received-from-supplier",
            "quality-assurance",
            "external-return",
            "internal-requisition",
            "requisition-verify",
            "issue-by-store",
            "consumption",
            "stock-audit",
            "reconciliation",
            "stock-transaction",
            "stock-summary",
            "stock-department-summary",
            "expirable-item-list",
            "stock-adjustment",
        ],
    },
    "reports": [
        "issue-report",
        "opening-balance",
        "qa-pending-list",
        "department-wise-stock-summary",
        "internal-requisition-report",
        "issue-receive",
        "item-consumption-with-price",
        "item-stock-and-stock-value",
        "goods-received-report",
        "issue-receive-pending",
        "purchase-requisition-report",
        "material-receive-report",
        "stock-audit-variance-current-price",
        "stock-audit-variance-avg-price",
    ],
}


def get_overview() -> MaterialManagementOverview:
    return MaterialManagementOverview(
        module="Material Management",
        code="MM",
        setup_count=len(MATERIAL_MANAGEMENT_MENU["forms"]["setup"]),
        transaction_count=len(MATERIAL_MANAGEMENT_MENU["forms"]["transaction"]),
        report_count=len(MATERIAL_MANAGEMENT_MENU["reports"]),
        status="ready",
    )


# ---------------------------------------------------------------------------
# MM_UOMINFO (Unit of Measure Setup)
# ---------------------------------------------------------------------------


class MMUomInfoPayload(BaseModel):
    uom_code: str = Field(..., min_length=1, max_length=10)
    uom_name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = Field(default=None, max_length=500)
    is_fraction: Literal["Y", "N"] = "N"
    is_active: int = Field(default=1, ge=0, le=1)

    @field_validator("uom_code")
    @classmethod
    def normalize_uom_code(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("UoM Code is required.")
        return cleaned

    @field_validator("uom_name")
    @classmethod
    def normalize_uom_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("UoM Name is required.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_uom_description(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class MMUomInfoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    uom_no: int
    uom_code: str
    uom_name: str
    description: Optional[str] = None
    is_fraction: Literal["Y", "N"] = "N"
    is_active: int = 1
    created_by: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_by: Optional[int] = None
    update_at: Optional[datetime] = None
    company_no: int = 1


def _serialize_uom(row: MMUomInfo) -> MMUomInfoOut:
    fraction_flag = (row.is_fraction or "N").strip().upper()
    return MMUomInfoOut(
        uom_no=row.uom_no,
        uom_code=row.uom_code or "",
        uom_name=row.uom_name or "",
        description=row.description,
        is_fraction="Y" if fraction_flag == "Y" else "N",
        is_active=row.is_active if row.is_active is not None else 1,
        created_by=row.created_by,
        created_at=row.created_at,
        updated_by=row.updated_by,
        update_at=row.update_at,
        company_no=row.company_no,
    )


def list_uoms(db: Session, current_user: User) -> list[MMUomInfoOut]:
    rows = (
        db.query(MMUomInfo)
        .filter(MMUomInfo.company_no == current_user.company_no)
        .order_by(MMUomInfo.uom_no.desc())
        .all()
    )
    return [_serialize_uom(r) for r in rows]


def create_uom(
    db: Session,
    payload: MMUomInfoPayload,
    current_user: User,
) -> MMUomInfoOut:
    duplicate = (
        db.query(MMUomInfo)
        .filter(
            MMUomInfo.company_no == current_user.company_no,
            func.upper(MMUomInfo.uom_code) == payload.uom_code.upper(),
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'UoM Code "{payload.uom_code}" already exists.',
        )

    uom = MMUomInfo(
        uom_code=payload.uom_code,
        uom_name=payload.uom_name,
        description=payload.description,
        is_fraction=payload.is_fraction,
        is_active=payload.is_active,
        created_by=current_user.user_no,
        created_at=datetime.now(),
        updated_by=None,
        update_at=None,
        company_no=current_user.company_no,
    )
    db.add(uom)
    db.commit()
    db.refresh(uom)
    return _serialize_uom(uom)


def update_uom(
    db: Session,
    uom_no: int,
    payload: MMUomInfoPayload,
    current_user: User,
) -> MMUomInfoOut:
    uom = (
        db.query(MMUomInfo)
        .filter(
            MMUomInfo.uom_no == uom_no,
            MMUomInfo.company_no == current_user.company_no,
        )
        .first()
    )
    if not uom:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="UoM record not found.",
        )

    duplicate = (
        db.query(MMUomInfo)
        .filter(
            MMUomInfo.company_no == current_user.company_no,
            func.upper(MMUomInfo.uom_code) == payload.uom_code.upper(),
            MMUomInfo.uom_no != uom_no,
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'UoM Code "{payload.uom_code}" already exists.',
        )

    uom.uom_code = payload.uom_code
    uom.uom_name = payload.uom_name
    uom.description = payload.description
    uom.is_fraction = payload.is_fraction
    uom.is_active = payload.is_active
    uom.updated_by = current_user.user_no
    uom.update_at = datetime.now()

    db.commit()
    db.refresh(uom)
    return _serialize_uom(uom)


def delete_uom(db: Session, uom_no: int, current_user: User) -> dict:
    uom = (
        db.query(MMUomInfo)
        .filter(
            MMUomInfo.uom_no == uom_no,
            MMUomInfo.company_no == current_user.company_no,
        )
        .first()
    )
    if not uom:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="UoM record not found.",
        )

    # Clear uom_no on any MM_ITEMINFO rows referencing this UoM
    (
        db.query(MMItemInfo)
        .filter(
            MMItemInfo.company_no == current_user.company_no,
            MMItemInfo.uom_no == uom_no,
        )
        .update({MMItemInfo.uom_no: None}, synchronize_session=False)
    )

    db.delete(uom)
    db.commit()
    return {"deleted": True, "uom_no": uom_no}


# ---------------------------------------------------------------------------
# MM_ITEMGROUP (Item Group Setup)
# ---------------------------------------------------------------------------


class MMItemGroupPayload(BaseModel):
    group_name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = Field(default=None, max_length=500)
    is_active: int = Field(default=1, ge=0, le=1)

    @field_validator("group_name")
    @classmethod
    def normalize_group_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Group Name is required.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_group_description(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class MMItemGroupOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    group_no: int
    group_name: str
    description: Optional[str] = None
    is_active: int = 1
    created_by: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_by: Optional[int] = None
    update_at: Optional[datetime] = None
    company_no: int = 1


def _serialize_group(row: MMItemGroup) -> MMItemGroupOut:
    return MMItemGroupOut(
        group_no=row.group_no,
        group_name=row.group_name or "",
        description=row.description,
        is_active=row.is_active if row.is_active is not None else 1,
        created_by=row.created_by,
        created_at=row.created_at,
        updated_by=row.updated_by,
        update_at=row.update_at,
        company_no=row.company_no,
    )


def list_groups(db: Session, current_user: User) -> list[MMItemGroupOut]:
    rows = (
        db.query(MMItemGroup)
        .filter(MMItemGroup.company_no == current_user.company_no)
        .order_by(MMItemGroup.group_no.desc())
        .all()
    )
    return [_serialize_group(r) for r in rows]


def create_group(
    db: Session,
    payload: MMItemGroupPayload,
    current_user: User,
) -> MMItemGroupOut:
    duplicate = (
        db.query(MMItemGroup)
        .filter(
            MMItemGroup.company_no == current_user.company_no,
            func.upper(MMItemGroup.group_name) == payload.group_name.upper(),
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'Item Group "{payload.group_name}" already exists.',
        )

    group = MMItemGroup(
        group_name=payload.group_name,
        description=payload.description,
        is_active=payload.is_active,
        created_by=current_user.user_no,
        created_at=datetime.now(),
        updated_by=None,
        update_at=None,
        company_no=current_user.company_no,
    )
    db.add(group)
    db.commit()
    db.refresh(group)
    return _serialize_group(group)


def update_group(
    db: Session,
    group_no: int,
    payload: MMItemGroupPayload,
    current_user: User,
) -> MMItemGroupOut:
    group = (
        db.query(MMItemGroup)
        .filter(
            MMItemGroup.group_no == group_no,
            MMItemGroup.company_no == current_user.company_no,
        )
        .first()
    )
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item Group record not found.",
        )

    duplicate = (
        db.query(MMItemGroup)
        .filter(
            MMItemGroup.company_no == current_user.company_no,
            func.upper(MMItemGroup.group_name) == payload.group_name.upper(),
            MMItemGroup.group_no != group_no,
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'Item Group "{payload.group_name}" already exists.',
        )

    group.group_name = payload.group_name
    group.description = payload.description
    group.is_active = payload.is_active
    group.updated_by = current_user.user_no
    group.update_at = datetime.now()

    db.commit()
    db.refresh(group)
    return _serialize_group(group)


def delete_group(db: Session, group_no: int, current_user: User) -> dict:
    group = (
        db.query(MMItemGroup)
        .filter(
            MMItemGroup.group_no == group_no,
            MMItemGroup.company_no == current_user.company_no,
        )
        .first()
    )
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item Group record not found.",
        )

    # Clear group_no on any MM_ITEMINFO rows referencing this group
    (
        db.query(MMItemInfo)
        .filter(
            MMItemInfo.company_no == current_user.company_no,
            MMItemInfo.group_no == group_no,
        )
        .update({MMItemInfo.group_no: None}, synchronize_session=False)
    )

    db.delete(group)
    db.commit()
    return {"deleted": True, "group_no": group_no}


# ---------------------------------------------------------------------------
# MM_ITEMTYPE (Item Type Setup)
# ---------------------------------------------------------------------------


class MMItemTypePayload(BaseModel):
    type_name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = Field(default=None, max_length=1000)
    is_active: int = Field(default=1, ge=0, le=1)

    @field_validator("type_name")
    @classmethod
    def normalize_type_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Item Type Name is required.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_type_description(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class MMItemTypeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    type_no: int
    type_name: str
    description: Optional[str] = None
    is_active: int = 1
    created_by: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_by: Optional[int] = None
    update_at: Optional[datetime] = None
    company_no: int = 1


def _serialize_item_type(row: MMItemType) -> MMItemTypeOut:
    return MMItemTypeOut(
        type_no=row.type_no,
        type_name=row.type_name or "",
        description=row.description,
        is_active=row.is_active if row.is_active is not None else 1,
        created_by=row.created_by,
        created_at=row.created_at,
        updated_by=row.updated_by,
        update_at=row.update_at,
        company_no=row.company_no,
    )


def list_item_types(db: Session, current_user: User) -> list[MMItemTypeOut]:
    rows = (
        db.query(MMItemType)
        .filter(MMItemType.company_no == current_user.company_no)
        .order_by(MMItemType.type_no.desc())
        .all()
    )
    return [_serialize_item_type(r) for r in rows]


def create_item_type(
    db: Session,
    payload: MMItemTypePayload,
    current_user: User,
) -> MMItemTypeOut:
    duplicate = (
        db.query(MMItemType)
        .filter(
            MMItemType.company_no == current_user.company_no,
            func.upper(MMItemType.type_name) == payload.type_name.upper(),
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'Item Type "{payload.type_name}" already exists.',
        )

    item_type = MMItemType(
        type_name=payload.type_name,
        description=payload.description,
        is_active=payload.is_active,
        created_by=current_user.user_no,
        created_at=datetime.now(),
        updated_by=None,
        update_at=None,
        company_no=current_user.company_no,
    )
    db.add(item_type)
    db.commit()
    db.refresh(item_type)
    return _serialize_item_type(item_type)


def update_item_type(
    db: Session,
    type_no: int,
    payload: MMItemTypePayload,
    current_user: User,
) -> MMItemTypeOut:
    item_type = (
        db.query(MMItemType)
        .filter(
            MMItemType.type_no == type_no,
            MMItemType.company_no == current_user.company_no,
        )
        .first()
    )
    if not item_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item Type record not found.",
        )

    duplicate = (
        db.query(MMItemType)
        .filter(
            MMItemType.company_no == current_user.company_no,
            func.upper(MMItemType.type_name) == payload.type_name.upper(),
            MMItemType.type_no != type_no,
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'Item Type "{payload.type_name}" already exists.',
        )

    item_type.type_name = payload.type_name
    item_type.description = payload.description
    item_type.is_active = payload.is_active
    item_type.updated_by = current_user.user_no
    item_type.update_at = datetime.now()

    db.commit()
    db.refresh(item_type)
    return _serialize_item_type(item_type)


def delete_item_type(db: Session, type_no: int, current_user: User) -> dict:
    item_type = (
        db.query(MMItemType)
        .filter(
            MMItemType.type_no == type_no,
            MMItemType.company_no == current_user.company_no,
        )
        .first()
    )
    if not item_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item Type record not found.",
        )

    # Clear item_type_no on any MM_ITEMINFO rows referencing this item type
    (
        db.query(MMItemInfo)
        .filter(
            MMItemInfo.company_no == current_user.company_no,
            MMItemInfo.item_type_no == type_no,
        )
        .update({MMItemInfo.item_type_no: None}, synchronize_session=False)
    )

    db.delete(item_type)
    db.commit()
    return {"deleted": True, "type_no": type_no}


# ---------------------------------------------------------------------------
# MM_RETURNTYPE (Return Type Setup)
# ---------------------------------------------------------------------------


class MMReturnTypePayload(BaseModel):
    rettype_name: str = Field(..., min_length=1, max_length=20)
    description: Optional[str] = Field(default=None, max_length=500)
    is_active: int = Field(default=1, ge=0, le=1)

    @field_validator("rettype_name")
    @classmethod
    def normalize_rettype_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Return Type Name is required.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_rettype_description(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class MMReturnTypeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    rettype_no: int
    rettype_name: str
    description: Optional[str] = None
    is_active: int = 1
    created_by: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_by: Optional[int] = None
    update_at: Optional[datetime] = None
    company_no: int = 1


def _serialize_return_type(row: MMReturnType) -> MMReturnTypeOut:
    return MMReturnTypeOut(
        rettype_no=row.rettype_no,
        rettype_name=row.rettype_name or "",
        description=row.description,
        is_active=row.is_active if row.is_active is not None else 1,
        created_by=row.created_by,
        created_at=row.created_at,
        updated_by=row.updated_by,
        update_at=row.update_at,
        company_no=row.company_no,
    )


def list_return_types(db: Session, current_user: User) -> list[MMReturnTypeOut]:
    rows = (
        db.query(MMReturnType)
        .filter(MMReturnType.company_no == current_user.company_no)
        .order_by(MMReturnType.rettype_no.desc())
        .all()
    )
    return [_serialize_return_type(r) for r in rows]


def create_return_type(
    db: Session,
    payload: MMReturnTypePayload,
    current_user: User,
) -> MMReturnTypeOut:
    duplicate = (
        db.query(MMReturnType)
        .filter(
            MMReturnType.company_no == current_user.company_no,
            func.upper(MMReturnType.rettype_name) == payload.rettype_name.upper(),
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'Return Type "{payload.rettype_name}" already exists.',
        )

    return_type = MMReturnType(
        rettype_name=payload.rettype_name,
        description=payload.description,
        is_active=payload.is_active,
        created_by=current_user.user_no,
        created_at=datetime.now(),
        updated_by=None,
        update_at=None,
        company_no=current_user.company_no,
    )
    db.add(return_type)
    db.commit()
    db.refresh(return_type)
    return _serialize_return_type(return_type)


def update_return_type(
    db: Session,
    rettype_no: int,
    payload: MMReturnTypePayload,
    current_user: User,
) -> MMReturnTypeOut:
    return_type = (
        db.query(MMReturnType)
        .filter(
            MMReturnType.rettype_no == rettype_no,
            MMReturnType.company_no == current_user.company_no,
        )
        .first()
    )
    if not return_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Return Type record not found.",
        )

    duplicate = (
        db.query(MMReturnType)
        .filter(
            MMReturnType.company_no == current_user.company_no,
            func.upper(MMReturnType.rettype_name) == payload.rettype_name.upper(),
            MMReturnType.rettype_no != rettype_no,
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'Return Type "{payload.rettype_name}" already exists.',
        )

    return_type.rettype_name = payload.rettype_name
    return_type.description = payload.description
    return_type.is_active = payload.is_active
    return_type.updated_by = current_user.user_no
    return_type.update_at = datetime.now()

    db.commit()
    db.refresh(return_type)
    return _serialize_return_type(return_type)


def delete_return_type(db: Session, rettype_no: int, current_user: User) -> dict:
    return_type = (
        db.query(MMReturnType)
        .filter(
            MMReturnType.rettype_no == rettype_no,
            MMReturnType.company_no == current_user.company_no,
        )
        .first()
    )
    if not return_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Return Type record not found.",
        )

    db.delete(return_type)
    db.commit()
    return {"deleted": True, "rettype_no": rettype_no}


# ---------------------------------------------------------------------------
# HR_DEPTINFO (Store Setup)
# ---------------------------------------------------------------------------


class HRDeptInfoPayload(BaseModel):
    ud_dept_no: Optional[str] = Field(default=None, max_length=24)
    dept_name: str = Field(..., min_length=1, max_length=150)
    parent_dept_no: Optional[int] = None
    effective_date: Optional[date] = None
    dept_type: Optional[str] = Field(default=None, max_length=20)
    dept_location: Optional[str] = Field(default=None, max_length=200)
    dept_manager: Optional[str] = Field(default=None, max_length=75)
    dept_phone_no: Optional[str] = Field(default=None, max_length=20)
    allow_issue: int = Field(default=1, ge=0, le=1)
    allow_receive: int = Field(default=1, ge=0, le=1)
    allow_pr: int = Field(default=1, ge=0, le=1)
    allow_po: int = Field(default=1, ge=0, le=1)
    allow_gr: int = Field(default=1, ge=0, le=1)
    description: Optional[str] = Field(default=None, max_length=500)
    is_active: int = Field(default=1, ge=0, le=1)

    @field_validator("dept_name")
    @classmethod
    def normalize_dept_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Store / Department Name is required.")
        return cleaned

    @field_validator(
        "ud_dept_no",
        "dept_type",
        "dept_location",
        "dept_manager",
        "dept_phone_no",
        "description",
    )
    @classmethod
    def clean_optional_dept_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class HRDeptInfoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    dept_no: int
    ud_dept_no: Optional[str] = None
    dept_name: str
    parent_dept_no: Optional[int] = None
    parent_ud_dept_no: Optional[str] = None
    parent_dept_name: Optional[str] = None
    effective_date: Optional[date] = None
    dept_type: Optional[str] = None
    dept_location: Optional[str] = None
    dept_manager: Optional[str] = None
    dept_phone_no: Optional[str] = None
    allow_issue: int = 1
    allow_receive: int = 1
    allow_pr: int = 1
    allow_po: int = 1
    allow_gr: int = 1
    description: Optional[str] = None
    is_active: int = 1
    created_by: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_by: Optional[int] = None
    update_at: Optional[datetime] = None
    company_no: int = 1


def _serialize_store(
    row: HRDeptInfo,
    parent_lookup: dict[int, tuple[Optional[str], str]],
) -> HRDeptInfoOut:
    parent_info = parent_lookup.get(row.parent_dept_no) if row.parent_dept_no else None
    return HRDeptInfoOut(
        dept_no=row.dept_no,
        ud_dept_no=row.ud_dept_no,
        dept_name=row.dept_name,
        parent_dept_no=row.parent_dept_no,
        parent_ud_dept_no=parent_info[0] if parent_info else None,
        parent_dept_name=parent_info[1] if parent_info else None,
        effective_date=row.effective_date,
        dept_type=row.dept_type,
        dept_location=row.dept_location,
        dept_manager=row.dept_manager,
        dept_phone_no=row.dept_phone_no,
        allow_issue=row.allow_issue if row.allow_issue is not None else 1,
        allow_receive=row.allow_receive if row.allow_receive is not None else 1,
        allow_pr=row.allow_pr if row.allow_pr is not None else 1,
        allow_po=row.allow_po if row.allow_po is not None else 1,
        allow_gr=row.allow_gr if row.allow_gr is not None else 1,
        description=row.description,
        is_active=row.is_active if row.is_active is not None else 1,
        created_by=row.created_by,
        created_at=row.created_at,
        updated_by=row.updated_by,
        update_at=row.update_at,
        company_no=row.company_no,
    )


def _build_dept_lookup(db: Session, company_no: int) -> dict[int, tuple[Optional[str], str]]:
    rows = (
        db.query(HRDeptInfo.dept_no, HRDeptInfo.ud_dept_no, HRDeptInfo.dept_name)
        .filter(HRDeptInfo.company_no == company_no)
        .all()
    )
    return {r.dept_no: (r.ud_dept_no, r.dept_name) for r in rows}


def list_stores(db: Session, current_user: User) -> list[HRDeptInfoOut]:
    rows = (
        db.query(HRDeptInfo)
        .filter(HRDeptInfo.company_no == current_user.company_no)
        .order_by(HRDeptInfo.dept_no.desc())
        .all()
    )
    parent_lookup = {r.dept_no: (r.ud_dept_no, r.dept_name) for r in rows}
    return [_serialize_store(r, parent_lookup) for r in rows]


def create_store(
    db: Session,
    payload: HRDeptInfoPayload,
    current_user: User,
) -> HRDeptInfoOut:
    if payload.ud_dept_no:
        dup_code = (
            db.query(HRDeptInfo)
            .filter(
                HRDeptInfo.company_no == current_user.company_no,
                func.upper(HRDeptInfo.ud_dept_no) == payload.ud_dept_no.upper(),
            )
            .first()
        )
        if dup_code:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f'UD Dept / Store Code "{payload.ud_dept_no}" already exists.',
            )

    if payload.parent_dept_no is not None:
        parent = (
            db.query(HRDeptInfo)
            .filter(
                HRDeptInfo.dept_no == payload.parent_dept_no,
                HRDeptInfo.company_no == current_user.company_no,
            )
            .first()
        )
        if not parent:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected parent store/department does not exist.",
            )

    dept = HRDeptInfo(
        ud_dept_no=payload.ud_dept_no.upper() if payload.ud_dept_no else None,
        dept_name=payload.dept_name,
        parent_dept_no=payload.parent_dept_no,
        effective_date=payload.effective_date,
        dept_type=payload.dept_type,
        dept_location=payload.dept_location,
        dept_manager=payload.dept_manager,
        dept_phone_no=payload.dept_phone_no,
        allow_issue=payload.allow_issue,
        allow_receive=payload.allow_receive,
        allow_pr=payload.allow_pr,
        allow_po=payload.allow_po,
        allow_gr=payload.allow_gr,
        description=payload.description,
        is_active=payload.is_active,
        created_by=current_user.user_no,
        created_at=datetime.now(),
        updated_by=None,
        update_at=None,
        company_no=current_user.company_no,
    )
    db.add(dept)
    db.commit()
    db.refresh(dept)
    parent_lookup = _build_dept_lookup(db, current_user.company_no)
    return _serialize_store(dept, parent_lookup)


def update_store(
    db: Session,
    dept_no: int,
    payload: HRDeptInfoPayload,
    current_user: User,
) -> HRDeptInfoOut:
    dept = (
        db.query(HRDeptInfo)
        .filter(
            HRDeptInfo.dept_no == dept_no,
            HRDeptInfo.company_no == current_user.company_no,
        )
        .first()
    )
    if not dept:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Store / Department record not found.",
        )

    if payload.ud_dept_no:
        dup_code = (
            db.query(HRDeptInfo)
            .filter(
                HRDeptInfo.company_no == current_user.company_no,
                func.upper(HRDeptInfo.ud_dept_no) == payload.ud_dept_no.upper(),
                HRDeptInfo.dept_no != dept_no,
            )
            .first()
        )
        if dup_code:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f'UD Dept / Store Code "{payload.ud_dept_no}" already exists.',
            )

    if payload.parent_dept_no is not None:
        if payload.parent_dept_no == dept_no:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A store/department cannot be its own parent.",
            )
        parent = (
            db.query(HRDeptInfo)
            .filter(
                HRDeptInfo.dept_no == payload.parent_dept_no,
                HRDeptInfo.company_no == current_user.company_no,
            )
            .first()
        )
        if not parent:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected parent store/department does not exist.",
            )

    dept.ud_dept_no = payload.ud_dept_no.upper() if payload.ud_dept_no else None
    dept.dept_name = payload.dept_name
    dept.parent_dept_no = payload.parent_dept_no
    dept.effective_date = payload.effective_date
    dept.dept_type = payload.dept_type
    dept.dept_location = payload.dept_location
    dept.dept_manager = payload.dept_manager
    dept.dept_phone_no = payload.dept_phone_no
    dept.allow_issue = payload.allow_issue
    dept.allow_receive = payload.allow_receive
    dept.allow_pr = payload.allow_pr
    dept.allow_po = payload.allow_po
    dept.allow_gr = payload.allow_gr
    dept.description = payload.description
    dept.is_active = payload.is_active
    dept.updated_by = current_user.user_no
    dept.update_at = datetime.now()

    db.commit()
    db.refresh(dept)
    parent_lookup = _build_dept_lookup(db, current_user.company_no)
    return _serialize_store(dept, parent_lookup)


def delete_store(db: Session, dept_no: int, current_user: User) -> dict:
    dept = (
        db.query(HRDeptInfo)
        .filter(
            HRDeptInfo.dept_no == dept_no,
            HRDeptInfo.company_no == current_user.company_no,
        )
        .first()
    )
    if not dept:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Store / Department record not found.",
        )

    # Clear parent_dept_no on child rows referencing this dept
    (
        db.query(HRDeptInfo)
        .filter(
            HRDeptInfo.company_no == current_user.company_no,
            HRDeptInfo.parent_dept_no == dept_no,
        )
        .update({HRDeptInfo.parent_dept_no: None}, synchronize_session=False)
    )

    db.delete(dept)
    db.commit()
    return {"deleted": True, "dept_no": dept_no}


# ---------------------------------------------------------------------------
# MM_ITEMINFO (Item Master Setup)
# ---------------------------------------------------------------------------


class MMItemInfoPayload(BaseModel):
    ud_item_no: str = Field(..., min_length=1, max_length=30)
    item_name: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)
    parent_item_no: Optional[int] = None
    reorder_level: Optional[int] = Field(default=None, ge=0)
    is_expireable: int = Field(default=1, ge=0, le=1)
    is_batch_required: int = Field(default=1, ge=0, le=1)
    identify_type: Literal["U", "G"] = "G"
    uom_no: Optional[int] = None
    method_no: Optional[int] = None
    generic_no: Optional[int] = None
    product_type_no: Optional[int] = None
    is_replaceable: int = Field(default=1, ge=0, le=1)
    group_no: Optional[int] = None
    manufacturer_no: Optional[int] = None
    is_item: int = Field(default=1, ge=0, le=1)
    item_type_no: Optional[int] = None
    price: Optional[Decimal] = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    mrp: Optional[Decimal] = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    is_active: int = Field(default=1, ge=0, le=1)

    @field_validator("ud_item_no")
    @classmethod
    def normalize_ud_item_no(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("UD Item No is required.")
        return cleaned

    @field_validator("item_name", "description")
    @classmethod
    def clean_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class MMItemInfoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    item_no: int
    ud_item_no: str
    item_name: Optional[str] = None
    description: Optional[str] = None
    parent_item_no: Optional[int] = None
    parent_ud_item_no: Optional[str] = None
    parent_item_name: Optional[str] = None
    reorder_level: Optional[int] = None
    is_expireable: int = 1
    is_batch_required: int = 1
    identify_type: str = "G"
    uom_no: Optional[int] = None
    uom_code: Optional[str] = None
    uom_name: Optional[str] = None
    method_no: Optional[int] = None
    generic_no: Optional[int] = None
    product_type_no: Optional[int] = None
    is_replaceable: int = 1
    group_no: Optional[int] = None
    group_name: Optional[str] = None
    manufacturer_no: Optional[int] = None
    is_item: int = 1
    item_type_no: Optional[int] = None
    type_name: Optional[str] = None
    price: Optional[float] = None
    mrp: Optional[float] = None
    is_active: int = 1
    created_by: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_by: Optional[int] = None
    update_at: Optional[datetime] = None
    company_no: int = 1


def _serialize_item(
    row: MMItemInfo,
    parent_lookup: dict[int, tuple[str, Optional[str]]],
    uom_lookup: dict[int, tuple[Optional[str], Optional[str]]],
    group_lookup: dict[int, Optional[str]],
    item_type_lookup: dict[int, Optional[str]],
) -> MMItemInfoOut:
    parent_info = parent_lookup.get(row.parent_item_no) if row.parent_item_no else None
    uom_info = uom_lookup.get(row.uom_no) if row.uom_no else None
    group_name = group_lookup.get(row.group_no) if row.group_no else None
    type_name = item_type_lookup.get(row.item_type_no) if row.item_type_no else None
    return MMItemInfoOut(
        item_no=row.item_no,
        ud_item_no=row.ud_item_no,
        item_name=row.item_name,
        description=row.description,
        parent_item_no=row.parent_item_no,
        parent_ud_item_no=parent_info[0] if parent_info else None,
        parent_item_name=parent_info[1] if parent_info else None,
        reorder_level=row.reorder_level,
        is_expireable=row.is_expireable if row.is_expireable is not None else 1,
        is_batch_required=row.is_batch_required if row.is_batch_required is not None else 1,
        identify_type=(row.identify_type or "G").upper(),
        uom_no=row.uom_no,
        uom_code=uom_info[0] if uom_info else None,
        uom_name=uom_info[1] if uom_info else None,
        method_no=row.method_no,
        generic_no=row.generic_no,
        product_type_no=row.product_type_no,
        is_replaceable=row.is_replaceable if row.is_replaceable is not None else 1,
        group_no=row.group_no,
        group_name=group_name,
        manufacturer_no=row.manufacturer_no,
        is_item=row.is_item if row.is_item is not None else 1,
        item_type_no=row.item_type_no,
        type_name=type_name,
        price=float(row.price) if row.price is not None else None,
        mrp=float(row.mrp) if row.mrp is not None else None,
        is_active=row.is_active if row.is_active is not None else 1,
        created_by=row.created_by,
        created_at=row.created_at,
        updated_by=row.updated_by,
        update_at=row.update_at,
        company_no=row.company_no,
    )


def _build_parent_lookup(db: Session, company_no: int) -> dict[int, tuple[str, Optional[str]]]:
    rows = (
        db.query(MMItemInfo.item_no, MMItemInfo.ud_item_no, MMItemInfo.item_name)
        .filter(MMItemInfo.company_no == company_no)
        .all()
    )
    return {r.item_no: (r.ud_item_no, r.item_name) for r in rows}


def _build_uom_lookup(db: Session, company_no: int) -> dict[int, tuple[Optional[str], Optional[str]]]:
    rows = (
        db.query(MMUomInfo.uom_no, MMUomInfo.uom_code, MMUomInfo.uom_name)
        .filter(MMUomInfo.company_no == company_no)
        .all()
    )
    return {r.uom_no: (r.uom_code, r.uom_name) for r in rows}


def _build_group_lookup(db: Session, company_no: int) -> dict[int, Optional[str]]:
    rows = (
        db.query(MMItemGroup.group_no, MMItemGroup.group_name)
        .filter(MMItemGroup.company_no == company_no)
        .all()
    )
    return {r.group_no: r.group_name for r in rows}


def _build_item_type_lookup(db: Session, company_no: int) -> dict[int, Optional[str]]:
    rows = (
        db.query(MMItemType.type_no, MMItemType.type_name)
        .filter(MMItemType.company_no == company_no)
        .all()
    )
    return {r.type_no: r.type_name for r in rows}


def list_items(db: Session, current_user: User) -> list[MMItemInfoOut]:
    rows = (
        db.query(MMItemInfo)
        .filter(MMItemInfo.company_no == current_user.company_no)
        .order_by(MMItemInfo.item_no.desc())
        .all()
    )
    parent_lookup = {r.item_no: (r.ud_item_no, r.item_name) for r in rows}
    uom_lookup = _build_uom_lookup(db, current_user.company_no)
    group_lookup = _build_group_lookup(db, current_user.company_no)
    item_type_lookup = _build_item_type_lookup(db, current_user.company_no)
    return [
        _serialize_item(r, parent_lookup, uom_lookup, group_lookup, item_type_lookup)
        for r in rows
    ]


def create_item(
    db: Session,
    payload: MMItemInfoPayload,
    current_user: User,
) -> MMItemInfoOut:
    duplicate = (
        db.query(MMItemInfo)
        .filter(
            MMItemInfo.company_no == current_user.company_no,
            func.upper(MMItemInfo.ud_item_no) == payload.ud_item_no.upper(),
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'UD Item No "{payload.ud_item_no}" already exists.',
        )

    if payload.parent_item_no is not None:
        parent = (
            db.query(MMItemInfo)
            .filter(
                MMItemInfo.item_no == payload.parent_item_no,
                MMItemInfo.company_no == current_user.company_no,
            )
            .first()
        )
        if not parent:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected parent item does not exist.",
            )

    item = MMItemInfo(
        ud_item_no=payload.ud_item_no,
        item_name=payload.item_name,
        description=payload.description,
        parent_item_no=payload.parent_item_no,
        reorder_level=payload.reorder_level,
        is_expireable=payload.is_expireable,
        is_batch_required=payload.is_batch_required,
        identify_type=payload.identify_type,
        uom_no=payload.uom_no,
        method_no=payload.method_no,
        generic_no=payload.generic_no,
        product_type_no=payload.product_type_no,
        is_replaceable=payload.is_replaceable,
        group_no=payload.group_no,
        manufacturer_no=payload.manufacturer_no,
        is_item=payload.is_item,
        item_type_no=payload.item_type_no,
        price=payload.price,
        mrp=payload.mrp,
        is_active=payload.is_active,
        created_by=current_user.user_no,
        created_at=datetime.now(),
        updated_by=None,
        update_at=None,
        company_no=current_user.company_no,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    parent_lookup = _build_parent_lookup(db, current_user.company_no)
    uom_lookup = _build_uom_lookup(db, current_user.company_no)
    group_lookup = _build_group_lookup(db, current_user.company_no)
    item_type_lookup = _build_item_type_lookup(db, current_user.company_no)
    return _serialize_item(item, parent_lookup, uom_lookup, group_lookup, item_type_lookup)


def update_item(
    db: Session,
    item_no: int,
    payload: MMItemInfoPayload,
    current_user: User,
) -> MMItemInfoOut:
    item = (
        db.query(MMItemInfo)
        .filter(
            MMItemInfo.item_no == item_no,
            MMItemInfo.company_no == current_user.company_no,
        )
        .first()
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item record not found.",
        )

    duplicate = (
        db.query(MMItemInfo)
        .filter(
            MMItemInfo.company_no == current_user.company_no,
            func.upper(MMItemInfo.ud_item_no) == payload.ud_item_no.upper(),
            MMItemInfo.item_no != item_no,
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'UD Item No "{payload.ud_item_no}" already exists.',
        )

    if payload.parent_item_no is not None:
        if payload.parent_item_no == item_no:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An item cannot be its own parent item.",
            )
        parent = (
            db.query(MMItemInfo)
            .filter(
                MMItemInfo.item_no == payload.parent_item_no,
                MMItemInfo.company_no == current_user.company_no,
            )
            .first()
        )
        if not parent:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected parent item does not exist.",
            )

    item.ud_item_no = payload.ud_item_no
    item.item_name = payload.item_name
    item.description = payload.description
    item.parent_item_no = payload.parent_item_no
    item.reorder_level = payload.reorder_level
    item.is_expireable = payload.is_expireable
    item.is_batch_required = payload.is_batch_required
    item.identify_type = payload.identify_type
    item.uom_no = payload.uom_no
    item.method_no = payload.method_no
    item.generic_no = payload.generic_no
    item.product_type_no = payload.product_type_no
    item.is_replaceable = payload.is_replaceable
    item.group_no = payload.group_no
    item.manufacturer_no = payload.manufacturer_no
    item.is_item = payload.is_item
    item.item_type_no = payload.item_type_no
    item.price = payload.price
    item.mrp = payload.mrp
    item.is_active = payload.is_active
    item.updated_by = current_user.user_no
    item.update_at = datetime.now()

    db.commit()
    db.refresh(item)
    parent_lookup = _build_parent_lookup(db, current_user.company_no)
    uom_lookup = _build_uom_lookup(db, current_user.company_no)
    group_lookup = _build_group_lookup(db, current_user.company_no)
    item_type_lookup = _build_item_type_lookup(db, current_user.company_no)
    return _serialize_item(item, parent_lookup, uom_lookup, group_lookup, item_type_lookup)


def delete_item(db: Session, item_no: int, current_user: User) -> dict:
    item = (
        db.query(MMItemInfo)
        .filter(
            MMItemInfo.item_no == item_no,
            MMItemInfo.company_no == current_user.company_no,
        )
        .first()
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item record not found.",
        )

    # Clear parent_item_no on child items referencing this item
    (
        db.query(MMItemInfo)
        .filter(
            MMItemInfo.company_no == current_user.company_no,
            MMItemInfo.parent_item_no == item_no,
        )
        .update({MMItemInfo.parent_item_no: None}, synchronize_session=False)
    )

    db.delete(item)
    db.commit()
    return {"deleted": True, "item_no": item_no}
