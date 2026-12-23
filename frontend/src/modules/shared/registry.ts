import { MATERIAL_MANAGEMENT_MODULE } from "@/modules/material-management/menu";
import { PROCUREMENT_MODULE } from "@/modules/procurement/menu";
import { SALES_MODULE } from "@/modules/sales/menu";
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
];

export const ERP_MODULE_MAP: Record<ErpModuleKey, ErpModuleDefinition> = {
  "material-management": MATERIAL_MANAGEMENT_MODULE,
  procurement: PROCUREMENT_MODULE,
  sales: SALES_MODULE,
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

export const ALL_ERP_SCREENS: ErpScreenItem[] = ERP_MODULES.flatMap(getModuleScreens);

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
  }
  if (segments.length === 2 && segments[0] === "reports") {
    const slug = segments[1];
    if (findErpScreen(moduleKey, "reports", slug)) {
      return { type: "screen", category: "reports", slug };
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

export function getModuleCounts(moduleDef: ErpModuleDefinition) {
  const screens = getModuleScreens(moduleDef);
  return {
    total: screens.length,
    setup: screens.filter((s) => s.category === "setup").length,
    transaction: screens.filter((s) => s.category === "transaction").length,
    reports: screens.filter((s) => s.category === "reports").length,
  };
}
