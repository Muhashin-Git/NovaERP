# NovaERP — Enterprise User & Security Control Module

## 1. Architecture Overview

NovaERP's **User & Security Control** module provides zero-trust enterprise Identity & Access Management (IAM) structured into **4 clean pillars and 10 focused workspaces** (plus an executive **Security Command Center** at `/user-access-control`), with zero redundant screens or unimplemented stubs.

```mermaid
flowchart LR
    UI["Next.js Frontend (AccessProvider + Command Center + 10 Workspaces)"] -->|HTTPS + Bearer JWT| API["FastAPI Security Layer (Headers, CORS, Rate Limiter)"]
    API --> DEPS["Auth Dependency (JWT, Revocation, Idle/Absolute TTL, Account Expiry)"]
    DEPS --> AUTHZ["RBAC + ABAC + SoD Engine (TTL Cache, Role Hierarchy, Overrides, Org/Branch/Dept Scope)"]
    AUTHZ --> SVC["Modular UAC Services (Users, RBAC, Governance, Sessions, Monitoring, Audit)"]
    SVC --> DB["PostgreSQL (21 Normalized SEC_* Tables, RLS Policies, Append-Only SHA-256 Audit Trigger)"]
```

### Authorization Evaluation Order (Default-Deny)
1. **Authentication (HTTP 401)**: Validates JWT signature, token type (`access`), revocation list, active DB session, idle/absolute timeouts, and account status/expiration.
2. **Superuser Check**: Holders of `SUPER_ADMIN` or bootstrap `admin` bypass RBAC filters while remaining subject to four-eyes self-approval guards and immutable audit logging.
3. **RBAC + Role Hierarchy**: Active, in-window `DIRECT` and `JIT` role assignments expand safely through `sec_role.parent_role_no`. Union of `ALLOW` minus `DENY` from `sec_role_permission`.
4. **User Permission Overrides**: Active, in-window rows in `sec_user_permission` apply targeted `ALLOW` exceptions or explicit `DENY` blocks (explicit `DENY` always wins).
5. **Menu & Direct URL Enforcement**: `sec_menu_config` visibility and `sec_role_menu` restrictions drive dynamic sidebar generation and direct URL blocking.
6. **ABAC Data Isolation**: `sec_user_organization`, `sec_user_scope`, and `sec_access_policy` enforce organization, branch, department, and record-ownership boundaries.
7. **Unauthorized Access (HTTP 403)**: Every denied API call records both an append-only `sec_audit_log` entry and a `sec_security_event` (`UNAUTHORIZED_ACCESS`).

---

## 2. Streamlined 4-Pillar, 10-Workspace Structure

| Pillar | Workspace | Route | Permission Code | Core Capabilities |
|---|---|---|---|---|
| **Hub** | **Security Command Center** | `/user-access-control` | `uac.report.compliance-reports` | Security Health Score, live KPIs, SHA-256 chain verification, active alerts, recent changes & 4-pillar launcher |
| **1. Identity & Access** | **Users & Accounts** | `/user-access-control/forms/transaction/users` | `uac.users` | Full user CRUD (avatar, username, employee code, job title, dept, branch, expiry), inline Roles/Scopes/Activity drawer, password reset, force logout & lock/suspend lifecycle |
| **1. Identity & Access** | **Org & Branch Scope** | `/user-access-control/forms/setup/org-branch-scope` | `uac.org-branch-scope` | Multi-org/branch/department ABAC mappings (`ORG`, `BRANCH`, `DEPARTMENT`, `OWN_RECORDS`) & structured isolation controls |
| **2. Roles & Permissions** | **Roles & SoD** | `/user-access-control/forms/setup/roles` | `uac.roles` | RBAC role CRUD, parent hierarchy, role cloning, Segregation of Duties (SoD) rules (`BLOCK`/`WARN`) & active violation remediation |
| **2. Roles & Permissions** | **Permission Matrix** | `/user-access-control/forms/setup/permission-matrix` | `uac.permission-matrix` | Interactive 12-action role matrix (`ALLOW`/`DENY`), user permission overrides & centralized permission registry |
| **2. Roles & Permissions** | **Menu & Navigation** | `/user-access-control/forms/setup/menu-access` | `uac.menu-access` | Dynamic menu visibility, label customization, ordering, role preview & per-role menu restrictions |
| **3. Auth & Sessions** | **Auth, Password & MFA** | `/user-access-control/forms/setup/security-policy` | `uac.security-policy` | Session/JWT TTL policy, Argon2id password complexity, history reuse block, brute-force lockout, TOTP RFC 6238 enrollment, backup recovery codes & tenant MFA adoption |
| **3. Auth & Sessions** | **Sessions & Devices** | `/user-access-control/forms/transaction/sessions-devices` | `uac.sessions-devices` | Active JWT session termination, trusted device revocation & searchable login history with CSV export |
| **4. Governance & Audit** | **Access Requests** | `/user-access-control/forms/transaction/access-requests` | `uac.access-requests` | Self-service role & time-boxed JIT access requests, multi-level approvals (four-eyes guard) & approval history |
| **4. Governance & Audit** | **Audit & Security Alerts** | `/user-access-control/reports/audit-security` | `uac.report.audit-security` | Security alert triage (`Acknowledge`/`Resolve`), tamper-resistant SHA-256 hash-chained audit trail & Before/After data diff inspector |
| **4. Governance & Audit** | **Compliance Reports** | `/user-access-control/reports/compliance-reports` | `uac.report.compliance-reports` | User Access Matrix, Role-Permission Register, Inactive/Expiring Accounts & Security Posture Scorecard (CSV export) |

