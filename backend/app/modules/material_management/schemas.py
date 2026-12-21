from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class MaterialManagementOverview(BaseModel):
    module: str
    code: str
    setup_count: int
    transaction_count: int
    report_count: int
    status: str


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


class EmployeeOptionOut(BaseModel):
    emp_no: int
    full_name: str
    email: str
    role: str


class HREmpWorkingDeptPayload(BaseModel):
    emp_no: int = Field(..., ge=1)
    dept_no: int = Field(..., ge=1)
    is_active: int = Field(default=1, ge=0, le=1)


class HREmpWorkingDeptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    workindept_no: int
    emp_no: int
    emp_name: Optional[str] = None
    emp_email: Optional[str] = None
    dept_no: int
    ud_dept_no: Optional[str] = None
    dept_name: Optional[str] = None
    dept_type: Optional[str] = None
    is_active: int = 1
    created_by: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_by: Optional[int] = None
    update_at: Optional[datetime] = None
    company_no: int = 1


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
