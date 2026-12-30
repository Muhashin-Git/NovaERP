"""Enterprise UAC REST routes (Org/Branch Scope, Role Cloning, Overrides, Role Menus, Policies, MFA, Monitoring & Dashboard)."""

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.modules.user_access_control.schemas import (
    AccessPolicyIn,
    ListResponse,
    MessageResponse,
    MfaPreferencesIn,
    MfaTotpVerifyIn,
    PolicyConfigUpdateIn,
    RoleCloneIn,
    RoleMenuMappingIn,
    SecurityEventResolveIn,
    UserOrganizationIn,
    UserPermissionOverrideIn,
)
from app.modules.user_access_control.services import enterprise, governance
from app.modules.user_access_control.services.authorization import require_permission
from app.modules.user_access_control.services.bootstrap import ensure_company_baseline
from app.modules.user_access_control.services.common import client_ip

router = APIRouter()


# --- 1. Organization & Branch ABAC Scope + User Activity ---


@router.get("/user-organizations", response_model=ListResponse)
def list_user_organizations(
    user_no: int | None = Query(default=None),
    actor: User = Depends(require_permission("uac.org-branch-scope", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.list_user_organizations(db, actor, user_no=user_no)


@router.post("/user-organizations", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_user_organization(
    payload: UserOrganizationIn,
    request: Request,
    actor: User = Depends(require_permission("uac.org-branch-scope", "CREATE")),
    db: Session = Depends(get_db),
):
    data = enterprise.save_user_organization(db, actor, payload, None, client_ip(request))
    return MessageResponse(message="Organization/branch mapping created.", data=data)


@router.put("/user-organizations/{mapping_no}", response_model=MessageResponse)
def update_user_organization(
    mapping_no: int,
    payload: UserOrganizationIn,
    request: Request,
    actor: User = Depends(require_permission("uac.org-branch-scope", "EDIT")),
    db: Session = Depends(get_db),
):
    data = enterprise.save_user_organization(db, actor, payload, mapping_no, client_ip(request))
    return MessageResponse(message="Organization/branch mapping updated.", data=data)


@router.delete("/user-organizations/{mapping_no}", response_model=MessageResponse)
def delete_user_organization(
    mapping_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.org-branch-scope", "DELETE")),
    db: Session = Depends(get_db),
):
    enterprise.delete_user_organization(db, actor, mapping_no, client_ip(request))
    return MessageResponse(message="Organization/branch mapping removed.")


@router.get("/users/{user_no}/activity")
def get_user_activity(
    user_no: int,
    actor: User = Depends(require_permission("uac.users", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.get_user_activity_history(db, actor, user_no)


# --- 2. Role Cloning, User Permission Overrides & Role-Menu Restrictions ---


@router.post("/roles/{role_no}/clone", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def clone_role(
    role_no: int,
    payload: RoleCloneIn,
    request: Request,
    actor: User = Depends(require_permission("uac.roles", "CREATE")),
    db: Session = Depends(get_db),
):
    data = enterprise.clone_role(db, actor, role_no, payload, client_ip(request))
    return MessageResponse(
        message=f"Role cloned with {data['copied_permissions']} permission(s) and {data['copied_menus']} menu rule(s).",
        data=data,
    )


@router.get("/user-permissions", response_model=ListResponse)
def list_user_permissions(
    user_no: int | None = Query(default=None),
    actor: User = Depends(require_permission("uac.permission-matrix", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.list_user_permissions(db, actor, user_no=user_no)


@router.post("/user-permissions", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def save_user_permission(
    payload: UserPermissionOverrideIn,
    request: Request,
    actor: User = Depends(require_permission("uac.permission-matrix", "EDIT")),
    db: Session = Depends(get_db),
):
    data = enterprise.save_user_permission(db, actor, payload, client_ip(request))
    return MessageResponse(message="User permission override saved.", data=data)


@router.delete("/user-permissions/{override_no}", response_model=MessageResponse)
def delete_user_permission(
    override_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.permission-matrix", "DELETE")),
    db: Session = Depends(get_db),
):
    enterprise.delete_user_permission(db, actor, override_no, client_ip(request))
    return MessageResponse(message="User permission override removed.")


@router.get("/roles/{role_no}/menus")
def get_role_menus(
    role_no: int,
    actor: User = Depends(require_permission("uac.menu-access", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.get_role_menu_mapping(db, actor, role_no)


@router.put("/roles/{role_no}/menus", response_model=MessageResponse)
def save_role_menus(
    role_no: int,
    payload: RoleMenuMappingIn,
    request: Request,
    actor: User = Depends(require_permission("uac.menu-access", "EDIT")),
    db: Session = Depends(get_db),
):
    data = enterprise.save_role_menu_mapping(db, actor, role_no, payload, client_ip(request))
    return MessageResponse(message="Role menu restrictions saved.", data=data)


# --- 3. Data Scope & Security Policies (Auth, Password, MFA, ABAC) ---


@router.get("/access-policies", response_model=ListResponse)
def list_access_policies(
    policy_type: str | None = Query(default=None),
    actor: User = Depends(require_permission("uac.org-branch-scope", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.list_access_policies(db, actor, policy_type=policy_type)


@router.put("/access-policies/{policy_no}", response_model=MessageResponse)
def update_access_policy(
    policy_no: int,
    payload: AccessPolicyIn,
    request: Request,
    actor: User = Depends(require_permission("uac.org-branch-scope", "EDIT")),
    db: Session = Depends(get_db),
):
    data = enterprise.save_access_policy(db, actor, payload, policy_no, client_ip(request))
    return MessageResponse(message="Data scope policy updated.", data=data)


@router.get("/policies/{policy_type}")
def get_typed_policy(
    policy_type: str,
    actor: User = Depends(require_permission("uac.security-policy", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.get_policy_by_type(db, actor, policy_type.upper())


@router.put("/policies/{policy_type}")
def save_typed_policy(
    policy_type: str,
    payload: PolicyConfigUpdateIn,
    request: Request,
    actor: User = Depends(require_permission("uac.security-policy", "EDIT")),
    db: Session = Depends(get_db),
):
    return enterprise.update_policy_by_type(db, actor, policy_type.upper(), payload, client_ip(request))


# --- 4. MFA Configuration (TOTP Authenticator App + Email OTP + Recovery Codes) ---


@router.get("/me/mfa")
def read_my_mfa(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_company_baseline(db, current_user)
    return enterprise.get_my_mfa_config(db, current_user)


@router.post("/me/mfa/totp/setup")
def start_my_totp(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_company_baseline(db, current_user)
    return enterprise.start_totp_enrollment(db, current_user, client_ip(request))


@router.post("/me/mfa/totp/verify")
def verify_my_totp(
    payload: MfaTotpVerifyIn,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return enterprise.verify_totp_enrollment(db, current_user, payload, client_ip(request))


@router.post("/me/mfa/totp/disable")
def disable_my_totp(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return enterprise.disable_totp(db, current_user, client_ip(request))


@router.put("/me/mfa/preferences")
def update_my_mfa_preferences(
    payload: MfaPreferencesIn,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return enterprise.update_mfa_preferences(db, current_user, payload, client_ip(request))


@router.get("/mfa/adoption", response_model=ListResponse)
def list_mfa_adoption(
    actor: User = Depends(require_permission("uac.security-policy", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.list_mfa_adoption(db, actor)


# --- 5. Access Requests Pending Queue & Approval History ---


@router.get("/access-requests/pending", response_model=ListResponse)
def list_pending_approvals(
    actor: User = Depends(require_permission("uac.access-requests", "VIEW")),
    db: Session = Depends(get_db),
):
    return governance.list_access_requests(db, actor, pending_only=True)


@router.get("/access-approvals/history", response_model=ListResponse)
def list_approval_history(
    actor: User = Depends(require_permission("uac.access-requests", "VIEW")),
    db: Session = Depends(get_db),
):
    return governance.list_approval_history(db, actor)


# --- 6. Security Monitoring, Alerts, Dashboard & Reports ---


@router.get("/security-events", response_model=ListResponse)
def list_security_events(
    severity: str | None = Query(default=None),
    status_filter: str | None = Query(default=None),
    alerts_only: bool = Query(default=False),
    actor: User = Depends(require_permission("uac.report.audit-security", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.list_security_events(
        db, actor, severity=severity, status_filter=status_filter, alerts_only=alerts_only
    )


@router.post("/security-events/{event_no}/resolve", response_model=MessageResponse)
def resolve_security_event(
    event_no: int,
    payload: SecurityEventResolveIn,
    request: Request,
    actor: User = Depends(require_permission("uac.report.audit-security", "VIEW")),
    db: Session = Depends(get_db),
):
    data = enterprise.resolve_security_event(db, actor, event_no, payload, client_ip(request))
    return MessageResponse(message=f"Security event marked {data['status']}.", data=data)


@router.get("/reports/data-change-log", response_model=ListResponse)
def report_data_change_log(
    search: str | None = Query(default=None),
    actor: User = Depends(require_permission("uac.report.audit-security", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.list_data_change_log(db, actor, search=search)


@router.get("/dashboard")
def read_security_dashboard(
    actor: User = Depends(require_permission("uac.report.compliance-reports", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.get_security_dashboard(db, actor)


@router.get("/reports/login-history", response_model=ListResponse)
def read_login_history(
    search: str | None = Query(default=None),
    actor: User = Depends(require_permission("uac.sessions-devices", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.report_login_history(db, actor, search=search)


@router.get("/reports/inactive-accounts", response_model=ListResponse)
def read_inactive_accounts(
    actor: User = Depends(require_permission("uac.report.compliance-reports", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.report_inactive_expired_accounts(db, actor)


@router.get("/reports/role-permissions", response_model=ListResponse)
def read_role_permissions_report(
    actor: User = Depends(require_permission("uac.report.compliance-reports", "VIEW")),
    db: Session = Depends(get_db),
):
    return enterprise.report_role_permission_mapping(db, actor)
