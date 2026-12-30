export type ActionType =
  | "VIEW"
  | "CREATE"
  | "ADD"
  | "EDIT"
  | "DELETE"
  | "VERIFY"
  | "APPROVE"
  | "REJECT"
  | "PRINT"
  | "EXPORT"
  | "IMPORT"
  | "DOWNLOAD"
  | "EXECUTE";

export interface KpiCard {
  label: string;
  value: string;
  sub: string;
  tone: "indigo" | "emerald" | "amber" | "rose" | "sky";
}

export interface ListResponse<T = Record<string, unknown>> {
  items: T[];
  kpis: KpiCard[];
  meta: Record<string, unknown>;
}

export interface MessageResponse {
  message: string;
  data: Record<string, unknown>;
}

export interface UacLookups {
  users: Array<{ user_no: number; full_name: string; email: string; avatar_url?: string | null }>;
  roles: Array<{ role_no: number; role_code: string; role_name: string; is_system: boolean }>;
  departments: Array<{ dept_no: number; dept_name: string; dept_type?: string | null }>;
  perm_codes: string[];
}

export interface RoleItem {
  id: number;
  role_code: string;
  role_name: string;
  description?: string | null;
  parent_role_no?: number | null;
  parent_role_name?: string | null;
  role_level?: number;
  is_system: boolean;
  member_count: number;
  grant_count: number;
  is_active: boolean;
  status: string;
  updated_at?: string | null;
}

export interface PermissionItem {
  id: number;
  perm_code: string;
  module_code: string;
  module_label: string;
  category: "setup" | "transaction" | "reports" | "security" | "monitoring" | "governance" | "dashboard" | "system";
  resource_name: string;
  supported_actions: ActionType[];
  actions_label: string;
  is_sensitive: boolean;
  sensitivity: string;
  is_active: boolean;
  status: string;
  granted_roles: number;
}

export interface UserPermissionOverrideItem {
  id: number;
  user_no: number;
  user_name: string;
  user_email: string;
  perm_no: number;
  perm_code: string;
  resource_name: string;
  module_code: string;
  actions: ActionType[];
  actions_label: string;
  effect: "ALLOW" | "DENY";
  valid_from?: string | null;
  valid_until?: string | null;
  reason?: string | null;
  status: string;
}

export interface UserOrganizationItem {
  id: number;
  user_no: number;
  user_name: string;
  user_email: string;
  org_no: number;
  org_name: string;
  branch_code: string;
  branch_name: string;
  dept_no?: number | null;
  dept_name: string;
  access_level: "ORG" | "BRANCH" | "DEPARTMENT" | "OWN_RECORDS";
  is_default: boolean;
  valid_from?: string | null;
  valid_until?: string | null;
  status: string;
}

export interface RoleMenuMappingResponse {
  role: { role_no: number; role_code: string; role_name: string };
  menus: Array<{
    menu_no: number;
    menu_code: string;
    menu_name: string;
    menu_type: string;
    module_name: string;
    route_path?: string | null;
    perm_code?: string | null;
    can_view: boolean;
    is_restricted: boolean;
  }>;
}

export interface AccessPolicyItem {
  id: number;
  policy_code: string;
  policy_name: string;
  policy_type:
    | "AUTH_POLICY"
    | "PASSWORD_POLICY"
    | "MFA_POLICY"
    | "ORG_DATA"
    | "BRANCH_DATA"
    | "DEPT_DATA"
    | "RECORD_OWNERSHIP"
    | "SENSITIVE_DATA";
  description?: string | null;
  config_json: Record<string, unknown>;
  is_enforced: boolean;
  priority: number;
  is_active: boolean;
  status: string;
  updated_at?: string | null;
}

export interface MyMfaConfig {
  user_no: number;
  email_otp_enabled: boolean;
  totp_enabled: boolean;
  totp_verified_at?: string | null;
  recovery_codes_remaining: number;
  preferred_method: "EMAIL_OTP" | "TOTP";
  last_verified_at?: string | null;
}

export interface MfaAdoptionItem {
  id: number;
  full_name: string;
  email: string;
  email_otp_enabled: boolean;
  totp_enabled: boolean;
  preferred_method: string;
  mfa_status: "TOTP_ACTIVE" | "EMAIL_OTP" | "NO_MFA";
  last_verified_at?: string | null;
}

export interface SecurityEventItem {
  id: number;
  event_code: string;
  event_type: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  user_no?: number | null;
  username: string;
  module_code: string;
  ip_address: string;
  device_info: string;
  summary: string;
  details_json: Record<string, unknown>;
  status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED" | "FALSE_POSITIVE";
  resolved_by_name?: string | null;
  resolved_at?: string | null;
  resolution_note?: string | null;
  timestamp: string;
}

export interface SecurityDashboardData {
  metrics: {
    total_users: number;
    active_users: number;
    inactive_users: number;
    locked_accounts: number;
    active_sessions: number;
    failed_logins_24h: number;
    users_without_totp_mfa: number;
    mfa_adoption_pct: number;
    total_roles: number;
    pending_access_requests: number;
    open_security_alerts: number;
    open_sod_violations: number;
    audit_chain_intact: boolean;
    audit_records: number;
    security_score: number;
  };
  recent_permission_changes: Array<{
    id: number;
    timestamp: string;
    actor_email: string;
    action: string;
    resource: string;
    record_id?: string | null;
  }>;
  recent_security_activities: Array<{
    id: number;
    timestamp: string;
    actor_email: string;
    action: string;
    resource: string;
    outcome: string;
    ip_address?: string | null;
  }>;
  security_alerts: Array<{
    id: number;
    event_code: string;
    event_type: string;
    severity: string;
    summary: string;
    status: string;
    timestamp: string;
  }>;
}

