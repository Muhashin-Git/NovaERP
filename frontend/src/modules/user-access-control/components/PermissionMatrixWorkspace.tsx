"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Ban,
  Check,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
} from "lucide-react";
import { FormModalDialog } from "@/components/ui/ModalDialog";
import { INPUT_CLASS, LABEL_CLASS, ToggleSwitch } from "@/modules/shared/setup";
import { useAccess, useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type {
  ActionType,
  PermissionItem,
  RoleItem,
  RoleMatrixResponse,
  UacLookups,
  UserPermissionOverrideItem,
} from "../types";
import { ToneBadge, UacShell } from "./UacShell";

const ACTION_ORDER: ActionType[] = [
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
];

const MODULE_OPTIONS = [
  { code: "MM", label: "Material Management" },
  { code: "PR", label: "Procurement" },
  { code: "SL", label: "Sales & POS" },
  { code: "PAY", label: "Payments" },
  { code: "ECOM", label: "E-Commerce" },
  { code: "UAC", label: "User & Security Control" },
];

type GrantDraft = Record<number, { actions: ActionType[]; effect: "ALLOW" | "DENY" }>;

export function PermissionMatrixWorkspace() {
  const { toast } = useToast();
  const { refreshAccess } = useAccess();
  const { canAdd, canEdit, canDelete } = useScreenActions("uac.permission-matrix");

  const [tab, setTab] = useState<"matrix" | "overrides" | "registry">("matrix");

  // Shared
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [lookups, setLookups] = useState<UacLookups | null>(null);
  const [perms, setPerms] = useState<PermissionItem[]>([]);
  const [overrides, setOverrides] = useState<UserPermissionOverrideItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Matrix state
  const [selectedRoleNo, setSelectedRoleNo] = useState<number | null>(null);
  const [matrix, setMatrix] = useState<RoleMatrixResponse | null>(null);
  const [draft, setDraft] = useState<GrantDraft>({});
  const [dirty, setDirty] = useState(false);
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [query, setQuery] = useState("");

  // Override modal
  const [ovOpen, setOvOpen] = useState(false);
  const [ovForm, setOvForm] = useState({
    user_no: 0,
    perm_no: 0,
    effect: "ALLOW" as "ALLOW" | "DENY",
    actions: ["VIEW"] as ActionType[],
    valid_until: "",
    reason: "",
  });

  // Permission modal
  const [permOpen, setPermOpen] = useState(false);
  const [permForm, setPermForm] = useState({
    perm_code: "",
    module_code: "MM",
    category: "transaction" as PermissionItem["category"],
    resource_name: "",
    supported_actions: ["VIEW", "CREATE", "EDIT", "DELETE"] as ActionType[],
    is_sensitive: false,
    is_active: true,
  });

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, pRes, oRes, lkp] = await Promise.all([
        uacApi.listRoles(),
        uacApi.listPermissions(),
        uacApi.listUserPermissions(),
        uacApi.lookups(),
      ]);
      setRoles(rRes.items);
      setPerms(pRes.items);
      setOverrides(oRes.items);
      setLookups(lkp);
      setSelectedRoleNo((prev) => {
        if (prev && rRes.items.some((r) => r.id === prev)) return prev;
        return rRes.items.find((r) => r.role_code !== "SUPER_ADMIN")?.id ?? rRes.items[0]?.id ?? null;
      });
      setOvForm((p) => ({
        ...p,
        user_no: p.user_no || lkp.users[0]?.user_no || 0,
        perm_no: p.perm_no || pRes.items[0]?.id || 0,
      }));
    } catch (err) {
      toast({ title: "Failed to load permissions", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadMatrix = useCallback(
    async (roleNo: number) => {
      try {
        const res = await uacApi.getRoleMatrix(roleNo);
        setMatrix(res);
        const next: GrantDraft = {};
        for (const mod of res.modules) {
          for (const p of mod.permissions) {
            if (p.actions.length > 0 || p.effect === "DENY") {
              next[p.perm_no] = { actions: [...p.actions], effect: p.effect };
            }
          }
        }
        setDraft(next);
        setDirty(false);
      } catch (err) {
        toast({ title: "Failed to load role matrix", description: err instanceof Error ? err.message : "", variant: "error" });
      }
    },
    [toast]
  );

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedRoleNo !== null) void loadMatrix(selectedRoleNo);
  }, [selectedRoleNo, loadMatrix]);

  const isSuperRole = matrix?.role.is_superuser_role ?? false;
  const readOnly = isSuperRole || !canEdit;

  const toggleAction = (permNo: number, action: ActionType) => {
    if (readOnly) return;
    setDraft((prev) => {
      const cur = prev[permNo] ?? { actions: [], effect: "ALLOW" as const };
      const nextActions = cur.actions.includes(action)
        ? cur.actions.filter((a) => a !== action)
        : [...cur.actions, action];
      const copy = { ...prev };
      if (nextActions.length === 0 && cur.effect === "ALLOW") delete copy[permNo];
      else copy[permNo] = { actions: nextActions, effect: cur.effect };
      return copy;
    });
    setDirty(true);
  };

  const toggleRowAll = (permNo: number, supported: ActionType[]) => {
    if (readOnly) return;
    const displaySupported = supported.filter((a) => ACTION_ORDER.includes(a));
    setDraft((prev) => {
      const cur = prev[permNo];
      const allSelected =
        cur && cur.effect === "ALLOW" && displaySupported.every((a) => cur.actions.includes(a));
      const copy = { ...prev };
      if (allSelected) delete copy[permNo];
      else copy[permNo] = { actions: [...supported], effect: "ALLOW" };
      return copy;
    });
    setDirty(true);
  };

  const toggleDeny = (permNo: number) => {
    if (readOnly) return;
    setDraft((prev) => {
      const copy = { ...prev };
      if (copy[permNo]?.effect === "DENY") delete copy[permNo];
      else copy[permNo] = { actions: [], effect: "DENY" };
      return copy;
    });
    setDirty(true);
  };

  const handleSaveMatrix = async () => {
    if (selectedRoleNo === null || isSuperRole) return;
    setSavingMatrix(true);
    try {
      const grants = Object.entries(draft).map(([permNo, val]) => ({
        perm_no: Number(permNo),
        actions: val.actions,
        effect: val.effect,
      }));
      const res = await uacApi.saveRoleMatrix(selectedRoleNo, grants);
      setDirty(false);
      await refreshAccess();
      toast({
        title: "Role permission matrix saved",
        description: `Added ${res.data.added ?? 0} · Updated ${res.data.updated ?? 0} · Removed ${res.data.removed ?? 0}`,
        variant: "success",
      });
      await loadMatrix(selectedRoleNo);
    } catch (err) {
      toast({ title: "Save failed", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setSavingMatrix(false);
    }
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await uacApi.saveUserPermission({
        user_no: Number(ovForm.user_no),
        perm_no: Number(ovForm.perm_no),
        effect: ovForm.effect,
        actions: ovForm.actions,
        valid_until: ovForm.valid_until ? `${ovForm.valid_until}T23:59:59` : null,
        reason: ovForm.reason || null,
      });
      setOvOpen(false);
      await refreshAccess();
      toast({ title: "User permission override saved", variant: "success" });
      await loadBase();
    } catch (err) {
      toast({ title: "Override failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const handleDeleteOverride = async (id: number) => {
    try {
      await uacApi.deleteUserPermission(id);
      await refreshAccess();
      toast({ title: "Override removed", variant: "info" });
      await loadBase();
    } catch (err) {
      toast({ title: "Remove failed", description: String(err), variant: "error" });
    }
  };

  const handleSyncCatalog = async () => {
    try {
      const res = await uacApi.syncPermissions();
      toast({ title: res.message, variant: "success" });
      await loadBase();
    } catch (err) {
      toast({ title: "Sync failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const handleCreatePerm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await uacApi.createPermission(permForm);
      setPermOpen(false);
      toast({ title: "Permission registered", variant: "success" });
      await loadBase();
    } catch (err) {
      toast({ title: "Create failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const toggleSensitive = async (p: PermissionItem) => {
    if (!canEdit) return;
    try {
      await uacApi.patchPermission(p.id, { is_sensitive: !p.is_sensitive });
      await loadBase();
    } catch (err) {
      toast({ title: "Update failed", description: String(err), variant: "error" });
    }
  };

  const visibleModules = useMemo(() => {
    if (!matrix) return [];
    const q = query.trim().toLowerCase();
    return matrix.modules
      .filter((m) => moduleFilter === "ALL" || m.module_code === moduleFilter)
      .map((m) => ({
        ...m,
        permissions: m.permissions.filter(
          (p) => !q || p.resource_name.toLowerCase().includes(q) || p.perm_code.toLowerCase().includes(q)
        ),
      }))
      .filter((m) => m.permissions.length > 0);
  }, [matrix, moduleFilter, query]);

  const filteredRegistry = useMemo(() => {
    const q = query.trim().toLowerCase();
    return perms.filter(
      (p) =>
        (moduleFilter === "ALL" || p.module_code === moduleFilter) &&
        (!q || p.resource_name.toLowerCase().includes(q) || p.perm_code.toLowerCase().includes(q))
    );
  }, [perms, moduleFilter, query]);

  return (
    <UacShell
      category="setup"
      slug="permission-matrix"
      onRefresh={() => void loadBase()}
      refreshing={loading}
      tabs={[
        { id: "matrix", label: "Role Permission Matrix", badge: Object.keys(draft).length },
        { id: "overrides", label: "User Overrides (ALLOW / DENY)", badge: overrides.length },
        { id: "registry", label: "Permission Registry", badge: perms.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "matrix" | "overrides" | "registry")}
      kpis={[
        { label: "Active Roles", value: String(roles.length), sub: "Configurable RBAC roles", tone: "indigo" },
        { label: "Permission Resources", value: String(perms.length), sub: "Across all ERP modules", tone: "emerald" },
        {
          label: "User Overrides",
          value: String(overrides.length),
          sub: `${overrides.filter((o) => o.effect === "DENY").length} explicit DENY`,
          tone: overrides.some((o) => o.effect === "DENY") ? "rose" : "sky",
        },
      ]}
      actions={
        tab === "matrix" && canEdit && !isSuperRole ? (
          <button
            type="button"
            disabled={!dirty || savingMatrix}
            onClick={() => void handleSaveMatrix()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] disabled:opacity-45 px-4 py-2 text-xs font-semibold text-white"
          >
            {savingMatrix ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {dirty ? "Save Matrix" : "Saved"}
          </button>
        ) : tab === "overrides" && canEdit ? (
          <button
            type="button"
            onClick={() => setOvOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Override
          </button>
        ) : tab === "registry" ? (
          <div className="flex items-center gap-2">
            {canAdd && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSyncCatalog()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-emerald-300/[0.06] px-3 py-2 text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync Catalog
                </button>
                <button
                  type="button"
                  onClick={() => setPermOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Permission
                </button>
              </>
            )}
          </div>
        ) : null
      }
    >
      {tab === "matrix" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Role Picker */}
          <aside className="lg:col-span-3 surface-card rounded-2xl overflow-hidden self-start">
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-xs font-semibold">
              Select Role ({roles.length})
            </div>
            <div className="p-2 space-y-1 max-h-[580px] overflow-y-auto">
              {roles.map((r) => {
                const active = r.id === selectedRoleNo;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRoleNo(r.id)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition border ${
                      active
                        ? "bg-indigo-50/90 dark:bg-emerald-500/20 border-indigo-300/80 dark:border-emerald-400/40"
                        : "border-transparent hover:bg-slate-100/75 dark:hover:bg-emerald-300/[0.05]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50 truncate">
                        {r.role_name}
                      </span>
                      {r.role_code === "SUPER_ADMIN" && <Lock className="h-3 w-3 text-amber-500 shrink-0" />}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {r.role_code} · {r.grant_count} grants
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Matrix Grid */}
          <div className="lg:col-span-9 surface-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                {["ALL", ...(matrix?.modules.map((m) => m.module_code) ?? [])].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setModuleFilter(code)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      moduleFilter === code
                        ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100"
                        : "surface-subtle text-slate-500 dark:text-emerald-200/65"
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <div className="relative w-56">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter screens..."
                  className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
                />
              </div>
            </div>

            {isSuperRole && (
              <div className="m-4 rounded-xl border border-amber-200 dark:border-amber-400/30 bg-amber-50/80 dark:bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Super Administrator has unrestricted system-wide access; select any other role to customize grants.
              </div>
            )}

            <div className="overflow-x-auto max-h-[580px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#09211a] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 min-w-[200px]">Screen / Resource</th>
                    {ACTION_ORDER.map((act) => (
                      <th key={act} className="px-1.5 py-2.5 text-center">
                        {act.slice(0, 4)}
                      </th>
                    ))}
                    <th className="px-2 py-2.5 text-center">All</th>
                    <th className="px-2 py-2.5 text-center">Deny</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                  {visibleModules.map((mod) => (
                    <React.Fragment key={mod.module_code}>
                      <tr className="bg-slate-50/70 dark:bg-emerald-300/[0.04]">
                        <td
                          colSpan={ACTION_ORDER.length + 3}
                          className="px-4 py-1.5 text-[10.5px] font-bold uppercase tracking-wider text-indigo-600 dark:text-emerald-300"
                        >
                          {mod.label} ({mod.module_code})
                        </td>
                      </tr>
                      {mod.permissions.map((p) => {
                        const row = draft[p.perm_no];
                        const isDenied = row?.effect === "DENY";
                        const supportedSet = new Set(p.supported_actions);
                        return (
                          <tr
                            key={p.perm_no}
                            className={
                              isDenied
                                ? "bg-rose-50/40 dark:bg-rose-500/[0.05]"
                                : "hover:bg-slate-50/70 dark:hover:bg-emerald-300/[0.03]"
                            }
                          >
                            <td className="px-4 py-2">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-slate-900 dark:text-emerald-50">
                                  {p.resource_name}
                                </span>
                                {p.is_sensitive && (
                                  <ShieldAlert className="h-3 w-3 text-amber-500 shrink-0" />
                                )}
                              </div>
                              <div className="font-mono text-[10px] text-slate-400">{p.perm_code}</div>
                            </td>
                            {ACTION_ORDER.map((act) => {
                              const supported =
                                supportedSet.has(act) || (act === "CREATE" && supportedSet.has("ADD"));
                              const checked =
                                !isDenied &&
                                Boolean(
                                  row?.actions.includes(act) ||
                                    (act === "CREATE" && row?.actions.includes("ADD"))
                                );
                              return (
                                <td key={act} className="px-1.5 py-2 text-center">
                                  {supported ? (
                                    <button
                                      type="button"
                                      disabled={readOnly}
                                      onClick={() => toggleAction(p.perm_no, act)}
                                      className={`h-5 w-5 rounded inline-flex items-center justify-center border transition ${
                                        checked
                                          ? "bg-indigo-600 dark:bg-emerald-500 border-indigo-600 dark:border-emerald-400 text-white"
                                          : "border-slate-300 dark:border-emerald-300/25 hover:border-indigo-400"
                                      } disabled:opacity-45`}
                                    >
                                      {checked && <Check className="h-3 w-3" />}
                                    </button>
                                  ) : (
                                    <span className="text-slate-300 dark:text-emerald-300/15">·</span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="px-2 py-2 text-center">
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() => toggleRowAll(p.perm_no, p.supported_actions)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-semibold surface-subtle hover:text-indigo-600 disabled:opacity-40"
                              >
                                All
                              </button>
                            </td>
                            <td className="px-2 py-2 text-center">
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() => toggleDeny(p.perm_no)}
                                title="Explicit DENY (overrides all ALLOW grants)"
                                className={`h-5 w-5 rounded inline-flex items-center justify-center border ${
                                  isDenied
                                    ? "bg-rose-600 border-rose-600 text-white"
                                    : "border-slate-300 dark:border-emerald-300/25 text-slate-400 hover:border-rose-400"
                                } disabled:opacity-40`}
                              >
                                <Ban className="h-3 w-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "overrides" && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-[10.5px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Permission</th>
                  <th className="px-4 py-3">Actions</th>
                  <th className="px-4 py-3">Effect</th>
                  <th className="px-4 py-3">Valid Until</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {overrides.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No user-specific permission overrides configured.
                    </td>
                  </tr>
                ) : (
                  overrides.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-emerald-300/[0.03]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-emerald-50">{o.user_name}</div>
                        <div className="text-[11px] text-slate-400">{o.user_email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{o.resource_name}</div>
                        <div className="font-mono text-[10.5px] text-slate-400">{o.perm_code}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">{o.actions_label}</td>
                      <td className="px-4 py-3">
                        <ToneBadge value={o.effect} />
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {o.valid_until ? o.valid_until.slice(0, 10) : "Permanent"}
                      </td>
                      <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{o.reason || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteOverride(o.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "registry" && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {["ALL", ...MODULE_OPTIONS.map((m) => m.code)].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setModuleFilter(code)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    moduleFilter === code
                      ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100"
                      : "surface-subtle text-slate-500"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            <div className="relative w-60">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search permissions..."
                className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-[10.5px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Permission Code</th>
                  <th className="px-4 py-3">Module</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Supported Actions</th>
                  <th className="px-4 py-3">Sensitivity</th>
                  <th className="px-4 py-3">Roles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {filteredRegistry.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-emerald-300/[0.03]">
                    <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-indigo-600 dark:text-emerald-300">
                      {p.perm_code}
                    </td>
                    <td className="px-4 py-2.5">{p.module_label}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-emerald-50">
                      {p.resource_name}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10.5px] text-slate-500">{p.actions_label}</td>
                    <td className="px-4 py-2.5">
                      <button type="button" onClick={() => void toggleSensitive(p)} title="Toggle sensitivity">
                        <ToneBadge value={p.sensitivity} />
                      </button>
                    </td>
                    <td className="px-4 py-2.5 font-mono">{p.granted_roles}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Override Modal */}
      <FormModalDialog
        open={ovOpen}
        onClose={() => setOvOpen(false)}
        onSubmit={handleSaveOverride}
        title="Add User Permission Override"
        isEditing={false}
        moduleLabel="User & Security Control"
        tabLabel="User Overrides"
        tableBadge="sec_user_permission"
        submitLabel="Save Override"
        icon={Sliders}
      >
        <div className="space-y-3">
          <div>
            <label className={LABEL_CLASS}>User</label>
            <select
              className={INPUT_CLASS}
              value={ovForm.user_no}
              onChange={(e) => setOvForm({ ...ovForm, user_no: Number(e.target.value) })}
            >
              {lookups?.users.map((u) => (
                <option key={u.user_no} value={u.user_no}>
                  {u.full_name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Permission</label>
            <select
              className={INPUT_CLASS}
              value={ovForm.perm_no}
              onChange={(e) => setOvForm({ ...ovForm, perm_no: Number(e.target.value) })}
            >
              {perms.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.module_code}] {p.resource_name} ({p.perm_code})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>Effect (DENY always wins)</label>
              <select
                className={INPUT_CLASS}
                value={ovForm.effect}
                onChange={(e) => setOvForm({ ...ovForm, effect: e.target.value as "ALLOW" | "DENY" })}
              >
                <option value="ALLOW">ALLOW (Grant Exception)</option>
                <option value="DENY">DENY (Explicit Block)</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Valid Until (optional)</label>
              <input
                type="date"
                className={INPUT_CLASS}
                value={ovForm.valid_until}
                onChange={(e) => setOvForm({ ...ovForm, valid_until: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Actions</label>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {ACTION_ORDER.map((act) => {
                const on = ovForm.actions.includes(act);
                return (
                  <button
                    key={act}
                    type="button"
                    onClick={() =>
                      setOvForm((prev) => ({
                        ...prev,
                        actions: on ? prev.actions.filter((a) => a !== act) : [...prev.actions, act],
                      }))
                    }
                    className={`rounded-lg px-2 py-1 text-[10.5px] font-semibold border ${
                      on
                        ? "bg-indigo-600 dark:bg-emerald-600 text-white border-indigo-600"
                        : "surface-subtle text-slate-600 dark:text-emerald-200/75"
                    }`}
                  >
                    {act}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Audit Justification</label>
            <input
              className={INPUT_CLASS}
              value={ovForm.reason}
              onChange={(e) => setOvForm({ ...ovForm, reason: e.target.value })}
              placeholder="Ticket ID or business justification..."
            />
          </div>
        </div>
      </FormModalDialog>

      {/* New Permission Modal */}
      <FormModalDialog
        open={permOpen}
        onClose={() => setPermOpen(false)}
        onSubmit={handleCreatePerm}
        title="Register Permission Resource"
        isEditing={false}
        moduleLabel="User & Security Control"
        tabLabel="Permission Registry"
        tableBadge="sec_permission"
        submitLabel="Register Permission"
        icon={KeyRound}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>Module</label>
              <select
                className={INPUT_CLASS}
                value={permForm.module_code}
                onChange={(e) => setPermForm({ ...permForm, module_code: e.target.value })}
              >
                {MODULE_OPTIONS.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label} ({m.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Category</label>
              <select
                className={INPUT_CLASS}
                value={permForm.category}
                onChange={(e) =>
                  setPermForm({ ...permForm, category: e.target.value as PermissionItem["category"] })
                }
              >
                <option value="setup">Setup</option>
                <option value="transaction">Transaction</option>
                <option value="reports">Reports</option>
              </select>
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Permission Code *</label>
            <input
              required
              placeholder="mm.custom-screen"
              className={`${INPUT_CLASS} font-mono`}
              value={permForm.perm_code}
              onChange={(e) => setPermForm({ ...permForm, perm_code: e.target.value.toLowerCase() })}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Resource Name *</label>
            <input
              required
              placeholder="Custom Screen"
              className={INPUT_CLASS}
              value={permForm.resource_name}
              onChange={(e) => setPermForm({ ...permForm, resource_name: e.target.value })}
            />
          </div>
          <ToggleSwitch
            label="Mark as Sensitive (Step-Up Advised)"
            checked={permForm.is_sensitive}
            onChange={(v) => setPermForm({ ...permForm, is_sensitive: v })}
          />
        </div>
      </FormModalDialog>
    </UacShell>
  );
}
