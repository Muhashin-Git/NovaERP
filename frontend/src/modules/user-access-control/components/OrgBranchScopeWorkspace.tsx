"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { FormModalDialog } from "@/components/ui/ModalDialog";
import { INPUT_CLASS, LABEL_CLASS, ToggleSwitch } from "@/modules/shared/setup";
import { useAccess, useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { AccessPolicyItem, KpiCard, UacLookups, UserOrganizationItem } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

const DATA_POLICY_TYPES = new Set(["ORG_DATA", "BRANCH_DATA", "DEPT_DATA", "RECORD_OWNERSHIP"]);

export function OrgBranchScopeWorkspace() {
  const { toast } = useToast();
  const { loading: accessLoading } = useAccess();
  const { canView, canCreate, canEdit, canDelete } = useScreenActions("uac.org-branch-scope");

  const [tab, setTab] = useState<"mappings" | "rules">("mappings");
  const [items, setItems] = useState<UserOrganizationItem[]>([]);
  const [policies, setPolicies] = useState<AccessPolicyItem[]>([]);
  const [kpis, setKpis] = useState<KpiCard[]>([]);
  const [lookups, setLookups] = useState<UacLookups | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<"ALL" | "ORG" | "BRANCH" | "DEPARTMENT" | "OWN_RECORDS">("ALL");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    user_no: 0,
    org_no: 1,
    branch_code: "HQ",
    branch_name: "Headquarters",
    dept_no: "",
    access_level: "BRANCH" as UserOrganizationItem["access_level"],
    is_default: false,
  });

  const load = useCallback(async () => {
    if (accessLoading || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [res, polRes, lkp] = await Promise.all([
        uacApi.listUserOrganizations(),
        uacApi.listAccessPolicies(),
        uacApi.lookups(),
      ]);
      setItems(res.items);
      setKpis(res.kpis);
      setPolicies(polRes.items.filter((p) => DATA_POLICY_TYPES.has(p.policy_type)));
      setLookups(lkp);
      setForm((prev) => ({ ...prev, user_no: prev.user_no || lkp.users[0]?.user_no || 0 }));
    } catch (err) {
      toast({ title: "Failed to load scopes", description: String(err), variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [accessLoading, canView, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((m) => {
      if (levelFilter !== "ALL" && m.access_level !== levelFilter) return false;
      if (!q) return true;
      return (
        m.user_name.toLowerCase().includes(q) ||
        m.user_email.toLowerCase().includes(q) ||
        m.branch_code.toLowerCase().includes(q) ||
        m.branch_name.toLowerCase().includes(q) ||
        m.dept_name.toLowerCase().includes(q)
      );
    });
  }, [items, levelFilter, query]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await uacApi.createUserOrganization({
        user_no: Number(form.user_no),
        org_no: Number(form.org_no),
        branch_code: form.branch_code,
        branch_name: form.branch_name,
        dept_no: form.dept_no ? Number(form.dept_no) : null,
        access_level: form.access_level,
        is_default: form.is_default,
      });
      setOpen(false);
      toast({ title: "Data scope assigned", variant: "success" });
      await load();
    } catch (err) {
      toast({ title: "Save failed", description: err instanceof Error ? err.message : "Error", variant: "error" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await uacApi.deleteUserOrganization(id);
      toast({ title: "Scope mapping removed", variant: "info" });
      await load();
    } catch (err) {
      toast({ title: "Delete failed", description: String(err), variant: "error" });
    }
  };

  const togglePolicy = async (policy: AccessPolicyItem, enforced: boolean) => {
    if (!canEdit) return;
    try {
      await uacApi.updateAccessPolicy(policy.id, {
        policy_code: policy.policy_code,
        policy_name: policy.policy_name,
        policy_type: policy.policy_type,
        description: policy.description,
        config_json: policy.config_json,
        is_enforced: enforced,
        priority: policy.priority,
        is_active: true,
      });
      toast({
        title: `${policy.policy_name} ${enforced ? "enabled" : "paused"}`,
        variant: "success",
      });
      await load();
    } catch (err) {
      toast({ title: "Update failed", description: String(err), variant: "error" });
    }
  };

  return (
    <UacShell
      category="setup"
      slug="org-branch-scope"
      kpis={kpis}
      onRefresh={() => void load()}
      refreshing={loading}
      tabs={[
        { id: "mappings", label: "User Scope Mappings", badge: items.length },
        {
          id: "rules",
          label: "ABAC Boundary Controls",
          badge: `${policies.filter((p) => p.is_enforced).length}/${policies.length}`,
        },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "mappings" | "rules")}
      actions={
        tab === "mappings" &&
        canCreate && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Scope
          </button>
        )
      }
    >
      {tab === "mappings" ? (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(["ALL", "ORG", "BRANCH", "DEPARTMENT", "OWN_RECORDS"] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    levelFilter === lvl
                      ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100"
                      : "surface-subtle text-slate-500 dark:text-emerald-200/65"
                  }`}
                >
                  {lvl.replace("_", " ")}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search user, branch, dept..."
                className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-left text-[10.5px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Isolation Level</th>
                  <th className="px-4 py-3">Default</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-emerald-300/[0.03]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-emerald-50">{m.user_name}</div>
                      <div className="text-[11px] text-slate-400">{m.user_email}</div>
                    </td>
                    <td className="px-4 py-3">{m.org_name}</td>
                    <td className="px-4 py-3 font-mono">
                      {m.branch_code} · <span className="font-sans">{m.branch_name}</span>
                    </td>
                    <td className="px-4 py-3">{m.dept_name}</td>
                    <td className="px-4 py-3">
                      <ToneBadge value={m.access_level} />
                    </td>
                    <td className="px-4 py-3">{m.is_default ? <ToneBadge value="ACTIVE" /> : "—"}</td>
                    <td className="px-4 py-3 text-right">
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(m.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          title="Remove scope"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {policies.map((pol) => (
            <div key={pol.id} className="surface-card rounded-2xl p-5 flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-indigo-500 dark:text-emerald-300 shrink-0" />
                  <span className="text-sm font-bold text-slate-900 dark:text-emerald-50">{pol.policy_name}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-emerald-200/65 leading-relaxed">
                  {pol.description}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="font-mono text-[10.5px] text-slate-400">{pol.policy_code}</span>
                  <ToneBadge value={pol.is_enforced ? "ENFORCED" : "DISABLED"} />
                </div>
              </div>
              <ToggleSwitch
                checked={pol.is_enforced}
                onChange={(v) => void togglePolicy(pol, v)}
                label=""
              />
            </div>
          ))}
        </section>
      )}

      <FormModalDialog
        open={open}
        onClose={() => setOpen(false)}
        onSubmit={handleCreate}
        title="Assign Organization / Branch Scope"
        isEditing={false}
        moduleLabel="User & Security Control"
        tabLabel="Org & Branch Scope"
        tableBadge="sec_user_organization"
        submitLabel="Save Scope"
        icon={Building2}
      >
        <div className="space-y-3">
          <div>
            <label className={LABEL_CLASS}>User</label>
            <select
              className={INPUT_CLASS}
              value={form.user_no}
              onChange={(e) => setForm({ ...form, user_no: Number(e.target.value) })}
            >
              {lookups?.users.map((u) => (
                <option key={u.user_no} value={u.user_no}>
                  {u.full_name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>Branch Code</label>
              <input
                className={`${INPUT_CLASS} font-mono`}
                required
                value={form.branch_code}
                onChange={(e) => setForm({ ...form, branch_code: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Branch Name</label>
              <input
                className={INPUT_CLASS}
                required
                value={form.branch_name}
                onChange={(e) => setForm({ ...form, branch_name: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>Department (optional)</label>
              <select
                className={INPUT_CLASS}
                value={form.dept_no}
                onChange={(e) => setForm({ ...form, dept_no: e.target.value })}
              >
                <option value="">All Departments</option>
                {lookups?.departments.map((d) => (
                  <option key={d.dept_no} value={d.dept_no}>
                    {d.dept_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Data Isolation Level</label>
              <select
                className={INPUT_CLASS}
                value={form.access_level}
                onChange={(e) =>
                  setForm({ ...form, access_level: e.target.value as UserOrganizationItem["access_level"] })
                }
              >
                <option value="ORG">ORG (Full Organization)</option>
                <option value="BRANCH">BRANCH (Branch Isolated)</option>
                <option value="DEPARTMENT">DEPARTMENT (Dept Isolated)</option>
                <option value="OWN_RECORDS">OWN_RECORDS (Owner Only)</option>
              </select>
            </div>
          </div>
          <ToggleSwitch
            checked={form.is_default}
            onChange={(v) => setForm({ ...form, is_default: v })}
            label="Set as default branch"
          />
        </div>
      </FormModalDialog>
    </UacShell>
  );
}
