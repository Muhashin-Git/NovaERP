"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Clock, Plus } from "lucide-react";
import { FormModalDialog } from "@/components/ui/ModalDialog";
import { INPUT_CLASS, LABEL_CLASS } from "@/modules/shared/setup";
import { useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { AccessRequestItem, ApprovalHistoryItem, KpiCard, UacLookups } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

export function AccessRequestsWorkspace() {
  const { toast } = useToast();
  const { canAdd, canApprove } = useScreenActions("uac.access-requests");

  const [tab, setTab] = useState<"pending" | "all" | "history">("pending");
  const [pending, setPending] = useState<AccessRequestItem[]>([]);
  const [allReqs, setAllReqs] = useState<AccessRequestItem[]>([]);
  const [allKpis, setAllKpis] = useState<KpiCard[]>([]);
  const [history, setHistory] = useState<ApprovalHistoryItem[]>([]);
  const [lookups, setLookups] = useState<UacLookups | null>(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [userNo, setUserNo] = useState("");
  const [requestType, setRequestType] = useState<"TEMPORARY_ROLE" | "ROLE">("TEMPORARY_ROLE");
  const [roleNo, setRoleNo] = useState("");
  const [requiredLevels, setRequiredLevels] = useState(1);
  const [duration, setDuration] = useState(4);
  const [justification, setJustification] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, aRes, hRes, lkp] = await Promise.all([
        uacApi.listPendingApprovals(),
        uacApi.listAccessRequests(),
        uacApi.listApprovalHistory(),
        uacApi.lookups(),
      ]);
      setPending(pRes.items);
      setAllReqs(aRes.items);
      setAllKpis(aRes.kpis);
      setHistory(hRes.items);
      setLookups(lkp);
    } catch (err) {
      toast({ title: "Failed to load access requests", description: String(err), variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: number, decision: "APPROVE" | "REJECT" | "REVOKE") => {
    try {
      const res = await uacApi.decideAccessRequest(id, decision, `${decision} via Access Requests console`);
      toast({ title: res.message, variant: decision === "APPROVE" ? "success" : "info" });
      await load();
    } catch (err) {
      toast({ title: "Decision failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await uacApi.createAccessRequest({
        user_no: userNo ? Number(userNo) : undefined,
        request_type: requestType,
        role_no: Number(roleNo),
        required_levels: Number(requiredLevels),
        duration_hours: Number(duration),
        justification,
      });
      setModalOpen(false);
      setJustification("");
      toast({ title: "Access request submitted", variant: "success" });
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to submit request.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <UacShell
      category="transaction"
      slug="access-requests"
      kpis={allKpis}
      onRefresh={() => void load()}
      refreshing={loading}
      tabs={[
        { id: "pending", label: "Pending Approvals", badge: pending.length },
        { id: "all", label: "All Requests & JIT", badge: allReqs.length },
        { id: "history", label: "Approval History", badge: history.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "pending" | "all" | "history")}
      actions={
        canAdd && (
          <button
            type="button"
            onClick={() => {
              setRoleNo(String(lookups?.roles[0]?.role_no ?? ""));
              setFormError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            New Request
          </button>
        )
      }
    >
      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          {tab === "pending" && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-[10.5px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Requester</th>
                  <th className="px-4 py-3">Target Role</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Justification</th>
                  <th className="px-4 py-3 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {pending.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No pending access requests awaiting approval.
                    </td>
                  </tr>
                ) : (
                  pending.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono font-semibold">{r.request_code}</td>
                      <td className="px-4 py-3 font-semibold">{r.user_name}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{r.role_name}</div>
                        <div className="text-[10.5px] text-slate-400">
                          {r.request_type} · {r.duration_hours}h
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">{r.approval_progress || "L1/1"}</td>
                      <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{r.justification}</td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        {canApprove && (
                          <>
                            <button
                              type="button"
                              onClick={() => void decide(r.id, "APPROVE")}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void decide(r.id, "REJECT")}
                              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "all" && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-[10.5px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Requester</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Duration / Expires</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {allReqs.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono font-semibold">{r.request_code}</td>
                    <td className="px-4 py-3 font-semibold">{r.user_name}</td>
                    <td className="px-4 py-3">{r.role_name}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {r.duration_hours}h
                      {r.expires_at ? ` · until ${r.expires_at.slice(0, 16).replace("T", " ")}` : ""}
                    </td>
                    <td className="px-4 py-3 font-mono">{r.approval_progress || "L1/1"}</td>
                    <td className="px-4 py-3">
                      <ToneBadge value={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canApprove && r.status === "APPROVED" && (
                        <button
                          type="button"
                          onClick={() => void decide(r.id, "REVOKE")}
                          className="rounded-lg border border-rose-200 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-200"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "history" && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-[10.5px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Requester</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Approver</th>
                  <th className="px-4 py-3">Decision</th>
                  <th className="px-4 py-3">Decided At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No approval decisions recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-2.5 font-mono font-semibold">{a.request_code}</td>
                      <td className="px-4 py-2.5">{a.requester_name}</td>
                      <td className="px-4 py-2.5">{a.target}</td>
                      <td className="px-4 py-2.5 font-mono">{a.level_no}</td>
                      <td className="px-4 py-2.5 font-semibold">{a.approver_name}</td>
                      <td className="px-4 py-2.5">
                        <ToneBadge value={a.decision} />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px]">
                        {a.decided_at?.slice(0, 19).replace("T", " ")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <FormModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={submitRequest}
        title="Submit Access / JIT Elevation Request"
        isEditing={false}
        moduleLabel="User & Security Control"
        tabLabel="Access Requests"
        tableBadge="sec_access_request"
        submitLabel="Submit Request"
        isSaving={saving}
        formError={formError}
        icon={Clock}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>Target User (blank = myself)</label>
              <select className={INPUT_CLASS} value={userNo} onChange={(e) => setUserNo(e.target.value)}>
                <option value="">Myself</option>
                {lookups?.users.map((u) => (
                  <option key={u.user_no} value={u.user_no}>
                    {u.full_name} ({u.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Request Type</label>
              <select
                className={INPUT_CLASS}
                value={requestType}
                onChange={(e) => setRequestType(e.target.value as "TEMPORARY_ROLE" | "ROLE")}
              >
                <option value="TEMPORARY_ROLE">Temporary JIT Role (Auto-Expires)</option>
                <option value="ROLE">Standard Role Assignment</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Requested Role *</label>
              <select
                required
                className={INPUT_CLASS}
                value={roleNo}
                onChange={(e) => setRoleNo(e.target.value)}
              >
                {lookups?.roles.map((r) => (
                  <option key={r.role_no} value={r.role_no}>
                    {r.role_name} ({r.role_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Approval Levels (1–3)</label>
              <input
                type="number"
                min={1}
                max={3}
                className={INPUT_CLASS}
                value={requiredLevels}
                onChange={(e) => setRequiredLevels(Number(e.target.value))}
              />
            </div>
          </div>
          {requestType === "TEMPORARY_ROLE" && (
            <div>
              <label className={LABEL_CLASS}>JIT Window (hours, 1–720)</label>
              <input
                type="number"
                min={1}
                max={720}
                className={INPUT_CLASS}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </div>
          )}
          <div>
            <label className={LABEL_CLASS}>Business Justification *</label>
            <textarea
              rows={3}
              required
              minLength={5}
              className={INPUT_CLASS}
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Explain why this access is required..."
            />
          </div>
        </div>
      </FormModalDialog>
    </UacShell>
  );
}
