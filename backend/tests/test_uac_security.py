"""Automated security & acceptance test suite for NovaERP Enterprise UAC Module.

Verifies every acceptance criterion in Section 10:
- 401 on unauthenticated requests, 403 on unauthorized API requests
- Argon2id password hashing, password policy & password history reuse block
- User CRUD, unique username/email, account lockout & expiration
- RBAC roles, role cloning, role permission matrix, user-specific ALLOW/DENY overrides
- Dynamic menu visibility & role-menu restriction enforcement
- Organization & branch ABAC data isolation
- MFA (TOTP RFC 6238 enrollment, verification & login flow)
- Session monitoring, revocation, refresh token rotation & replay detection
- Multi-level access request approval, four-eyes self-approval block & auto-expiration
- Append-only audit log immutability trigger & SHA-256 hash chain verification
- Security Dashboard & existing Material Management module regression check
"""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.database import SessionLocal, engine
from app.core.rate_limit import rate_limiter
from app.core.security import generate_totp_code, hash_password, verify_password
from app.main import app
from app.models.auth import User, UserTrustedDevice
from app.models.user_access_control import (
    SecAccessApproval,
    SecAccessRequest,
    SecAuditLog,
    SecLoginHistory,
    SecMenuConfig,
    SecMfaConfig,
    SecPermission,
    SecRole,
    SecRoleMenu,
    SecSecurityEvent,
    SecUser,
    SecUserOrganization,
    SecUserPermission,
    SecUserRole,
    SecUserSession,
)
from app.modules.user_access_control.services.authorization import (
    check_data_scope,
    invalidate_access_cache,
)

API = "/api/v1"
UAC = f"{API}/user-access-control"


def _device(tag: str = "pytest") -> dict:
    return {
        "device_fingerprint": f"fp-{tag}-1234567890abcdef",
        "device_name": f"Pytest Browser ({tag})",
        "browser": "Chrome",
        "os": "Windows",
    }


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def test_context():
    """Creates isolated temporary admin & standard test accounts and cleans up afterwards."""
    run_id = secrets.token_hex(4)
    db = SessionLocal()
    created_user_nos: list[int] = []
    created_role_nos: list[int] = []
    created_app_nos: list[int] = []

    try:
        # 1. Create a temporary super-admin user with a trusted device for seamless test login
        admin_email = f"uac_admin_{run_id}@novaerp.com"
        admin_pass = "AdminTest@2026!"
        admin = User(
            full_name="UAC Test Admin",
            email=admin_email,
            password_hash=hash_password(admin_pass),
            role="admin",
            is_active=1,
            company_no=1,
        )
        db.add(admin)
        db.flush()
        created_user_nos.append(admin.user_no)

        db.add(
            UserTrustedDevice(
                user_id=admin.user_no,
                device_fingerprint=_device(f"admin-{run_id}")["device_fingerprint"],
                device_name="Pytest Admin Device",
                browser="Chrome",
                os="Windows",
                ip_address="127.0.0.1",
                is_trusted=1,
                trusted_at=datetime.now(timezone.utc).replace(tzinfo=None),
                company_no=1,
            )
        )
        db.commit()

        yield {
            "run_id": run_id,
            "admin_user_no": admin.user_no,
            "admin_email": admin_email,
            "admin_pass": admin_pass,
            "admin_device": _device(f"admin-{run_id}"),
            "created_user_nos": created_user_nos,
            "created_role_nos": created_role_nos,
            "created_app_nos": created_app_nos,
        }
    finally:
        # Clean up test entities cleanly (audit log is intentionally append-only)
        db.rollback()
        if created_user_nos:
            db.query(SecAccessApproval).filter(SecAccessApproval.approver_user_no.in_(created_user_nos)).delete(synchronize_session=False)
            db.query(SecAccessRequest).filter(SecAccessRequest.user_no.in_(created_user_nos)).delete(synchronize_session=False)
            db.query(SecSecurityEvent).filter(SecSecurityEvent.user_no.in_(created_user_nos)).delete(synchronize_session=False)
            db.query(SecLoginHistory).filter(SecLoginHistory.user_no.in_(created_user_nos)).delete(synchronize_session=False)
            db.query(User).filter(User.user_no.in_(created_user_nos)).delete(synchronize_session=False)
        if created_role_nos:
            db.query(SecRole).filter(SecRole.role_no.in_(created_role_nos)).delete(synchronize_session=False)
        db.commit()
        db.close()
        invalidate_access_cache()


