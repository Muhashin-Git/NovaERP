"""Top-level FastAPI router for the Enterprise User Access & Security Control module."""

from fastapi import APIRouter, Depends, File, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.models.user_access_control import SecMenuConfig, SecUser
from app.modules.user_access_control.constants import (
    MODULE_CODE,
    UAC_MENU_SECTIONS,
    USER_ACCESS_CONTROL_MENU,
)
from app.modules.user_access_control.routes import (
    enterprise_router,
    reports_router,
    setup_router,
    transactions_router,
)
from app.modules.user_access_control.schemas import (
    EffectiveAccessOut,
    MessageResponse,
    ModuleOverview,
    PasswordChangeIn,
)
from app.modules.user_access_control.services import users
from app.modules.user_access_control.services.authorization import resolve_effective_access
from app.modules.user_access_control.services.bootstrap import ensure_company_baseline
from app.modules.user_access_control.services.common import client_ip
from app.modules.user_access_control.services.sessions import get_policy

router = APIRouter(prefix="/user-access-control", tags=["User Access Control"])


@router.get("/overview", response_model=ModuleOverview)
def read_overview(_current_user: User = Depends(get_current_user)):
    return ModuleOverview(
        module="User & Security Control",
        code=MODULE_CODE,
        setup_count=len(USER_ACCESS_CONTROL_MENU["forms"]["setup"]),
        transaction_count=len(USER_ACCESS_CONTROL_MENU["forms"]["transaction"]),
        report_count=len(USER_ACCESS_CONTROL_MENU["reports"]),
    )


@router.get("/menu")
def read_menu(_current_user: User = Depends(get_current_user)):
    return {
        "module": "User & Security Control",
        "code": MODULE_CODE,
        "sections": UAC_MENU_SECTIONS,
        "structure": USER_ACCESS_CONTROL_MENU,
    }


@router.get("/me/access", response_model=EffectiveAccessOut)
def read_my_access(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_company_baseline(db, current_user)
    eff = resolve_effective_access(db, current_user)
    menu_rows = (
        db.query(SecMenuConfig)
        .filter(SecMenuConfig.company_no == current_user.company_no)
        .all()
    )
    menus = {
        m.route_path: {
            "module_code": m.module_code,
            "category": m.category,
            "slug": m.slug,
            "route_path": m.route_path,
            "display_label": m.display_label,
            "perm_code": m.perm_code,
            "sort_order": m.sort_order,
            "is_visible": bool(m.is_visible and m.is_active) and (m.route_path not in eff.restricted_menu_routes),
        }
        for m in menu_rows
    }
    pol = get_policy(db, current_user.company_no)
    policy = {
        "idle_timeout_minutes": pol.idle_timeout_minutes,
        "min_password_length": pol.min_password_length,
        "mfa_mode": pol.mfa_mode,
        "device_trust_days": pol.device_trust_days,
    }
    sec_u = db.get(SecUser, current_user.user_no)
    return EffectiveAccessOut(
        user_no=eff.user_no,
        is_superuser=eff.is_superuser,
        roles=eff.roles,
        permissions={k: sorted(v) for k, v in eff.permissions.items()},
        menus=menus,
        restricted_routes=sorted(eff.restricted_menu_routes),
        policy=policy,
        scope={
            "allowed_orgs": sorted(eff.allowed_orgs),
            "allowed_branches": sorted(eff.allowed_branches),
            "allowed_depts": sorted(eff.allowed_depts),
            "own_records_only": eff.own_records_only,
            "hide_sensitive_fields": eff.hide_sensitive_fields,
        },
        must_change_password=bool(sec_u and sec_u.must_change_password),
    )


@router.post("/me/password", response_model=MessageResponse)
def change_my_password(
    payload: PasswordChangeIn,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = users.self_change_password(db, current_user, payload, client_ip(request))
    return MessageResponse(message=result["message"])


@router.post("/me/avatar", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def upload_my_avatar(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    uploaded = await users.save_user_avatar(current_user.company_no, file)
    saved = users.update_my_avatar(db, current_user, uploaded["avatar_url"], client_ip(request))
    return MessageResponse(message="Profile image updated.", data=saved)


@router.get("/lookups")
def read_lookups(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_company_baseline(db, current_user)
    return users.get_lookups(db, current_user)


router.include_router(setup_router)
router.include_router(transactions_router)
router.include_router(reports_router)
router.include_router(enterprise_router)
