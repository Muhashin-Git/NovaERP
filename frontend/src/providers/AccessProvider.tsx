"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import { NAV_ITEMS, type NavItem } from "@/config/navigation";
import {
  ERP_MODULES,
  ERP_MODULE_MAP,
  findErpScreenByPath,
  getModuleScreens,
} from "@/modules/shared/registry";
import type {
  ErpMenuGroup,
  ErpModuleDefinition,
  ErpModuleKey,
  ErpScreenCategory,
  ErpScreenItem,
} from "@/modules/shared/types";
import type { UserProfile } from "@/types";

export interface DynamicMenuOverride {
  module_code?: string;
  category?: "setup" | "transaction" | "reports" | "standalone";
  slug?: string;
  route_path?: string;
  display_label: string;
  perm_code: string;
  sort_order: number;
  is_visible: boolean;
}

export interface TenantSecurityPolicySummary {
  idle_timeout_minutes: number;
  min_password_length: number;
  mfa_mode: "NEW_DEVICE" | "ALWAYS";
  device_trust_days: number;
}

export interface EffectiveAccessData {
  user_no: number;
  is_superuser: boolean;
  roles: Array<{ role_no: number; role_code: string; role_name: string }>;
  permissions: Record<string, string[]>;
  menus?: Record<string, DynamicMenuOverride>;
  restricted_routes?: string[];
  policy?: TenantSecurityPolicySummary;
  scope?: {
    allowed_orgs: number[];
    allowed_branches: string[];
    allowed_depts: number[];
    own_records_only: boolean;
    hide_sensitive_fields: boolean;
  };
  must_change_password?: boolean;
}

const MODULE_PERM_PREFIX: Record<ErpModuleKey, string> = {
  "material-management": "mm",
  procurement: "pr",
  sales: "sl",
  "user-access-control": "uac",
};

const MODULE_CODE_TO_KEY: Record<string, ErpModuleKey> = {
  MM: "material-management",
  PR: "procurement",
  SL: "sales",
  UAC: "user-access-control",
};

/** Maps a frontend ERP screen to its default backend sec_permission.perm_code. */
export function getScreenPermissionCode(
  moduleKey: ErpModuleKey,
  category: ErpScreenCategory,
  slug: string
): string {
  const prefix = MODULE_PERM_PREFIX[moduleKey];
  return category === "reports" ? `${prefix}.report.${slug}` : `${prefix}.${slug}`;
}

export function getItemPermissionCode(screen: ErpScreenItem): string {
  return getScreenPermissionCode(screen.moduleKey, screen.category, screen.slug);
}

interface AccessContextValue {
  access: EffectiveAccessData | null;
  loading: boolean;
  isSuperuser: boolean;
  primaryRoleLabel: string;
  idleTimeoutMinutes: number;
  refreshAccess: () => Promise<void>;
  can: (permCode: string, action?: string) => boolean;
  canAccessScreen: (screen: ErpScreenItem) => boolean;
  canAccessModule: (moduleKey: ErpModuleKey) => boolean;
  canAccessNavItem: (item: NavItem) => boolean;
  canAccessPath: (pathname: string) => boolean;
  filterModuleGroups: (moduleDef: ErpModuleDefinition) => ErpMenuGroup[];
  filterScreens: (screens: ErpScreenItem[]) => ErpScreenItem[];
  getDynamicLabel: (href: string, fallback: string) => string;
  allowedNavItems: NavItem[];
  allowedModules: ErpModuleDefinition[];
  allowedScreens: ErpScreenItem[];
}

const AccessContext = createContext<AccessContextValue | null>(null);