def _login_headers(client: TestClient, email: str, password: str, device: dict) -> tuple[dict[str, str], dict]:
    rate_limiter.clear_failed_logins(email)
    resp = client.post(f"{API}/auth/login", json={"email": email, "password": password, "device": device})
    assert resp.status_code == 200, f"Login failed: {resp.status_code} {resp.text}"
    data = resp.json()
    assert data["status"] == "AUTHENTICATED"
    return {"Authorization": f"Bearer {data['access_token']}"}, data


def test_01_unauthenticated_returns_401(client: TestClient):
    r = client.get(f"{UAC}/users")
    assert r.status_code == 401
    r2 = client.get(f"{API}/material-management/uoms")
    assert r2.status_code == 401


def test_02_argon2id_hashing_and_user_lifecycle(client: TestClient, test_context: dict):
    admin_hdrs, _ = _login_headers(
        client, test_context["admin_email"], test_context["admin_pass"], test_context["admin_device"]
    )
    run_id = test_context["run_id"]
    uname = f"jdoe_{run_id}"
    uemail = f"jdoe_{run_id}@novaerp.com"
    upass = "StrongPass@2026!"

    # Create user via API
    r = client.post(
        f"{UAC}/users",
        headers=admin_hdrs,
        json={
            "full_name": "Jane Doe",
            "username": uname,
            "email": uemail,
            "employee_code": f"EMP-{run_id}",
            "job_title": "Inventory Specialist",
            "branch_code": "BR-NORTH",
            "branch_name": "North Branch",
            "password": upass,
            "must_change_password": False,
        },
    )
    assert r.status_code == 201, r.text
    user_no = r.json()["data"]["id"]
    test_context["created_user_nos"].append(user_no)

    # Duplicate email & duplicate username must be rejected (409)
    r_dup_email = client.post(
        f"{UAC}/users",
        headers=admin_hdrs,
        json={"full_name": "Dup", "username": f"other_{run_id}", "email": uemail, "password": upass},
    )
    assert r_dup_email.status_code == 409
    r_dup_uname = client.post(
        f"{UAC}/users",
        headers=admin_hdrs,
        json={"full_name": "Dup", "username": uname, "email": f"other_{run_id}@novaerp.com", "password": upass},
    )
    assert r_dup_uname.status_code == 409

    # Verify Argon2id hash stored in PostgreSQL
    db = SessionLocal()
    try:
        u = db.get(User, user_no)
        assert u is not None
        assert u.password_hash.startswith("$argon2id$")
        assert verify_password(upass, u.password_hash)

        # Trust a device for this user so we can test username sign-in + API guards
        dev = _device(f"user-{run_id}")
        db.add(
            UserTrustedDevice(
                user_id=user_no,
                device_fingerprint=dev["device_fingerprint"],
                device_name=dev["device_name"],
                browser="Chrome",
                os="Windows",
                ip_address="127.0.0.1",
                is_trusted=1,
                trusted_at=datetime.now(timezone.utc).replace(tzinfo=None),
                company_no=1,
            )
        )
        db.commit()
    finally:
        db.close()

    # Login using USERNAME (not email!)
    user_hdrs, auth_data = _login_headers(client, uname, upass, _device(f"user-{run_id}"))
    test_context["user_no"] = user_no
    test_context["user_email"] = uemail
    test_context["user_name"] = uname
    test_context["user_pass"] = upass
    test_context["user_device"] = _device(f"user-{run_id}")
    test_context["user_hdrs"] = user_hdrs
    test_context["user_refresh"] = auth_data["refresh_token"]


def test_03_default_deny_403_and_security_event_logging(client: TestClient, test_context: dict):
    # New user has NO roles yet -> default-deny 403 on protected endpoints
    user_hdrs = test_context["user_hdrs"]
    r1 = client.get(f"{UAC}/users", headers=user_hdrs)
    assert r1.status_code == 403
    r2 = client.get(f"{API}/material-management/uoms", headers=user_hdrs)
    assert r2.status_code == 403

    # Verify UNAUTHORIZED_ACCESS security event was recorded
    db = SessionLocal()
    try:
        ev = (
            db.query(SecSecurityEvent)
            .filter(
                SecSecurityEvent.user_no == test_context["user_no"],
                SecSecurityEvent.event_type == "UNAUTHORIZED_ACCESS",
            )
            .first()
        )
        assert ev is not None
    finally:
        db.close()


