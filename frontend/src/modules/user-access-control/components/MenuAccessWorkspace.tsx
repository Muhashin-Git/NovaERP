"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  FileBarChart2,
  FileSpreadsheet,
  FolderCog,
  GitBranch,
  Layers,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { ConfirmDialog, FormModalDialog } from "@/components/ui/ModalDialog";
import { INPUT_CLASS, LABEL_CLASS, ToggleSwitch } from "@/modules/shared/setup";
import { useAccess, useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { KpiCard, MenuConfigItem, RoleMatrixResponse, RoleMenuMappingResponse, UacLookups } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

const MODULE_OPTIONS = [
  { code: "MM", prefix: "mm", base: "/material-management", label: "Material Management" },
  { code: "PR", prefix: "pr", base: "/procurement", label: "Procurement" },
  { code: "SL", prefix: "sl", base: "/sales", label: "Sales & POS" },
  { code: "PAY", prefix: "pay", base: "/payments", label: "Payments" },
  { code: "ECOM", prefix: "ecom", base: "/ecommerce", label: "E-Commerce" },
  { code: "VP", prefix: "vp", base: "/vendor-portal", label: "Vendor Portal" },
  { code: "INT", prefix: "int", base: "/integrations", label: "Integrations & Webhooks" },
  { code: "AI", prefix: "ai", base: "/ai-copilot", label: "AI Copilot" },
  { code: "UAC", prefix: "uac", base: "/user-access-control", label: "User & Security Control" },
];

const CATEGORY_META: Record<
  MenuConfigItem["category"],
  { label: string; order: number; icon: React.ComponentType<{ className?: string }> }
> = {
  setup: { label: "Forms › Setup", order: 1, icon: FolderCog },
  transaction: { label: "Forms › Transaction", order: 2, icon: FileSpreadsheet },
  reports: { label: "Reports", order: 3, icon: FileBarChart2 },
  standalone: { label: "Standalone Module", order: 4, icon: Layers },
};

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function buildDefaultRoute(modCode: string, cat: MenuConfigItem["category"], slug: string): string {
  const mod = MODULE_OPTIONS.find((m) => m.code === modCode);
  const base = mod?.base ?? `/${modCode.toLowerCase()}`;
  const cleanSlug = slug || "new-screen";
  if (cat === "standalone") return `${base}/${cleanSlug}`;
  if (cat === "reports") return `${base}/reports/${cleanSlug}`;
  return `${base}/forms/${cat}/${cleanSlug}`;
}

function buildDefaultPerm(modCode: string, cat: MenuConfigItem["category"], slug: string): string {
  const mod = MODULE_OPTIONS.find((m) => m.code === modCode);
  const prefix = mod?.prefix ?? modCode.toLowerCase();
  const cleanSlug = slug || "new-screen";
  return cat === "reports" ? `${prefix}.report.${cleanSlug}` : `${prefix}.${cleanSlug}`;
}

export function MenuAccessWorkspace() {
  const { toast } = useToast();
  const { refreshAccess } = useAccess();
  const { canAdd, canEdit, canDelete } = useScreenActions("uac.menu-access");

  const [activeTab, setActiveTab] = useState<"menus" | "role-menus">("menus");
  const [roleMenuRoleNo, setRoleMenuRoleNo] = useState<number>(0);
  const [roleMenuData, setRoleMenuData] = useState<RoleMenuMappingResponse | null>(null);
  const [savingRoleMenus, setSavingRoleMenus] = useState(false);

  const [items, setItems] = useState<MenuConfigItem[]>([]);
  const [kpis, setKpis] = useState<KpiCard[]>([]);
  const [lookups, setLookups] = useState<UacLookups>({
    users: [],
    roles: [],
    departments: [],
    perm_codes: [],
  });
  const [loading, setLoading] = useState(true);

  // Filters & view mode
  const [modFilter, setModFilter] = useState<string>("ALL");
  const [catFilter, setCatFilter] = useState<string>("ALL");
  const [visFilter, setVisFilter] = useState<"ALL" | "VISIBLE" | "HIDDEN">("ALL");
  const [viewMode, setViewMode] = useState<"tree" | "table">("tree");
  const [query, setQuery] = useState("");

  // Role visibility simulator
  const [previewRoleNo, setPreviewRoleNo] = useState<string>("");
  const [previewMatrix, setPreviewMatrix] = useState<RoleMatrixResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Inline quick rename
  const [inlineEditId, setInlineEditId] = useState<number | null>(null);
  const [inlineLabel, setInlineLabel] = useState("");

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuConfigItem | null>(null);
  const [moduleCode, setModuleCode] = useState("MM");
  const [category, setCategory] = useState<MenuConfigItem["category"]>("setup");
  const [slug, setSlug] = useState("");
  const [displayLabel, setDisplayLabel] = useState("");
  const [routePath, setRoutePath] = useState("");
  const [permCode, setPermCode] = useState("");
  const [sortOrder, setSortOrder] = useState(100);
  const [isVisible, setIsVisible] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [autoCreatePerm, setAutoCreatePerm] = useState(true);
  const [autoDerivePaths, setAutoDerivePaths] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<MenuConfigItem | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, lkp] = await Promise.all([uacApi.listMenus(), uacApi.lookups()]);
      setItems(res.items);
      setKpis(res.kpis);
      setLookups(lkp);
      setRoleMenuRoleNo((prev) => {
        if (prev) return prev;
        const first = lkp.roles.find((r) => r.role_code !== "SUPER_ADMIN") || lkp.roles[0];
        return first?.role_no ?? 0;
      });
    } catch (err) {
      toast({
        title: "Failed to load menu setup",
        description: err instanceof Error ? err.message : "",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadRoleMenus = useCallback(
    async (rno: number) => {
      if (!rno) return;
      try {
        setRoleMenuData(await uacApi.getRoleMenus(rno));
      } catch (err) {
        toast({ title: "Failed to load role menus", description: String(err), variant: "error" });
      }
    },
    [toast]
  );

  useEffect(() => {
    if (activeTab === "role-menus" && roleMenuRoleNo) {
      void loadRoleMenus(roleMenuRoleNo);
    }
  }, [activeTab, roleMenuRoleNo, loadRoleMenus]);

  const toggleRoleMenu = (menuNo: number, field: "can_view" | "is_restricted") => {
    setRoleMenuData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        menus: prev.menus.map((m) =>
          m.menu_no === menuNo
            ? {
                ...m,
                [field]: !m[field],
                ...(field === "is_restricted" && !m.is_restricted ? { can_view: false } : {}),
              }
            : m
        ),
      };
    });
  };

  const handleSaveRoleMenus = async () => {
    if (!roleMenuData) return;
    setSavingRoleMenus(true);
    try {
      await uacApi.saveRoleMenus(
        roleMenuRoleNo,
        roleMenuData.menus.map((m) => ({
          menu_no: m.menu_no,
          can_view: m.can_view,
          is_restricted: m.is_restricted,
        }))
      );
      await refreshAccess();
      toast({ title: "Role menu restrictions saved", variant: "success" });
    } catch (err) {
      toast({ title: "Save failed", description: String(err), variant: "error" });
    } finally {
      setSavingRoleMenus(false);
    }
  };

  // Fetch selected role's matrix for live Role Visibility Preview
  useEffect(() => {
    if (!previewRoleNo) {
      setPreviewMatrix(null);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    uacApi
      .getRoleMatrix(Number(previewRoleNo))
      .then((res) => {
        if (!cancelled) setPreviewMatrix(res);
      })
      .catch(() => {
        if (!cancelled) setPreviewMatrix(null);
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [previewRoleNo]);

  const roleAllowedPermSet = useMemo(() => {
    if (!previewMatrix) return null;
    if (previewMatrix.role.is_superuser_role) return "ALL" as const;
    const allowed = new Set<string>();
    for (const mod of previewMatrix.modules) {
      for (const p of mod.permissions) {
        if (p.effect === "ALLOW" && p.actions.includes("VIEW")) {
          allowed.add(p.perm_code);
        }
      }
    }
    return allowed;
  }, [previewMatrix]);

  const isVisibleToPreviewRole = useCallback(
    (m: MenuConfigItem): boolean | null => {
      if (!roleAllowedPermSet) return null;
      if (m.status !== "VISIBLE") return false;
      if (roleAllowedPermSet === "ALL") return true;
      return roleAllowedPermSet.has(m.perm_code);
    },
    [roleAllowedPermSet]
  );

  // Module sidebar stats
  const moduleStats = useMemo(() => {
    const map = new Map<string, { code: string; label: string; total: number; visible: number; roleVisible: number }>();
    for (const m of items) {
      const cur = map.get(m.module_code) ?? {
        code: m.module_code,
        label: m.module_label,
        total: 0,
        visible: 0,
        roleVisible: 0,
      };
      cur.total += 1;
      if (m.status === "VISIBLE") cur.visible += 1;
      if (isVisibleToPreviewRole(m) === true) cur.roleVisible += 1;
      map.set(m.module_code, cur);
    }
    return Array.from(map.values());
  }, [items, isVisibleToPreviewRole]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (modFilter !== "ALL" && i.module_code !== modFilter) return false;
      if (catFilter !== "ALL" && i.category !== catFilter) return false;
      if (visFilter === "VISIBLE" && i.status !== "VISIBLE") return false;
      if (visFilter === "HIDDEN" && i.status === "VISIBLE") return false;
      if (!q) return true;
      return (
        i.display_label.toLowerCase().includes(q) ||
        i.route_path.toLowerCase().includes(q) ||
        i.perm_code.toLowerCase().includes(q) ||
        i.slug.toLowerCase().includes(q)
      );
    });
  }, [items, modFilter, catFilter, visFilter, query]);

  // Grouped structure for Hierarchy Tree View: Module -> Category -> Menu Items
  const groupedTree = useMemo(() => {
    const byMod = new Map<
      string,
      {
        module_code: string;
        module_label: string;
        categories: Map<MenuConfigItem["category"], MenuConfigItem[]>;
      }
    >();
    for (const m of filtered) {
      let modEntry = byMod.get(m.module_code);
      if (!modEntry) {
        modEntry = {
          module_code: m.module_code,
          module_label: m.module_label,
          categories: new Map(),
        };
        byMod.set(m.module_code, modEntry);
      }
      const list = modEntry.categories.get(m.category) ?? [];
      list.push(m);
      modEntry.categories.set(m.category, list);
    }
    return Array.from(byMod.values()).map((mod) => ({
      ...mod,
      categoryList: Array.from(mod.categories.entries())
        .sort(([a], [b]) => (CATEGORY_META[a]?.order ?? 9) - (CATEGORY_META[b]?.order ?? 9))
        .map(([cat, list]) => ({
          category: cat,
          meta: CATEGORY_META[cat],
          items: [...list].sort((x, y) => x.sort_order - y.sort_order || x.id - y.id),
        })),
    }));
  }, [filtered]);

  const openCreate = (presetModule?: string, presetCategory?: MenuConfigItem["category"]) => {
    const mod = presetModule && presetModule !== "ALL" ? presetModule : "MM";
    const cat = presetCategory ?? "setup";
    const maxOrder = items
      .filter((i) => i.module_code === mod && i.category === cat)
      .reduce((acc, i) => Math.max(acc, i.sort_order), 0);

    setEditing(null);
    setModuleCode(mod);
    setCategory(cat);
    setDisplayLabel("");
    setSlug("");
    setRoutePath(buildDefaultRoute(mod, cat, ""));
    setPermCode(buildDefaultPerm(mod, cat, ""));
    setSortOrder(maxOrder + 10);
    setIsVisible(true);
    setIsActive(true);
    setAutoCreatePerm(true);
    setAutoDerivePaths(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (m: MenuConfigItem) => {
    setEditing(m);
    setModuleCode(m.module_code);
    setCategory(m.category);
    setSlug(m.slug);
    setDisplayLabel(m.display_label);
    setRoutePath(m.route_path);
    setPermCode(m.perm_code);
    setSortOrder(m.sort_order);
    setIsVisible(m.is_visible);
    setIsActive(m.is_active);
    setAutoCreatePerm(true);
    setAutoDerivePaths(false);
    setFormError(null);
    setModalOpen(true);
  };

  const syncDerivedFields = (nextMod: string, nextCat: MenuConfigItem["category"], nextLabel: string, nextSlug?: string) => {
    if (!autoDerivePaths || editing) return;
    const derivedSlug = nextSlug !== undefined ? nextSlug : slugify(nextLabel);
    setSlug(derivedSlug);
    setRoutePath(buildDefaultRoute(nextMod, nextCat, derivedSlug));
    setPermCode(buildDefaultPerm(nextMod, nextCat, derivedSlug));
  };

  const handleToggleVisibility = async (m: MenuConfigItem) => {
    if (!canEdit) return;
    try {
      await uacApi.updateMenu(m.id, {
        module_code: m.module_code,
        category: m.category,
        slug: m.slug,
        display_label: m.display_label,
        route_path: m.route_path,
        perm_code: m.perm_code,
        sort_order: m.sort_order,
        is_visible: !m.is_visible,
        is_active: m.is_active,
        auto_create_permission: false,
      });
      toast({
        title: !m.is_visible ? "Menu shown in navigation" : "Menu hidden tenant-wide",
        description: m.display_label,
        variant: "success",
      });
      await Promise.all([load(), refreshAccess()]);
    } catch (err) {
      toast({
        title: "Failed to toggle visibility",
        description: err instanceof Error ? err.message : "",
        variant: "error",
      });
    }
  };

  const handleMoveSibling = async (siblings: MenuConfigItem[], index: number, direction: -1 | 1) => {
    if (!canEdit || busyAction) return;
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= siblings.length) return;

    const reordered = [...siblings];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);

    // Assign clean spaced sort orders anchored to the group's minimum sort order
    const baseOrder = Math.min(...siblings.map((s) => s.sort_order));
    const payload = reordered.map((m, idx) => ({
      menu_no: m.id,
      sort_order: Math.max(1, baseOrder + idx * 10),
    }));

    setBusyAction(true);
    try {
      await uacApi.reorderMenus(payload);
      toast({ title: "Menu order updated live", variant: "success" });
      await Promise.all([load(), refreshAccess()]);
    } catch (err) {
      toast({ title: "Reorder failed", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setBusyAction(false);
    }
  };

  const handleBulkVisibility = async (targetMenus: MenuConfigItem[], visible: boolean, scopeLabel: string) => {
    if (!canEdit || targetMenus.length === 0) return;
    setBusyAction(true);
    try {
      const res = await uacApi.bulkMenuVisibility(
        targetMenus.map((m) => m.id),
        visible
      );
      toast({
        title: res.message,
        description: `${scopeLabel} updated across navigation.`,
        variant: "success",
      });
      await Promise.all([load(), refreshAccess()]);
    } catch (err) {
      toast({ title: "Bulk update failed", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setBusyAction(false);
    }
  };

  const handleInlineRenameSave = async (m: MenuConfigItem) => {
    const trimmed = inlineLabel.trim();
    if (!trimmed || trimmed === m.display_label) {
      setInlineEditId(null);
      return;
    }
    try {
      await uacApi.updateMenu(m.id, {
        module_code: m.module_code,
        category: m.category,
        slug: m.slug,
        display_label: trimmed,
        route_path: m.route_path,
        perm_code: m.perm_code,
        sort_order: m.sort_order,
        is_visible: m.is_visible,
        is_active: m.is_active,
        auto_create_permission: false,
      });
      setInlineEditId(null);
      toast({ title: "Menu renamed live", description: trimmed, variant: "success" });
      await Promise.all([load(), refreshAccess()]);
    } catch (err) {
      toast({ title: "Rename failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        module_code: moduleCode,
        category,
        slug: slug.trim().toLowerCase(),
        display_label: displayLabel.trim(),
        route_path: routePath.trim(),
        perm_code: permCode.trim().toLowerCase(),
        sort_order: Number(sortOrder) || 100,
        is_visible: isVisible,
        is_active: isActive,
        auto_create_permission: autoCreatePerm,
      };
      if (editing) {
        await uacApi.updateMenu(editing.id, body);
        toast({ title: "Menu configuration updated", description: "Navigation & breadcrumbs updated live.", variant: "success" });
      } else {
        const res = await uacApi.createMenu(body);
        toast({
          title: "Dynamic menu created",
          description: res.data?.created_permission
            ? "Menu added and permission auto-registered in catalog."
            : "Navigation updated live.",
          variant: "success",
        });
      }
      setModalOpen(false);
      await Promise.all([load(), refreshAccess()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save menu configuration.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await uacApi.deleteMenu(deleteTarget.id);
      toast({ title: "Menu configuration removed", variant: "success" });
      setDeleteTarget(null);
      await Promise.all([load(), refreshAccess()]);
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "",
        variant: "error",
      });
    }
  };

  const handleResetDefaults = async () => {
    setBusyAction(true);
    try {
      const res = await uacApi.resetMenuDefaults();
      toast({ title: "Defaults restored", description: res.message, variant: "success" });
      setResetConfirmOpen(false);
      await Promise.all([load(), refreshAccess()]);
    } catch (err) {
      toast({ title: "Reset failed", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <UacShell
      category="setup"
      slug="menu-access"
      fullWidth
      kpis={kpis}
      onRefresh={() => (activeTab === "menus" ? void load() : void loadRoleMenus(roleMenuRoleNo))}
      tabs={[
        { id: "menus", label: "Dynamic Menu & Visibility", badge: items.length },
        { id: "role-menus", label: "Role Menu Restrictions" },
      ]}
      activeTab={activeTab}
      onTabChange={(id) => setActiveTab(id as "menus" | "role-menus")}
      actions={
        activeTab === "menus" ? (
          <>
            {canEdit && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setResetConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-amber-300 dark:hover:border-amber-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
            )}
            {canAdd && (
              <button
                type="button"
                onClick={() => openCreate(modFilter)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald"
              >
                <Plus className="h-3.5 w-3.5" />
                New Menu
              </button>
            )}
          </>
        ) : (
          canEdit && (
            <button
              type="button"
              disabled={savingRoleMenus || !roleMenuData}
              onClick={() => void handleSaveRoleMenus()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-4 py-2 text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" />
              {savingRoleMenus ? "Saving..." : "Save Role Menus"}
            </button>
          )
        )
      }
    >
      {activeTab === "role-menus" ? (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="p-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center gap-3">
            <span className="text-xs font-semibold">Select Role:</span>
            <select
              value={roleMenuRoleNo}
              onChange={(e) => setRoleMenuRoleNo(Number(e.target.value))}
              className="rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#081b16] px-3 py-1.5 text-xs font-semibold"
            >
              {lookups.roles.map((r) => (
                <option key={r.role_no} value={r.role_no}>
                  {r.role_name} ({r.role_code})
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-left text-[10.5px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2.5">Module</th>
                  <th className="px-4 py-2.5">Screen / Menu</th>
                  <th className="px-4 py-2.5">Route</th>
                  <th className="px-4 py-2.5 text-center">Visible</th>
                  <th className="px-4 py-2.5 text-center">Explicit Block</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {roleMenuData?.menus.map((m) => (
                  <tr key={m.menu_no}>
                    <td className="px-4 py-2 text-slate-500">{m.module_name}</td>
                    <td className="px-4 py-2 font-semibold">{m.menu_name}</td>
                    <td className="px-4 py-2 font-mono text-[10.5px] text-slate-400">{m.route_path || "—"}</td>
                    <td className="px-4 py-2 text-center">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => toggleRoleMenu(m.menu_no, "can_view")}
                        className={`h-6 w-6 rounded-md inline-flex items-center justify-center border ${
                          m.can_view
                            ? "bg-emerald-500 text-white border-emerald-500"
                            : "border-slate-300 dark:border-emerald-300/25"
                        }`}
                      >
                        {m.can_view && <Check className="h-3.5 w-3.5" />}
                      </button>
                    </td>
                    <td className="px-4 py-2 text-center">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => toggleRoleMenu(m.menu_no, "is_restricted")}
                        className={`h-6 w-6 rounded-md inline-flex items-center justify-center border ${
                          m.is_restricted
                            ? "bg-rose-500 text-white border-rose-500"
                            : "border-slate-300 dark:border-emerald-300/25"
                        }`}
                      >
                        {m.is_restricted && <XCircle className="h-3.5 w-3.5" />}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
      <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left Rail: Module Navigator + Role Visibility Preview */}
        <aside className="lg:col-span-3 space-y-3 self-start">
          {/* Module Selector */}
          <section className="surface-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50">
                ERP Modules
              </span>
              <span className="text-[10.5px] font-mono text-slate-400">{items.length}</span>
            </div>
            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => setModFilter("ALL")}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition border ${
                  modFilter === "ALL"
                    ? "bg-indigo-50/90 dark:bg-emerald-500/20 border-indigo-300/80 dark:border-emerald-400/40 text-indigo-700 dark:text-emerald-100"
                    : "border-transparent text-slate-600 dark:text-emerald-100/75 hover:bg-slate-100/75 dark:hover:bg-emerald-300/[0.05]"
                }`}
              >
                <span>All Modules</span>
                <span className="font-mono text-[10.5px] opacity-75">
                  {items.filter((i) => i.status === "VISIBLE").length}/{items.length}
                </span>
              </button>

              {moduleStats.map((mod) => {
                const active = modFilter === mod.code;
                const modItems = items.filter((i) => i.module_code === mod.code);
                const allVisible = mod.visible === mod.total;
                return (
                  <div
                    key={mod.code}
                    className={`rounded-xl border transition ${
                      active
                        ? "bg-indigo-50/90 dark:bg-emerald-500/20 border-indigo-300/80 dark:border-emerald-400/40"
                        : "border-transparent hover:bg-slate-100/75 dark:hover:bg-emerald-300/[0.05]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setModFilter(mod.code)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-indigo-600 dark:text-emerald-300">
                            {mod.code}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50 truncate">
                            {mod.label}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-emerald-200/55 mt-0.5 font-mono">
                          {mod.visible}/{mod.total} visible
                          {previewRoleNo ? ` · ${mod.roleVisible} for role` : ""}
                        </div>
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleBulkVisibility(modItems, !allVisible, mod.label)}
                          title={allVisible ? `Hide all ${mod.label} menus` : `Show all ${mod.label} menus`}
                          className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-white/80 dark:hover:bg-emerald-300/10 shrink-0"
                        >
                          {allVisible ? <Eye className="h-3.5 w-3.5 text-emerald-500" /> : <EyeOff className="h-3.5 w-3.5 text-amber-500" />}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Live Role Visibility Simulator */}
          <section className="surface-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">
                  Role Menu Preview
                </div>
                <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/55">
                  Simulate what a role sees live
                </div>
              </div>
            </div>

            <select
              value={previewRoleNo}
              onChange={(e) => setPreviewRoleNo(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Administrator View (All)</option>
              {lookups.roles.map((r) => (
                <option key={r.role_no} value={r.role_no}>
                  {r.role_name} ({r.role_code})
                </option>
              ))}
            </select>

            {previewRoleNo && (
              <div className="rounded-xl surface-subtle px-3 py-2 text-[11px] space-y-1">
                {previewLoading ? (
                  <span className="text-slate-400">Resolving role grants…</span>
                ) : (
                  <>
                    <div className="font-semibold text-slate-800 dark:text-emerald-50">
                      {previewMatrix?.role.role_name}
                    </div>
                    <div className="text-slate-500 dark:text-emerald-200/65">
                      Sees{" "}
                      <strong className="text-emerald-600 dark:text-emerald-300">
                        {items.filter((i) => isVisibleToPreviewRole(i) === true).length}
                      </strong>{" "}
                      of {items.length} menu(s) in Sidebar.
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        </aside>

        {/* Right Workspace: Interactive Hierarchy Tree / Table */}
        <section className="lg:col-span-9 surface-card rounded-2xl overflow-hidden flex flex-col">
          {/* Control Toolbar */}
          <div className="px-5 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(["ALL", "setup", "transaction", "reports", "standalone"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                    catFilter === cat
                      ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100"
                      : "surface-subtle text-slate-500 dark:text-emerald-200/65"
                  }`}
                >
                  {cat === "ALL" ? "All Categories" : cat}
                </button>
              ))}

              <span className="h-4 w-px bg-slate-200 dark:bg-emerald-300/15 mx-1" />

              {(["ALL", "VISIBLE", "HIDDEN"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVisFilter(v)}
                  className={`rounded-lg px-2 py-1 text-[10.5px] font-semibold transition ${
                    visFilter === v
                      ? "bg-slate-900 dark:bg-emerald-400/25 text-white dark:text-emerald-100"
                      : "text-slate-500 dark:text-emerald-200/60 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search label, route, perm..."
                  className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode("tree")}
                  title="Hierarchy Tree View"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    viewMode === "tree"
                      ? "bg-white dark:bg-emerald-500/25 text-indigo-700 dark:text-emerald-100 shadow-xs"
                      : "text-slate-500 dark:text-emerald-200/65"
                  }`}
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Tree
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  title="Flat Table View"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    viewMode === "table"
                      ? "bg-white dark:bg-emerald-500/25 text-indigo-700 dark:text-emerald-100 shadow-xs"
                      : "text-slate-500 dark:text-emerald-200/65"
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Table
                </button>
              </div>
            </div>
          </div>

          {/* Content Area */}
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 rounded-xl skeleton-shimmer" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <LayoutGrid className="h-8 w-8 text-slate-300 dark:text-emerald-300/30 mx-auto" />
              <div className="text-sm font-semibold text-slate-700 dark:text-emerald-50">
                No menus match the active filters
              </div>
              <p className="text-xs text-slate-400">
                Clear the search or switch modules to view all configured navigation items.
              </p>
            </div>
          ) : viewMode === "tree" ? (
            <div className="divide-y divide-slate-200/70 dark:divide-emerald-300/[0.09]">
              {groupedTree.map((mod) => (
                <div key={mod.module_code} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ToneBadge value={mod.module_code} />
                      <h2 className="text-sm font-bold text-slate-900 dark:text-emerald-50">
                        {mod.module_label}
                      </h2>
                    </div>
                    {canAdd && (
                      <button
                        type="button"
                        onClick={() => openCreate(mod.module_code)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200/80 dark:border-emerald-400/30 bg-indigo-50/70 dark:bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-indigo-700 dark:text-emerald-200 hover:bg-indigo-100"
                      >
                        <Plus className="h-3 w-3" />
                        Add to {mod.module_code}
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5 pl-2 border-l-2 border-slate-200/80 dark:border-emerald-300/[0.14]">
                    {mod.categoryList.map(({ category: cat, meta, items: catItems }) => {
                      const CatIcon = meta?.icon ?? Layers;
                      const allCatVisible = catItems.every((c) => c.status === "VISIBLE");
                      return (
                        <div
                          key={cat}
                          className="rounded-xl border border-slate-200/75 dark:border-emerald-300/[0.10] bg-slate-50/55 dark:bg-emerald-300/[0.025] overflow-hidden"
                        >
                          <div className="px-3.5 py-2 border-b border-slate-200/65 dark:border-emerald-300/[0.08] flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-emerald-100">
                              <CatIcon className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                              <span>{meta?.label ?? cat}</span>
                              <span className="rounded-full bg-white dark:bg-emerald-300/10 border border-slate-200/75 dark:border-emerald-300/15 px-2 py-0.5 font-mono text-[10px] text-slate-500 dark:text-emerald-200/70">
                                {catItems.length}
                              </span>
                            </div>

                            {canEdit && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() =>
                                    void handleBulkVisibility(
                                      catItems,
                                      !allCatVisible,
                                      `${mod.module_label} · ${meta?.label ?? cat}`
                                    )
                                  }
                                  className="rounded-lg border border-slate-200/85 dark:border-emerald-300/15 bg-white/90 dark:bg-emerald-300/[0.05] px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-emerald-200/80 hover:border-indigo-300"
                                >
                                  {allCatVisible ? "Hide Group" : "Show Group"}
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                            {catItems.map((m, idx) => {
                              const roleSee = isVisibleToPreviewRole(m);
                              const isInline = inlineEditId === m.id;
                              return (
                                <div
                                  key={m.id}
                                  className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                                    roleSee === false
                                      ? "opacity-50 bg-slate-100/50 dark:bg-black/20"
                                      : "hover:bg-white/80 dark:hover:bg-emerald-300/[0.035]"
                                  }`}
                                >
                                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                    {/* Reorder Controls */}
                                    {canEdit && (
                                      <div className="flex flex-col gap-0.5 shrink-0 pt-0.5">
                                        <button
                                          type="button"
                                          disabled={idx === 0 || busyAction}
                                          onClick={() => void handleMoveSibling(catItems, idx, -1)}
                                          title="Move up"
                                          className="h-4 w-5 rounded border border-slate-200/80 dark:border-emerald-300/15 bg-white dark:bg-emerald-300/[0.05] flex items-center justify-center text-slate-400 hover:text-indigo-600 disabled:opacity-30"
                                        >
                                          <ArrowUp className="h-2.5 w-2.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === catItems.length - 1 || busyAction}
                                          onClick={() => void handleMoveSibling(catItems, idx, 1)}
                                          title="Move down"
                                          className="h-4 w-5 rounded border border-slate-200/80 dark:border-emerald-300/15 bg-white dark:bg-emerald-300/[0.05] flex items-center justify-center text-slate-400 hover:text-indigo-600 disabled:opacity-30"
                                        >
                                          <ArrowDown className="h-2.5 w-2.5" />
                                        </button>
                                      </div>
                                    )}

                                    <div className="min-w-0 flex-1">
                                      {isInline ? (
                                        <div className="flex items-center gap-1.5">
                                          <input
                                            autoFocus
                                            value={inlineLabel}
                                            onChange={(e) => setInlineLabel(e.target.value)}
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter") void handleInlineRenameSave(m);
                                              if (e.key === "Escape") setInlineEditId(null);
                                            }}
                                            className="rounded-lg border border-indigo-400 dark:border-emerald-400 bg-white dark:bg-[#081b16] px-2 py-0.5 text-xs font-semibold focus:outline-none w-56"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => void handleInlineRenameSave(m)}
                                            className="h-6 w-6 rounded-lg bg-emerald-600 text-white inline-flex items-center justify-center"
                                          >
                                            <Check className="h-3 w-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setInlineEditId(null)}
                                            className="h-6 w-6 rounded-lg border border-slate-200 dark:border-emerald-300/20 text-slate-400 inline-flex items-center justify-center"
                                          >
                                            <X className="h-3 w-3" />
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span
                                            onDoubleClick={() => {
                                              if (!canEdit) return;
                                              setInlineEditId(m.id);
                                              setInlineLabel(m.display_label);
                                            }}
                                            title={canEdit ? "Double-click to quick-rename" : undefined}
                                            className="text-xs font-semibold text-slate-900 dark:text-emerald-50 cursor-text"
                                          >
                                            {m.display_label}
                                          </span>
                                          {!m.is_builtin && (
                                            <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-50 dark:bg-violet-500/15 border border-violet-200/80 dark:border-violet-400/30 px-1.5 py-0.5 text-[9.5px] font-bold text-violet-700 dark:text-violet-200">
                                              <Sparkles className="h-2.5 w-2.5" />
                                              CUSTOM
                                            </span>
                                          )}
                                          {roleSee === true && (
                                            <ToneBadge value="VISIBLE TO ROLE" />
                                          )}
                                          {roleSee === false && (
                                            <ToneBadge value="BLOCKED FOR ROLE" />
                                          )}
                                        </div>
                                      )}
                                      <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/50">
                                        <span className="truncate max-w-[260px]">{m.route_path}</span>
                                        <span>·</span>
                                        <span className="text-indigo-600 dark:text-emerald-300 font-semibold">
                                          {m.perm_code}
                                        </span>
                                        <span>·</span>
                                        <span>{m.granted_roles} role(s)</span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Row Actions */}
                                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                                    <span className="font-mono text-[10px] text-slate-400 px-1.5">
                                      #{m.sort_order}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={!canEdit}
                                      onClick={() => void handleToggleVisibility(m)}
                                      title={canEdit ? "Toggle menu visibility tenant-wide" : undefined}
                                      className="inline-flex items-center gap-1 disabled:cursor-default"
                                    >
                                      <ToneBadge value={m.status} />
                                    </button>
                                    {canEdit && (
                                      <button
                                        type="button"
                                        onClick={() => openEdit(m)}
                                        title="Edit full configuration"
                                        className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-emerald-500/15"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    {canDelete && (
                                      <button
                                        type="button"
                                        onClick={() => setDeleteTarget(m)}
                                        title="Delete menu entry"
                                        className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/60">
                  <tr>
                    <th className="px-4 py-3">Module</th>
                    <th className="px-4 py-3">Display Label &amp; Route</th>
                    <th className="px-4 py-3">Permission Binding</th>
                    <th className="px-4 py-3 text-center">Order</th>
                    <th className="px-4 py-3">Visibility</th>
                    {(canEdit || canDelete) && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                  {filtered.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03]">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <ToneBadge value={m.module_code} />
                        <div className="text-[10px] text-slate-400 capitalize mt-0.5">{m.category}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-emerald-50">{m.display_label}</span>
                          {!m.is_builtin && (
                            <span className="rounded-full bg-violet-50 dark:bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-bold text-violet-700 dark:text-violet-200">
                              CUSTOM
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10.5px] text-slate-400 truncate max-w-xs">{m.route_path}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-emerald-300">
                          {m.perm_code}
                        </div>
                        <div className="text-[10px] text-slate-400">{m.granted_roles} role(s)</div>
                      </td>
                      <td className="px-4 py-2.5 text-center font-mono text-[11px] text-slate-600 dark:text-emerald-100/80">
                        {m.sort_order}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => void handleToggleVisibility(m)}
                          className="inline-flex items-center gap-1 disabled:cursor-default"
                        >
                          <ToneBadge value={m.status} />
                        </button>
                      </td>
                      {(canEdit || canDelete) && (
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(m)}
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-emerald-500/15"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(m)}
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Create / Edit Modal */}
      <FormModalDialog
        open={modalOpen}
        title={editing ? "Edit Dynamic Menu Configuration" : "Create Dynamic Menu Entry"}
        isEditing={Boolean(editing)}
        moduleLabel="User Access Control"
        tabLabel="Modules & Menus Setup"
        tableBadge="sec_menu_config"
        icon={LayoutGrid}
        isSaving={saving}
        submitLabel={editing ? "Save & Apply Live" : "Create & Publish Menu"}
        formError={formError}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={LABEL_CLASS}>Module *</label>
            <select
              value={moduleCode}
              onChange={(e) => {
                setModuleCode(e.target.value);
                syncDerivedFields(e.target.value, category, displayLabel);
              }}
              className={INPUT_CLASS}
            >
              {MODULE_OPTIONS.map((m) => (
                <option key={m.code} value={m.code}>
                  [{m.code}] {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Category *</label>
            <select
              value={category}
              onChange={(e) => {
                const nextCat = e.target.value as MenuConfigItem["category"];
                setCategory(nextCat);
                syncDerivedFields(moduleCode, nextCat, displayLabel);
              }}
              className={INPUT_CLASS}
            >
              <option value="setup">Forms › Setup</option>
              <option value="transaction">Forms › Transaction</option>
              <option value="reports">Reports</option>
              <option value="standalone">Standalone Module</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Display Label *</label>
            <input
              required
              value={displayLabel}
              onChange={(e) => {
                setDisplayLabel(e.target.value);
                syncDerivedFields(moduleCode, category, e.target.value);
              }}
              placeholder="e.g. Purchase Order Verification"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Slug *</label>
            <input
              required
              value={slug}
              onChange={(e) => {
                const s = e.target.value.toLowerCase();
                setSlug(s);
                if (autoDerivePaths && !editing) {
                  setRoutePath(buildDefaultRoute(moduleCode, category, s));
                  setPermCode(buildDefaultPerm(moduleCode, category, s));
                }
              }}
              placeholder="e.g. po-verify"
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Route Path *</label>
            <input
              required
              value={routePath}
              onChange={(e) => {
                setAutoDerivePaths(false);
                setRoutePath(e.target.value);
              }}
              placeholder="/procurement/forms/transaction/po-verify"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Required Permission Code *</label>
            <input
              required
              list="uac-perm-codes-list"
              value={permCode}
              onChange={(e) => {
                setAutoDerivePaths(false);
                setPermCode(e.target.value.toLowerCase());
              }}
              placeholder="e.g. pr.po-verify"
              className={INPUT_CLASS}
            />
            <datalist id="uac-perm-codes-list">
              {lookups.perm_codes.map((code) => (
                <option key={code} value={code} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={LABEL_CLASS}>Sort Order (Lower = First)</label>
            <input
              type="number"
              min={0}
              max={9999}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ToggleSwitch label="Visible in Navigation" checked={isVisible} onChange={setIsVisible} />
            <ToggleSwitch label="Active Configuration" checked={isActive} onChange={setIsActive} />
          </div>
          <div className="sm:col-span-2">
            <ToggleSwitch
              label="Auto-register permission in catalog if missing"
              description="Creates the bound permission in sec_permission so it immediately appears in Role Permission Matrix."
              checked={autoCreatePerm}
              onChange={setAutoCreatePerm}
            />
          </div>
        </div>
      </FormModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete menu entry "${deleteTarget?.display_label}"?`}
        description={
          deleteTarget?.is_builtin
            ? "Built-in ERP routes will revert to default configuration on next catalog sync."
            : "This custom dynamic menu entry will be permanently removed from navigation."
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Restore all built-in ERP menus to defaults?"
        description="Resets default labels, sort order, permission bindings, and visibility for all built-in ERP routes. Custom menu entries are preserved."
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={handleResetDefaults}
      />
      </>
      )}
    </UacShell>
  );
}
