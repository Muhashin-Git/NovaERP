"""Enterprise User & Security Control (UAC) ORM Models.

Clean, normalized 21-table PostgreSQL ``sec_*`` schema with zero duplicate or
unused tables. Every table carries ``StandardERPModelMixin`` audit/tenant columns.
"""

from sqlalchemy import (
    CheckConstraint,
    Column,
    Date,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    TIMESTAMP,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB

from app.core.database import Base
from app.models.base import StandardERPModelMixin

_EMPTY_JSON_ARRAY = text("'[]'::jsonb")
_EMPTY_JSON_OBJECT = text("'{}'::jsonb")


# ---------------------------------------------------------------------------
# 1–3. Identity Security State, Org/Branch ABAC Mapping & Store Scopes
# ---------------------------------------------------------------------------


class SecUser(StandardERPModelMixin, Base):
    """1:1 enterprise security state & employee identity metadata for app_users."""

    __tablename__ = "sec_user"
    __table_args__ = (
        UniqueConstraint("username", name="uq_sec_user_username"),
        UniqueConstraint("email", name="uq_sec_user_email"),
        CheckConstraint(
            "account_status IN ('ACTIVE','INACTIVE','LOCKED','SUSPENDED','EXPIRED')",
            name="ck_sec_user_status",
        ),
        CheckConstraint("failed_login_attempts >= 0", name="ck_sec_user_failed_attempts"),
        Index("ix_sec_user_company_status", "company_no", "account_status", "is_active"),
    )

    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE", onupdate="CASCADE"), primary_key=True)
    username = Column(String(80), nullable=False)
    email = Column(String(180), nullable=False)
    employee_code = Column(String(40))
    department_no = Column(Integer, ForeignKey("hr_deptinfo.dept_no", ondelete="SET NULL", onupdate="CASCADE"))
    job_title = Column(String(120))
    account_status = Column(String(20), nullable=False, default="ACTIVE", server_default=text("'ACTIVE'"))
    status_reason = Column(String(300))
    account_expires_at = Column(TIMESTAMP)
    failed_login_attempts = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    locked_until = Column(TIMESTAMP)
    must_change_password = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    password_changed_at = Column(TIMESTAMP)
    password_expires_at = Column(TIMESTAMP)
    last_login_at = Column(TIMESTAMP)
    last_login_ip = Column(String(64))
    deleted_at = Column(TIMESTAMP)


class SecUserOrganization(StandardERPModelMixin, Base):
    """Multi-organization, multi-branch & access-level ABAC boundaries."""

    __tablename__ = "sec_user_organization"
    __table_args__ = (
        UniqueConstraint("user_no", "org_no", "branch_code", "dept_no", name="uq_sec_user_org_branch"),
        CheckConstraint(
            "access_level IN ('ORG','BRANCH','DEPARTMENT','OWN_RECORDS')",
            name="ck_sec_user_org_access_level",
        ),
        Index("ix_sec_user_org_user", "user_no", "is_active"),
        Index("ix_sec_user_org_scope", "company_no", "org_no", "branch_code"),
    )

    user_org_no = Column(Integer, primary_key=True, autoincrement=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    org_no = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    org_name = Column(String(150))
    branch_code = Column(String(40), nullable=False, default="HQ", server_default=text("'HQ'"))
    branch_name = Column(String(150), nullable=False, default="Headquarters", server_default=text("'Headquarters'"))
    dept_no = Column(Integer, ForeignKey("hr_deptinfo.dept_no", ondelete="SET NULL", onupdate="CASCADE"))
    access_level = Column(String(20), nullable=False, default="BRANCH", server_default=text("'BRANCH'"))
    is_default = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    valid_from = Column(TIMESTAMP)
    valid_until = Column(TIMESTAMP)


class SecUserScope(StandardERPModelMixin, Base):
    """Store/department operational scope. No rows => organization-wide access."""

    __tablename__ = "sec_user_scope"
    __table_args__ = (UniqueConstraint("user_no", "dept_no", name="uq_sec_user_scope"),)

    scope_no = Column(Integer, primary_key=True, autoincrement=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False, index=True)
    dept_no = Column(Integer, ForeignKey("hr_deptinfo.dept_no", ondelete="CASCADE"), nullable=False)


# ---------------------------------------------------------------------------
# 4–10. Roles, Permissions, Matrix Grants, User Overrides & Dynamic Menus
# ---------------------------------------------------------------------------


class SecRole(StandardERPModelMixin, Base):
    __tablename__ = "sec_role"
    __table_args__ = (UniqueConstraint("company_no", "role_code", name="uq_sec_role_company_code"),)

    role_no = Column(Integer, primary_key=True, autoincrement=True)
    role_code = Column(String(40), nullable=False)
    role_name = Column(String(120), nullable=False)
    description = Column(String(500))
    parent_role_no = Column(Integer, ForeignKey("sec_role.role_no", ondelete="SET NULL"))
    is_system = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    role_level = Column(SmallInteger, nullable=False, default=10, server_default=text("10"))
    is_clonable = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    cloned_from_role_no = Column(Integer, ForeignKey("sec_role.role_no", ondelete="SET NULL"))
    deleted_at = Column(TIMESTAMP)


class SecPermission(StandardERPModelMixin, Base):
    __tablename__ = "sec_permission"
    __table_args__ = (
        UniqueConstraint("company_no", "perm_code", name="uq_sec_permission_company_code"),
        CheckConstraint(
            "category IN ('setup','transaction','reports','security','monitoring','governance','dashboard','system')",
            name="ck_sec_permission_category",
        ),
        Index("ix_sec_permission_module", "company_no", "module_code"),
    )

    perm_no = Column(Integer, primary_key=True, autoincrement=True)
    perm_code = Column(String(100), nullable=False)
    module_code = Column(String(10), nullable=False)
    category = Column(String(20), nullable=False)
    resource_name = Column(String(160), nullable=False)
    supported_actions = Column(JSONB, nullable=False, server_default=_EMPTY_JSON_ARRAY)
    is_sensitive = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    screen_code = Column(String(100))
    description = Column(String(500))


class SecRolePermission(StandardERPModelMixin, Base):
    __tablename__ = "sec_role_permission"
    __table_args__ = (
        UniqueConstraint("role_no", "perm_no", name="uq_sec_role_permission"),
        CheckConstraint("effect IN ('ALLOW','DENY')", name="ck_sec_role_permission_effect"),
    )

    role_perm_no = Column(Integer, primary_key=True, autoincrement=True)
    role_no = Column(Integer, ForeignKey("sec_role.role_no", ondelete="CASCADE"), nullable=False, index=True)
    perm_no = Column(Integer, ForeignKey("sec_permission.perm_no", ondelete="CASCADE"), nullable=False, index=True)
    actions = Column(JSONB, nullable=False, server_default=_EMPTY_JSON_ARRAY)
    effect = Column(String(5), nullable=False, default="ALLOW", server_default=text("'ALLOW'"))


class SecUserPermission(StandardERPModelMixin, Base):
    __tablename__ = "sec_user_permission"
    __table_args__ = (
        UniqueConstraint("user_no", "perm_no", "effect", name="uq_sec_user_permission"),
        CheckConstraint("effect IN ('ALLOW','DENY')", name="ck_sec_user_permission_effect"),
        Index("ix_sec_user_permission_user", "company_no", "user_no", "is_active"),
    )

    user_perm_no = Column(Integer, primary_key=True, autoincrement=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    perm_no = Column(Integer, ForeignKey("sec_permission.perm_no", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    actions = Column(JSONB, nullable=False, server_default=_EMPTY_JSON_ARRAY)
    effect = Column(String(5), nullable=False, default="ALLOW", server_default=text("'ALLOW'"))
    valid_from = Column(TIMESTAMP)
    valid_until = Column(TIMESTAMP)
    reason = Column(String(300))


class SecUserRole(StandardERPModelMixin, Base):
    __tablename__ = "sec_user_role"
    __table_args__ = (
        UniqueConstraint("user_no", "role_no", "granted_via", name="uq_sec_user_role_grant"),
        CheckConstraint("granted_via IN ('DIRECT','JIT')", name="ck_sec_user_role_via"),
        Index("ix_sec_user_role_user_active", "user_no", "is_active"),
    )

    user_role_no = Column(Integer, primary_key=True, autoincrement=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False)
    role_no = Column(Integer, ForeignKey("sec_role.role_no", ondelete="CASCADE"), nullable=False, index=True)
    granted_via = Column(String(8), nullable=False, default="DIRECT", server_default=text("'DIRECT'"))
    valid_from = Column(TIMESTAMP)
    valid_until = Column(TIMESTAMP)
    remarks = Column(String(300))
    org_no = Column(SmallInteger)
    branch_code = Column(String(40))
    revoked_at = Column(TIMESTAMP)
    revoked_by = Column(Integer)


class SecMenuConfig(StandardERPModelMixin, Base):
    """Single authoritative dynamic navigation & menu configuration table."""

    __tablename__ = "sec_menu_config"
    __table_args__ = (
        UniqueConstraint("company_no", "route_path", name="uq_sec_menu_company_route"),
        CheckConstraint("category IN ('setup','transaction','reports','standalone')", name="ck_sec_menu_category"),
        Index("ix_sec_menu_module_order", "company_no", "module_code", "sort_order"),
    )

    menu_no = Column(Integer, primary_key=True, autoincrement=True)
    module_code = Column(String(10), nullable=False)
    category = Column(String(20), nullable=False)
    slug = Column(String(100), nullable=False)
    display_label = Column(String(160), nullable=False)
    route_path = Column(String(240), nullable=False)
    perm_code = Column(String(100), nullable=False)
    sort_order = Column(Integer, nullable=False, default=100, server_default=text("100"))
    is_visible = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))


class SecRoleMenu(StandardERPModelMixin, Base):
    """Per-role or per-user explicit menu visibility & route restriction rules."""

    __tablename__ = "sec_role_menu"
    __table_args__ = (
        CheckConstraint(
            "(role_no IS NOT NULL AND user_no IS NULL) OR (role_no IS NULL AND user_no IS NOT NULL)",
            name="ck_sec_role_menu_target",
        ),
    )

    role_menu_no = Column(Integer, primary_key=True, autoincrement=True)
    role_no = Column(Integer, ForeignKey("sec_role.role_no", ondelete="CASCADE", onupdate="CASCADE"))
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE", onupdate="CASCADE"))
    menu_no = Column(
        Integer, ForeignKey("sec_menu_config.menu_no", ondelete="CASCADE", onupdate="CASCADE"), nullable=False
    )
    can_view = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    is_restricted = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))


# ---------------------------------------------------------------------------
# 11–17. Security Policies, MFA, Password History, SoD & Access Requests
# ---------------------------------------------------------------------------


class SecAccessPolicy(StandardERPModelMixin, Base):
    """Single authoritative policy store for Auth, Password, MFA & ABAC boundaries."""

    __tablename__ = "sec_access_policy"
    __table_args__ = (
        UniqueConstraint("company_no", "policy_code", name="uq_sec_access_policy_code"),
        CheckConstraint(
            "policy_type IN ('AUTH_POLICY','PASSWORD_POLICY','MFA_POLICY','ORG_DATA','BRANCH_DATA','DEPT_DATA','RECORD_OWNERSHIP','SENSITIVE_DATA')",
            name="ck_sec_access_policy_type",
        ),
        Index("ix_sec_access_policy_type", "company_no", "policy_type", "is_enforced"),
    )

    policy_no = Column(Integer, primary_key=True, autoincrement=True)
    policy_code = Column(String(50), nullable=False)
    policy_name = Column(String(160), nullable=False)
    policy_type = Column(String(30), nullable=False)
    description = Column(String(500))
    config_json = Column(JSONB, nullable=False, default=dict, server_default=_EMPTY_JSON_OBJECT)
    is_enforced = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    priority = Column(Integer, nullable=False, default=100, server_default=text("100"))


class SecPasswordHistory(StandardERPModelMixin, Base):
    __tablename__ = "sec_password_history"
    __table_args__ = (Index("ix_sec_password_history_user", "user_no", "created_at"),)

    history_no = Column(Integer, primary_key=True, autoincrement=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    password_hash = Column(String(255), nullable=False)
    changed_by = Column(Integer)
    change_reason = Column(String(80), nullable=False, default="USER_CHANGE", server_default=text("'USER_CHANGE'"))


class SecMfaConfig(StandardERPModelMixin, Base):
    __tablename__ = "sec_mfa_config"
    __table_args__ = (
        CheckConstraint("preferred_method IN ('EMAIL_OTP','TOTP')", name="ck_sec_mfa_preferred"),
        Index("ix_sec_mfa_config_company", "company_no", "totp_enabled", "email_otp_enabled"),
    )

    mfa_no = Column(Integer, primary_key=True, autoincrement=True)
    user_no = Column(
        Integer,
        ForeignKey("app_users.user_no", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        unique=True,
    )
    email_otp_enabled = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    totp_enabled = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    totp_secret = Column(String(128))
    totp_verified_at = Column(TIMESTAMP)
    recovery_codes_hash = Column(JSONB, nullable=False, default=list, server_default=_EMPTY_JSON_ARRAY)
    preferred_method = Column(String(20), nullable=False, default="EMAIL_OTP", server_default=text("'EMAIL_OTP'"))
    last_verified_at = Column(TIMESTAMP)


class SecSodRule(StandardERPModelMixin, Base):
    __tablename__ = "sec_sod_rule"
    __table_args__ = (
        UniqueConstraint("company_no", "rule_code", name="uq_sec_sod_rule_code"),
        CheckConstraint("severity IN ('CRITICAL','HIGH','MEDIUM')", name="ck_sec_sod_rule_severity"),
        CheckConstraint("enforcement IN ('BLOCK','WARN')", name="ck_sec_sod_rule_enforcement"),
    )

    sod_rule_no = Column(Integer, primary_key=True, autoincrement=True)
    rule_code = Column(String(30), nullable=False)
    rule_name = Column(String(160), nullable=False)
    perm_a_no = Column(Integer, ForeignKey("sec_permission.perm_no", ondelete="CASCADE"), nullable=False)
    action_a = Column(String(12), nullable=False)
    perm_b_no = Column(Integer, ForeignKey("sec_permission.perm_no", ondelete="CASCADE"), nullable=False)
    action_b = Column(String(12), nullable=False)
    severity = Column(String(10), nullable=False, default="HIGH", server_default=text("'HIGH'"))
    enforcement = Column(String(5), nullable=False, default="BLOCK", server_default=text("'BLOCK'"))
    description = Column(String(500))


class SecSodViolation(StandardERPModelMixin, Base):
    __tablename__ = "sec_sod_violation"
    __table_args__ = (
        UniqueConstraint("user_no", "sod_rule_no", name="uq_sec_sod_violation"),
        CheckConstraint("status IN ('OPEN','ACCEPTED','REMEDIATED')", name="ck_sec_sod_violation_status"),
    )

    violation_no = Column(Integer, primary_key=True, autoincrement=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False)
    sod_rule_no = Column(Integer, ForeignKey("sec_sod_rule.sod_rule_no", ondelete="CASCADE"), nullable=False)
    status = Column(String(10), nullable=False, default="OPEN", server_default=text("'OPEN'"))
    mitigation = Column(String(500))
    accepted_until = Column(Date)
    reviewed_by = Column(Integer)
    reviewed_at = Column(TIMESTAMP)


class SecAccessRequest(StandardERPModelMixin, Base):
    """Self-service role, permission, or temporary JIT privileged access requests."""

    __tablename__ = "sec_access_request"
    __table_args__ = (
        CheckConstraint("duration_hours BETWEEN 1 AND 720", name="ck_sec_access_request_duration"),
        CheckConstraint(
            "status IN ('PENDING','APPROVED','REJECTED','REVOKED','EXPIRED')",
            name="ck_sec_access_request_status",
        ),
    )

    request_no = Column(Integer, primary_key=True, autoincrement=True)
    request_code = Column(String(20), nullable=False, unique=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False, index=True)
    request_type = Column(String(24), nullable=False, default="TEMPORARY_ROLE", server_default=text("'TEMPORARY_ROLE'"))
    role_no = Column(Integer, ForeignKey("sec_role.role_no", ondelete="CASCADE"), nullable=True)
    perm_no = Column(Integer, ForeignKey("sec_permission.perm_no", ondelete="SET NULL"), nullable=True)
    requested_actions = Column(JSONB, nullable=False, default=list, server_default=_EMPTY_JSON_ARRAY)
    org_no = Column(SmallInteger)
    branch_code = Column(String(40))
    duration_hours = Column(SmallInteger, nullable=False, default=2, server_default=text("2"))
    justification = Column(String(500), nullable=False)
    current_level = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    required_levels = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    status = Column(String(10), nullable=False, default="PENDING", server_default=text("'PENDING'"))
    decided_by = Column(Integer)
    decided_at = Column(TIMESTAMP)
    decision_note = Column(String(300))
    expires_at = Column(TIMESTAMP)


class SecAccessApproval(StandardERPModelMixin, Base):
    __tablename__ = "sec_access_approval"
    __table_args__ = (
        CheckConstraint(
            "decision IN ('APPROVED','REJECTED','REVOKED','ESCALATED')",
            name="ck_sec_access_approval_decision",
        ),
        Index("ix_sec_access_approval_req", "request_no", "level_no"),
    )

    approval_no = Column(Integer, primary_key=True, autoincrement=True)
    request_no = Column(
        Integer,
        ForeignKey("sec_access_request.request_no", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    level_no = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    approver_user_no = Column(
        Integer,
        ForeignKey("app_users.user_no", ondelete="RESTRICT", onupdate="CASCADE"),
        nullable=False,
    )
    decision = Column(String(16), nullable=False)
    comment = Column(String(400))
    decided_at = Column(TIMESTAMP, nullable=False, server_default=text("CURRENT_TIMESTAMP"))


# ---------------------------------------------------------------------------
# 18–21. Sessions, Login History, Immutable Audit Trail & Security Events
# ---------------------------------------------------------------------------


class SecUserSession(StandardERPModelMixin, Base):
    __tablename__ = "sec_user_session"
    __table_args__ = (Index("ix_sec_user_session_user_open", "user_no", "revoked_at"),)

    session_no = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(36), nullable=False, unique=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False)
    access_jti = Column(String(64), index=True)
    refresh_jti = Column(String(64), index=True)
    device_fingerprint = Column(String(255))
    device_name = Column(String(180))
    browser = Column(String(120))
    os = Column(String(120))
    ip_address = Column(String(64))
    user_agent = Column(String(300))
    org_no = Column(SmallInteger, default=1, server_default=text("1"))
    branch_code = Column(String(40), default="HQ", server_default=text("'HQ'"))
    last_seen_at = Column(TIMESTAMP)
    idle_expires_at = Column(TIMESTAMP)
    absolute_expires_at = Column(TIMESTAMP)
    expires_at = Column(TIMESTAMP)
    revoked_at = Column(TIMESTAMP)
    revoke_reason = Column(String(120))


class SecLoginHistory(StandardERPModelMixin, Base):
    __tablename__ = "sec_login_history"
    __table_args__ = (
        Index("ix_sec_login_history_company_time", "company_no", "created_at"),
        Index("ix_sec_login_history_user", "user_no", "created_at"),
        Index("ix_sec_login_history_ip", "ip_address", "created_at"),
    )

    history_no = Column(Integer, primary_key=True, autoincrement=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="SET NULL", onupdate="CASCADE"))
    username = Column(String(180), nullable=False)
    email = Column(String(180), nullable=False)
    event_type = Column(String(30), nullable=False)
    success = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    mfa_method = Column(String(24))
    ip_address = Column(String(64))
    device_name = Column(String(180))
    browser = Column(String(120))
    os = Column(String(120))
    user_agent = Column(String(300))
    org_no = Column(SmallInteger, default=1, server_default=text("1"))
    branch_code = Column(String(40))
    failure_reason = Column(String(300))
    risk_score = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))


class SecAuditLog(StandardERPModelMixin, Base):
    __tablename__ = "sec_audit_log"
    __table_args__ = (Index("ix_sec_audit_log_company_time", "company_no", "created_at"),)

    audit_no = Column(Integer, primary_key=True, autoincrement=True)
    event_id = Column(String(36), nullable=False, unique=True)
    actor_user_no = Column(Integer)
    actor_email = Column(String(180))
    module_code = Column(String(30))
    branch_code = Column(String(40))
    action = Column(String(60), nullable=False)
    resource = Column(String(100), nullable=False)
    record_id = Column(String(60))
    outcome = Column(String(10), nullable=False, default="SUCCESS", server_default=text("'SUCCESS'"))
    ip_address = Column(String(64))
    user_agent = Column(String(300))
    session_id = Column(String(36))
    before_data = Column(JSONB)
    after_data = Column(JSONB)
    prev_hash = Column(String(64), nullable=False)
    entry_hash = Column(String(64), nullable=False)


class SecSecurityEvent(StandardERPModelMixin, Base):
    __tablename__ = "sec_security_event"
    __table_args__ = (
        CheckConstraint("severity IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_sec_security_event_severity"),
        CheckConstraint(
            "status IN ('OPEN','ACKNOWLEDGED','RESOLVED','FALSE_POSITIVE')",
            name="ck_sec_security_event_status",
        ),
        Index("ix_sec_security_event_company_status", "company_no", "status", "severity", "created_at"),
        Index("ix_sec_security_event_type", "company_no", "event_type", "created_at"),
    )

    event_no = Column(Integer, primary_key=True, autoincrement=True)
    event_code = Column(String(36), nullable=False, unique=True)
    event_type = Column(String(40), nullable=False)
    severity = Column(String(12), nullable=False, default="MEDIUM", server_default=text("'MEDIUM'"))
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="SET NULL", onupdate="CASCADE"))
    username = Column(String(180))
    module_code = Column(String(30))
    ip_address = Column(String(64))
    device_info = Column(String(300))
    summary = Column(String(300), nullable=False)
    details_json = Column(JSONB, nullable=False, default=dict, server_default=_EMPTY_JSON_OBJECT)
    status = Column(String(16), nullable=False, default="OPEN", server_default=text("'OPEN'"))
    resolved_by = Column(Integer, ForeignKey("app_users.user_no", ondelete="SET NULL"))
    resolved_at = Column(TIMESTAMP)
    resolution_note = Column(String(400))


UAC_TABLES = [
    SecUser.__table__,
    SecUserOrganization.__table__,
    SecUserScope.__table__,
    SecRole.__table__,
    SecPermission.__table__,
    SecRolePermission.__table__,
    SecUserPermission.__table__,
    SecUserRole.__table__,
    SecMenuConfig.__table__,
    SecRoleMenu.__table__,
    SecAccessPolicy.__table__,
    SecPasswordHistory.__table__,
    SecMfaConfig.__table__,
    SecSodRule.__table__,
    SecSodViolation.__table__,
    SecAccessRequest.__table__,
    SecAccessApproval.__table__,
    SecUserSession.__table__,
    SecLoginHistory.__table__,
    SecAuditLog.__table__,
    SecSecurityEvent.__table__,
]