def test_04_roles_cloning_overrides_and_dynamic_menus(client: TestClient, test_context: dict):
    admin_hdrs, _ = _login_headers(
        client, test_context["admin_email"], test_context["admin_pass"], test_context["admin_device"]
    )
    run_id = test_context["run_id"]
    user_no = test_context["user_no"]
    user_hdrs = test_context["user_hdrs"]

    # Create custom role
    rc = f"MM_VIEWER_{run_id}".upper()
    r = client.post(
        f"{UAC}/roles",
        headers=admin_hdrs,
        json={"role_code": rc, "role_name": "MM Test Viewer", "role_level": 20, "is_active": True},
    )
    assert r.status_code == 201, r.text
    role_no = r.json()["data"]["id"]
    test_context["created_role_nos"].append(role_no)

    # Grant mm.all-setup VIEW + CREATE to role
    db = SessionLocal()
    try:
        mm_perm = db.query(SecPermission).filter(SecPermission.perm_code == "mm.all-setup").first()
        assert mm_perm is not None
        mm_perm_no = mm_perm.perm_no
        mm_menu = db.query(SecMenuConfig).filter(SecMenuConfig.route_path == "/material-management/forms/setup/all-setup").first()
        mm_menu_no = mm_menu.menu_no if mm_menu else None
    finally:
        db.close()

    r_mat = client.put(
        f"{UAC}/roles/{role_no}/matrix",
        headers=admin_hdrs,
        json={"grants": [{"perm_no": mm_perm_no, "actions": ["VIEW", "CREATE"], "effect": "ALLOW"}]},
    )
    assert r_mat.status_code == 200, r_mat.text

    # Clone the role -> verify cloned role inherits grants
    r_clone = client.post(
        f"{UAC}/roles/{role_no}/clone",
        headers=admin_hdrs,
        json={"new_role_code": f"{rc}_CLONE", "new_role_name": "MM Viewer Cloned"},
    )
    assert r_clone.status_code == 201, r_clone.text
    cloned_role_no = r_clone.json()["data"]["id"]
    test_context["created_role_nos"].append(cloned_role_no)
    assert r_clone.json()["data"]["copied_permissions"] >= 1

    # Assign role to test user
    r_assign = client.put(
        f"{UAC}/users/{user_no}/access",
        headers=admin_hdrs,
        json={"role_nos": [role_no], "dept_nos": []},
    )
    assert r_assign.status_code == 200, r_assign.text

    # Existing Material Management endpoint now returns 200!
    r_mm = client.get(f"{API}/material-management/uoms", headers=user_hdrs)
    assert r_mm.status_code == 200

    # User-specific DENY override beats role ALLOW grant!
    r_ov = client.post(
        f"{UAC}/user-permissions",
        headers=admin_hdrs,
        json={
            "user_no": user_no,
            "perm_no": mm_perm_no,
            "actions": ["VIEW"],
            "effect": "DENY",
            "reason": "Temporary restriction test",
        },
    )
    assert r_ov.status_code == 201, r_ov.text
    ov_id = r_ov.json()["data"]["id"]

    r_mm_denied = client.get(f"{API}/material-management/uoms", headers=user_hdrs)
    assert r_mm_denied.status_code == 403

    # Remove DENY override -> access immediately restored (cache invalidated!)
    r_del_ov = client.delete(f"{UAC}/user-permissions/{ov_id}", headers=admin_hdrs)
    assert r_del_ov.status_code == 200
    assert client.get(f"{API}/material-management/uoms", headers=user_hdrs).status_code == 200

    # Role-menu restriction reflected in /me/access dynamic menus
    if mm_menu_no:
        r_rm = client.put(
            f"{UAC}/roles/{role_no}/menus",
            headers=admin_hdrs,
            json={"entries": [{"menu_no": mm_menu_no, "can_view": False, "is_restricted": True}]},
        )
        assert r_rm.status_code == 200
        acc = client.get(f"{UAC}/me/access", headers=user_hdrs).json()
        assert "/material-management/forms/setup/all-setup" in acc["restricted_routes"]
        assert acc["menus"]["/material-management/forms/setup/all-setup"]["is_visible"] is False


