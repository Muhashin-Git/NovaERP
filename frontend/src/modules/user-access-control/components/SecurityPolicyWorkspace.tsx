"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { INPUT_CLASS, LABEL_CLASS, ToggleSwitch } from "@/modules/shared/setup";
import { useAccess, useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { MfaAdoptionItem, MyMfaConfig } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

export function SecurityPolicyWorkspace() {
  const { toast } = useToast();
  const { refreshAccess } = useAccess();
  const { canEdit } = useScreenActions("uac.security-policy");

  const [tab, setTab] = useState<"auth" | "password" | "mfa">("auth");
  const [authCfg, setAuthCfg] = useState<Record<string, unknown>>({});
  const [pwdCfg, setPwdCfg] = useState<Record<string, unknown>>({});
  const [mfaCfg, setMfaCfg] = useState<Record<string, unknown>>({});
  const [myMfa, setMyMfa] = useState<MyMfaConfig | null>(null);
  const [adoption, setAdoption] = useState<MfaAdoptionItem[]>([]);

  const [totpEnroll, setTotpEnroll] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [authRes, pwdRes, mfaPolRes, meMfa, adRes] = await Promise.all([
        uacApi.getTypedPolicy("AUTH_POLICY"),
        uacApi.getTypedPolicy("PASSWORD_POLICY"),
        uacApi.getTypedPolicy("MFA_POLICY"),
        uacApi.getMyMfa(),
        uacApi.listMfaAdoption(),
      ]);
      setAuthCfg(authRes.config_json || {});
      setPwdCfg(pwdRes.config_json || {});
      setMfaCfg(mfaPolRes.config_json || {});
      setMyMfa(meMfa);
      setAdoption(adRes.items);
    } catch (err) {
      toast({ title: "Failed to load security policy", description: String(err), variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveCurrentPolicy = async () => {
    setSaving(true);
    try {
      if (tab === "auth") {
        const res = await uacApi.saveTypedPolicy("AUTH_POLICY", authCfg, true);
        setAuthCfg(res.config_json || {});
      } else if (tab === "password") {
        const res = await uacApi.saveTypedPolicy("PASSWORD_POLICY", pwdCfg, true);
        setPwdCfg(res.config_json || {});
      } else {
        const res = await uacApi.saveTypedPolicy("MFA_POLICY", mfaCfg, true);
        setMfaCfg(res.config_json || {});
      }
      await refreshAccess();
      toast({ title: "Security policy saved", description: "Updated controls take effect immediately.", variant: "success" });
    } catch (err) {
      toast({ title: "Save failed", description: err instanceof Error ? err.message : "Error", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleStartTotp = async () => {
    try {
      const res = await uacApi.startTotpSetup();
      setTotpEnroll({ secret: res.secret, otpauth_uri: res.otpauth_uri });
      setTotpCode("");
      setRecoveryCodes([]);
    } catch (err) {
      toast({ title: "Setup failed", description: String(err), variant: "error" });
    }
  };

  const handleVerifyTotp = async () => {
    try {
      const res = await uacApi.verifyTotpSetup(totpCode.trim());
      setRecoveryCodes(res.recovery_codes);
      setTotpEnroll(null);
      toast({
        title: "Authenticator App (TOTP) activated",
        description: "Store your one-time recovery codes in a safe place.",
        variant: "success",
      });
      await load();
    } catch (err) {
      toast({ title: "Verification failed", description: err instanceof Error ? err.message : "Invalid code", variant: "error" });
    }
  };

  const handleDisableTotp = async () => {
    try {
      await uacApi.disableTotp();
      toast({ title: "TOTP Authenticator disabled", variant: "info" });
      await load();
    } catch (err) {
      toast({ title: "Disable failed", description: String(err), variant: "error" });
    }
  };

  const totpCount = adoption.filter((a) => a.totp_enabled).length;

  return (
    <UacShell
      category="setup"
      slug="security-policy"
      onRefresh={() => void load()}
      refreshing={loading}
      tabs={[
        { id: "auth", label: "Auth & Session Policy" },
        { id: "password", label: "Password & Lockout" },
        { id: "mfa", label: "MFA & TOTP", badge: `${totpCount}/${adoption.length}` },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "auth" | "password" | "mfa")}
      kpis={[
        {
          label: "Session Bounds",
          value: `${Number(authCfg.idle_timeout_minutes ?? 30)}m idle · ${Number(authCfg.absolute_session_hours ?? 24)}h max`,
          sub: `Max ${Number(authCfg.max_concurrent_sessions ?? 5)} concurrent sessions`,
          tone: "indigo",
        },
        {
          label: "Password & Lockout",
          value: `${Number(pwdCfg.min_password_length ?? 12)}+ chars · Argon2id`,
          sub: `${Number(pwdCfg.max_failed_attempts ?? 5)} fails → ${Number(pwdCfg.lockout_minutes ?? 15)}m lock`,
          tone: "amber",
        },
        {
          label: "MFA Enforcement",
          value: String(mfaCfg.mfa_mode ?? "NEW_DEVICE").replace("_", " "),
          sub: `${totpCount} of ${adoption.length} users on TOTP App`,
          tone: "emerald",
        },
      ]}
      actions={
        canEdit && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveCurrentPolicy()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-4 py-2 text-xs font-semibold text-white"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Policy
          </button>
        )
      }
    >
      {tab === "auth" && (
        <section className="surface-card rounded-2xl p-5 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09]">
            <span className="h-8 w-8 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/30 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-emerald-50">
                Authentication &amp; Session Governance
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                Enforced live on JWT issuance, token rotation, idle timeout guards &amp; concurrent session eviction.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Idle Session Timeout (minutes)</label>
              <input
                type="number"
                min={5}
                max={720}
                className={INPUT_CLASS}
                value={Number(authCfg.idle_timeout_minutes ?? 30)}
                onChange={(e) => setAuthCfg((p) => ({ ...p, idle_timeout_minutes: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Absolute Session Lifetime (hours)</label>
              <input
                type="number"
                min={1}
                max={168}
                className={INPUT_CLASS}
                value={Number(authCfg.absolute_session_hours ?? 24)}
                onChange={(e) => setAuthCfg((p) => ({ ...p, absolute_session_hours: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Max Concurrent Sessions</label>
              <input
                type="number"
                min={1}
                max={20}
                className={INPUT_CLASS}
                value={Number(authCfg.max_concurrent_sessions ?? 5)}
                onChange={(e) => setAuthCfg((p) => ({ ...p, max_concurrent_sessions: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Trusted Device TTL (days)</label>
              <input
                type="number"
                min={1}
                max={365}
                className={INPUT_CLASS}
                value={Number(authCfg.device_trust_days ?? 30)}
                onChange={(e) => setAuthCfg((p) => ({ ...p, device_trust_days: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Access Token TTL (minutes)</label>
              <input
                type="number"
                min={5}
                max={120}
                className={INPUT_CLASS}
                value={Number(authCfg.access_token_minutes ?? 60)}
                onChange={(e) => setAuthCfg((p) => ({ ...p, access_token_minutes: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Refresh Token TTL (days)</label>
              <input
                type="number"
                min={1}
                max={30}
                className={INPUT_CLASS}
                value={Number(authCfg.refresh_token_days ?? 7)}
                onChange={(e) => setAuthCfg((p) => ({ ...p, refresh_token_days: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/75 dark:border-emerald-300/[0.09]">
            <div className="rounded-xl surface-subtle px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-semibold">Allow Username Sign-In</span>
              <ToggleSwitch
                checked={Boolean(authCfg.allow_username_login ?? true)}
                onChange={(v) => setAuthCfg((p) => ({ ...p, allow_username_login: v }))}
                label=""
              />
            </div>
            <div className="rounded-xl surface-subtle px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-semibold">Allow Email Sign-In</span>
              <ToggleSwitch
                checked={Boolean(authCfg.allow_email_login ?? true)}
                onChange={(v) => setAuthCfg((p) => ({ ...p, allow_email_login: v }))}
                label=""
              />
            </div>
          </div>
        </section>
      )}

      {tab === "password" && (
        <section className="surface-card rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09]">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-400/30 flex items-center justify-center text-amber-600 dark:text-amber-300">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-emerald-50">
                  Password Complexity, History &amp; Lockout Rules
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                  Argon2id hashing enforced automatically on every registration, reset &amp; sign-in upgrade.
                </p>
              </div>
            </div>
            <ToneBadge value="ARGON2ID ACTIVE" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Minimum Length (8–128)</label>
              <input
                type="number"
                min={8}
                max={128}
                className={INPUT_CLASS}
                value={Number(pwdCfg.min_password_length ?? 12)}
                onChange={(e) => setPwdCfg((p) => ({ ...p, min_password_length: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Password Reuse History (count)</label>
              <input
                type="number"
                min={0}
                max={24}
                className={INPUT_CLASS}
                value={Number(pwdCfg.password_history_count ?? 5)}
                onChange={(e) => setPwdCfg((p) => ({ ...p, password_history_count: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Password Expiry (days, 0 = never)</label>
              <input
                type="number"
                min={0}
                max={730}
                className={INPUT_CLASS}
                value={Number(pwdCfg.password_expiry_days ?? 90)}
                onChange={(e) => setPwdCfg((p) => ({ ...p, password_expiry_days: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Max Failed Logins Before Lockout</label>
              <input
                type="number"
                min={3}
                max={20}
                className={INPUT_CLASS}
                value={Number(pwdCfg.max_failed_attempts ?? 5)}
                onChange={(e) => setPwdCfg((p) => ({ ...p, max_failed_attempts: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Lockout Duration (minutes)</label>
              <input
                type="number"
                min={1}
                max={1440}
                className={INPUT_CLASS}
                value={Number(pwdCfg.lockout_minutes ?? 15)}
                onChange={(e) => setPwdCfg((p) => ({ ...p, lockout_minutes: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-slate-200/75 dark:border-emerald-300/[0.09]">
            {[
              { key: "require_uppercase", label: "Require Uppercase (A–Z)" },
              { key: "require_lowercase", label: "Require Lowercase (a–z)" },
              { key: "require_digit", label: "Require Number (0–9)" },
              { key: "require_symbol", label: "Require Special Symbol" },
              { key: "force_first_login_change", label: "Force Change on First Login" },
            ].map((rule) => (
              <div key={rule.key} className="rounded-xl surface-subtle px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-semibold">{rule.label}</span>
                <ToggleSwitch
                  checked={Boolean(pwdCfg[rule.key] ?? true)}
                  onChange={(v) => setPwdCfg((p) => ({ ...p, [rule.key]: v }))}
                  label=""
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "mfa" && (
        <div className="space-y-3.5">
          {/* Tenant MFA Enforcement Policy */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-emerald-50">
                  Tenant MFA Policy
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                  Controls when multi-factor verification challenges trigger during login.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>MFA Challenge Mode</label>
                <select
                  className={INPUT_CLASS}
                  value={String(mfaCfg.mfa_mode ?? "NEW_DEVICE")}
                  onChange={(e) => setMfaCfg((p) => ({ ...p, mfa_mode: e.target.value }))}
                >
                  <option value="NEW_DEVICE">NEW_DEVICE (Verify on unrecognized endpoints)</option>
                  <option value="ALWAYS">ALWAYS (Require MFA on every sign-in)</option>
                </select>
              </div>
              <div className="rounded-xl surface-subtle px-4 py-3 flex items-center justify-between self-end">
                <span className="text-xs font-semibold">Require MFA for Privileged Roles</span>
                <ToggleSwitch
                  checked={Boolean(mfaCfg.require_mfa_for_privileged_roles ?? true)}
                  onChange={(v) => setMfaCfg((p) => ({ ...p, require_mfa_for_privileged_roles: v }))}
                  label=""
                />
              </div>
            </div>
          </section>

          {/* My Account MFA Enrollment */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-emerald-50 flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-indigo-500 dark:text-emerald-300" />
                  My Multi-Factor Authentication
                </h2>
                <p className="text-[11.5px] text-slate-500 dark:text-emerald-200/60 mt-0.5">
                  Enroll an RFC 6238 Authenticator App (TOTP) or rely on Email OTP with one-time recovery codes.
                </p>
              </div>
              {myMfa && <ToneBadge value={myMfa.totp_enabled ? "TOTP_ACTIVE" : "EMAIL_OTP"} />}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="rounded-xl surface-subtle p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                    Authenticator App (TOTP)
                  </span>
                  <ToneBadge value={myMfa?.totp_enabled ? "ACTIVE" : "INACTIVE"} />
                </div>
                <p className="text-[11px] text-slate-500">
                  Compatible with Google Authenticator, Microsoft Authenticator, Authy &amp; 1Password.
                </p>
                {myMfa?.totp_enabled ? (
                  <button
                    type="button"
                    onClick={() => void handleDisableTotp()}
                    className="w-full rounded-lg border border-rose-200 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/10 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200"
                  >
                    Disable TOTP
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStartTotp()}
                    className="w-full rounded-lg bg-indigo-600 dark:bg-emerald-600 py-1.5 text-xs font-semibold text-white"
                  >
                    Setup Authenticator App
                  </button>
                )}
              </div>

              <div className="rounded-xl surface-subtle p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    Email OTP &amp; Recovery Codes
                  </span>
                  <ToneBadge value={myMfa?.email_otp_enabled ? "ACTIVE" : "INACTIVE"} />
                </div>
                <p className="text-[11px] text-slate-500">
                  Delivers 6-digit single-use codes when signing in from unrecognized devices.
                </p>
                <div className="text-[11px] text-slate-500">
                  Backup recovery codes remaining:{" "}
                  <span className="font-mono font-bold text-slate-800 dark:text-emerald-100">
                    {myMfa?.recovery_codes_remaining ?? 0}
                  </span>
                </div>
              </div>
            </div>

            {totpEnroll && (
              <div className="rounded-xl border border-indigo-200 dark:border-emerald-400/30 bg-indigo-50/50 dark:bg-emerald-500/10 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">
                  Step 1: Add this secret key to your Authenticator App
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded-lg bg-white dark:bg-[#081b16] border border-slate-200 dark:border-emerald-300/20 px-3 py-1.5 font-mono text-xs font-bold tracking-widest">
                    {totpEnroll.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(totpEnroll.secret);
                      toast({ title: "TOTP secret copied", variant: "info" });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#081b16] px-2.5 py-1.5 text-[11px] font-semibold"
                  >
                    <Copy className="h-3 w-3" /> Copy Secret
                  </button>
                </div>
                <div className="text-[10.5px] font-mono text-slate-500 break-all">{totpEnroll.otpauth_uri}</div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                    className="w-44 rounded-xl border border-slate-300 dark:border-emerald-300/25 bg-white dark:bg-[#081b16] px-3 py-1.5 font-mono text-sm font-bold tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={totpCode.length !== 6}
                    onClick={() => void handleVerifyTotp()}
                    className="rounded-xl bg-emerald-600 disabled:opacity-50 px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    Verify &amp; Activate TOTP
                  </button>
                </div>
              </div>
            )}

            {recoveryCodes.length > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-400/30 bg-amber-50/70 dark:bg-amber-500/10 p-4 space-y-2">
                <div className="text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  Save these one-time recovery codes now (shown once):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs font-bold">
                  {recoveryCodes.map((c) => (
                    <div key={c} className="rounded-lg bg-white dark:bg-[#081b16] px-2.5 py-1.5 text-center border">
                      {c}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Organization MFA Adoption Table */}
          <section className="surface-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-xs font-semibold">
              Organization MFA Adoption Register ({adoption.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/75 dark:border-emerald-300/[0.09] text-left text-[10.5px] uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">User</th>
                    <th className="px-4 py-2.5">Email OTP</th>
                    <th className="px-4 py-2.5">TOTP App</th>
                    <th className="px-4 py-2.5">Preferred</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.06]">
                  {adoption.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-emerald-50">{row.full_name}</div>
                        <div className="text-[11px] text-slate-400">{row.email}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <ToneBadge value={row.email_otp_enabled ? "ACTIVE" : "INACTIVE"} />
                      </td>
                      <td className="px-4 py-2.5">
                        <ToneBadge value={row.totp_enabled ? "ACTIVE" : "INACTIVE"} />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{row.preferred_method}</td>
                      <td className="px-4 py-2.5">
                        <ToneBadge value={row.mfa_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </UacShell>
  );
}
