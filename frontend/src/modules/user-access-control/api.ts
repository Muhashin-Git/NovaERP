import { apiRequest, apiUploadFile } from "@/lib/api";
import type {
  AccessPolicyItem,
  AccessRequestItem,
  ActionType,
  ApprovalHistoryItem,
  AuditLogItem,
  ChainVerifyResult,
  DeviceItem,
  DirectoryUser,
  ListResponse,
  MenuConfigItem,
  MessageResponse,
  MfaAdoptionItem,
  MyMfaConfig,
  PermissionItem,
  RoleItem,
  RoleMatrixResponse,
  RoleMenuMappingResponse,
  SecurityDashboardData,
  SecurityEventItem,
  SessionItem,
  SodRuleItem,
  SodViolationItem,
  UacLookups,
  UserAccessDetail,
  UserOrganizationItem,
  UserPermissionOverrideItem,
} from "./types";

const P = "/user-access-control";

export const uacApi = {
  lookups: () => apiRequest<UacLookups>(`${P}/lookups`),

  // 1. Identity & Access: Users, Roles/Scopes & Org/Branch Isolation
  listUsers: () => apiRequest<ListResponse<DirectoryUser>>(`${P}/users`),
  uploadUserAvatar: (file: File) => apiUploadFile<MessageResponse>(`${P}/users/avatar`, file),
  uploadMyAvatar: (file: File) => apiUploadFile<MessageResponse>(`${P}/me/avatar`, file),
  createUser: (body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/users`, { method: "POST", body: JSON.stringify(body) }),
  updateUser: (id: number, body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/users/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  changeUserStatus: (
    id: number,
    action: "ACTIVATE" | "DEACTIVATE" | "SUSPEND" | "LOCK" | "UNLOCK",
    reason?: string,
    account_expires_at?: string | null
  ) =>
    apiRequest<MessageResponse>(`${P}/users/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ action, reason, account_expires_at }),
    }),
  resetUserPassword: (id: number, new_password: string, must_change_password: boolean) =>
    apiRequest<MessageResponse>(`${P}/users/${id}/reset-password`, {
      method: "POST",
      body: JSON.stringify({ new_password, must_change_password }),
    }),
  getUserActivity: (userNo: number) =>
    apiRequest<{
      user: Record<string, unknown>;
      logins: Array<Record<string, unknown>>;
      audits: Array<Record<string, unknown>>;
    }>(`${P}/users/${userNo}/activity`),

  getUserAccess: (userNo: number) => apiRequest<UserAccessDetail>(`${P}/users/${userNo}/access`),
  saveUserAccess: (
    userNo: number,
    body: { role_nos: number[]; dept_nos: number[]; valid_until?: string | null; remarks?: string }
  ) =>
    apiRequest<UserAccessDetail>(`${P}/users/${userNo}/access`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  listUserOrganizations: (userNo?: number) =>
    apiRequest<ListResponse<UserOrganizationItem>>(
      `${P}/user-organizations${userNo ? `?user_no=${userNo}` : ""}`
    ),
  createUserOrganization: (body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/user-organizations`, { method: "POST", body: JSON.stringify(body) }),
  updateUserOrganization: (id: number, body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/user-organizations/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteUserOrganization: (id: number) =>
    apiRequest<MessageResponse>(`${P}/user-organizations/${id}`, { method: "DELETE" }),

  listAccessPolicies: (policyType?: string) =>
    apiRequest<ListResponse<AccessPolicyItem>>(
      `${P}/access-policies${policyType ? `?policy_type=${encodeURIComponent(policyType)}` : ""}`
    ),
  updateAccessPolicy: (id: number, body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/access-policies/${id}`, { method: "PUT", body: JSON.stringify(body) }),

  // 2. Roles, SoD, Permission Matrix, Overrides & Menu Navigation
  listRoles: () => apiRequest<ListResponse<RoleItem>>(`${P}/roles`),
  createRole: (body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/roles`, { method: "POST", body: JSON.stringify(body) }),
  updateRole: (id: number, body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/roles/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteRole: (id: number) =>
    apiRequest<MessageResponse>(`${P}/roles/${id}`, { method: "DELETE" }),
  cloneRole: (id: number, body: { new_role_code: string; new_role_name: string; description?: string }) =>
    apiRequest<MessageResponse>(`${P}/roles/${id}/clone`, { method: "POST", body: JSON.stringify(body) }),

  listSodRules: () => apiRequest<ListResponse<SodRuleItem>>(`${P}/sod-rules`),
  createSodRule: (body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/sod-rules`, { method: "POST", body: JSON.stringify(body) }),
  updateSodRule: (id: number, body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/sod-rules/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteSodRule: (id: number) =>
    apiRequest<MessageResponse>(`${P}/sod-rules/${id}`, { method: "DELETE" }),
  listSodViolations: () => apiRequest<ListResponse<SodViolationItem>>(`${P}/sod-violations`),
  reviewSodViolation: (
    id: number,
    body: { status: "ACCEPTED" | "REMEDIATED"; mitigation: string; accepted_until?: string | null }
  ) =>
    apiRequest<MessageResponse>(`${P}/sod-violations/${id}/review`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listPermissions: () => apiRequest<ListResponse<PermissionItem>>(`${P}/permissions`),
  createPermission: (body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/permissions`, { method: "POST", body: JSON.stringify(body) }),
  updatePermission: (id: number, body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/permissions/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deletePermission: (id: number) =>
    apiRequest<MessageResponse>(`${P}/permissions/${id}`, { method: "DELETE" }),
  syncPermissions: () => apiRequest<MessageResponse>(`${P}/permissions/sync`, { method: "POST" }),
  patchPermission: (id: number, body: { resource_name?: string; is_sensitive?: boolean; is_active?: boolean }) =>
    apiRequest<MessageResponse>(`${P}/permissions/${id}`, { method: "PATCH", body: JSON.stringify(body) }),

  getRoleMatrix: (roleNo: number) => apiRequest<RoleMatrixResponse>(`${P}/roles/${roleNo}/matrix`),
  saveRoleMatrix: (
    roleNo: number,
    grants: Array<{ perm_no: number; actions: ActionType[]; effect: "ALLOW" | "DENY" }>
  ) =>
    apiRequest<MessageResponse>(`${P}/roles/${roleNo}/matrix`, {
      method: "PUT",
      body: JSON.stringify({ grants }),
    }),

  listUserPermissions: (userNo?: number) =>
    apiRequest<ListResponse<UserPermissionOverrideItem>>(
      `${P}/user-permissions${userNo ? `?user_no=${userNo}` : ""}`
    ),
  saveUserPermission: (body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/user-permissions`, { method: "POST", body: JSON.stringify(body) }),
  deleteUserPermission: (id: number) =>
    apiRequest<MessageResponse>(`${P}/user-permissions/${id}`, { method: "DELETE" }),

  listMenus: () => apiRequest<ListResponse<MenuConfigItem>>(`${P}/menus`),
  createMenu: (body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/menus`, { method: "POST", body: JSON.stringify(body) }),
  updateMenu: (id: number, body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/menus/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteMenu: (id: number) => apiRequest<MessageResponse>(`${P}/menus/${id}`, { method: "DELETE" }),
  reorderMenus: (items: Array<{ menu_no: number; sort_order: number }>) =>
    apiRequest<MessageResponse>(`${P}/menus/reorder`, { method: "PUT", body: JSON.stringify({ items }) }),
  bulkMenuVisibility: (menu_nos: number[], is_visible: boolean) =>
    apiRequest<MessageResponse>(`${P}/menus/bulk-visibility`, {
      method: "POST",
      body: JSON.stringify({ menu_nos, is_visible }),
    }),
  resetMenuDefaults: () => apiRequest<MessageResponse>(`${P}/menus/reset-defaults`, { method: "POST" }),
  getRoleMenus: (roleNo: number) => apiRequest<RoleMenuMappingResponse>(`${P}/roles/${roleNo}/menus`),
  saveRoleMenus: (roleNo: number, entries: Array<{ menu_no: number; can_view: boolean; is_restricted: boolean }>) =>
    apiRequest<MessageResponse>(`${P}/roles/${roleNo}/menus`, {
      method: "PUT",
      body: JSON.stringify({ entries }),
    }),

  // 3. Auth, Password, MFA & Sessions / Devices
  getTypedPolicy: (policyType: string) => apiRequest<AccessPolicyItem>(`${P}/policies/${policyType}`),
  saveTypedPolicy: (policyType: string, config_json: Record<string, unknown>, is_enforced = true) =>
    apiRequest<AccessPolicyItem>(`${P}/policies/${policyType}`, {
      method: "PUT",
      body: JSON.stringify({ config_json, is_enforced }),
    }),

  getMyMfa: () => apiRequest<MyMfaConfig>(`${P}/me/mfa`),
  startTotpSetup: () =>
    apiRequest<{ secret: string; otpauth_uri: string; issuer: string; account: string }>(`${P}/me/mfa/totp/setup`, {
      method: "POST",
    }),
  verifyTotpSetup: (code: string) =>
    apiRequest<{ totp_enabled: boolean; recovery_codes: string[] }>(`${P}/me/mfa/totp/verify`, {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  disableTotp: () => apiRequest<{ totp_enabled: boolean }>(`${P}/me/mfa/totp/disable`, { method: "POST" }),
  updateMyMfaPreferences: (body: { email_otp_enabled: boolean; preferred_method: "EMAIL_OTP" | "TOTP" }) =>
    apiRequest<MyMfaConfig>(`${P}/me/mfa/preferences`, { method: "PUT", body: JSON.stringify(body) }),
  listMfaAdoption: () => apiRequest<ListResponse<MfaAdoptionItem>>(`${P}/mfa/adoption`),

  listSessions: () => apiRequest<ListResponse<SessionItem>>(`${P}/sessions`),
  revokeSession: (sessionNo: number) =>
    apiRequest<MessageResponse>(`${P}/sessions/${sessionNo}/revoke`, { method: "POST" }),
  revokeUserSessions: (userNo: number) =>
    apiRequest<MessageResponse>(`${P}/users/${userNo}/sessions/revoke-all`, { method: "POST" }),
  listDevices: () => apiRequest<ListResponse<DeviceItem>>(`${P}/devices`),
  revokeDevice: (deviceNo: number) =>
    apiRequest<MessageResponse>(`${P}/devices/${deviceNo}/revoke`, { method: "POST" }),
  reportLoginHistory: (search?: string) =>
    apiRequest<ListResponse>(`${P}/reports/login-history${search ? `?search=${encodeURIComponent(search)}` : ""}`),

  // 4. Governance, Audit & Compliance
  listAccessRequests: () => apiRequest<ListResponse<AccessRequestItem>>(`${P}/access-requests`),
  listPendingApprovals: () => apiRequest<ListResponse<AccessRequestItem>>(`${P}/access-requests/pending`),
  listApprovalHistory: () => apiRequest<ListResponse<ApprovalHistoryItem>>(`${P}/access-approvals/history`),
  createAccessRequest: (body: Record<string, unknown>) =>
    apiRequest<MessageResponse>(`${P}/access-requests`, { method: "POST", body: JSON.stringify(body) }),
  decideAccessRequest: (id: number, decision: "APPROVE" | "REJECT" | "REVOKE", note?: string) =>
    apiRequest<MessageResponse>(`${P}/access-requests/${id}/decide`, {
      method: "POST",
      body: JSON.stringify({ decision, note }),
    }),

  listSecurityEvents: (params?: { severity?: string; status_filter?: string; alerts_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.severity && params.severity !== "ALL") qs.set("severity", params.severity);
    if (params?.status_filter && params.status_filter !== "ALL") qs.set("status_filter", params.status_filter);
    if (params?.alerts_only) qs.set("alerts_only", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<ListResponse<SecurityEventItem>>(`${P}/security-events${suffix}`);
  },
  resolveSecurityEvent: (
    id: number,
    status: "ACKNOWLEDGED" | "RESOLVED" | "FALSE_POSITIVE",
    resolution_note?: string
  ) =>
    apiRequest<MessageResponse>(`${P}/security-events/${id}/resolve`, {
      method: "POST",
      body: JSON.stringify({ status, resolution_note }),
    }),

  reportAuditTrail: (params?: { search?: string; outcome?: string; date_from?: string; date_to?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.outcome && params.outcome !== "ALL") qs.set("outcome", params.outcome);
    if (params?.date_from) qs.set("date_from", params.date_from);
    if (params?.date_to) qs.set("date_to", params.date_to);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<ListResponse<AuditLogItem>>(`${P}/reports/security-audit-trail${suffix}`);
  },
  verifyAuditChain: () => apiRequest<ChainVerifyResult>(`${P}/reports/security-audit-trail/verify`),
  reportDataChangeLog: (search?: string) =>
    apiRequest<ListResponse<AuditLogItem>>(
      `${P}/reports/data-change-log${search ? `?search=${encodeURIComponent(search)}` : ""}`
    ),

  getSecurityDashboard: () => apiRequest<SecurityDashboardData>(`${P}/dashboard`),
  reportUserAccessMatrix: (search?: string) =>
    apiRequest<ListResponse>(`${P}/reports/user-access-matrix${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  reportInactiveAccounts: () => apiRequest<ListResponse>(`${P}/reports/inactive-accounts`),
  reportRolePermissions: () => apiRequest<ListResponse>(`${P}/reports/role-permissions`),
  reportSodCompliance: () => apiRequest<ListResponse>(`${P}/reports/sod-compliance`),
  reportSecurityPosture: () => apiRequest<ListResponse>(`${P}/reports/security-posture`),
};
