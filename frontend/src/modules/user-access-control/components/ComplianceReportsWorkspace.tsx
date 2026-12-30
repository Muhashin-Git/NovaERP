"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import { exportCsvFile } from "@/lib/format";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { KpiCard } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

export function ComplianceReportsWorkspace() {
  const { toast } = useToast();
  const [tab, setTab] = useState<"matrix" | "role-perms" | "inactive" | "posture">("matrix");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [kpis, setKpis] = useState<KpiCard[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res =
        tab === "matrix"
          ? await uacApi.reportUserAccessMatrix(search || undefined)
          : tab === "role-perms"
          ? await uacApi.reportRolePermissions()
          : tab === "inactive"
          ? await uacApi.reportInactiveAccounts()
          : await uacApi.reportSecurityPosture();
      setRows(res.items as Record<string, unknown>[]);
      setKpis(res.kpis);
    } catch (err) {
      toast({ title: "Failed to load report", description: String(err), variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, tab, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = search.trim()
    ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()))
    : rows;

  const exportCsv = () => {
    if (!filtered.length) return;
    const cols = Object.keys(filtered[0]).filter((k) => typeof filtered[0][k] !== "object");
    exportCsvFile(
      `novaerp-compliance-${tab}-${new Date().toISOString().slice(0, 10)}.csv`,
      cols,
      filtered.map((r) => cols.map((c) => String(r[c] ?? "")))
    );
    toast({ title: "Compliance report exported", variant: "success" });
  };

  return (
    <UacShell
      category="reports"
      slug="compliance-reports"
      kpis={kpis}
      onRefresh={() => void load()}
      refreshing={loading}
      tabs={[
        { id: "matrix", label: "User Access Matrix" },
        { id: "role-perms", label: "Role-Permission Register" },
        { id: "inactive", label: "Inactive & Expiring Accounts" },
        { id: "posture", label: "Security Posture Scorecard" },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "matrix" | "role-perms" | "inactive" | "posture")}
      actions={
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      }
    >
      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-emerald-100">
            {filtered.length} record(s)
          </span>
          <div className="relative w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter report rows..."
              className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-[10.5px] uppercase tracking-wider text-slate-400">
              {tab === "matrix" && (
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Roles</th>
                  <th className="px-4 py-3">Scopes</th>
                  <th className="px-4 py-3">Perms</th>
                  <th className="px-4 py-3">SoD</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              )}
              {tab === "role-perms" && (
                <tr>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Module</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Actions</th>
                  <th className="px-4 py-3">Effect</th>
                </tr>
              )}
              {tab === "inactive" && (
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3">Reason</th>
                </tr>
              )}
              {tab === "posture" && (
                <tr>
                  <th className="px-4 py-3">Security Control</th>
                  <th className="px-4 py-3">Observed State</th>
                  <th className="px-4 py-3">Recommendation</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    {loading ? "Generating compliance report..." : "No matching records."}
                  </td>
                </tr>
              ) : (
                filtered.map((r, i) => (
                  <tr key={String(r.id ?? i)} className="hover:bg-slate-50/70 dark:hover:bg-emerald-300/[0.03]">
                    {tab === "matrix" && (
                      <>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-emerald-50">{String(r.full_name || "")}</div>
                          <div className="text-[11px] text-slate-400">{String(r.email || "")}</div>
                        </td>
                        <td className="px-4 py-2.5">{String(r.roles || "")}</td>
                        <td className="px-4 py-2.5">{String(r.scopes || "")}</td>
                        <td className="px-4 py-2.5 font-mono">{String(r.permission_count || "")}</td>
                        <td className="px-4 py-2.5">
                          <ToneBadge value={String(r.sod_status || "CLEAR")} />
                        </td>
                        <td className="px-4 py-2.5">
                          <ToneBadge value={String(r.status || "ACTIVE")} />
                        </td>
                      </>
                    )}
                    {tab === "role-perms" && (
                      <>
                        <td className="px-4 py-2.5 font-semibold">{String(r.role_name || "")}</td>
                        <td className="px-4 py-2.5 font-mono">{String(r.module_code || "")}</td>
                        <td className="px-4 py-2.5">{String(r.resource_name || "")}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">{String(r.actions || "ALL")}</td>
                        <td className="px-4 py-2.5">
                          <ToneBadge value={String(r.effect || "ALLOW")} />
                        </td>
                      </>
                    )}
                    {tab === "inactive" && (
                      <>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold">{String(r.full_name || "")}</div>
                          <div className="text-[11px] text-slate-400">{String(r.email || "")}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <ToneBadge value={String(r.account_status || "INACTIVE")} />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">{String(r.account_expires_at || "—")}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">{String(r.last_login_at || "Never")}</td>
                        <td className="px-4 py-2.5 text-slate-500">{String(r.reason || "—")}</td>
                      </>
                    )}
                    {tab === "posture" && (
                      <>
                        <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-emerald-50">
                          {String(r.control || "")}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">{String(r.finding || r.current || "")}</td>
                        <td className="px-4 py-2.5 text-slate-500">{String(r.recommendation || r.detail || "—")}</td>
                        <td className="px-4 py-2.5">
                          <ToneBadge value={String(r.status || "PASS")} />
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </UacShell>
  );
}
