"""Request / response contracts for the Enterprise User Access & Security Control API."""

from datetime import date, datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

Action = Literal[
    "VIEW",
    "CREATE",
    "ADD",
    "EDIT",
    "DELETE",
    "VERIFY",
    "APPROVE",
    "REJECT",
    "PRINT",
    "EXPORT",
    "IMPORT",
    "DOWNLOAD",
    "EXECUTE",
]


# ------------------------------------------------------------------ shared --


class KpiCard(BaseModel):
    label: str
    value: str
    sub: str = ""
    tone: Literal["indigo", "emerald", "amber", "rose", "sky"] = "indigo"


class ListResponse(BaseModel):
    items: list[dict[str, Any]] = Field(default_factory=list)
    kpis: list[KpiCard] = Field(default_factory=list)
    meta: dict[str, Any] = Field(default_factory=dict)


class MessageResponse(BaseModel):
    message: str
    data: dict[str, Any] = Field(default_factory=dict)


class ModuleOverview(BaseModel):
    module: str
    code: str
    setup_count: int
    transaction_count: int
    report_count: int


class EffectiveAccessOut(BaseModel):
    user_no: int
    is_superuser: bool
    roles: list[dict[str, Any]]
    permissions: dict[str, list[str]]
    menus: dict[str, dict[str, Any]] = Field(default_factory=dict)
    restricted_routes: list[str] = Field(default_factory=list)
    policy: dict[str, Any] = Field(default_factory=dict)
    scope: dict[str, Any] = Field(default_factory=dict)
    must_change_password: bool = False


def _upper(value: Any) -> Any:
    return value.strip().upper() if isinstance(value, str) else value


def _lower(value: Any) -> Any:
    return value.strip().lower() if isinstance(value, str) else value


# ------------------------------------------------------------------- setup --


class RoleIn(BaseModel):
    role_code: str = Field(pattern=r"^[A-Z][A-Z0-9_]{1,39}$")
    role_name: str = Field(min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    parent_role_no: Optional[int] = None
    role_level: int = Field(default=10, ge=1, le=100)
    is_active: bool = True

    _normalize_code = field_validator("role_code", mode="before")(_upper)


class RoleCloneIn(BaseModel):
    new_role_code: str = Field(pattern=r"^[A-Z][A-Z0-9_]{1,39}$")
    new_role_name: str = Field(min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)

    _normalize_code = field_validator("new_role_code", mode="before")(_upper)


class PermissionIn(BaseModel):
    perm_code: str = Field(pattern=r"^[a-z][a-z0-9._-]{2,99}$")
    module_code: str = Field(min_length=2, max_length=10)
    category: Literal["setup", "transaction", "reports", "security", "monitoring", "governance", "dashboard", "system"] = "transaction"
    resource_name: str = Field(min_length=2, max_length=160)
    description: Optional[str] = Field(default=None, max_length=500)
    supported_actions: list[Action] = Field(min_length=1)
    is_sensitive: bool = False
    is_active: bool = True

    _normalize_mod = field_validator("module_code", mode="before")(_upper)


class PermissionPatch(BaseModel):
    resource_name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    is_sensitive: Optional[bool] = None
    is_active: Optional[bool] = None


class UserPermissionOverrideIn(BaseModel):
    user_no: int
    perm_no: int
    actions: list[Action] = Field(default_factory=list)
    effect: Literal["ALLOW", "DENY"] = "ALLOW"
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None
    reason: Optional[str] = Field(default=None, max_length=300)


class RoleMenuEntryIn(BaseModel):
    menu_no: int
    can_view: bool = True
    is_restricted: bool = False


class RoleMenuMappingIn(BaseModel):
    entries: list[RoleMenuEntryIn]


class MenuConfigIn(BaseModel):
    module_code: str = Field(min_length=2, max_length=10)
    category: Literal["setup", "transaction", "reports", "standalone"] = "transaction"
    slug: str = Field(min_length=2, max_length=100)
    display_label: str = Field(min_length=2, max_length=160)
    route_path: str = Field(min_length=2, max_length=240)
    perm_code: str = Field(min_length=3, max_length=100)
    sort_order: int = Field(default=100, ge=0, le=9999)
    is_visible: bool = True
    is_active: bool = True
    auto_create_permission: bool = True

    _normalize_mod = field_validator("module_code", mode="before")(_upper)


class MenuReorderItem(BaseModel):
    menu_no: int
    sort_order: int = Field(ge=0, le=9999)


class MenuReorderIn(BaseModel):
    items: list[MenuReorderItem] = Field(min_length=1)


class MenuBulkVisibilityIn(BaseModel):
    menu_nos: list[int] = Field(min_length=1)
    is_visible: bool


class RoleGrantIn(BaseModel):
    perm_no: int
    actions: list[Action] = Field(default_factory=list)
    effect: Literal["ALLOW", "DENY"] = "ALLOW"


class RoleMatrixIn(BaseModel):
    grants: list[RoleGrantIn]


class AccessPolicyIn(BaseModel):
    policy_code: str = Field(pattern=r"^[A-Z][A-Z0-9_-]{2,49}$")
    policy_name: str = Field(min_length=3, max_length=160)
    policy_type: Literal[
        "AUTH_POLICY",
        "PASSWORD_POLICY",
        "MFA_POLICY",
        "ORG_DATA",
        "BRANCH_DATA",
        "DEPT_DATA",
        "RECORD_OWNERSHIP",
        "SENSITIVE_DATA",
    ]
    description: Optional[str] = Field(default=None, max_length=500)
    config_json: dict[str, Any] = Field(default_factory=dict)
    is_enforced: bool = True
    priority: int = Field(default=100, ge=1, le=9999)
    is_active: bool = True

    _normalize_code = field_validator("policy_code", mode="before")(_upper)


class PolicyConfigUpdateIn(BaseModel):
    config_json: dict[str, Any]
    is_enforced: bool = True


class MfaTotpVerifyIn(BaseModel):
    code: str = Field(pattern=r"^\d{6}$")


class MfaPreferencesIn(BaseModel):
    email_otp_enabled: bool = True
    preferred_method: Literal["EMAIL_OTP", "TOTP"] = "EMAIL_OTP"


class SodRuleIn(BaseModel):
    rule_code: str = Field(pattern=r"^[A-Z][A-Z0-9_-]{2,29}$")
    rule_name: str = Field(min_length=3, max_length=160)
    perm_a_no: int
    action_a: Action
    perm_b_no: int
    action_b: Action
    severity: Literal["CRITICAL", "HIGH", "MEDIUM"] = "HIGH"
    enforcement: Literal["BLOCK", "WARN"] = "BLOCK"
    description: Optional[str] = Field(default=None, max_length=500)
    is_active: bool = True

    _normalize_code = field_validator("rule_code", mode="before")(_upper)

    @model_validator(mode="after")
    def _distinct_duties(self) -> "SodRuleIn":
        if self.perm_a_no == self.perm_b_no and self.action_a == self.action_b:
            raise ValueError("A SoD rule needs two different duties.")
        return self


# ------------------------------------------------------------ transactions --


class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    username: Optional[str] = Field(default=None, min_length=3, max_length=80)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=40)
    avatar_url: Optional[str] = Field(default=None, max_length=300)
    employee_code: Optional[str] = Field(default=None, max_length=40)
    department_no: Optional[int] = None
    job_title: Optional[str] = Field(default=None, max_length=120)
    branch_code: str = Field(default="HQ", max_length=40)
    branch_name: str = Field(default="Headquarters", max_length=150)
    account_expires_at: Optional[datetime] = None
    password: str = Field(min_length=8, max_length=128)
    must_change_password: bool = True

    _normalize_username = field_validator("username", mode="before")(_lower)


class UserUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    username: Optional[str] = Field(default=None, min_length=3, max_length=80)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=40)
    avatar_url: Optional[str] = Field(default=None, max_length=300)
    employee_code: Optional[str] = Field(default=None, max_length=40)
    department_no: Optional[int] = None
    job_title: Optional[str] = Field(default=None, max_length=120)
    account_expires_at: Optional[datetime] = None

    _normalize_username = field_validator("username", mode="before")(_lower)


class UserOrganizationIn(BaseModel):
    user_no: int
    org_no: int = Field(default=1, ge=1)
    org_name: Optional[str] = Field(default=None, max_length=150)
    branch_code: str = Field(min_length=1, max_length=40)
    branch_name: str = Field(min_length=2, max_length=150)
    dept_no: Optional[int] = None
    access_level: Literal["ORG", "BRANCH", "DEPARTMENT", "OWN_RECORDS"] = "BRANCH"
    is_default: bool = False
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None

    _normalize_branch = field_validator("branch_code", mode="before")(_upper)


class UserStatusIn(BaseModel):
    action: Literal["ACTIVATE", "DEACTIVATE", "SUSPEND", "LOCK", "UNLOCK"]
    reason: Optional[str] = Field(default=None, max_length=300)
    account_expires_at: Optional[datetime] = None


class PasswordResetIn(BaseModel):
    new_password: str = Field(min_length=8, max_length=128)
    must_change_password: bool = True


class PasswordChangeIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class UserAccessIn(BaseModel):
    role_nos: list[int] = Field(default_factory=list)
    dept_nos: list[int] = Field(default_factory=list)
    valid_until: Optional[datetime] = None
    remarks: Optional[str] = Field(default=None, max_length=300)


class AccessRequestIn(BaseModel):
    user_no: Optional[int] = None
    request_type: Literal["ROLE", "PERMISSION", "TEMPORARY_ROLE"] = "TEMPORARY_ROLE"
    role_no: Optional[int] = None
    perm_no: Optional[int] = None
    requested_actions: list[Action] = Field(default_factory=list)
    org_no: Optional[int] = None
    branch_code: Optional[str] = Field(default=None, max_length=40)
    required_levels: int = Field(default=1, ge=1, le=3)
    duration_hours: int = Field(default=8, ge=1, le=720)
    justification: str = Field(min_length=5, max_length=500)

    @model_validator(mode="after")
    def _validate_target(self) -> "AccessRequestIn":
        if self.request_type in ("ROLE", "TEMPORARY_ROLE") and not self.role_no:
            raise ValueError("A role must be selected for role access requests.")
        if self.request_type == "PERMISSION" and not self.perm_no:
            raise ValueError("A permission must be selected for permission access requests.")
        return self


class DecisionIn(BaseModel):
    decision: Literal["APPROVE", "REJECT", "REVOKE"]
    note: Optional[str] = Field(default=None, max_length=300)


class SecurityEventResolveIn(BaseModel):
    status: Literal["ACKNOWLEDGED", "RESOLVED", "FALSE_POSITIVE"]
    resolution_note: Optional[str] = Field(default=None, max_length=400)


class ViolationReviewIn(BaseModel):
    status: Literal["ACCEPTED", "REMEDIATED"]
    mitigation: str = Field(min_length=5, max_length=500)
    accepted_until: Optional[date] = None
