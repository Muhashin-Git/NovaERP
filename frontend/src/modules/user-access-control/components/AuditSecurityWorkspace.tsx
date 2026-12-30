"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { exportCsvFile } from "@/lib/format";
import { useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { AuditLogItem, KpiCard, SecurityEventItem } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

export function AuditSecurityWorkspace() {
  const { toast } = useToast();
  const { canExport } = useScreenActions("uac.report.audit-security");

  const [tab, setTab] = useState<"alerts" | "audit" | "changes">("alerts");

  // Alerts state
  const [events, setEvents] = useState<SecurityEventItem[]>([]);
  const [eventKpis, setEventKpis] = useState<KpiCard[]>([]);
  const [severity, setSeverity] = useState("ALL");
  const [alertsOnly, setAlertsOnly] = useState(false);

  // Audit trail state
  const [audits, setAudits] = useState<AuditLogItem[]>([]);
  const [auditKpis, setAuditKpis] = useState<KpiCard[]>([]);
  const [outcome, setOutcome] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Data change log state
  const [changes, setChanges] = useState<AuditLogItem[]>([]);
  const [changeKpis, setChangeKpis] = useState<KpiCard[]>([]);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [diffItem, setDiffItem] = useState<AuditLogItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [evRes, auRes, chRes] = await Promise.all([
        uacApi.listSecurityEvents({ severity, alerts_only: alertsOnly }),
        uacApi.reportAuditTrail({ search, outcome, date_from: dateFrom, date_to: dateTo }),
        uacApi.reportDataChangeLog(search || undefined),
      ]);
      setEvents(evRes.items);
      setEventKpis(evRes.kpis);
      setAudits(auRes.items);
      setAuditKpis(auRes.kpis);
      setChanges(chRes.items);
      setChangeKpis(chRes.kpis);
    } catch (err) {
      toast({ title: "Failed to load security logs", description: String(err), variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [alertsOnly, dateFrom, dateTo, outcome, search, severity, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const resolveEvent = async (id: number, status: "ACKNOWLEDGED" | "RESOLVED") => {
    try {
      await uacApi.resolveSecurityEvent(id, status, `${status} by security administrator`);
      toast({ title: `Alert marked ${status}`, variant: "success" });
      await load();
    } catch (err) {
      toast({ title: "Update failed", description: String(err), variant: "error" });
    }
  };

  const verifyChain = async () => {
    try {
      const res = await uacApi.verifyAuditChain();
      toast({
        title: res.verified ? "SHA-256 Hash Chain Intact" : "Chain Tampering Detected",
        description: `Verified ${res.checked_records} append-only records · Head ${res.head_hash.slice(0, 14)}…`,
        variant: res.verified ? "success" : "error",
      });
    } catch (err) {
      toast({ title: "Verification failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const exportAuditCsv = () => {
    const src = tab === "changes" ? changes : audits;
    exportCsvFile(
      `novaerp-${tab}-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Timestamp", "Actor", "Action", "Resource", "Record", "Outcome", "IP", "Entry Hash"],
      src.map((i) => [
        i.timestamp,
        i.actor_email,
        i.action,
        i.resource,
        i.record_id,
        i.outcome,
        i.ip_address,
        i.entry_hash ?? "",
      ])
    );
    toast({ title: "Log exported to CSV", variant: "success" });
  };

  const openAlertCount = events.filter((e) => e.status === "OPEN").length;
  const activeKpis = tab === "alerts" ? eventKpis : tab === "audit" ? auditKpis : changeKpis;

  return (
    <UacShell
      category="reports"
      slug="audit-security"
      kpis={activeKpis}
      onRefresh={() => void load()}
      refreshing={loading}
      tabs={[
        { id: "alerts", label: "Security Alerts & Events", badge: openAlertCount },
        { id: "audit", label: "Immutable Audit Trail", badge: audits.length },
        { id: "changes", label: "Data Change Diffs", badge: changes.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "alerts" | "audit" | "changes")}
      actions={
        <>
          <button
            type="button"
            onClick={() => void verifyChain()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-400/35 bg-emerald-50 dark:bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-200"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Verify SHA-256 Chain
          </button>
          {tab !== "alerts" && canExport && (
            <button
              type="button"
              onClick={exportAuditCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 dark:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          )}
        </>
      }
    >
      {tab === "alerts" && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverity(sev)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    severity === sev
                      ? "bg-indigo-600 dark:bg-emerald-600 text-white"
                      : "surface-subtle text-slate-600 dark:text-emerald-200/70"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setAlertsOnly((v) => !v)}
              className={`rounded-lg px-3 py-1 text-[11px] font-semibold border ${
                alertsOnly
                  ? "bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-400/35 text-rose-700 dark:text-rose-200"
                  : "surface-subtle border-transparent text-slate-500"
              }`}
            >
              {alertsOnly ? "High & Critical Only" : "Show All Events"}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-[10.5px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3">IP</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Triage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {events.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No security events matching current filter.
                    </td>
                  </tr>
                ) : (
                  events.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {e.timestamp?.slice(0, 19).replace("T", " ")}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-semibold text-[11px]">{e.event_type}</div>
                        <div className="text-[10.5px] text-slate-400">{e.event_code}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <ToneBadge value={e.severity} />
                      </td>
                      <td className="px-4 py-2.5 max-w-sm">{e.summary}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{e.ip_address}</td>
                      <td className="px-4 py-2.5">
                        <ToneBadge value={e.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                        {e.status === "OPEN" && (
                          <button
                            type="button"
                            onClick={() => void resolveEvent(e.id, "ACKNOWLEDGED")}
                            className="rounded-lg border border-amber-300 px-2 py-1 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300"
                          >
                            Ack
                          </button>
                        )}
                        {e.status !== "RESOLVED" && (
                          <button
                            type="button"
                            onClick={() => void resolveEvent(e.id, "RESOLVED")}
                            className="rounded-lg bg-emerald-600 px-2 py-1 text-[10.5px] font-semibold text-white inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Resolve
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

      {(tab === "audit" || tab === "changes") && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-wrap items-center justify-between gap-2.5">
            {tab === "audit" ? (
              <div className="flex items-center gap-2 flex-wrap">
                {(["ALL", "SUCCESS", "DENIED"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOutcome(st)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      outcome === st ? "bg-indigo-600 dark:bg-emerald-500/25 text-white" : "surface-subtle text-slate-500"
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] px-2.5 py-1 text-xs">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="bg-transparent text-xs focus:outline-none" />
                  <span className="text-slate-400">–</span>
                  <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="bg-transparent text-xs focus:outline-none" />
                </div>
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-700 dark:text-emerald-100">
                Configuration &amp; Identity Mutation Diffs
              </span>
            )}
            <div className="relative w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search actor, action, resource..."
                className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action / Resource</th>
                  <th className="px-4 py-3">Record</th>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-4 py-3 text-right">Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {(tab === "audit" ? audits : changes).map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03]">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {row.timestamp?.slice(0, 19).replace("T", " ")}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-emerald-50">{row.actor_email}</div>
                      <div className="font-mono text-[10px] text-slate-400">{row.ip_address}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-emerald-300">
                        {row.action}
                      </div>
                      <div className="text-[11px] text-slate-400">{row.resource}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{row.record_id}</td>
                    <td className="px-4 py-2.5">
                      <ToneBadge value={row.outcome} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setDiffItem(row)}
                        className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-indigo-600"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Before / After Diff Modal */}
      <ModalPortal>
        {diffItem && (
          <div
            onClick={() => setDiffItem(null)}
            className="fixed inset-0 z-[75] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[22px] glass-elevated overflow-hidden shadow-2xl"
            >
              <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.1] flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-emerald-50">{diffItem.action}</h3>
                  {diffItem.entry_hash && (
                    <p className="font-mono text-[10.5px] text-slate-400">SHA-256: {diffItem.entry_hash}</p>
                  )}
                </div>
                <button type="button" onClick={() => setDiffItem(null)} className="p-1.5 text-slate-400">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-[10.5px] font-bold uppercase text-rose-500 mb-1.5">Before</div>
                  <pre className="rounded-xl bg-slate-50 dark:bg-emerald-300/[0.04] p-3 font-mono text-[11px] overflow-x-auto">
                    {diffItem.before_data ? JSON.stringify(diffItem.before_data, null, 2) : "—"}
                  </pre>
                </div>
                <div>
                  <div className="text-[10.5px] font-bold uppercase text-emerald-500 mb-1.5">After</div>
                  <pre className="rounded-xl bg-slate-50 dark:bg-emerald-300/[0.04] p-3 font-mono text-[11px] overflow-x-auto">
                    {diffItem.after_data ? JSON.stringify(diffItem.after_data, null, 2) : "—"}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalPortal>
    </UacShell>
  );
}
