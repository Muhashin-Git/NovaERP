"""Static definitions for the Enterprise User & Security Control module.

Streamlined 4-Pillar, 10-Screen Enterprise IAM Architecture:
  1. Identity & Access       -> users, org-branch-scope
  2. Roles & Permissions     -> roles, permission-matrix, menu-access
  3. Auth & Sessions         -> security-policy, sessions-devices
  4. Governance & Audit      -> access-requests, audit-security, compliance-reports
"""

MODULE_CODE = "UAC"
PERMISSION_PREFIX = "uac"

SUPER_ADMIN_ROLE = "SUPER_ADMIN"
LEGACY_SUPERUSER_TAG = "admin"  # app_users.role tag of the bootstrap administrator

STANDARD_ACTIONS: tuple[str, ...] = (
    "VIEW",
    "CREATE",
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
)

ALL_ACTIONS: tuple[str, ...] = (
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
)

CATEGORY_ACTIONS: dict[str, list[str]] = {
    "setup": ["VIEW", "CREATE", "ADD", "EDIT", "DELETE", "EXPORT", "IMPORT"],
    "transaction": [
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
        "DOWNLOAD",
        "EXECUTE",
    ],
    "reports": ["VIEW", "PRINT", "EXPORT", "DOWNLOAD"],
}

# Clean 4-Pillar, 10-Screen Enterprise Security Control Architecture
# Each item is (slug, label, category)
UAC_MENU_SECTIONS: list[dict] = [
    {
        "key": "identity-access",
        "label": "Identity & Access",
        "items": [
            ("users", "Users & Accounts", "transaction"),
            ("org-branch-scope", "Org & Branch Scope", "setup"),
        ],
    },
    {
        "key": "roles-permissions",
        "label": "Roles & Permissions",
        "items": [
            ("roles", "Roles & SoD", "setup"),
            ("permission-matrix", "Permission Matrix", "setup"),
            ("menu-access", "Menu & Navigation", "setup"),
        ],
    },
    {
        "key": "auth-sessions",
        "label": "Auth & Sessions",
        "items": [
            ("security-policy", "Auth, Password & MFA", "setup"),
            ("sessions-devices", "Sessions & Devices", "transaction"),
        ],
    },
    {
        "key": "governance-audit",
        "label": "Governance & Audit",
        "items": [
            ("access-requests", "Access Requests", "transaction"),
            ("audit-security", "Audit & Security Alerts", "reports"),
            ("compliance-reports", "Compliance Reports", "reports"),
        ],
    },
]

# Canonical UAC menu structure used by catalog auto-sync (only the 10 active workspaces)
USER_ACCESS_CONTROL_MENU: dict = {
    "forms": {
        "setup": [
            "org-branch-scope",
            "roles",
            "permission-matrix",
            "menu-access",
            "security-policy",
        ],
        "transaction": [
            "users",
            "sessions-devices",
            "access-requests",
        ],
    },
    "reports": [
        "audit-security",
        "compliance-reports",
    ],
}

SCREEN_TITLES: dict[str, str] = {
    "users": "Users & Accounts",
    "org-branch-scope": "Org & Branch Scope",
    "roles": "Roles & SoD",
    "permission-matrix": "Permission Matrix",
    "menu-access": "Menu & Navigation",
    "security-policy": "Auth, Password & MFA",
    "sessions-devices": "Sessions & Devices",
    "access-requests": "Access Requests",
    "audit-security": "Audit & Security Alerts",
    "compliance-reports": "Compliance Reports",
}

# Maps legacy permission codes to their canonical 10-screen perm codes
# so existing role assignments continue authorizing without disruption.
PERM_CODE_ALIASES: dict[str, str] = {
    # Identity & Access -> uac.users / uac.org-branch-scope
    "uac.user-directory": "uac.users",
    "uac.user-information": "uac.users",
    "uac.user-account-management": "uac.users",
    "uac.user-access-assignment": "uac.users",
    "uac.user-org-branch-mapping": "uac.org-branch-scope",
    "uac.organization-access": "uac.org-branch-scope",
    "uac.branch-access": "uac.org-branch-scope",
    "uac.department-access": "uac.org-branch-scope",
    "uac.data-access-policy": "uac.org-branch-scope",
    # Roles & Permissions -> uac.roles / uac.permission-matrix / uac.menu-access
    "uac.role-setup": "uac.roles",
    "uac.sod-rules": "uac.roles",
    "uac.sod-violation-review": "uac.roles",
    "uac.permission-setup": "uac.permission-matrix",
    "uac.permission-catalog": "uac.permission-matrix",
    "uac.role-permission-mapping": "uac.permission-matrix",
    "uac.role-permission-matrix": "uac.permission-matrix",
    "uac.user-permission-override": "uac.permission-matrix",
    "uac.screen-action-permissions": "uac.permission-matrix",
    "uac.module-menu-setup": "uac.menu-access",
    "uac.role-menu-mapping": "uac.menu-access",
    "uac.application-setup": "uac.menu-access",
    # Auth & Sessions -> uac.security-policy / uac.sessions-devices
    "uac.authentication-policy": "uac.security-policy",
    "uac.password-policy": "uac.security-policy",
    "uac.mfa-configuration": "uac.security-policy",
    "uac.active-sessions": "uac.sessions-devices",
    "uac.trusted-devices": "uac.sessions-devices",
    "uac.login-history": "uac.sessions-devices",
    # Governance & Audit -> uac.access-requests / uac.report.audit-security / uac.report.compliance-reports
    "uac.access-request": "uac.access-requests",
    "uac.privileged-access-requests": "uac.access-requests",
    "uac.pending-approvals": "uac.access-requests",
    "uac.approval-history": "uac.access-requests",
    "uac.report.security-audit-trail": "uac.report.audit-security",
    "uac.report.user-activity-log": "uac.report.audit-security",
    "uac.report.data-change-log": "uac.report.audit-security",
    "uac.report.security-event-log": "uac.report.audit-security",
    "uac.report.security-alerts": "uac.report.audit-security",
    "uac.report.security-dashboard": "uac.report.compliance-reports",
    "uac.report.user-access-reports": "uac.report.compliance-reports",
    "uac.report.user-access-matrix": "uac.report.compliance-reports",
    "uac.report.permission-reports": "uac.report.compliance-reports",
    "uac.report.audit-reports": "uac.report.compliance-reports",
    "uac.report.sod-compliance": "uac.report.compliance-reports",
    "uac.report.security-posture": "uac.report.compliance-reports",
    "uac.report.login-activity": "uac.sessions-devices",
}

def form_perm(slug: str, prefix: str = PERMISSION_PREFIX) -> str:
    """Permission code for a Forms (setup / transaction) screen."""
    return f"{prefix}.{slug}"


def report_perm(slug: str, prefix: str = PERMISSION_PREFIX) -> str:
    """Permission code for a Reports screen (namespaced to avoid slug clashes)."""
    return f"{prefix}.report.{slug}"
