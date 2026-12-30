"""Setup REST routes (Roles, Permissions, Matrix, Menus, SoD Rules)."""

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.auth import User
from app.modules.user_access_control.schemas import (
    ListResponse,
    MenuBulkVisibilityIn,
    MenuConfigIn,
    MenuReorderIn,
    MessageResponse,
    PermissionIn,
    PermissionPatch,
    RoleIn,
    RoleMatrixIn,
    SodRuleIn,
)
from app.modules.user_access_control.services import rbac
from app.modules.user_access_control.services.authorization import require_permission
from app.modules.user_access_control.services.common import client_ip

router = APIRouter()


# --- Roles ---
@router.get("/roles", response_model=ListResponse)
def list_roles(
    actor: User = Depends(require_permission("uac.roles", "VIEW")),
    db: Session = Depends(get_db),
):
    return rbac.list_roles(db, actor)


@router.post("/roles", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_role(
    payload: RoleIn,
    request: Request,
    actor: User = Depends(require_permission("uac.roles", "CREATE")),
    db: Session = Depends(get_db),
):
    data = rbac.save_role(db, actor, payload, None, client_ip(request))
    return MessageResponse(message="Role created.", data=data)


@router.put("/roles/{role_no}", response_model=MessageResponse)
def update_role(
    role_no: int,
    payload: RoleIn,
    request: Request,
    actor: User = Depends(require_permission("uac.roles", "EDIT")),
    db: Session = Depends(get_db),
):
    data = rbac.save_role(db, actor, payload, role_no, client_ip(request))
    return MessageResponse(message="Role updated.", data=data)


@router.delete("/roles/{role_no}", response_model=MessageResponse)
def delete_role(
    role_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.roles", "DELETE")),
    db: Session = Depends(get_db),
):
    rbac.delete_role(db, actor, role_no, client_ip(request))
    return MessageResponse(message="Role deleted.")


# --- Permission Registry ---
@router.get("/permissions", response_model=ListResponse)
def list_permissions(
    actor: User = Depends(require_permission("uac.permission-matrix", "VIEW")),
    db: Session = Depends(get_db),
):
    return rbac.list_permissions(db, actor)


@router.post("/permissions", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_permission(
    payload: PermissionIn,
    request: Request,
    actor: User = Depends(require_permission("uac.permission-matrix", "CREATE")),
    db: Session = Depends(get_db),
):
    data = rbac.save_permission(db, actor, payload, None, client_ip(request))
    return MessageResponse(message="Permission created.", data=data)


@router.put("/permissions/{perm_no}", response_model=MessageResponse)
def update_permission(
    perm_no: int,
    payload: PermissionIn,
    request: Request,
    actor: User = Depends(require_permission("uac.permission-matrix", "EDIT")),
    db: Session = Depends(get_db),
):
    data = rbac.save_permission(db, actor, payload, perm_no, client_ip(request))
    return MessageResponse(message="Permission updated.", data=data)


@router.delete("/permissions/{perm_no}", response_model=MessageResponse)
def delete_permission(
    perm_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.permission-matrix", "DELETE")),
    db: Session = Depends(get_db),
):
    rbac.delete_permission(db, actor, perm_no, client_ip(request))
    return MessageResponse(message="Permission deleted.")


@router.post("/permissions/sync", response_model=MessageResponse)
def sync_permissions(
    request: Request,
    actor: User = Depends(require_permission("uac.permission-matrix", "CREATE")),
    db: Session = Depends(get_db),
):
    data = rbac.sync_catalog_now(db, actor, client_ip(request))
    return MessageResponse(message=f"Catalog synced ({data['inserted']} new entries).", data=data)


@router.patch("/permissions/{perm_no}", response_model=MessageResponse)
def patch_permission(
    perm_no: int,
    payload: PermissionPatch,
    request: Request,
    actor: User = Depends(require_permission("uac.permission-matrix", "EDIT")),
    db: Session = Depends(get_db),
):
    data = rbac.patch_permission(db, actor, perm_no, payload, client_ip(request))
    return MessageResponse(message="Permission updated.", data=data)


# --- Dynamic Menu & Navigation Configuration ---
@router.get("/menus", response_model=ListResponse)
def list_menus(
    actor: User = Depends(require_permission("uac.menu-access", "VIEW")),
    db: Session = Depends(get_db),
):
    return rbac.list_menus(db, actor)


@router.post("/menus", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_menu(
    payload: MenuConfigIn,
    request: Request,
    actor: User = Depends(require_permission("uac.menu-access", "CREATE")),
    db: Session = Depends(get_db),
):
    data = rbac.save_menu(db, actor, payload, None, client_ip(request))
    return MessageResponse(message="Menu configuration created.", data=data)


@router.put("/menus/reorder", response_model=MessageResponse)
def reorder_menus(
    payload: MenuReorderIn,
    request: Request,
    actor: User = Depends(require_permission("uac.menu-access", "EDIT")),
    db: Session = Depends(get_db),
):
    data = rbac.reorder_menus(db, actor, payload, client_ip(request))
    return MessageResponse(message=f"Updated sort order for {data['updated']} menu(s).", data=data)


@router.post("/menus/bulk-visibility", response_model=MessageResponse)
def bulk_menu_visibility(
    payload: MenuBulkVisibilityIn,
    request: Request,
    actor: User = Depends(require_permission("uac.menu-access", "EDIT")),
    db: Session = Depends(get_db),
):
    data = rbac.bulk_menu_visibility(db, actor, payload, client_ip(request))
    action_word = "shown" if payload.is_visible else "hidden"
    return MessageResponse(message=f"{data['updated']} menu(s) {action_word}.", data=data)


@router.post("/menus/reset-defaults", response_model=MessageResponse)
def reset_menus_to_defaults(
    request: Request,
    actor: User = Depends(require_permission("uac.menu-access", "EDIT")),
    db: Session = Depends(get_db),
):
    data = rbac.reset_menus_to_defaults(db, actor, client_ip(request))
    return MessageResponse(
        message=f"Restored {data['restored']} menu(s) and synced {data['inserted']} new entry(s).",
        data=data,
    )


@router.put("/menus/{menu_no}", response_model=MessageResponse)
def update_menu(
    menu_no: int,
    payload: MenuConfigIn,
    request: Request,
    actor: User = Depends(require_permission("uac.menu-access", "EDIT")),
    db: Session = Depends(get_db),
):
    data = rbac.save_menu(db, actor, payload, menu_no, client_ip(request))
    return MessageResponse(message="Menu configuration updated.", data=data)


@router.delete("/menus/{menu_no}", response_model=MessageResponse)
def delete_menu(
    menu_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.menu-access", "DELETE")),
    db: Session = Depends(get_db),
):
    rbac.delete_menu(db, actor, menu_no, client_ip(request))
    return MessageResponse(message="Menu configuration deleted.")


# --- Role Permission Matrix ---
@router.get("/roles/{role_no}/matrix")
def get_role_matrix(
    role_no: int,
    actor: User = Depends(require_permission("uac.permission-matrix", "VIEW")),
    db: Session = Depends(get_db),
):
    return rbac.get_role_matrix(db, actor, role_no)


@router.put("/roles/{role_no}/matrix", response_model=MessageResponse)
def save_role_matrix(
    role_no: int,
    payload: RoleMatrixIn,
    request: Request,
    actor: User = Depends(require_permission("uac.permission-matrix", "EDIT")),
    db: Session = Depends(get_db),
):
    summary = rbac.save_role_matrix(db, actor, role_no, payload, client_ip(request))
    return MessageResponse(message="Role permission matrix saved.", data=summary)


# --- Segregation of Duties (SoD) Rules ---
@router.get("/sod-rules", response_model=ListResponse)
def list_sod_rules(
    actor: User = Depends(require_permission("uac.roles", "VIEW")),
    db: Session = Depends(get_db),
):
    return rbac.list_sod_rules(db, actor)


@router.post("/sod-rules", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_sod_rule(
    payload: SodRuleIn,
    request: Request,
    actor: User = Depends(require_permission("uac.roles", "CREATE")),
    db: Session = Depends(get_db),
):
    data = rbac.save_sod_rule(db, actor, payload, None, client_ip(request))
    return MessageResponse(message="SoD rule created.", data=data)


@router.put("/sod-rules/{rule_no}", response_model=MessageResponse)
def update_sod_rule(
    rule_no: int,
    payload: SodRuleIn,
    request: Request,
    actor: User = Depends(require_permission("uac.roles", "EDIT")),
    db: Session = Depends(get_db),
):
    data = rbac.save_sod_rule(db, actor, payload, rule_no, client_ip(request))
    return MessageResponse(message="SoD rule updated.", data=data)


@router.delete("/sod-rules/{rule_no}", response_model=MessageResponse)
def delete_sod_rule(
    rule_no: int,
    request: Request,
    actor: User = Depends(require_permission("uac.roles", "DELETE")),
    db: Session = Depends(get_db),
):
    rbac.delete_sod_rule(db, actor, rule_no, client_ip(request))
    return MessageResponse(message="SoD rule deleted.")
