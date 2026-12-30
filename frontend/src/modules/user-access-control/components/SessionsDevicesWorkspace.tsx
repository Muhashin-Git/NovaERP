"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Laptop, LogOut, Search } from "lucide-react";
import { exportCsvFile } from "@/lib/format";
import { useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { DeviceItem, KpiCard, SessionItem } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

export function SessionsDevicesWorkspace() {
  const { toast } = useToast();
  const { canDelete } = useScreenActions("uac.sessions-devices");

  const [tab, setTab] = useState<"sessions" | "devices" | "history">("sessions");
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [sessionKpis, setSessionKpis] = useState<KpiCard[]>([]);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [deviceKpis, setDeviceKpis] = useState<KpiCard[]>([]);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [historyKpis, setHistoryKpis] = useState<KpiCard[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, dRes, hRes] = await Promise.all([
        uacApi.listSessions(),
        uacApi.listDevices(),
        uacApi.reportLoginHistory(search || undefined),
      ]);
      setSessions(sRes.items);
      setSessionKpis(sRes.kpis);
      setDevices(dRes.items);
      setDeviceKpis(dRes.kpis);
      setHistory(hRes.items as Array<Record<string, unknown>>);
      setHistoryKpis(hRes.kpis);
    } catch (err) {
      toast({ title: "Failed to load session telemetry", description: String(err), variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const terminateSession = async (sessionNo: number) => {
    try {
      await uacApi.revokeSession(sessionNo);
      toast({ title: "Session terminated & sockets closed", variant: "success" });
      await load();
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const revokeDevice = async (deviceNo: number) => {
    try {
      await uacApi.revokeDevice(deviceNo);
      toast({ title: "Device trust revoked", variant: "success" });
      await load();
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.user_name.toLowerCase().includes(q) ||
        s.user_email.toLowerCase().includes(q) ||
        s.ip_address.toLowerCase().includes(q) ||
        s.device_name.toLowerCase().includes(q)
    );
  }, [sessions, search]);

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return devices;
    return devices.filter(
      (d) =>
        d.user_name.toLowerCase().includes(q) ||
        d.user_email.toLowerCase().includes(q) ||
        d.device_name.toLowerCase().includes(q) ||
        d.ip_address.toLowerCase().includes(q)
    );
  }, [devices, search]);

  const exportHistory = () => {
    exportCsvFile(
      `novaerp-login-history-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Timestamp", "Username", "Email", "Event", "MFA", "Device", "IP", "Status"],
      history.map((r) => [
        String(r.timestamp || ""),
        String(r.username || ""),
        String(r.email || ""),
        String(r.event_type || ""),
        String(r.mfa_method || ""),
        String(r.device_name || ""),
        String(r.ip_address || ""),
        String(r.status || ""),
      ])
    );
    toast({ title: "Login history exported", variant: "success" });
  };

  const activeKpis = tab === "sessions" ? sessionKpis : tab === "devices" ? deviceKpis : historyKpis;

  return (
    <UacShell
      category="transaction"
      slug="sessions-devices"
      kpis={activeKpis}
      onRefresh={() => void load()}
      refreshing={loading}
      tabs={[
        { id: "sessions", label: "Active Sessions", badge: sessions.filter((s) => s.status === "ACTIVE").length },
        { id: "devices", label: "Trusted Devices", badge: devices.filter((d) => d.status === "TRUSTED").length },
        { id: "history", label: "Login History", badge: history.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "sessions" | "devices" | "history")}
      actions={
        tab === "history" && (
          <button
            type="button"
            onClick={exportHistory}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 dark:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        )
      }
    >
      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between gap-3">
          <div className="relative w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, device, IP..."
              className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {tab === "sessions" && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Device</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3">Last Seen</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {filteredSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-emerald-50">{s.user_name}</div>
                      <div className="text-[11px] text-slate-400">{s.user_email}</div>
                    </td>
                    <td className="px-4 py-3">{s.device_name}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">{s.ip_address}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {s.last_seen_at?.slice(0, 19).replace("T", " ") ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <ToneBadge value={s.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canDelete && s.status === "ACTIVE" && (
                        <button
                          type="button"
                          onClick={() => void terminateSession(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-rose-700 dark:text-rose-200"
                        >
                          <LogOut className="h-3 w-3" />
                          Terminate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "devices" && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Device &amp; OS</th>
                  <th className="px-4 py-3">IP / Fingerprint</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {filteredDevices.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-emerald-50">{d.user_name}</div>
                      <div className="text-[11px] text-slate-400">{d.user_email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Laptop className="h-3.5 w-3.5 text-slate-400" />
                        {d.device_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <div>{d.ip_address}</div>
                      <div className="text-[10px] text-slate-400">{d.fingerprint_short}…</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {d.last_login_at?.slice(0, 19).replace("T", " ") ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <ToneBadge value={d.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canDelete && d.status === "TRUSTED" && (
                        <button
                          type="button"
                          onClick={() => void revokeDevice(d.id)}
                          className="rounded-lg border border-rose-200 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-rose-700 dark:text-rose-200"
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
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">MFA</th>
                  <th className="px-4 py-3">Device / IP</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                {history.map((r, i) => (
                  <tr key={String(r.id ?? i)}>
                    <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                      {String(r.timestamp || "").slice(0, 19).replace("T", " ")}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold">{String(r.username || "")}</div>
                      <div className="text-[11px] text-slate-400">{String(r.email || "")}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{String(r.event_type || "")}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{String(r.mfa_method || "NONE")}</td>
                    <td className="px-4 py-2.5">
                      <div>{String(r.device_name || "—")}</div>
                      <div className="font-mono text-[10.5px] text-slate-400">{String(r.ip_address || "")}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <ToneBadge value={String(r.status || "SUCCESS")} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </UacShell>
  );
}
