import { MATERIAL_MANAGEMENT_MODULE } from "@/modules/material-management/menu";
import { PROCUREMENT_MODULE } from "@/modules/procurement/menu";
import { SALES_MODULE } from "@/modules/sales/menu";
import { USER_ACCESS_CONTROL_MODULE } from "@/modules/user-access-control/menu";
import type {
  ErpModuleDefinition,
  ErpModuleKey,
  ErpScreenCategory,
  ErpScreenItem,
} from "./types";

export const ERP_MODULES: ErpModuleDefinition[] = [
  MATERIAL_MANAGEMENT_MODULE,
  PROCUREMENT_MODULE,
  SALES_MODULE,
  USER_ACCESS_CONTROL_MODULE,
];

export const ERP_MODULE_MAP: Record<ErpModuleKey, ErpModuleDefinition> = {
  "material-management": MATERIAL_MANAGEMENT_MODULE,
  procurement: PROCUREMENT_MODULE,
  sales: SALES_MODULE,
  "user-access-control": USER_ACCESS_CONTROL_MODULE,
};

export function getModuleScreens(moduleDef: ErpModuleDefinition): ErpScreenItem[] {
  const result: ErpScreenItem[] = [];
  for (const group of moduleDef.groups) {
    if (group.subGroups) {
      for (const sub of group.subGroups) {
        result.push(...sub.items);
      }
    }
    if (group.items) {
      result.push(...group.items);
    }
  }
  return result;
}

export function getModuleScreensByCategory(
  moduleKey: ErpModuleKey,
  category: ErpScreenCategory
): ErpScreenItem[] {
  return getModuleScreens(ERP_MODULE_MAP[moduleKey]).filter((item) => item.category === category);
}

export function findErpScreen(
  moduleKey: ErpModuleKey,
  category: ErpScreenCategory,
  slug: string
): ErpScreenItem | undefined {
  return getModuleScreensByCategory(moduleKey, category).find((item) => item.slug === slug);
}

// Legacy UAC slug aliases preserved so bookmarked routes keep resolving cleanly
const UAC_LEGACY_SLUGS: Record<string, { category: ErpScreenCategory; slug: string }> = {
  "user-directory": { category: "transaction", slug: "users" },
  "user-information": { category: "transaction", slug: "users" },
  "user-account-management": { category: "transaction", slug: "users" },
  "user-access-assignment": { category: "transaction", slug: "users" },
  "user-org-branch-mapping": { category: "setup", slug: "org-branch-scope" },
  "organization-access": { category: "setup", slug: "org-branch-scope" },
  "branch-access": { category: "setup", slug: "org-branch-scope" },
  "department-access": { category: "setup", slug: "org-branch-scope" },
  "data-access-policy": { category: "setup", slug: "org-branch-scope" },
  "role-setup": { category: "setup", slug: "roles" },
  "sod-rules": { category: "setup", slug: "roles" },
  "sod-violation-review": { category: "setup", slug: "roles" },
  "permission-catalog": { category: "setup", slug: "permission-matrix" },
  "permission-setup": { category: "setup", slug: "permission-matrix" },
  "role-permission-matrix": { category: "setup", slug: "permission-matrix" },
  "role-permission-mapping": { category: "setup", slug: "permission-matrix" },
  "user-permission-override": { category: "setup", slug: "permission-matrix" },
  "screen-action-permissions": { category: "setup", slug: "permission-matrix" },
  "module-menu-setup": { category: "setup", slug: "menu-access" },
  "role-menu-mapping": { category: "setup", slug: "menu-access" },
  "application-setup": { category: "setup", slug: "menu-access" },
  "authentication-policy": { category: "setup", slug: "security-policy" },
  "password-policy": { category: "setup", slug: "security-policy" },
  "mfa-configuration": { category: "setup", slug: "security-policy" },
  "active-sessions": { category: "transaction", slug: "sessions-devices" },
  "trusted-devices": { category: "transaction", slug: "sessions-devices" },
  "login-history": { category: "transaction", slug: "sessions-devices" },
  "login-activity": { category: "transaction", slug: "sessions-devices" },
  "access-request": { category: "transaction", slug: "access-requests" },
  "privileged-access-requests": { category: "transaction", slug: "access-requests" },
  "pending-approvals": { category: "transaction", slug: "access-requests" },
  "approval-history": { category: "transaction", slug: "access-requests" },
  "user-activity-log": { category: "reports", slug: "audit-security" },
  "data-change-log": { category: "reports", slug: "audit-security" },
  "security-event-log": { category: "reports", slug: "audit-security" },
  "security-alerts": { category: "reports", slug: "audit-security" },
  "security-audit-trail": { category: "reports", slug: "audit-security" },
  "security-dashboard": { category: "reports", slug: "compliance-reports" },
  "user-access-reports": { category: "reports", slug: "compliance-reports" },
  "user-access-matrix": { category: "reports", slug: "compliance-reports" },
  "permission-reports": { category: "reports", slug: "compliance-reports" },
  "audit-reports": { category: "reports", slug: "compliance-reports" },
  "sod-compliance": { category: "reports", slug: "compliance-reports" },
  "security-posture": { category: "reports", slug: "compliance-reports" },
};

export function resolveErpRouteSegments(
  moduleKey: ErpModuleKey,
  segments?: string[]
):
  | { type: "overview" }
  | { type: "screen"; category: ErpScreenCategory; slug: string }
  | null {
  if (!segments || segments.length === 0) {
    return { type: "overview" };
  }
  if (
    segments.length === 3 &&
    segments[0] === "forms" &&
    (segments[1] === "setup" || segments[1] === "transaction")
  ) {
    const category = segments[1];
    const slug = segments[2];
    if (findErpScreen(moduleKey, category, slug)) {
      return { type: "screen", category, slug };
    }
    if (moduleKey === "user-access-control" && UAC_LEGACY_SLUGS[slug]) {
      const mapped = UAC_LEGACY_SLUGS[slug];
      return { type: "screen", category: mapped.category, slug: mapped.slug };
    }
  }
  if (segments.length === 2 && segments[0] === "reports") {
    const slug = segments[1];
    if (findErpScreen(moduleKey, "reports", slug)) {
      return { type: "screen", category: "reports", slug };
    }
    if (moduleKey === "user-access-control" && UAC_LEGACY_SLUGS[slug]) {
      const mapped = UAC_LEGACY_SLUGS[slug];
      return { type: "screen", category: mapped.category, slug: mapped.slug };
    }
  }
  return null;
}

export function findErpScreenByPath(pathname: string): {
  moduleDef: ErpModuleDefinition;
  screen?: ErpScreenItem;
} | null {
  for (const mod of ERP_MODULES) {
    if (pathname === mod.href) {
      return { moduleDef: mod };
    }
    if (pathname.startsWith(`${mod.href}/`)) {
      const screen = getModuleScreens(mod).find((s) => pathname === s.href);
      return { moduleDef: mod, screen };
    }
  }
  return null;
}