---

## 3. REST API Reference (`/api/v1`)

### Authentication & Token Lifecycle
- `POST /auth/login` — Username or email + Argon2id/bcrypt password login (auto-rehashes legacy bcrypt to Argon2id), returns JWT pair or MFA challenge
- `POST /auth/verify-otp` — Verifies `EMAIL_OTP`, `TOTP` (Authenticator App), or `RECOVERY_CODE` and optionally trusts device
- `POST /auth/resend-otp` — Re-issues Email OTP with cooldown guard
- `POST /auth/refresh` — Rotates refresh token; detects replay of revoked refresh tokens and terminates all user sessions + raises `CRITICAL` alert
- `POST /auth/logout` — Revokes access & refresh JTIs, closes session & WebSocket connections, writes audit & login history

### User & Security Control (`/api/v1/user-access-control`)
- **Identity & Scope**: `GET/POST /users`, `PUT /users/{id}`, `POST /users/{id}/status`, `POST /users/{id}/reset-password`, `GET/PUT /users/{id}/access`, `GET /users/{id}/activity`, `GET/POST/PUT/DELETE /user-organizations`, `GET/PUT /access-policies`
- **Roles, SoD, Matrix & Menus**: `GET/POST/PUT/DELETE /roles`, `POST /roles/{id}/clone`, `GET/POST/PUT/DELETE /sod-rules`, `GET /sod-violations`, `POST /sod-violations/{id}/review`, `GET/POST/PUT/PATCH/DELETE /permissions`, `POST /permissions/sync`, `GET/PUT /roles/{id}/matrix`, `GET/POST/DELETE /user-permissions`, `GET/POST/PUT/DELETE /menus`, `PUT /menus/reorder`, `POST /menus/bulk-visibility`, `POST /menus/reset-defaults`, `GET/PUT /roles/{id}/menus`, `GET /me/access`
- **Auth, MFA & Sessions**: `GET/PUT /policies/{AUTH_POLICY|PASSWORD_POLICY|MFA_POLICY}`, `GET /me/mfa`, `POST /me/mfa/totp/{setup|verify|disable}`, `PUT /me/mfa/preferences`, `GET /mfa/adoption`, `GET /sessions`, `POST /sessions/{id}/revoke`, `POST /users/{id}/sessions/revoke-all`, `GET /devices`, `POST /devices/{id}/revoke`, `GET /reports/login-history`
- **Governance, Monitoring & Compliance**: `GET/POST /access-requests`, `GET /access-requests/pending`, `POST /access-requests/{id}/decide`, `GET /access-approvals/history`, `GET /security-events`, `POST /security-events/{id}/resolve`, `GET /reports/security-audit-trail`, `GET /reports/security-audit-trail/verify`, `GET /reports/data-change-log`, `GET /dashboard`, `GET /reports/user-access-matrix`, `GET /reports/inactive-accounts`, `GET /reports/role-permissions`, `GET /reports/sod-compliance`, `GET /reports/security-posture`

---

## 4. Clean 21-Table Database Schema (`sec_*`)

Defined cleanly in `database/migrations/003_user_access_control.sql` with 21 normalized, non-overlapping tables, PostgreSQL RLS tenant isolation, and the append-only SHA-256 audit trigger:

- **Identity & ABAC Scope (3)**: `sec_user`, `sec_user_organization`, `sec_user_scope`
- **RBAC, Overrides & Menus (7)**: `sec_role`, `sec_permission`, `sec_role_permission`, `sec_user_permission`, `sec_user_role`, `sec_menu_config`, `sec_role_menu`
- **Security Policies, MFA & Credentials (3)**: `sec_access_policy`, `sec_mfa_config`, `sec_password_history`
- **Governance & SoD (4)**: `sec_sod_rule`, `sec_sod_violation`, `sec_access_request`, `sec_access_approval`
- **Sessions, Monitoring & Immutable Audit (4)**: `sec_user_session`, `sec_login_history`, `sec_audit_log`, `sec_security_event`

---

## 5. Verification Commands

```bash
# Backend automated security suite
cd backend
PYTHONPATH=. pytest tests/test_uac_security.py -v

# Frontend production build & type-check
cd frontend
npm run build
```
