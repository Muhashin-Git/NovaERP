"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  GitBranch,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { ConfirmDialog, FormModalDialog } from "@/components/ui/ModalDialog";
import { INPUT_CLASS, LABEL_CLASS, ToggleSwitch } from "@/modules/shared/setup";
import { useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { ActionType, KpiCard, PermissionItem, RoleItem, SodRuleItem, SodViolationItem } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

const ALL_ACTIONS: ActionType[] = [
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
];

export function RolesSodWorkspace() {
  const { toast } = useToast();
  const { canAdd, canEdit, canDelete } = useScreenActions("uac.roles");

  const [tab, setTab] = useState<"roles" | "sod-rules" | "sod-violations">("roles");
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [roleKpis, setRoleKpis] = useState<KpiCard[]>([]);
  const [sodRules, setSodRules] = useState<SodRuleItem[]>([]);
  const [sodRuleKpis, setSodRuleKpis] = useState<KpiCard[]>([]);
  const [violations, setViolations] = useState<SodViolationItem[]>([]);
  const [violationKpis, setViolationKpis] = useState<KpiCard[]>([]);
  const [perms, setPerms] = useState<PermissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  // Role modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [roleCode, setRoleCode] = useState("");
  const [roleName, setRoleName] = useState("");
  const [parentRoleNo, setParentRoleNo] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [roleActive, setRoleActive] = useState(true);
  const [deleteRoleTarget, setDeleteRoleTarget] = useState<RoleItem | null>(null);

  // Clone modal
  const [cloneTarget, setCloneTarget] = useState<RoleItem | null>(null);
  const [cloneCode, setCloneCode] = useState("");
  const [cloneName, setCloneName] = useState("");

  // SoD Rule modal
  const [sodModalOpen, setSodModalOpen] = useState(false);
  const [editingSod, setEditingSod] = useState<SodRuleItem | null>(null);
  const [sodForm, setSodForm] = useState({
    rule_code: "",
    rule_name: "",
    perm_a_no: 0,
    action_a: "CREATE" as ActionType,
    perm_b_no: 0,
    action_b: "APPROVE" as ActionType,
    severity: "HIGH" as "CRITICAL" | "HIGH" | "MEDIUM",
    enforcement: "BLOCK" as "BLOCK" | "WARN",
    description: "",
    is_active: true,
  });
  const [deleteSodTarget, setDeleteSodTarget] = useState<SodRuleItem | null>(null);

  // SoD Violation review modal
  const [reviewTarget, setReviewTarget] = useState<SodViolationItem | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"ACCEPTED" | "REMEDIATED">("ACCEPTED");
  const [mitigation, setMitigation] = useState("");
  const [acceptedUntil, setAcceptedUntil] = useState("");

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, sRes, vRes, pRes] = await Promise.all([
        uacApi.listRoles(),
        uacApi.listSodRules(),
        uacApi.listSodViolations(),
        uacApi.listPermissions(),
      ]);
      setRoles(rRes.items);
      setRoleKpis(rRes.kpis);
      setSodRules(sRes.items);
      setSodRuleKpis(sRes.kpis);
      setViolations(vRes.items);
      setViolationKpis(vRes.kpis);
      setPerms(pRes.items);
    } catch (err) {
      toast({ title: "Failed to load roles & SoD", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredRoles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? roles.filter(
          (r) =>
            r.role_name.toLowerCase().includes(q) ||
            r.role_code.toLowerCase().includes(q) ||
            (r.description || "").toLowerCase().includes(q)
        )
      : roles;
  }, [roles, query]);

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleCode("");
    setRoleName("");
    setParentRoleNo("");
    setRoleDesc("");
    setRoleActive(true);
    setFormError(null);
    setRoleModalOpen(true);
  };

  const openEditRole = (r: RoleItem) => {
    setEditingRole(r);
    setRoleCode(r.role_code);
    setRoleName(r.role_name);
    setParentRoleNo(r.parent_role_no ? String(r.parent_role_no) : "");
    setRoleDesc(r.description || "");
    setRoleActive(r.is_active);
    setFormError(null);
    setRoleModalOpen(true);
  };

  const saveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        role_code: roleCode.trim().toUpperCase(),
        role_name: roleName.trim(),
        parent_role_no: parentRoleNo ? Number(parentRoleNo) : null,
        description: roleDesc.trim() || null,
        is_active: roleActive,
      };
      if (editingRole) {
        await uacApi.updateRole(editingRole.id, body);
        toast({ title: "Role updated", variant: "success" });
      } else {
        await uacApi.createRole(body);
        toast({ title: "Role created", variant: "success" });
      }
      setRoleModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save role.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteRole = async () => {
    if (!deleteRoleTarget) return;
    try {
      await uacApi.deleteRole(deleteRoleTarget.id);
      toast({ title: "Role deleted", variant: "success" });
      setDeleteRoleTarget(null);
      await load();
    } catch (err) {
      toast({ title: "Cannot delete role", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const submitClone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneTarget) return;
    setSaving(true);
    try {
      const res = await uacApi.cloneRole(cloneTarget.id, {
        new_role_code: cloneCode.trim().toUpperCase(),
        new_role_name: cloneName.trim(),
      });
      toast({ title: res.message, variant: "success" });
      setCloneTarget(null);
      await load();
    } catch (err) {
      toast({ title: "Clone failed", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const openCreateSod = () => {
    setEditingSod(null);
    setSodForm({
      rule_code: `SOD-${String(sodRules.length + 1).padStart(2, "0")}`,
      rule_name: "",
      perm_a_no: perms[0]?.id ?? 0,
      action_a: "CREATE",
      perm_b_no: perms[1]?.id ?? perms[0]?.id ?? 0,
      action_b: "APPROVE",
      severity: "HIGH",
      enforcement: "BLOCK",
      description: "",
      is_active: true,
    });
    setFormError(null);
    setSodModalOpen(true);
  };

  const openEditSod = (r: SodRuleItem) => {
    setEditingSod(r);
    setSodForm({
      rule_code: r.rule_code,
      rule_name: r.rule_name,
      perm_a_no: r.perm_a_no,
      action_a: r.action_a,
      perm_b_no: r.perm_b_no,
      action_b: r.action_b,
      severity: r.severity,
      enforcement: r.enforcement,
      description: r.description || "",
      is_active: r.is_active,
    });
    setFormError(null);
    setSodModalOpen(true);
  };

  const saveSod = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingSod) {
        await uacApi.updateSodRule(editingSod.id, sodForm);
        toast({ title: "SoD rule updated", variant: "success" });
      } else {
        await uacApi.createSodRule(sodForm);
        toast({ title: "SoD rule created", variant: "success" });
      }
      setSodModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save SoD rule.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteSod = async () => {
    if (!deleteSodTarget) return;
    try {
      await uacApi.deleteSodRule(deleteSodTarget.id);
      toast({ title: "SoD rule deleted", variant: "success" });
      setDeleteSodTarget(null);
      await load();
    } catch (err) {
      toast({ title: "Delete failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const submitViolationReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSaving(true);
    try {
      const res = await uacApi.reviewSodViolation(reviewTarget.id, {
        status: reviewStatus,
        mitigation,
        accepted_until: acceptedUntil || null,
      });
      toast({ title: res.message, variant: "success" });
      setReviewTarget(null);
      setMitigation("");
      setAcceptedUntil("");
      await load();
    } catch (err) {
      toast({ title: "Review failed", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const openViolationCount = violations.filter((v) => v.status === "OPEN").length;
  const activeKpis = tab === "roles" ? roleKpis : tab === "sod-rules" ? sodRuleKpis : violationKpis;

  return (
    <UacShell
      category="setup"
      slug="roles"
      kpis={activeKpis}
      onRefresh={() => void load()}
      refreshing={loading}
      tabs={[
        { id: "roles", label: "RBAC Roles", badge: roles.length },
        { id: "sod-rules", label: "Segregation of Duties (SoD)", badge: sodRules.length },
        { id: "sod-violations", label: "SoD Violations", badge: openViolationCount > 0 ? openViolationCount : "0" },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "roles" | "sod-rules" | "sod-violations")}
      actions={
        canAdd &&
        (tab === "roles" ? (
          <button
            type="button"
            onClick={openCreateRole}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            New Role
          </button>
        ) : tab === "sod-rules" ? (
          <button
            type="button"
            onClick={openCreateSod}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            New SoD Rule
          </button>
        ) : null)
      }
    >
      {tab === "roles" && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50">
              Enterprise RBAC Role Registry ({filteredRoles.length})
            </span>
            <div className="relative w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search role code or name..."
                className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Parent Role</th>
                  <th className="px-4 py-3">Members</th>
                  <th className="px-4 py-3">Grants</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {filteredRoles.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-indigo-600 dark:text-emerald-300">
                          {r.role_code}
                        </span>
                        {r.is_system && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 dark:bg-emerald-300/[0.09] px-2 py-0.5 text-[9.5px] font-semibold text-slate-500 dark:text-emerald-200/75">
                            <Lock className="h-2.5 w-2.5" /> System
                          </span>
                        )}
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-emerald-50 mt-0.5">{r.role_name}</div>
                      {r.description && <div className="text-[11px] text-slate-400">{r.description}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {r.parent_role_name ? (
                        <span className="inline-flex items-center gap-1">
                          <GitBranch className="h-3 w-3 opacity-60" />
                          {r.parent_role_name}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold">{r.member_count}</td>
                    <td className="px-4 py-3 font-mono">{r.grant_count}</td>
                    <td className="px-4 py-3">
                      <ToneBadge value={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canAdd && r.role_code !== "SUPER_ADMIN" && (
                          <button
                            type="button"
                            onClick={() => {
                              setCloneTarget(r);
                              setCloneCode(`${r.role_code}_COPY`);
                              setCloneName(`${r.role_name} (Copy)`);
                            }}
                            title="Clone role permissions & menus"
                            className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/15"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditRole(r)}
                            title="Edit role"
                            className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-emerald-500/15"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && !r.is_system && (
                          <button
                            type="button"
                            onClick={() => setDeleteRoleTarget(r)}
                            title="Delete role"
                            className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "sod-rules" && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Rule</th>
                  <th className="px-4 py-3">Conflicting Duties (Maker ↔ Checker)</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Enforcement</th>
                  <th className="px-4 py-3">Open Conflicts</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {sodRules.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03]">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-indigo-600 dark:text-emerald-300">{r.rule_code}</div>
                      <div className="font-semibold text-slate-900 dark:text-emerald-50">{r.rule_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[11px] font-medium text-slate-700 dark:text-emerald-100">{r.duty_a}</div>
                      <div className="text-[10.5px] text-rose-500 font-semibold">conflicts with</div>
                      <div className="text-[11px] font-medium text-slate-700 dark:text-emerald-100">{r.duty_b}</div>
                    </td>
                    <td className="px-4 py-3">
                      <ToneBadge value={r.severity} />
                    </td>
                    <td className="px-4 py-3">
                      <ToneBadge value={r.enforcement} />
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {r.open_violations > 0 ? (
                        <span className="text-rose-600 dark:text-rose-300">{r.open_violations}</span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-300">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditSod(r)}
                            className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-indigo-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteSodTarget(r)}
                            className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "sod-violations" && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Rule &amp; Conflicting Duties</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Mitigation</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {violations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      Zero Segregation of Duties conflicts detected.
                    </td>
                  </tr>
                ) : (
                  violations.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-emerald-50">{v.user_name}</div>
                        <div className="text-[11px] text-slate-400">{v.user_email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-emerald-300">
                          {v.rule_code} · {v.rule_name}
                        </div>
                        <div className="text-[11px] text-slate-500">{v.duties}</div>
                      </td>
                      <td className="px-4 py-3">
                        <ToneBadge value={v.severity} />
                      </td>
                      <td className="px-4 py-3">
                        <ToneBadge value={v.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{v.mitigation || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        {canEdit && v.status === "OPEN" && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewTarget(v);
                              setReviewStatus("ACCEPTED");
                              setMitigation("");
                              setAcceptedUntil("");
                            }}
                            className="rounded-lg bg-indigo-600 dark:bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Review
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

      {/* Role Create / Edit Modal */}
      <FormModalDialog
        open={roleModalOpen}
        title={editingRole ? `Edit Role · ${editingRole.role_code}` : "Create RBAC Role"}
        isEditing={Boolean(editingRole)}
        moduleLabel="User & Security Control"
        tabLabel="Roles & SoD"
        tableBadge="sec_role"
        icon={ShieldCheck}
        isSaving={saving}
        submitLabel={editingRole ? "Save Role" : "Create Role"}
        formError={formError}
        onClose={() => setRoleModalOpen(false)}
        onSubmit={saveRole}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>Role Code *</label>
              <input
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value.toUpperCase())}
                required
                disabled={Boolean(editingRole?.is_system)}
                placeholder="FINANCE_MANAGER"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Role Name *</label>
              <input value={roleName} onChange={(e) => setRoleName(e.target.value)} required className={INPUT_CLASS} />
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Parent Role (optional hierarchy)</label>
            <select value={parentRoleNo} onChange={(e) => setParentRoleNo(e.target.value)} className={INPUT_CLASS}>
              <option value="">None (Root Role)</option>
              {roles
                .filter((r) => r.id !== editingRole?.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.role_name} ({r.role_code})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Description</label>
            <input value={roleDesc} onChange={(e) => setRoleDesc(e.target.value)} className={INPUT_CLASS} />
          </div>
          <ToggleSwitch label="Role Active" checked={roleActive} onChange={setRoleActive} />
        </div>
      </FormModalDialog>

      {/* Clone Role Modal */}
      <FormModalDialog
        open={Boolean(cloneTarget)}
        title={`Clone Role · ${cloneTarget?.role_name ?? ""}`}
        isEditing={false}
        moduleLabel="User & Security Control"
        tabLabel="Clone Role"
        tableBadge="sec_role"
        icon={Copy}
        isSaving={saving}
        submitLabel="Clone Role"
        onClose={() => setCloneTarget(null)}
        onSubmit={submitClone}
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-500">
            Copies all permission grants and menu rules from <strong>{cloneTarget?.role_code}</strong> into a new independent role.
          </p>
          <div>
            <label className={LABEL_CLASS}>New Role Code *</label>
            <input
              value={cloneCode}
              onChange={(e) => setCloneCode(e.target.value.toUpperCase())}
              required
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>New Role Name *</label>
            <input value={cloneName} onChange={(e) => setCloneName(e.target.value)} required className={INPUT_CLASS} />
          </div>
        </div>
      </FormModalDialog>

      {/* SoD Rule Modal */}
      <FormModalDialog
        open={sodModalOpen}
        title={editingSod ? `Edit SoD Rule · ${editingSod.rule_code}` : "Create Segregation of Duties Rule"}
        isEditing={Boolean(editingSod)}
        moduleLabel="User & Security Control"
        tabLabel="SoD Governance"
        tableBadge="sec_sod_rule"
        icon={ShieldAlert}
        size="lg"
        isSaving={saving}
        submitLabel={editingSod ? "Update Rule" : "Create Rule"}
        formError={formError}
        onClose={() => setSodModalOpen(false)}
        onSubmit={saveSod}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>Rule Code *</label>
              <input
                value={sodForm.rule_code}
                onChange={(e) => setSodForm({ ...sodForm, rule_code: e.target.value.toUpperCase() })}
                required
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Rule Name *</label>
              <input
                value={sodForm.rule_name}
                onChange={(e) => setSodForm({ ...sodForm, rule_name: e.target.value })}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Duty A Permission</label>
              <select
                value={sodForm.perm_a_no}
                onChange={(e) => setSodForm({ ...sodForm, perm_a_no: Number(e.target.value) })}
                className={INPUT_CLASS}
              >
                {perms.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.module_code}] {p.resource_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Duty A Action</label>
              <select
                value={sodForm.action_a}
                onChange={(e) => setSodForm({ ...sodForm, action_a: e.target.value as ActionType })}
                className={INPUT_CLASS}
              >
                {ALL_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Duty B Permission</label>
              <select
                value={sodForm.perm_b_no}
                onChange={(e) => setSodForm({ ...sodForm, perm_b_no: Number(e.target.value) })}
                className={INPUT_CLASS}
              >
                {perms.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.module_code}] {p.resource_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Duty B Action</label>
              <select
                value={sodForm.action_b}
                onChange={(e) => setSodForm({ ...sodForm, action_b: e.target.value as ActionType })}
                className={INPUT_CLASS}
              >
                {ALL_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Severity</label>
              <select
                value={sodForm.severity}
                onChange={(e) => setSodForm({ ...sodForm, severity: e.target.value as "CRITICAL" | "HIGH" | "MEDIUM" })}
                className={INPUT_CLASS}
              >
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Enforcement Mode</label>
              <select
                value={sodForm.enforcement}
                onChange={(e) => setSodForm({ ...sodForm, enforcement: e.target.value as "BLOCK" | "WARN" })}
                className={INPUT_CLASS}
              >
                <option value="BLOCK">BLOCK (Hard Prevent Assignment)</option>
                <option value="WARN">WARN (Flag &amp; Audit Conflict)</option>
              </select>
            </div>
          </div>
          <ToggleSwitch
            label="Rule Active"
            checked={sodForm.is_active}
            onChange={(v) => setSodForm({ ...sodForm, is_active: v })}
          />
        </div>
      </FormModalDialog>

      {/* SoD Violation Review Modal */}
      <FormModalDialog
        open={Boolean(reviewTarget)}
        title={`Review SoD Conflict · ${reviewTarget?.rule_code ?? ""}`}
        isEditing
        moduleLabel="User & Security Control"
        tabLabel="SoD Remediation"
        tableBadge="sec_sod_violation"
        icon={ShieldAlert}
        isSaving={saving}
        submitLabel="Submit Decision"
        onClose={() => setReviewTarget(null)}
        onSubmit={submitViolationReview}
      >
        <div className="space-y-3">
          <div className="rounded-xl surface-subtle p-3 text-xs">
            <strong>{reviewTarget?.user_name}</strong>: {reviewTarget?.duties}
          </div>
          <div>
            <label className={LABEL_CLASS}>Disposition</label>
            <select
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value as "ACCEPTED" | "REMEDIATED")}
              className={INPUT_CLASS}
            >
              <option value="ACCEPTED">ACCEPTED (Risk Accepted with Compensating Control)</option>
              <option value="REMEDIATED">REMEDIATED (Conflicting Access Removed)</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Mitigation / Audit Justification *</label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={mitigation}
              onChange={(e) => setMitigation(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Describe mitigating control or remediation action..."
            />
          </div>
          {reviewStatus === "ACCEPTED" && (
            <div>
              <label className={LABEL_CLASS}>Risk Acceptance Expiry (optional)</label>
              <input
                type="date"
                value={acceptedUntil}
                onChange={(e) => setAcceptedUntil(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          )}
        </div>
      </FormModalDialog>

      <ConfirmDialog
        open={Boolean(deleteRoleTarget)}
        title={`Delete role ${deleteRoleTarget?.role_name ?? ""}?`}
        description="This permanently removes the role and its permission matrix. System roles or roles with active members cannot be deleted."
        confirmLabel="Delete Role"
        onCancel={() => setDeleteRoleTarget(null)}
        onConfirm={confirmDeleteRole}
      />
      <ConfirmDialog
        open={Boolean(deleteSodTarget)}
        title={`Delete SoD rule ${deleteSodTarget?.rule_code ?? ""}?`}
        description="Removing this rule stops automatic duty conflict scanning for this pair."
        confirmLabel="Delete Rule"
        onCancel={() => setDeleteSodTarget(null)}
        onConfirm={confirmDeleteSod}
      />
    </UacShell>
  );
}