export function AccessProvider({
  user,
  children,
}: {
  user: UserProfile | null;
  children: React.ReactNode;
}) {
  const [access, setAccess] = useState<EffectiveAccessData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAccess = useCallback(async () => {
    if (!user) {
      setAccess(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<EffectiveAccessData>("/user-access-control/me/access");
      setAccess(res);
    } catch {
      const isBootstrapAdmin = (user.role || "").toLowerCase() === "admin";
      setAccess({
        user_no: user.user_no,
        is_superuser: isBootstrapAdmin,
        roles: [],
        permissions: {},
        menus: {},
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    setLoading(true);
    void fetchAccess();
  }, [fetchAccess]);

  const isSuperuser = access?.is_superuser ?? false;
  const menuOverrides = useMemo(() => access?.menus ?? {}, [access?.menus]);

  const restrictedSet = useMemo(
    () => new Set(access?.restricted_routes ?? []),
    [access?.restricted_routes]
  );

const PERM_ALIAS_MAP: Record<string, string[]> = {
  "uac.users": ["uac.user-directory", "uac.user-information", "uac.user-account-management", "uac.user-access-assignment"],
  "uac.org-branch-scope": ["uac.user-org-branch-mapping", "uac.organization-access", "uac.branch-access", "uac.department-access", "uac.data-access-policy"],
  "uac.roles": ["uac.role-setup", "uac.sod-rules", "uac.sod-violation-review"],
  "uac.permission-matrix": ["uac.role-permission-matrix", "uac.role-permission-mapping", "uac.permission-catalog", "uac.permission-setup", "uac.user-permission-override"],
  "uac.menu-access": ["uac.module-menu-setup", "uac.role-menu-mapping"],
  "uac.security-policy": ["uac.authentication-policy", "uac.password-policy", "uac.mfa-configuration"],
  "uac.sessions-devices": ["uac.active-sessions", "uac.trusted-devices", "uac.login-history"],
  "uac.access-requests": ["uac.access-request", "uac.privileged-access-requests", "uac.pending-approvals", "uac.approval-history"],
  "uac.report.audit-security": ["uac.report.security-audit-trail", "uac.report.user-activity-log", "uac.report.data-change-log", "uac.report.security-event-log", "uac.report.security-alerts"],
  "uac.report.compliance-reports": ["uac.report.security-dashboard", "uac.report.user-access-reports", "uac.report.user-access-matrix", "uac.report.permission-reports", "uac.report.audit-reports", "uac.report.sod-compliance", "uac.report.security-posture"],
};

  const can = useCallback(
    (permCode: string, action = "VIEW"): boolean => {
      if (!access) return false;
      if (access.is_superuser) return true;
      const codes = [permCode, ...(PERM_ALIAS_MAP[permCode] ?? [])];
      for (const code of codes) {
        const granted = access.permissions[code];
        if (!granted || granted.length === 0) continue;
        if (granted.includes(action)) return true;
        if (action === "CREATE" && granted.includes("ADD")) return true;
        if (action === "ADD" && granted.includes("CREATE")) return true;
      }
      return false;
    },
    [access]
  );

  const resolvePermForScreen = useCallback(
    (screen: ErpScreenItem): string => {
      const cfg = menuOverrides[screen.href];
      return cfg?.perm_code || getItemPermissionCode(screen);
    },
    [menuOverrides]
  );

  const isMenuVisible = useCallback(
    (href: string): boolean => {
      if (!isSuperuser && restrictedSet.has(href)) return false;
      const cfg = menuOverrides[href];
      if (!cfg) return true;
      // Never lock superusers out of the Menu Access screen itself
      if (isSuperuser && href === "/user-access-control/forms/setup/menu-access") {
        return true;
      }
      return cfg.is_visible;
    },
    [isSuperuser, menuOverrides, restrictedSet]
  );

  const canAccessScreen = useCallback(
    (screen: ErpScreenItem): boolean => {
      if (!isMenuVisible(screen.href)) return false;
      return can(resolvePermForScreen(screen), "VIEW");
    },
    [can, isMenuVisible, resolvePermForScreen]
  );

  const decorateAndSortScreens = useCallback(
    (screens: ErpScreenItem[]): ErpScreenItem[] => {
      const decorated = screens
        .filter((s) => canAccessScreen(s))
        .map((s) => {
          const cfg = menuOverrides[s.href];
          return cfg?.display_label ? { ...s, label: cfg.display_label } : s;
        });
      return decorated.sort((a, b) => {
        const orderA = menuOverrides[a.href]?.sort_order ?? 9999;
        const orderB = menuOverrides[b.href]?.sort_order ?? 9999;
        return orderA - orderB;
      });
    },
    [canAccessScreen, menuOverrides]
  );

  const canAccessModule = useCallback(
    (moduleKey: ErpModuleKey): boolean => {
      if (!access) return false;
      const mod = ERP_MODULE_MAP[moduleKey];
      if (!mod) return false;
      return getModuleScreens(mod).some((s) => canAccessScreen(s));
    },
    [access, canAccessScreen]
  );

  const canAccessNavItem = useCallback(
    (item: NavItem): boolean => {
      if (item.moduleKey) return canAccessModule(item.moduleKey);
      if (item.permCode) {
        if (!isMenuVisible(item.href)) return false;
        const dynamicPerm = menuOverrides[item.href]?.perm_code || item.permCode;
        return can(dynamicPerm, "VIEW");
      }
      return true;
    },
    [can, canAccessModule, isMenuVisible, menuOverrides]
  );

  const getDynamicLabel = useCallback(
    (href: string, fallback: string): string => {
      const cfg = menuOverrides[href];
      return cfg?.display_label?.trim() ? cfg.display_label : fallback;
    },
    [menuOverrides]
  );

  const customScreensByModuleAndCat = useCallback(
    (moduleDef: ErpModuleDefinition, category: ErpScreenCategory, existingHrefs: Set<string>): ErpScreenItem[] => {
      const extras: ErpScreenItem[] = [];
      for (const [routePath, cfg] of Object.entries(menuOverrides)) {
        if (existingHrefs.has(routePath)) continue;
        if (!cfg.module_code || MODULE_CODE_TO_KEY[cfg.module_code] !== moduleDef.key) continue;
        if (cfg.category !== category) continue;
        const slug = cfg.slug || routePath.split("/").filter(Boolean).pop() || "custom";
        extras.push({
          slug,
          label: cfg.display_label,
          href: routePath,
          moduleKey: moduleDef.key,
          group: category === "reports" ? "Reports" : "Forms",
          subGroup: category === "setup" ? "Setup" : category === "transaction" ? "Transaction" : undefined,
          category,
          code: `${cfg.module_code}-DYN`,
          description: `Dynamic menu screen (${cfg.perm_code})`,
          columns: [],
          actionLabel: category === "reports" ? "Export CSV" : "New Entry",
        });
      }
      return extras;
    },
    [menuOverrides]
  );

  const filterModuleGroups = useCallback(
    (moduleDef: ErpModuleDefinition): ErpMenuGroup[] => {
      if (!access) return [];
      const existingHrefs = new Set(getModuleScreens(moduleDef).map((s) => s.href));
      return moduleDef.groups
        .map<ErpMenuGroup | null>((group) => {
          if (group.subGroups) {
            const subGroups = group.subGroups
              .map((sub) => {
                const cat: ErpScreenCategory = sub.key === "setup" ? "setup" : "transaction";
                const merged = [...sub.items, ...customScreensByModuleAndCat(moduleDef, cat, existingHrefs)];
                return {
                  ...sub,
                  items: decorateAndSortScreens(merged),
                };
              })
              .filter((sub) => sub.items.length > 0);
            return subGroups.length > 0 ? { ...group, subGroups } : null;
          }
          if (group.items) {
            const extra =
              group.key === "reports"
                ? customScreensByModuleAndCat(moduleDef, "reports", existingHrefs)
                : [];
            const merged = [...group.items, ...extra];
            const items = decorateAndSortScreens(merged);
            return items.length > 0 ? { ...group, items } : null;
          }
          return null;
        })
        .filter((g): g is ErpMenuGroup => g !== null);
    },
    [access, customScreensByModuleAndCat, decorateAndSortScreens]
  );

  const filterScreens = useCallback(
    (screens: ErpScreenItem[]): ErpScreenItem[] => {
      if (!access) return [];
      return decorateAndSortScreens(screens);
    },
    [access, decorateAndSortScreens]
  );

  const canAccessPath = useCallback(
    (pathname: string): boolean => {
      if (!access) return true;
      if (access.is_superuser && pathname === "/user-access-control/forms/setup/menu-access") {
        return true;
      }

      const erpMatch = findErpScreenByPath(pathname);
      if (erpMatch) {
        if (erpMatch.screen) return canAccessScreen(erpMatch.screen);
        return canAccessModule(erpMatch.moduleDef.key);
      }

      const navMatch = NAV_ITEMS.find(
        (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
      );
      if (navMatch) return canAccessNavItem(navMatch);

      if (pathname === "/pos" || pathname.startsWith("/pos/")) {
        return can("sl.point-of-sales", "VIEW");
      }

      const customCfg = menuOverrides[pathname];
      if (customCfg) {
        if (!isMenuVisible(pathname)) return false;
        return can(customCfg.perm_code, "VIEW");
      }

      return true;
    },
    [access, can, canAccessModule, canAccessNavItem, canAccessScreen, isMenuVisible, menuOverrides]
  );

  const allowedNavItems = useMemo(
    () =>
      access
        ? NAV_ITEMS.filter((item) => canAccessNavItem(item)).map((item) => {
            const cfg = menuOverrides[item.href];
            return cfg?.display_label && !item.moduleKey
              ? { ...item, label: cfg.display_label }
              : item;
          })
        : [],
    [access, canAccessNavItem, menuOverrides]
  );

  const allowedModules = useMemo(
    () => (access ? ERP_MODULES.filter((mod) => canAccessModule(mod.key)) : []),
    [access, canAccessModule]
  );

  const allowedScreens = useMemo(
    () => allowedModules.flatMap((mod) => filterScreens(getModuleScreens(mod))),
    [allowedModules, filterScreens]
  );

  const primaryRoleLabel = useMemo(() => {
    if (access?.roles && access.roles.length > 0) {
      return access.roles[0].role_name;
    }
    return user?.role || "user";
  }, [access?.roles, user?.role]);

  const idleTimeoutMinutes = access?.policy?.idle_timeout_minutes ?? 30;

  const value = useMemo<AccessContextValue>(
    () => ({
      access,
      loading,
      isSuperuser,
      primaryRoleLabel,
      idleTimeoutMinutes,
      refreshAccess: fetchAccess,
      can,
      canAccessScreen,
      canAccessModule,
      canAccessNavItem,
      canAccessPath,
      filterModuleGroups,
      filterScreens,
      getDynamicLabel,
      allowedNavItems,
      allowedModules,
      allowedScreens,
    }),
    [
      access,
      loading,
      isSuperuser,
      primaryRoleLabel,
      idleTimeoutMinutes,
      fetchAccess,
      can,
      canAccessScreen,
      canAccessModule,
      canAccessNavItem,
      canAccessPath,
      filterModuleGroups,
      filterScreens,
      getDynamicLabel,
      allowedNavItems,
      allowedModules,
      allowedScreens,
    ]
  );

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

export function useAccess(): AccessContextValue {
  const ctx = useContext(AccessContext);
  if (!ctx) {
    throw new Error("useAccess must be used inside <AccessProvider>");
  }
  return ctx;
}

export function useScreenActions(permCode: string) {
  const { can } = useAccess();
  return useMemo(
    () => ({
      canView: can(permCode, "VIEW"),
      canCreate: can(permCode, "CREATE") || can(permCode, "ADD"),
      canAdd: can(permCode, "ADD") || can(permCode, "CREATE"),
      canEdit: can(permCode, "EDIT"),
      canDelete: can(permCode, "DELETE"),
      canApprove: can(permCode, "APPROVE"),
      canReject: can(permCode, "REJECT"),
      canVerify: can(permCode, "VERIFY"),
      canPrint: can(permCode, "PRINT"),
      canExport: can(permCode, "EXPORT"),
      canImport: can(permCode, "IMPORT"),
      canDownload: can(permCode, "DOWNLOAD"),
      canExecute: can(permCode, "EXECUTE"),
    }),
    [can, permCode]
  );
}

export function Can({
  perm,
  action = "VIEW",
  fallback = null,
  children,
}: {
  perm: string;
  action?: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { can } = useAccess();
  return <>{can(perm, action) ? children : fallback}</>;
}