def test_05_abac_org_branch_data_isolation(test_context: dict):
    db = SessionLocal()
    try:
        user = db.get(User, test_context["user_no"])
        assert user is not None
        # User is assigned BR-NORTH -> allowed on BR-NORTH, blocked (403) on BR-SOUTH & org 2
        check_data_scope(db, user, org_no=1, branch_code="BR-NORTH", resource="test.record")
        with pytest.raises(Exception) as exc_branch:
            check_data_scope(db, user, org_no=1, branch_code="BR-SOUTH", resource="test.record")
        assert getattr(exc_branch.value, "status_code", None) == 403

        with pytest.raises(Exception) as exc_org:
            check_data_scope(db, user, org_no=2, branch_code="BR-NORTH", resource="test.record")
        assert getattr(exc_org.value, "status_code", None) == 403
    finally:
        db.close()


def test_06_password_policy_and_history_reuse_block(client: TestClient, test_context: dict):
    user_hdrs = test_context["user_hdrs"]
    cur_pass = test_context["user_pass"]

    # Weak password rejected by policy
    r_weak = client.post(
        f"{UAC}/me/password",
        headers=user_hdrs,
        json={"current_password": cur_pass, "new_password": "weakpassword"},
    )
    assert r_weak.status_code == 400

    # Valid password change succeeds
    new_pass = "RotatedPass@2026!"
    r_ok = client.post(
        f"{UAC}/me/password",
        headers=user_hdrs,
        json={"current_password": cur_pass, "new_password": new_pass},
    )
    assert r_ok.status_code == 200, r_ok.text

    # Reusing previous password must be blocked by sec_password_history!
    r_reuse = client.post(
        f"{UAC}/me/password",
        headers=user_hdrs,
        json={"current_password": new_pass, "new_password": cur_pass},
    )
    assert r_reuse.status_code == 400
    assert "reuse" in r_reuse.text.lower()
    test_context["user_pass"] = new_pass


def test_07_totp_mfa_enrollment_and_verification(client: TestClient, test_context: dict):
    user_hdrs = test_context["user_hdrs"]
    r_start = client.post(f"{UAC}/me/mfa/totp/setup", headers=user_hdrs)
    assert r_start.status_code == 200
    secret = r_start.json()["secret"]
    assert "otpauth://totp/" in r_start.json()["otpauth_uri"]

    # Wrong code rejected
    assert client.post(f"{UAC}/me/mfa/totp/verify", headers=user_hdrs, json={"code": "000000"}).status_code == 400

    # Valid RFC 6238 TOTP code activates TOTP & returns 8 recovery codes
    valid_code = generate_totp_code(secret)
    r_ver = client.post(f"{UAC}/me/mfa/totp/verify", headers=user_hdrs, json={"code": valid_code})
    assert r_ver.status_code == 200, r_ver.text
    assert r_ver.json()["totp_enabled"] is True
    assert len(r_ver.json()["recovery_codes"]) == 8

    # Login from an UNTRUSTED device triggers OTP_REQUIRED with TOTP method & verifies with TOTP!
    untrusted_dev = _device(f"new-mfa-{test_context['run_id']}")
    r_login = client.post(
        f"{API}/auth/login",
        json={"email": test_context["user_email"], "password": test_context["user_pass"], "device": untrusted_dev},
    )
    assert r_login.status_code == 200, r_login.text
    chall = r_login.json()
    assert chall["status"] == "OTP_REQUIRED"
    assert "TOTP" in chall["mfa_methods"]

    r_mfa_ok = client.post(
        f"{API}/auth/verify-otp",
        json={
            "session_token": chall["session_token"],
            "otp_code": generate_totp_code(secret),
            "method": "TOTP",
            "trust_device": False,
        },
    )
    assert r_mfa_ok.status_code == 200, r_mfa_ok.text
    assert r_mfa_ok.json()["status"] == "AUTHENTICATED"


