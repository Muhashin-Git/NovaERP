"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Fingerprint,
  Globe,
  KeyRound,
  Laptop,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { apiRequest, clearAuthSession } from "@/lib/api";
import { getDeviceMetadata } from "@/lib/device";
import { EASE_CURVE } from "@/config/motion";
import { useToast } from "@/providers/ToastProvider";
import { DeviceIcon } from "@/components/ui/DeviceIcon";
import type { TrustedDevice } from "@/types";

export default function SecurityPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [devices, setDevices] = useState<TrustedDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [currentFingerprint, setCurrentFingerprint] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [revokingNo, setRevokingNo] = useState<number | null>(null);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);

  const loadDevices = useCallback(
    (isManual = false) => {
      if (isManual) setRefreshing(true);
      apiRequest<TrustedDevice[]>("/auth/devices")
        .then((list) => {
          setDevices(list);
          if (isManual) toast({ title: "Device list refreshed", variant: "info" });
        })
        .catch(console.error)
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        });
    },
    [toast]
  );

  useEffect(() => {
    setCurrentFingerprint(getDeviceMetadata().device_fingerprint);
    loadDevices(false);
  }, [loadDevices]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return devices;
    return devices.filter(
      (d) =>
        d.device_name.toLowerCase().includes(q) ||
        (d.ip_address || "").toLowerCase().includes(q) ||
        d.device_fingerprint.toLowerCase().includes(q)
    );
  }, [devices, query]);

  const handleCopyFingerprint = (device: TrustedDevice) => {
    navigator.clipboard
      ?.writeText(device.device_fingerprint)
      .then(() => {
        setCopiedId(device.device_no);
        toast({ title: "Fingerprint copied", description: device.device_name, variant: "info" });
        setTimeout(() => setCopiedId(null), 1600);
      })
      .catch(() => {});
  };

  const handleRevoke = async (device: TrustedDevice) => {
    setRevokingNo(device.device_no);
    try {
      await apiRequest(`/auth/devices/${device.device_no}`, { method: "DELETE" });
      toast({
        title: "Device trust revoked",
        description: `${device.device_name} will require Email OTP on its next sign-in.`,
        variant: "success",
      });
      loadDevices(false);
    } catch (err) {
      toast({
        title: "Failed to revoke device",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setRevokingNo(null);
    }
  };

  const handleRevokeAll = async () => {
    setRevokingAll(true);
    try {
      await apiRequest("/auth/revoke-all-devices", { method: "POST" });
      clearAuthSession();
      router.replace("/login");
    } finally {
      setRevokingAll(false);
      setConfirmRevokeAll(false);
    }
  };

  const securityCards = [
    {
      label: "Trusted Endpoints",
      value: String(devices.length),
      sub: "Bypass Email OTP challenge",
      icon: Laptop,
      accentBar: "from-indigo-500 to-blue-500 dark:from-[#006A4E] dark:to-emerald-400",
      iconWrap:
        "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/75 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300",
    },
    {
      label: "Brute-Force Guard",
      value: "5 Attempts · 15m",
      sub: "Per-account & IP lockout",
      icon: KeyRound,
      accentBar: "from-emerald-500 to-teal-500 dark:from-emerald-400 dark:to-teal-300",
      iconWrap:
        "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/75 dark:border-emerald-400/25 text-emerald-600 dark:text-emerald-300",
    },
    {
      label: "Session Architecture",
      value: "JWT Rotation · JTI",
      sub: "Instant server-side revocation",
      icon: ShieldCheck,
      accentBar: "from-sky-500 to-indigo-500 dark:from-teal-400 dark:to-emerald-400",
      iconWrap:
        "bg-sky-50 dark:bg-teal-500/15 border-sky-200/75 dark:border-teal-400/25 text-sky-600 dark:text-teal-300",
    },
  ];

  return (
    <div className="space-y-6">
      <section className="surface-card rounded-2xl p-6 overflow-hidden">
        <div className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-emerald-500/10 dark:bg-[#006A4E]/35 blur-3xl" />
        <div className="top-sheen" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 dark:from-[#006A4E] dark:to-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-600/20 dark:shadow-emerald-950/60 shrink-0 ring-1 ring-white/25">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-emerald-50">
                  Security &amp; Trusted Devices
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Zero-Trust Enforced
                </span>
              </div>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1 max-w-2xl">
                Devices verified via 6-digit SHA-256 Email OTP sign in directly. Revoking a device enforces a fresh OTP challenge on its next login.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadDevices(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 shadow-xs transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>

            {devices.length > 0 && (
              <button
                type="button"
                disabled={revokingAll}
                onClick={() => setConfirmRevokeAll(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/90 dark:border-rose-400/35 bg-rose-50/90 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 shadow-xs transition"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Revoke All &amp; Sign Out
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {securityCards.map((card) => (
          <div key={card.label} className="surface-card-hover rounded-2xl p-5 overflow-hidden group">
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${card.accentBar} opacity-75 group-hover:opacity-100 transition-opacity`}
            />
            <div className="flex items-center gap-3.5">
              <div className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${card.iconWrap}`}>
                <card.icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11.5px] font-medium text-slate-500 dark:text-emerald-100/65">
                  {card.label}
                </div>
                <div className="text-[16px] font-bold tabular-nums text-slate-900 dark:text-emerald-50 mt-0.5 truncate">
                  {card.value}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 truncate">
                  {card.sub}
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>

      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                Recognized Devices
              </h2>
              <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.08] border border-slate-200/70 dark:border-emerald-300/[0.14] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600 dark:text-emerald-100">
                {filtered.length} {filtered.length === 1 ? "device" : "devices"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-emerald-100/60 mt-0.5">
              Stored securely in PostgreSQL (
              <code className="font-mono text-[11px] text-indigo-600 dark:text-emerald-300">
                app_trusted_devices
              </code>
              )
            </p>
          </div>

          <div className="relative sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search device, IP, fingerprint..."
              className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl skeleton-shimmer" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto h-12 w-12 rounded-2xl surface-subtle flex items-center justify-center mb-3">
              <Laptop className="h-5 w-5 text-slate-400 dark:text-emerald-300/70" />
            </div>
            <div className="text-sm font-semibold text-slate-800 dark:text-emerald-50">
              {query ? "No matching devices found" : "No trusted devices recorded yet"}
            </div>
            <p className="text-xs text-slate-500 dark:text-emerald-100/60 mt-1 max-w-md mx-auto">
              {query
                ? "Try clearing your search filter to see all verified endpoints."
                : 'Verify a device with Email OTP and keep "Trust this device" enabled to see it listed here.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.08]">
            <AnimatePresence>
              {filtered.map((d) => {
                const isCurrent = d.device_fingerprint === currentFingerprint;
                const isRevoking = revokingNo === d.device_no;

                return (
                  <motion.div
                    key={d.device_no}
                    layout
                    initial={false}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                      isCurrent
                        ? "bg-gradient-to-r from-emerald-50/55 via-transparent to-indigo-50/30 dark:from-[#006A4E]/20 dark:via-transparent dark:to-emerald-500/[0.06]"
                        : "hover:bg-slate-50/70 dark:hover:bg-emerald-300/[0.035]"
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                          isCurrent
                            ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/30 text-emerald-600 dark:text-emerald-300"
                            : "surface-subtle text-slate-600 dark:text-emerald-200"
                        }`}
                      >
                        <DeviceIcon os={d.os} className="h-4 w-4" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                            {d.device_name}
                          </span>
                          {isCurrent && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                              This device
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-500 dark:text-emerald-100/65 mt-1.5 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-md surface-subtle px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-emerald-100/90">
                            <Globe className="h-3 w-3 text-slate-400 dark:text-emerald-300/70" />
                            {d.ip_address || "127.0.0.1"}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleCopyFingerprint(d)}
                            title="Copy full device fingerprint"
                            className="inline-flex items-center gap-1.5 rounded-md surface-subtle hover:border-indigo-300 dark:hover:border-emerald-400/40 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:text-emerald-200/80 transition"
                          >
                            <Fingerprint className="h-3 w-3 text-slate-400 dark:text-emerald-300/70" />
                            {d.device_fingerprint.slice(0, 14)}…
                            {copiedId === d.device_no ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3 opacity-60" />
                            )}
                          </button>

                          <span className="inline-flex items-center gap-1 text-[11.5px] tabular-nums">
                            <Clock className="h-3 w-3 text-slate-400 dark:text-emerald-300/70" />
                            Last active:{" "}
                            {d.last_login_at ? new Date(d.last_login_at).toLocaleString() : "—"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isRevoking}
                      onClick={() => handleRevoke(d)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-white dark:bg-emerald-300/[0.05] hover:border-rose-300 dark:hover:border-rose-400/45 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-emerald-100 transition self-start sm:self-center shrink-0"
                    >
                      {isRevoking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      {isRevoking ? "Revoking..." : "Revoke"}
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>

      <AnimatePresence>
        {confirmRevokeAll && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !revokingAll && setConfirmRevokeAll(false)}
            className="fixed inset-0 z-50 bg-slate-950/50 dark:bg-[#010906]/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: EASE_CURVE }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-2xl glass-elevated p-6 overflow-hidden"
            >
              <div className="top-sheen" />
              <div className="flex items-start gap-3.5">
                <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-400/30 flex items-center justify-center shrink-0">
                  <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-300" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-emerald-50">
                    Revoke all trusted devices?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-emerald-100/70 mt-1 leading-relaxed">
                    This will immediately sign out your current session and require Email OTP verification on every device next time you sign in.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={revokingAll}
                  onClick={() => setConfirmRevokeAll(false)}
                  className="rounded-xl border border-slate-200 dark:border-emerald-300/[0.15] bg-white dark:bg-emerald-300/[0.06] hover:bg-slate-50 dark:hover:bg-emerald-300/[0.12] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={revokingAll}
                  onClick={handleRevokeAll}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white shadow-sm transition"
                >
                  {revokingAll && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {revokingAll ? "Revoking..." : "Revoke All & Sign Out"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