export interface MenuConfigItem {
  id: number;
  module_code: string;
  module_label: string;
  category: "setup" | "transaction" | "reports" | "standalone";
  slug: string;
  display_label: string;
  route_path: string;
  perm_code: string;
  sort_order: number;
  is_visible: boolean;
  is_active: boolean;
  is_builtin: boolean;
  granted_roles: number;
  status: "VISIBLE" | "HIDDEN";
}

export interface RoleMatrixPermission {
  perm_no: number;
  perm_code: string;
  resource_name: string;
  category: string;
  supported_actions: ActionType[];
  is_sensitive: boolean;
  actions: ActionType[];
  effect: "ALLOW" | "DENY";
}

export interface RoleMatrixResponse {
  role: {
    role_no: number;
    role_code: string;
    role_name: string;
    is_system: boolean;
    is_superuser_role: boolean;
  };
  modules: Array<{
    module_code: string;
    label: string;
    permissions: RoleMatrixPermission[];
  }>;
}

export interface SodRuleItem {
  id: number;
  rule_code: string;
  rule_name: string;
  perm_a_no: number;
  action_a: ActionType;
  perm_b_no: number;
  action_b: ActionType;
  duty_a: string;
  duty_b: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM";
  enforcement: "BLOCK" | "WARN";
  description?: string | null;
  open_violations: number;
  is_active: boolean;
  status: string;
}

export interface SodViolationItem {
  id: number;
  user_no: number;
  user_name: string;
  user_email: string;
  rule_code: string;
  rule_name: string;
  duties: string;
  severity: string;
  status: "OPEN" | "ACCEPTED" | "REMEDIATED";
  mitigation?: string | null;
  accepted_until?: string | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
}

export interface DirectoryUser {
  id: number;
  user_no: number;
  username?: string;
  full_name: string;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  employee_code?: string | null;
  department_no?: number | null;
  department_name?: string | null;
  job_title?: string | null;
  legacy_role: string;
  roles: Array<{
    user_role_no: number;
    role_no: number;
    role_code: string;
    role_name: string;
    granted_via: string;
    valid_until?: string | null;
  }>;
  scope_count: number;
  account_status: "ACTIVE" | "INACTIVE" | "LOCKED" | "SUSPENDED" | "EXPIRED";
  status_reason?: string | null;
  account_expires_at?: string | null;
  locked_until?: string | null;
  must_change_password: boolean;
  totp_enabled?: boolean;
  last_login_at?: string | null;
  created_at?: string | null;
}

export interface UserAccessDetail {
  user: { user_no: number; full_name: string; email: string; avatar_url?: string | null; is_superuser: boolean };
  direct_role_nos: number[];
  assignments: Array<{
    user_role_no: number;
    role_no: number;
    role_code: string;
    role_name: string;
    granted_via: string;
    valid_until?: string | null;
    remarks?: string | null;
  }>;
  dept_nos: number[];
  scopes: Array<{ dept_no: number; dept_name: string; dept_type?: string | null }>;
  effective_permissions: Record<string, string[]>;
  sod_conflicts: Array<{
    sod_rule_no: number;
    rule_code: string;
    rule_name: string;
    severity: string;
    enforcement: string;
  }>;
}

export interface SessionItem {
  id: number;
  session_id: string;
  user_no: number;
  user_name: string;
  user_email: string;
  device_name: string;
  ip_address: string;
  last_seen_at?: string | null;
  expires_at?: string | null;
  revoked_at?: string | null;
  revoke_reason?: string | null;
  status: "ACTIVE" | "REVOKED";
}

export interface DeviceItem {
  id: number;
  user_no: number;
  user_name: string;
  user_email: string;
  device_name: string;
  browser?: string | null;
  os?: string | null;
  ip_address: string;
  fingerprint_short: string;
  trusted_at?: string | null;
  last_login_at?: string | null;
  status: "TRUSTED" | "REVOKED";
}

export interface AccessRequestItem {
  id: number;
  request_code: string;
  request_type?: string;
  user_no: number;
  user_name: string;
  role_no?: number | null;
  role_name: string;
  perm_no?: number | null;
  requested_actions?: string[];
  current_level?: number;
  required_levels?: number;
  approval_progress?: string;
  duration_hours: number;
  justification: string;
  status: string;
  decided_by_name?: string | null;
  decision_note?: string | null;
  expires_at?: string | null;
  created_at?: string | null;
}

export interface ApprovalHistoryItem {
  id: number;
  request_code: string;
  request_type: string;
  requester_name: string;
  target: string;
  level_no: string;
  approver_name: string;
  decision: string;
  comment: string;
  decided_at: string;
}

export interface AuditLogItem {
  id: number;
  event_id: string;
  timestamp: string;
  actor_email: string;
  module_code?: string;
  branch_code?: string;
  action: string;
  resource: string;
  record_id: string;
  outcome: string;
  ip_address: string;
  before_data?: Record<string, unknown> | null;
  after_data?: Record<string, unknown> | null;
  entry_hash?: string;
  prev_hash?: string;
}

export interface ChainVerifyResult {
  verified: boolean;
  checked_records: number;
  broken_records: number[];
  head_hash: string;
}