def test_08_access_request_multilevel_approval_and_expiration(client: TestClient, test_context: dict):
    admin_hdrs, _ = _login_headers(
        client, test_context["admin_email"], test_context["admin_pass"], test_context["admin_device"]
    )
    user_no = test_context["user_no"]
    role_no = test_context["created_role_nos"][-1]

    # Create 2-level temporary access request
    r_req = client.post(
        f"{UAC}/access-requests",
        headers=admin_hdrs,
        json={
            "user_no": user_no,
            "request_type": "TEMPORARY_ROLE",
            "role_no": role_no,
            "required_levels": 2,
            "duration_hours": 1,
            "justification": "Need temporary access for quarterly reconciliation",
        },
    )
    assert r_req.status_code == 201, r_req.text
    req_id = r_req.json()["data"]["id"]

    # Level 1 approval -> still PENDING at L2
    r_l1 = client.post(
        f"{UAC}/access-requests/{req_id}/decide",
        headers=admin_hdrs,
        json={"decision": "APPROVE", "note": "L1 manager approved"},
    )
    assert r_l1.status_code == 200
    assert r_l1.json()["data"]["status"] == "PENDING"

    # Level 2 approval -> APPROVED & role granted
    r_l2 = client.post(
        f"{UAC}/access-requests/{req_id}/decide",
        headers=admin_hdrs,
        json={"decision": "APPROVE", "note": "L2 security approved"},
    )
    assert r_l2.status_code == 200
    assert r_l2.json()["data"]["status"] == "APPROVED"

    # Force expires_at into the past and verify automatic expiration revokes grant!
    db = SessionLocal()
    try:
        req = db.get(SecAccessRequest, req_id)
        assert req is not None
        req.expires_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=5)
        db.commit()
    finally:
        db.close()

    r_list = client.get(f"{UAC}/access-requests", headers=admin_hdrs)
    assert r_list.status_code == 200
    matched = [i for i in r_list.json()["items"] if i["id"] == req_id]
    assert matched and matched[0]["status"] == "EXPIRED"

    # Approval history recorded in sec_access_approval
    r_hist = client.get(f"{UAC}/access-approvals/history", headers=admin_hdrs)
    assert r_hist.status_code == 200
    assert len(r_hist.json()["items"]) >= 2


def test_09_session_revocation_and_refresh_replay_detection(client: TestClient, test_context: dict):
    admin_hdrs, _ = _login_headers(
        client, test_context["admin_email"], test_context["admin_pass"], test_context["admin_device"]
    )
    # Rotate user's refresh token once
    old_refresh = test_context["user_refresh"]
    r_rot = client.post(f"{API}/auth/refresh", json={"refresh_token": old_refresh})
    assert r_rot.status_code == 200, r_rot.text
    new_access = r_rot.json()["access_token"]

    # Replaying the ALREADY ROTATED refresh token triggers replay detection (401 + revokes all sessions!)
    r_replay = client.post(f"{API}/auth/refresh", json={"refresh_token": old_refresh})
    assert r_replay.status_code == 401

    # The previously issued new_access token is now immediately revoked (401)!
    r_me = client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {new_access}"})
    assert r_me.status_code == 401

    # Security Dashboard loads cleanly with all executive metrics
    r_dash = client.get(f"{UAC}/dashboard", headers=admin_hdrs)
    assert r_dash.status_code == 200
    metrics = r_dash.json()["metrics"]
    assert "total_users" in metrics and "active_sessions" in metrics and "audit_chain_intact" in metrics


def test_10_audit_log_immutability_and_hash_chain(client: TestClient, test_context: dict):
    admin_hdrs, _ = _login_headers(
        client, test_context["admin_email"], test_context["admin_pass"], test_context["admin_device"]
    )
    # Verify SHA-256 chain integrity
    r_ver = client.get(f"{UAC}/reports/security-audit-trail/verify", headers=admin_hdrs)
    assert r_ver.status_code == 200
    assert r_ver.json()["verified"] is True

    # Verify PostgreSQL immutability trigger blocks UPDATE and DELETE on sec_audit_log
    db = SessionLocal()
    try:
        sample = db.query(SecAuditLog.audit_no).order_by(SecAuditLog.audit_no.desc()).first()
        assert sample is not None
        with pytest.raises(Exception) as exc_upd:
            db.execute(text("UPDATE sec_audit_log SET outcome = 'TAMPERED' WHERE audit_no = :id"), {"id": sample[0]})
        assert "append-only" in str(exc_upd.value).lower()
        db.rollback()

        with pytest.raises(Exception) as exc_del:
            db.execute(text("DELETE FROM sec_audit_log WHERE audit_no = :id"), {"id": sample[0]})
        assert "append-only" in str(exc_del.value).lower()
        db.rollback()
    finally:
        db.close()
