"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { ERP_MODULE_MAP } from "@/modules/shared/registry";
import { useAccess } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { SecurityDashboardData } from "../types";
import { ToneBadge } from "./UacShell";

export function SecurityCommandCenter() {
  const { toast } = useToast();
  const { filterModuleGroups } = useAccess();
  const mod = ERP_MODULE_MAP["user-access-control"];
  const visibleGroups = filterModuleGroups(mod);

  const [data, setData] = useState<SecurityDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await uacApi.getSecurityDashboard());
    } catch (err) {
      toast({
        title: "Security telemetry unavailable",
        description: err instanceof Error ? err.message : "Ensure you have view access.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const verifyChain = async () => {
    setVerifying(true);
    try {
      const res = await uacApi.verifyAuditChain();
      toast({
        title: res.verified ? "SHA-256 Audit Chain Verified" : "Chain Integrity Broken",
        description: `${res.checked_records} append-only record(s) verified · Head ${res.head_hash.slice(0, 14)}…`,
        variant: res.verified ? "success" : "error",
      });
    } catch (err) {
      toast({ title: "Verification failed", description: err instanceof Error ? err.message : "", variant: "error" });
    } finally {
      setVerifying(false);
    }
  };

  const m = data?.metrics;
  const score = m?.security_score ?? 0;
  const scoreTone =
    score >= 85
      ? "text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-400/35 bg-emerald-50 dark:bg-emerald-500/15"
      : score >= 65
      ? "text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-400/35 bg-amber-50 dark:bg-amber-500/15"
      : "text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-400/35 bg-rose-50 dark:bg-rose-500/15";

  return (
    <div className="space-y-4">
      {/* Executive Hero */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className={`h-12 w-12 rounded-2xl border flex items-center justify-center shrink-0 ${mod.accentWrap}`}>
              <KeyRound className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  User &amp; Security Control
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  Zero-Trust IAM
                </span>
              </div>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1 max-w-2xl">
                Centralized identity lifecycle, RBAC + ABAC isolation, Segregation of Duties, Argon2id &amp; TOTP MFA, session governance, and tamper-resistant SHA-256 audit trails.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {m && (
              <div className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 ${scoreTone}`}>
                <Shield className="h-4 w-4" />
                <div className="leading-tight">
                  <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75">Security Score</div>
                  <div className="text-sm font-bold tabular-nums">{score} / 100</div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => void verifyChain()}
              disabled={verifying}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-400/30 bg-emerald-50/90 dark:bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {verifying ? "Verifying..." : "Verify Audit Chain"}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {/* Live Security KPIs */}
      {loading || !m ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-24 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              label: "Active Users",
              value: `${m.active_users} / ${m.total_users}`,
              sub: m.locked_accounts ? `${m.locked_accounts} locked` : "All healthy",
              icon: Users,
              href: "/user-access-control/forms/transaction/users",
              tone: m.locked_accounts ? "text-amber-500" : "text-indigo-500 dark:text-emerald-300",
            },
            {
              label: "Active Sessions",
              value: String(m.active_sessions),
              sub: `${m.failed_logins_24h} failed (24h)`,
              icon: Activity,
              href: "/user-access-control/forms/transaction/sessions-devices",
              tone: m.failed_logins_24h > 5 ? "text-rose-500" : "text-sky-500",
            },
            {
              label: "TOTP MFA Coverage",
              value: `${m.mfa_adoption_pct}%`,
              sub: `${m.users_without_totp_mfa} without TOTP`,
              icon: Lock,
              href: "/user-access-control/forms/setup/security-policy",
              tone: m.mfa_adoption_pct >= 80 ? "text-emerald-500" : "text-amber-500",
            },
            {
              label: "SoD Conflicts",
              value: String(m.open_sod_violations),
              sub: `${m.total_roles} active role(s)`,
              icon: ShieldCheck,
              href: "/user-access-control/forms/setup/roles",
              tone: m.open_sod_violations > 0 ? "text-rose-500" : "text-emerald-500",
            },
            {
              label: "Pending Approvals",
              value: String(m.pending_access_requests),
              sub: "JIT & role requests",
              icon: Clock,
              href: "/user-access-control/forms/transaction/access-requests",
              tone: m.pending_access_requests > 0 ? "text-amber-500" : "text-indigo-500 dark:text-emerald-300",
            },
            {
              label: "Security Alerts",
              value: String(m.open_security_alerts),
              sub: m.audit_chain_intact ? "Audit chain intact" : "Chain tampered!",
              icon: m.open_security_alerts > 0 || !m.audit_chain_intact ? AlertTriangle : ShieldAlert,
              href: "/user-access-control/reports/audit-security",
              tone: m.open_security_alerts > 0 || !m.audit_chain_intact ? "text-rose-500" : "text-emerald-500",
            },
          ].map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className="surface-card-hover rounded-2xl p-4 flex flex-col justify-between gap-2 group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 truncate">
                  {card.label}
                </span>
                <card.icon className={`h-4 w-4 shrink-0 ${card.tone}`} />
              </div>
              <div>
                <div className="text-xl font-bold tabular-nums text-slate-950 dark:text-white">
                  {card.value}
                </div>
                <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/55 mt-0.5 truncate">
                  {card.sub}
                </div>
              </div>
            </Link>
          ))}
        </section>
      )}

      {/* 4-Pillar Security Workspaces */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {visibleGroups.map((group) => (
          <div key={group.key} className="surface-card rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] bg-slate-50/70 dark:bg-emerald-300/[0.03]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-emerald-100">
                {group.label}
              </h2>
              {group.description && (
                <p className="text-[11px] text-slate-400 dark:text-emerald-200/55 mt-0.5 line-clamp-1">
                  {group.description}
                </p>
              )}
            </div>
            <div className="p-2.5 space-y-1.5 flex-1">
              {(group.items ?? []).map((screen) => (
                <Link
                  key={screen.href}
                  href={screen.href}
                  className="group flex items-start justify-between gap-2.5 rounded-xl px-3 py-2.5 hover:bg-indigo-50/75 dark:hover:bg-emerald-500/10 border border-transparent hover:border-indigo-200/80 dark:hover:border-emerald-400/25 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50 group-hover:text-indigo-700 dark:group-hover:text-emerald-200 truncate">
                        {screen.label}
                      </span>
                      <span className="font-mono text-[9.5px] text-slate-400 shrink-0">{screen.code}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5 line-clamp-2 leading-snug">
                      {screen.description}
                    </p>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 shrink-0 mt-0.5 transition" />
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Live 3-Column Security Telemetry */}
      {data && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          <div className="surface-card rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50 flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                Recent Security Alerts
              </span>
              <Link
                href="/user-access-control/reports/audit-security"
                className="text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
              >
                Triage queue
              </Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06] max-h-72 overflow-y-auto">
              {data.security_alerts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">No active security threats detected.</div>
              ) : (
                data.security_alerts.map((a) => (
                  <div key={a.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-slate-700 dark:text-emerald-200">
                        {a.event_type}
                      </span>
                      <ToneBadge value={a.severity} />
                    </div>
                    <p className="text-[11.5px] text-slate-600 dark:text-emerald-100/75 leading-snug">{a.summary}</p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>{a.timestamp?.slice(0, 19).replace("T", " ")}</span>
                      <ToneBadge value={a.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="surface-card rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-400" />
                Recent RBAC &amp; Policy Changes
              </span>
              <Link
                href="/user-access-control/reports/audit-security"
                className="text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
              >
                Data diff log
              </Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06] max-h-72 overflow-y-auto">
              {data.recent_permission_changes.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">No recent configuration changes.</div>
              ) : (
                data.recent_permission_changes.map((c) => (
                  <div key={c.id} className="p-3 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-semibold text-slate-800 dark:text-emerald-100 truncate">
                        {c.action}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{c.record_id || "—"}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-emerald-200/65 truncate">
                      {c.actor_email} · {c.resource}
                    </div>
                    <div className="text-[10px] text-slate-400">{c.timestamp?.slice(0, 19).replace("T", " ")}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="surface-card rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50 flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-emerald-500" />
                Recent Audit Stream
              </span>
              <Link
                href="/user-access-control/reports/audit-security"
                className="text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
              >
                Full trail
              </Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06] max-h-72 overflow-y-auto">
              {data.recent_security_activities.map((ev) => (
                <div key={ev.id} className="p-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-slate-800 dark:text-emerald-100 truncate">
                      {ev.action}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-emerald-200/65 truncate">
                      {ev.actor_email} · {ev.ip_address || "127.0.0.1"}
                    </div>
                  </div>
                  <ToneBadge value={ev.outcome} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
