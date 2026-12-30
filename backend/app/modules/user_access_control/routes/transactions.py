"""Transaction REST routes (Users, Sessions, Devices, Access Requests, SoD Violations)."""

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.modules.user_access_control.schemas import (
    AccessRequestIn,
    DecisionIn,
    ListResponse,
    MessageResponse,
    PasswordResetIn,
    UserAccessIn,
    UserCreate,
    UserStatusIn,
    UserUpdate,
    ViolationReviewIn,
)
from app.modules.user_access_control.services import governance, users
from app.modules.user_access_control.services.authorization import require_permission, resolve_effective_access
from app.modules.user_access_control.services.common import client_ip

router = APIRouter()


# --- Users & Account Lifecycle ---
@router.get("/users", response_model=ListResponse)
def list_users(
    actor: User = Depends(require_permission("uac.users", "VIEW")),
    db: Session = Depends(get_db),
):
    return users.list_users(db, actor)


@router.post("/users/avatar", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def upload_user_avatar(
    file: UploadFile = File(...),
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    eff = resolve_effective_access(db, actor)
    if not (eff.can("uac.users", "CREATE") or eff.can("uac.users", "EDIT")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You need CREATE or EDIT permission on Users & Accounts to upload user images.",
        )
    data = await users.save_user_avatar(actor.company_no, file)
    return MessageResponse(message="User image uploaded.", data=data)


@router.get("/avatars/{company_no}/{filename}")
def get_user_avatar(company_no: int, filename: str):
    path = users.resolve_avatar_file(company_no, filename)
    return FileResponse(
        path,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=86400",
            "Cross-Origin-Resource-Policy": "cross-origin",
        },
    )


@router.post("/users", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    request: Request,
    actor: User = Depends(require_permission("uac.users", "CREATE")),
    db: Session = Depends(get_db),
):
    data = users.create_user(db, actor, payload, client_ip(request))
    return MessageResponse(message="User account created.", data=data)


@router.put("/users/{user_no}", response_model=MessageResponse)
def update_user(
    user_no: int,
    payload: UserUpdate,
    request: Request,
    actor: User = Depends(require_permission("uac.users", "EDIT")),
    db: Session = Depends(get_db),
):
    data = users.update_user(db, actor, user_no, payload, client_ip(request))
    return MessageResponse(message="User profile updated.", data=data)


@router.post("/users/{user_no}/status", response_model=MessageResponse)
def update_user_status(
    user_no: int,
    payload: UserStatusIn,
    request: Request,
    actor: User = Depends(require_permission("uac.users", "EDIT")),
    db: Session = Depends(get_db),
):
    data = users.change_user_status(db, actor, user_no, payload, client_ip(request))
    return MessageResponse(message=f"Account status updated to {data['account_status']}.", data=data)


@router.post("/users/{user_no}/reset-password", response_model=MessageResponse)
def reset_user_password(
    user_no: int,
    payload: PasswordResetIn,
    request: Request,
    actor: User = Depends(require_permission("uac.users", "EDIT")),
    db: Session = Depends(get_db),
):
    data = users.admin_reset_password(db, actor, user_no, payload, client_ip(request))
    return MessageResponse(message="Password reset and active sessions revoked.", data=data)


# --- User Roles & Store Scopes ---
@router.get("/users/{user_no}/access")
def get_user_access(
    user_no: int,
    actor: User = Depends(require_permission("uac.users", "VIEW")),
    db: Session = Depends(get_db),
):
    return users.get_user_access(db, actor, user_no)


@router.put("/users/{user_no}/access")
def save_user_access(
    user_no: int,
    payload: UserAccessIn,
    request: Request,
    actor: User = Depends(require_permission("uac.users", "EDIT")),
    db: Session = Depends(get_db),
):
    return users.save_user_access(db, actor, user_no, payload, client_ip(request))


# --- Active Sessions ---
@router.get("/sessions", response_model=ListResponse)
def list_sessions(
    actor: User = Depends(require_permission("uac.sessions-devices", "VIEW")),
    db: Session = Depends(get_db),
):
    return users.list_sessions(db, actor)


@router.post("/sessions/{session_no}/revoke", response_model=MessageResponse)
def revoke_session(
    session_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.sessions-devices", "DELETE")),
    db: Session = Depends(get_db),
):
    data = users.revoke_session_by_admin(db, actor, session_no, client_ip(request))
    return MessageResponse(message="Session terminated.", data=data)


@router.post("/users/{user_no}/sessions/revoke-all", response_model=MessageResponse)
def revoke_all_user_sessions(
    user_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.sessions-devices", "DELETE")),
    db: Session = Depends(get_db),
):
    data = users.revoke_user_sessions_by_admin(db, actor, user_no, client_ip(request))
    return MessageResponse(message=f"Revoked {data['revoked_count']} session(s).", data=data)


# --- Trusted Devices ---
@router.get("/devices", response_model=ListResponse)
def list_trusted_devices(
    actor: User = Depends(require_permission("uac.sessions-devices", "VIEW")),
    db: Session = Depends(get_db),
):
    return users.list_trusted_devices(db, actor)


@router.post("/devices/{device_no}/revoke", response_model=MessageResponse)
def revoke_trusted_device(
    device_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.sessions-devices", "DELETE")),
    db: Session = Depends(get_db),
):
    data = users.revoke_device_by_admin(db, actor, device_no, client_ip(request))
    return MessageResponse(message="Device trust revoked.", data=data)


# --- Access & JIT Elevation Requests ---
@router.get("/access-requests", response_model=ListResponse)
def list_access_requests(
    actor: User = Depends(require_permission("uac.access-requests", "VIEW")),
    db: Session = Depends(get_db),
):
    return governance.list_access_requests(db, actor)


@router.post("/access-requests", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_access_request(
    payload: AccessRequestIn,
    request: Request,
    actor: User = Depends(require_permission("uac.access-requests", "CREATE")),
    db: Session = Depends(get_db),
):
    data = governance.create_access_request(db, actor, payload, client_ip(request))
    return MessageResponse(message="Access request submitted.", data=data)


@router.post("/access-requests/{request_no}/decide", response_model=MessageResponse)
def decide_access_request(
    request_no: int,
    payload: DecisionIn,
    request: Request,
    actor: User = Depends(require_permission("uac.access-requests", "APPROVE")),
    db: Session = Depends(get_db),
):
    data = governance.decide_access_request(db, actor, request_no, payload, client_ip(request))
    return MessageResponse(message=f"Request marked {data['status']}.", data=data)


# --- SoD Violations ---
@router.get("/sod-violations", response_model=ListResponse)
def list_sod_violations(
    actor: User = Depends(require_permission("uac.roles", "VIEW")),
    db: Session = Depends(get_db),
):
    return governance.list_sod_violations(db, actor)


@router.post("/sod-violations/{violation_no}/review", response_model=MessageResponse)
def review_sod_violation(
    violation_no: int,
    payload: ViolationReviewIn,
    request: Request,
    actor: User = Depends(require_permission("uac.roles", "EDIT")),
    db: Session = Depends(get_db),
):
    data = governance.review_sod_violation(db, actor, violation_no, payload, client_ip(request))
    return MessageResponse(message=f"SoD violation marked {data['status']}.", data=data)
