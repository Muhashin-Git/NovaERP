import { KeyRound } from "lucide-react";
import type { ErpMenuGroup, ErpModuleDefinition, ErpScreenCategory, ErpScreenItem } from "@/modules/shared/types";

const BASE = "/user-access-control";

function makeScreen(
  groupLabel: string,
  category: ErpScreenCategory,
  slug: string,
  label: string,
  code: string,
  description: string,
  columns: string[],
  actionLabel?: string
): ErpScreenItem {
  const href =
    category === "reports"
      ? `${BASE}/reports/${slug}`
      : `${BASE}/forms/${category}/${slug}`;
  return {
    slug,
    label,
    href,
    moduleKey: "user-access-control",
    group: groupLabel,
    subGroup: category === "setup" ? "Setup" : category === "transaction" ? "Transaction" : undefined,
    category,
    code,
    description,
    columns,
    actionLabel: actionLabel ?? (category === "reports" ? "Export CSV" : "New Entry"),
  };
}

export const UAC_SECTIONS: ErpMenuGroup[] = [
  {
    key: "identity-access",
    label: "Identity & Access",
    description: "User directory, account lifecycle, direct role assignments & ABAC org/branch data isolation",
    items: [
      makeScreen(
        "Identity & Access",
        "transaction",
        "users",
        "Users & Accounts",
        "UAC-01",
        "Manage user identities, profiles, roles, store scopes, password resets, account lifecycle & live user activity.",
        ["User", "Department", "Roles", "MFA", "Status", "Last Login"],
        "New User"
      ),
      makeScreen(
        "Identity & Access",
        "setup",
        "org-branch-scope",
        "Org & Branch Scope",
        "UAC-02",
        "Assign organization, branch & department data isolation scopes and configure ABAC boundary rules.",
        ["User", "Organization", "Branch", "Department", "Access Level", "Default"],
        "Add Scope"
      ),
    ],
  },
  {
    key: "roles-permissions",
    label: "Roles & Permissions",
    description: "RBAC role hierarchy, Segregation of Duties (SoD), permission matrix, user overrides & menu access",
    items: [
      makeScreen(
        "Roles & Permissions",
        "setup",
        "roles",
        "Roles & SoD",
        "UAC-03",
        "Create, clone & govern RBAC roles, configure Segregation of Duties rules & remediate active duty conflicts.",
        ["Role Code", "Role Name", "Parent", "Members", "Grants", "Status"],
        "New Role"
      ),
      makeScreen(
        "Roles & Permissions",
        "setup",
        "permission-matrix",
        "Permission Matrix",
        "UAC-04",
        "Interactive role-by-screen permission matrix (ALLOW/DENY), targeted user overrides & permission registry.",
        ["Module", "Resource", "Actions", "Effect"],
        "Save Matrix"
      ),
      makeScreen(
        "Roles & Permissions",
        "setup",
        "menu-access",
        "Menu & Navigation",
        "UAC-05",
        "Configure dynamic navigation visibility, labels & ordering and enforce per-role route restrictions.",
        ["Module", "Menu & Route", "Permission", "Order", "Visibility"],
        "New Menu"
      ),
    ],
  },
  {
    key: "auth-sessions",
    label: "Auth & Sessions",
    description: "Authentication, Argon2id password & lockout policies, TOTP/Email MFA, active sessions & devices",
    items: [
      makeScreen(
        "Auth & Sessions",
        "setup",
        "security-policy",
        "Auth, Password & MFA",
        "UAC-06",
        "Configure session lifetimes, Argon2id password & lockout rules, TOTP Authenticator enrollment & tenant MFA policy.",
        ["Control", "Value"],
        "Save Policy"
      ),
      makeScreen(
        "Auth & Sessions",
        "transaction",
        "sessions-devices",
        "Sessions & Devices",
        "UAC-07",
        "Monitor & terminate active JWT sessions, revoke trusted devices & inspect authentication history.",
        ["User", "Device", "IP Address", "Last Seen", "Status"],
        "Refresh"
      ),
    ],
  },
  {
    key: "governance-audit",
    label: "Governance & Audit",
    description: "Multi-level JIT access approvals, threat monitoring, SHA-256 hash-chained audit logs & compliance",
    items: [
      makeScreen(
        "Governance & Audit",
        "transaction",
        "access-requests",
        "Access Requests",
        "UAC-08",
        "Submit role/permission/JIT temporary access requests, process multi-level approvals & review decision history.",
        ["Request", "Requester", "Target", "Level", "Status"],
        "New Request"
      ),
      makeScreen(
        "Governance & Audit",
        "reports",
        "audit-security",
        "Audit & Security Alerts",
        "UAC-09",
        "Triage real-time security alerts, verify tamper-resistant SHA-256 audit logs & inspect before/after data diffs.",
        ["Timestamp", "Actor", "Event / Action", "Severity / Outcome", "Status"]
      ),
      makeScreen(
        "Governance & Audit",
        "reports",
        "compliance-reports",
        "Compliance Reports",
        "UAC-10",
        "Export user access matrices, role/override registers, inactive/expiring accounts & security posture scorecards.",
        ["User / Control", "Scope", "Status"]
      ),
    ],
  },
];

export const USER_ACCESS_CONTROL_MODULE: ErpModuleDefinition = {
  key: "user-access-control",
  href: BASE,
  label: "User & Security Control",
  shortLabel: "Security Control",
  code: "UAC",
  tagline: "Enterprise IAM, RBAC+ABAC, SoD, MFA & Immutable Audit",
  description:
    "Unified enterprise identity, RBAC & ABAC isolation, Segregation of Duties, Argon2id & TOTP MFA enforcement, live session governance, JIT access approvals, and tamper-resistant SHA-256 audit trails.",
  badge: "4 Pillars · 10 Workspaces",
  icon: KeyRound,
  accentWrap:
    "bg-violet-50 dark:bg-emerald-500/15 border-violet-200/80 dark:border-emerald-400/30 text-violet-600 dark:text-emerald-300",
  shortcut: "G U",
  chordKey: "u",
  groups: UAC_SECTIONS,
};
