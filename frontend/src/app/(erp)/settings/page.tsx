"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  User,
} from "lucide-react";
import { apiRequest, getStoredUser } from "@/lib/api";
import { getInitials } from "@/lib/format";
import { ThemePreference, UiDensity, useTheme } from "@/providers/ThemeProvider";
import { useToast } from "@/providers/ToastProvider";
import type { DashboardSummary, UserProfile } from "@/types";

export default function SettingsPage() {
  const { preference, density, setTheme, setDensity } = useTheme();
  const { toast } = useToast();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [companyName, setCompanyName] = useState("NovaERP");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    const stored = getStoredUser<UserProfile>();
    if (stored) setProfile(stored);

    apiRequest<UserProfile>("/auth/me").then(setProfile).catch(() => {});
    apiRequest<DashboardSummary>("/dashboard/summary")
      .then((res) => {
        if (res.company_name) setCompanyName(res.company_name);
      })
      .catch(() => {});
  }, []);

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

  const initials = getInitials(profile?.full_name);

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
    <div className="space-y-6 max-w-5xl">
      <section className="surface-card rounded-2xl p-6 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald shrink-0 ring-1 ring-white/25">
              <Settings className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-emerald-50">
                Workspace Settings
              </h1>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1">
                Manage your enterprise identity, appearance mode, interface density, and navigation preferences.
              </p>
            </div>
          </div>

          <Link
            href="/security"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition self-start sm:self-center shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-300" />
            Security &amp; Devices
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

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

          <div className="mt-4 flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 flex items-center justify-center text-white font-bold text-sm shadow-sm shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-emerald-50 truncate">
                  {profile?.full_name || "Administrator"}
                </span>
                <span className="rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-200">
                  {profile?.role || "admin"}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-emerald-100/65 truncate mt-0.5">
                {profile?.email || "—"}
              </div>
            </div>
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
              { label: "Commerce Suite", value: "Inventory · Sales · Payments · E-Commerce" },
              { label: "Database Engine", value: "PostgreSQL · Audit Enforced" },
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
    </div>
  );
}
