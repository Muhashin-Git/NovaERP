"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Building2,
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  Fingerprint,
  Globe,
  Keyboard,
  Laptop,
  Loader2,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
  User,
  Wifi,
  WifiOff,
} from "lucide-react";
import { DeviceIcon } from "@/components/ui/DeviceIcon";
import { ConfirmDialog } from "@/components/ui/ModalDialog";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { apiRequest, clearAuthSession, getStoredUser, updateStoredUser } from "@/lib/api";
import { getDeviceMetadata } from "@/lib/device";
import { exportCsvFile } from "@/lib/format";
import { uacApi } from "@/modules/user-access-control/api";
import { useAccess } from "@/providers/AccessProvider";
import { usePwa } from "@/providers/PwaProvider";
import { ThemePreference, UiDensity, useTheme } from "@/providers/ThemeProvider";
import { useToast } from "@/providers/ToastProvider";
import type { DashboardSummary, SecurityEvent, TrustedDevice, UserProfile } from "@/types";

export default function SettingsPage() {
  const router = useRouter();
  const { preference, density, setTheme, setDensity } = useTheme();
  const { primaryRoleLabel, canAccessModule } = useAccess();
  const {
    isOnline,
    isInstalled,
    canInstall,
    updateAvailable,
    swActive,
    promptInstall,
    applyUpdate,
    checkForUpdate,
  } = usePwa();
  const { toast } = useToast();
  const [checkingPwaUpdate, setCheckingPwaUpdate] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [companyName, setCompanyName] = useState("NovaERP");
  const [devices, setDevices] = useState<TrustedDevice[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [currentFingerprint, setCurrentFingerprint] = useState("");
  const [loadingSecurity, setLoadingSecurity] = useState(true);
  const [revokingNo, setRevokingNo] = useState<number | null>(null);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadPersonalSecurity = useCallback(async (isManual = false) => {
    try {
      const [devList, dash] = await Promise.all([
        apiRequest<TrustedDevice[]>("/auth/devices"),
        apiRequest<DashboardSummary>("/dashboard/summary"),
      ]);
      setDevices(devList);
      setEvents(dash.recent_security_events || []);
      if (dash.company_name) setCompanyName(dash.company_name);
      if (isManual) toast({ title: "Security devices & activity refreshed", variant: "info" });
    } catch {
      // Non-fatal
    } finally {
      setLoadingSecurity(false);
    }
  }, [toast]);

  useEffect(() => {
    const stored = getStoredUser<UserProfile>();
    if (stored) setProfile(stored);
    setCurrentFingerprint(getDeviceMetadata().device_fingerprint);

    apiRequest<UserProfile>("/auth/me").then(setProfile).catch(() => {});
    void loadPersonalSecurity(false);
  }, [loadPersonalSecurity]);

  const copyValue = (label: string, value: string) => {
    navigator.clipboard
      ?.writeText(value)
      .then(() => {
        setCopiedField(label);
        toast({ title: `${label} copied`, description: value, variant: "info" });
        setTimeout(() => setCopiedField(null), 1600);
      })
      .catch(() => {});
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid image", description: "Choose PNG, JPG, WEBP, or GIF.", variant: "error" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Image too large", description: "Maximum size is 5 MB.", variant: "error" });
      return;
    }
    setUploadingPhoto(true);
    try {
      const res = await uacApi.uploadMyAvatar(file);
      const nextAvatar = typeof res.data?.avatar_url === "string" ? res.data.avatar_url : null;
      setProfile((prev) => (prev ? { ...prev, avatar_url: nextAvatar } : prev));
      updateStoredUser({ avatar_url: nextAvatar });
      toast({ title: "Profile image updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRevokeDevice = async (device: TrustedDevice) => {
    setRevokingNo(device.device_no);
    try {
      await apiRequest(`/auth/devices/${device.device_no}`, { method: "DELETE" });
      toast({
        title: "Device trust revoked",
        description: `${device.device_name} will require OTP verification on next sign-in.`,
        variant: "success",
      });
      await loadPersonalSecurity(false);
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

  const handleExportActivity = () => {
    exportCsvFile(
      `novaerp-signin-activity-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Event ID", "Purpose", "Device", "IP Address", "Status", "Timestamp"],
      events.map((e) => [e.otp_no, e.purpose, e.device_name, e.ip_address, e.status, e.created_at || ""])
    );
    toast({ title: "Sign-in activity exported", variant: "success" });
  };

  const themeOptions: Array<{
    id: ThemePreference;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "light", label: "Porcelain Light", desc: "Crisp high-clarity daylight surfaces", icon: Sun },
    { id: "dark", label: "Obsidian Emerald", desc: "Low-glare precision dark theme", icon: Moon },
    { id: "system", label: "Match System", desc: "Sync automatically with OS setting", icon: Monitor },
  ];

  const densityOptions: Array<{ id: UiDensity; label: string; desc: string }> = [
    { id: "comfortable", label: "Comfortable", desc: "Balanced breathing room for executive views" },
    { id: "compact", label: "Compact", desc: "Higher data density for power operators" },
  ];

  return (
    <div className="space-y-5 w-full">
      <section className="surface-card rounded-2xl p-6 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald shrink-0 ring-1 ring-white/25">
              <Settings className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-emerald-50">
                Workspace Settings &amp; Personal Security
              </h1>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1">
                Manage your identity, trusted devices, personal sign-in history, lighting theme, and workspace density.
              </p>
            </div>
          </div>

          {canAccessModule("user-access-control") && (
            <Link
              href="/user-access-control"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition self-start sm:self-center shrink-0"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-300" />
              Enterprise IAM Console
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </section>

      {/* Account Identity & Organization */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09]">
            <span className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
              <User className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                Account Identity
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                Verified directory profile
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <UserAvatar src={profile?.avatar_url} name={profile?.full_name} size="lg" shape="rounded" className="shadow-sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-emerald-50 truncate">
                    {profile?.full_name || "Administrator"}
                  </span>
                  <span className="rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-200">
                    {primaryRoleLabel}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-emerald-100/65 truncate mt-0.5">
                  {profile?.email || "—"}
                </div>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-emerald-400/35 bg-indigo-50/75 dark:bg-emerald-500/15 hover:bg-indigo-100 dark:hover:bg-emerald-500/25 px-3 py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-emerald-200 shrink-0 transition disabled:opacity-50"
            >
              {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              {uploadingPhoto ? "Uploading..." : "Change Photo"}
            </button>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 dark:divide-emerald-300/[0.08] text-xs">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <dt className="text-slate-500 dark:text-emerald-200/60">User ID</dt>
              <dd className="flex items-center gap-1.5 font-mono font-semibold text-slate-800 dark:text-emerald-50">
                #{profile?.user_no ?? 1}
                <button
                  type="button"
                  onClick={() => copyValue("User ID", String(profile?.user_no ?? 1))}
                  className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 transition"
                  aria-label="Copy User ID"
                >
                  {copiedField === "User ID" ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                </button>
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <dt className="text-slate-500 dark:text-emerald-200/60">Work Email</dt>
              <dd className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-emerald-50 truncate">
                <span className="truncate">{profile?.email || "—"}</span>
                {profile?.email && (
                  <button
                    type="button"
                    onClick={() => copyValue("Email", profile.email)}
                    className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 transition shrink-0"
                    aria-label="Copy Email"
                  >
                    {copiedField === "Email" ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  </button>
                )}
              </dd>
            </div>
          </dl>
        </section>

        <section className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09]">
            <span className="h-8 w-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 flex items-center justify-center text-emerald-600 dark:text-emerald-300">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                Organization &amp; Tenant
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                Active multi-company workspace
              </p>
            </div>
          </div>

          <dl className="mt-3 divide-y divide-slate-100 dark:divide-emerald-300/[0.08] text-xs">
            {[
              { label: "Company Name", value: companyName },
              { label: "Tenant Number", value: `#${profile?.company_no ?? 1}`, mono: true },
              { label: "Enterprise Suite", value: "ERP · POS · AI Copilot · IAM" },
              { label: "Database Engine", value: "PostgreSQL · SHA-256 Audit" },
            ].map((row) => (
              <div key={row.label} className="py-3 flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-emerald-200/60">{row.label}</dt>
                <dd className={`font-semibold text-slate-900 dark:text-emerald-50 text-right ${row.mono ? "font-mono" : ""}`}>
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* Personal Trusted Devices & Sign-In Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 flex items-center justify-center text-emerald-600 dark:text-emerald-300">
                <Laptop className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  My Trusted Devices ({devices.length})
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                  Verified endpoints that bypass Email OTP on sign-in
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadPersonalSecurity(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-white dark:bg-emerald-300/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-emerald-100 hover:border-indigo-300 transition"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
              {devices.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmRevokeAll(true)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-400/35 bg-rose-50 dark:bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 transition"
                >
                  <ShieldAlert className="h-3 w-3" />
                  Revoke All
                </button>
              )}
            </div>
          </div>

          {loadingSecurity ? (
            <div className="p-5 space-y-2.5">
              {[1, 2].map((i) => (
                <div key={i} className="h-14 rounded-xl skeleton-shimmer" />
              ))}
            </div>
          ) : devices.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 dark:text-emerald-200/55">
              No trusted devices recorded for your account yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.08]">
              {devices.map((d) => {
                const isCurrent = d.device_fingerprint === currentFingerprint;
                const isRevoking = revokingNo === d.device_no;
                return (
                  <div
                    key={d.device_no}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03]"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="h-9 w-9 rounded-xl surface-subtle flex items-center justify-center text-slate-600 dark:text-emerald-200 shrink-0">
                        <DeviceIcon os={d.os} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                            {d.device_name}
                          </span>
                          {isCurrent && (
                            <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              This device
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 dark:text-emerald-200/55 mt-1">
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Globe className="h-3 w-3" />
                            {d.ip_address || "127.0.0.1"}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyValue("Fingerprint", d.device_fingerprint)}
                            className="inline-flex items-center gap-1 font-mono hover:text-indigo-600 dark:hover:text-emerald-300"
                          >
                            <Fingerprint className="h-3 w-3" />
                            {d.device_fingerprint.slice(0, 12)}…
                          </button>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {d.last_login_at ? new Date(d.last_login_at).toLocaleDateString() : "—"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isRevoking}
                      onClick={() => void handleRevokeDevice(d)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-emerald-300/[0.14] px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-emerald-100 hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-300 transition shrink-0"
                    >
                      {isRevoking ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                      Revoke
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-sky-50 dark:bg-teal-500/15 border border-sky-200/75 dark:border-teal-400/25 flex items-center justify-center text-sky-600 dark:text-teal-300">
                <Activity className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  Recent Sign-In Challenges
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                  Personal OTP &amp; MFA verification history
                </p>
              </div>
            </div>
            {events.length > 0 && (
              <button
                type="button"
                onClick={handleExportActivity}
                className="inline-flex items-center gap-1 rounded-lg surface-subtle px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-emerald-100 hover:text-indigo-600 transition"
              >
                <Download className="h-3 w-3" />
                CSV
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
            {events.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 dark:text-emerald-200/55">
                No recent OTP challenges recorded.
              </div>
            ) : (
              events.map((ev) => (
                <div key={ev.otp_no} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                      {ev.device_name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 dark:text-emerald-200/55">
                      {ev.purpose} · {ev.ip_address}
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                      ev.status === "VERIFIED"
                        ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/25 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {ev.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Appearance & Display */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09]">
          <span className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
            <Palette className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
              Appearance &amp; Display
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
              Personalize workspace lighting and information density
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-3">
            Color Mode
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {themeOptions.map((opt) => {
              const active = preference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTheme(opt.id);
                    toast({ title: `Theme set to ${opt.label}`, variant: "info" });
                  }}
                  className={`text-left rounded-2xl p-4 border transition-all ${
                    active
                      ? "bg-indigo-50/75 dark:bg-emerald-500/15 border-indigo-400 dark:border-emerald-400/50 ring-2 ring-indigo-500/15 dark:ring-emerald-400/20"
                      : "surface-subtle hover:border-slate-300 dark:hover:border-emerald-300/25"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`h-8 w-8 rounded-xl border flex items-center justify-center ${
                        active
                          ? "bg-white dark:bg-emerald-500/20 border-indigo-200 dark:border-emerald-400/35 text-indigo-600 dark:text-emerald-300"
                          : "bg-white/80 dark:bg-emerald-300/[0.06] border-slate-200/75 dark:border-emerald-300/[0.10] text-slate-500 dark:text-emerald-200/65"
                      }`}
                    >
                      <opt.icon className="h-4 w-4" />
                    </span>
                    {active && (
                      <span className="h-5 w-5 rounded-full bg-indigo-600 dark:bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">{opt.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200/60 dark:border-emerald-300/[0.08]">
          <div className="flex items-center gap-2 mb-3">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/70" />
            <label className="text-xs font-semibold text-slate-700 dark:text-emerald-100">
              Interface Density
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {densityOptions.map((opt) => {
              const active = density === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDensity(opt.id);
                    toast({ title: `Interface density: ${opt.label}`, variant: "info" });
                  }}
                  className={`text-left rounded-2xl p-4 border flex items-center justify-between gap-3 transition-all ${
                    active
                      ? "bg-indigo-50/75 dark:bg-emerald-500/15 border-indigo-400 dark:border-emerald-400/50"
                      : "surface-subtle hover:border-slate-300 dark:hover:border-emerald-300/25"
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">{opt.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5">{opt.desc}</div>
                  </div>
                  {active && (
                    <span className="h-5 w-5 rounded-full bg-indigo-600 dark:bg-emerald-500 text-white flex items-center justify-center shrink-0">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Progressive Web App & Offline Mode */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300 shrink-0">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  App &amp; Offline Mode (PWA)
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    isInstalled
                      ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300"
                      : "bg-slate-100 dark:bg-emerald-300/[0.08] border-slate-200/80 dark:border-emerald-300/15 text-slate-600 dark:text-emerald-200/70"
                  }`}
                >
                  {isInstalled ? "Installed App" : "Browser Mode"}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    isOnline
                      ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/30 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {isOnline ? <Wifi className="h-2.5 w-2.5" /> : <WifiOff className="h-2.5 w-2.5" />}
                  {isOnline ? "Online" : "Offline"}
                </span>
              </div>
              <p className="text-[11.5px] text-slate-500 dark:text-emerald-100/60 mt-1">
                Install NovaERP on your desktop or mobile device for a dedicated full-screen
                window, instant launch shortcuts, and offline-first POS caching.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {updateAvailable && (
              <button
                type="button"
                onClick={applyUpdate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald hover:brightness-105 transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reload to Update
              </button>
            )}

            {canInstall && (
              <button
                type="button"
                onClick={async () => {
                  const outcome = await promptInstall();
                  if (outcome === "accepted") {
                    toast({
                      title: "NovaERP installed",
                      description: "Open NovaERP directly from your desktop or home screen.",
                      variant: "success",
                    });
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald hover:brightness-105 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            )}

            {swActive && (
              <button
                type="button"
                disabled={checkingPwaUpdate}
                onClick={async () => {
                  setCheckingPwaUpdate(true);
                  const found = await checkForUpdate();
                  setCheckingPwaUpdate(false);
                  toast({
                    title: found ? "Update ready" : "You're up to date",
                    description: found
                      ? "Click Reload to Update to activate the latest version."
                      : "NovaERP offline shell is running the latest release.",
                    variant: found ? "success" : "info",
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.15] bg-white/90 dark:bg-emerald-300/[0.06] hover:bg-slate-50 dark:hover:bg-emerald-300/[0.12] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 disabled:opacity-50 transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checkingPwaUpdate ? "animate-spin" : ""}`} />
                Check Updates
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="surface-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl surface-subtle flex items-center justify-center text-indigo-600 dark:text-emerald-300 shrink-0">
            <Keyboard className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">
              Power-User Keyboard Controls
            </div>
            <div className="text-[11.5px] text-slate-500 dark:text-emerald-100/60">
              Press <kbd className="kbd-chip mx-0.5">Ctrl+K</kbd> for Command Palette,{" "}
              <kbd className="kbd-chip mx-0.5">Ctrl+B</kbd> to toggle sidebar, or{" "}
              <kbd className="kbd-chip mx-0.5">?</kbd> anytime for all hotkeys.
            </div>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmRevokeAll}
        title="Revoke all trusted devices?"
        icon={ShieldAlert}
        description="This will immediately sign out your current session and require MFA verification on every device next time you sign in."
        confirmLabel={revokingAll ? "Revoking..." : "Revoke All & Sign Out"}
        isLoading={revokingAll}
        onCancel={() => setConfirmRevokeAll(false)}
        onConfirm={handleRevokeAll}
      />
    </div>
  );
}
