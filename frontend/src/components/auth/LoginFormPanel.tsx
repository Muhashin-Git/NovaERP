"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { apiRequest, setAuthSession, warmUpBackend } from "@/lib/api";
import { DeviceMetadata, getDeviceMetadata } from "@/lib/device";
import { formatCountdown, isValidEmail } from "@/lib/format";
import { SHOWCASE_PILLARS } from "@/config/showcase";
import { APPLE_TAB_CONTENT_VARIANTS } from "@/config/motion";
import { useTheme } from "@/providers/ThemeProvider";
import { useToast } from "@/providers/ToastProvider";
import { DeviceIcon } from "@/components/ui/DeviceIcon";
import ThemeToggle from "@/components/ui/ThemeToggle";
import type { AuthResponse, ShowcasePillarKey } from "@/types";

interface LoginFormPanelProps {
  activeModuleId: ShowcasePillarKey;
  onSelectModule: (id: ShowcasePillarKey) => void;
}

export default function LoginFormPanel({
  activeModuleId,
  onSelectModule,
}: LoginFormPanelProps) {
  const router = useRouter();
  const { theme } = useTheme();
  const { toast } = useToast();
  const isDark = theme === "dark";

  const [mode, setMode] = useState<"login" | "otp">("login");
  const [device, setDevice] = useState<DeviceMetadata | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(true);
  const [shakeError, setShakeError] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [mfaMethods, setMfaMethods] = useState<string[]>(["EMAIL_OTP"]);
  const [mfaMethod, setMfaMethod] = useState<"EMAIL_OTP" | "TOTP" | "RECOVERY_CODE">("EMAIL_OTP");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [trustDevice, setTrustDevice] = useState(true);
  const [totalExpiry, setTotalExpiry] = useState(300);
  const [countdown, setCountdown] = useState(300);
  const [resendCooldown, setResendCooldown] = useState(30);

  const [loading, setLoading] = useState(false);
  const [verifyingSuccess, setVerifyingSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    setDevice(getDeviceMetadata());
    const savedEmail = localStorage.getItem("novaerp_last_email");
    if (savedEmail) setEmail(savedEmail);
    warmUpBackend();
  }, []);

  useEffect(() => {
    if (mode !== "otp") return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [mode]);

  const triggerShake = useCallback(() => {
    setShakeError(true);
    setTimeout(() => setShakeError(false), 420);
  }, []);

  const handlePasswordKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const handleCopyFingerprint = () => {
    if (!device?.device_fingerprint) return;
    navigator.clipboard
      ?.writeText(device.device_fingerprint)
      .then(() => {
        toast({
          title: "Device signature copied",
          description: `${device.device_name} (${device.device_fingerprint.slice(0, 18)}…)`,
          variant: "info",
        });
      })
      .catch(() => {});
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (rememberEmail) {
        localStorage.setItem("novaerp_last_email", email.trim());
      } else {
        localStorage.removeItem("novaerp_last_email");
      }

      const currentDevice = device || getDeviceMetadata();
      const res = await apiRequest<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          password,
          device: currentDevice,
        }),
      });

      if (res.status === "AUTHENTICATED" && res.access_token && res.user) {
        setVerifyingSuccess(true);
        setAuthSession(res.access_token, res.user, res.refresh_token);
        if (res.must_change_password || res.password_expired) {
          toast({
            title: res.password_expired ? "Password expired" : "Password change required",
            description: "Please update your password in Workspace Settings.",
            variant: "info",
          });
          router.push("/settings");
          return;
        }
        toast({
          title: "Trusted device recognized",
          description: "Welcome back to NovaERP Commerce OS.",
          variant: "success",
        });
        router.push("/dashboard");
        return;
      }

      if (res.status === "OTP_REQUIRED" && res.session_token) {
        const exp = res.expires_in_seconds || 300;
        const methods = res.mfa_methods && res.mfa_methods.length > 0 ? res.mfa_methods : ["EMAIL_OTP"];
        const pref = (res.preferred_method || methods[0] || "EMAIL_OTP") as "EMAIL_OTP" | "TOTP" | "RECOVERY_CODE";
        setSessionToken(res.session_token);
        setMaskedEmail(res.masked_email || email.trim());
        setMfaMethods(methods);
        setMfaMethod(pref);
        setRecoveryCode("");
        setTotalExpiry(exp);
        setCountdown(exp);
        setResendCooldown(30);
        setOtpDigits(["", "", "", "", "", ""]);
        setMode("otp");
        toast({
          title: pref === "TOTP" ? "Authenticator code required" : "Verification code sent",
          description:
            pref === "TOTP"
              ? "Enter the 6-digit code from your authenticator app."
              : `Check ${res.masked_email || email.trim()} for your 6-digit OTP.`,
          variant: "info",
        });
        setTimeout(() => otpInputRefs.current[0]?.focus(), 160);
        return;
      }

      throw new Error("Unexpected authentication response from server.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = mfaMethod === "RECOVERY_CODE" ? recoveryCode.trim() : otpDigits.join("");
    if (mfaMethod !== "RECOVERY_CODE" && code.length !== 6) {
      setError("Please enter all 6 digits of your verification code.");
      triggerShake();
      return;
    }
    if (mfaMethod === "RECOVERY_CODE" && code.length < 6) {
      setError("Please enter a valid recovery code.");
      triggerShake();
      return;
    }
    if (countdown === 0) {
      setError("Verification session expired. Request a new code below.");
      triggerShake();
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<AuthResponse>("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          session_token: sessionToken,
          otp_code: code,
          method: mfaMethod,
          trust_device: trustDevice,
        }),
      });
      if (res.access_token && res.user) {
        setVerifyingSuccess(true);
        setAuthSession(res.access_token, res.user, res.refresh_token);
        if (res.must_change_password || res.password_expired) {
          toast({
            title: "Password update required",
            description: "Please set a new password to continue.",
            variant: "info",
          });
          router.push("/settings");
          return;
        }
        toast({
          title: "Device verified",
          description: trustDevice
            ? "This device is now trusted for seamless sign-in."
            : "Signed in for this session.",
          variant: "success",
        });
        router.push("/dashboard");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "MFA verification failed.");
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      const updated = [...otpDigits];
      updated[index] = "";
      setOtpDigits(updated);
      return;
    }
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split("");
      const updated = ["", "", "", "", "", ""];
      chars.forEach((c, idx) => {
        updated[idx] = c;
      });
      setOtpDigits(updated);
      otpInputRefs.current[Math.min(chars.length, 5)]?.focus();
      return;
    }
    const updated = [...otpDigits];
    updated[index] = clean[0];
    setOtpDigits(updated);
    if (index < 5) otpInputRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const digits = text.replace(/\D/g, "").slice(0, 6);
      if (!digits) {
        toast({
          title: "No digits found",
          description: "Clipboard does not contain a 6-digit code.",
          variant: "info",
        });
        return;
      }
      const updated = ["", "", "", "", "", ""];
      digits.split("").forEach((c, idx) => {
        updated[idx] = c;
      });
      setOtpDigits(updated);
      otpInputRefs.current[Math.min(digits.length, 5)]?.focus();
      if (digits.length === 6) toast({ title: "6-digit code pasted", variant: "success" });
    } catch {
      toast({
        title: "Press Ctrl+V to paste",
        description: "Click the first code box and press Ctrl+V.",
        variant: "info",
      });
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<AuthResponse>("/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ session_token: sessionToken }),
      });
      if (res.session_token) {
        const exp = res.expires_in_seconds || 300;
        setSessionToken(res.session_token);
        setTotalExpiry(exp);
        setCountdown(exp);
        setResendCooldown(30);
        setOtpDigits(["", "", "", "", "", ""]);
        setNotice("A new 6-digit verification code has been emailed to you.");
        toast({ title: "Fresh OTP sent", description: `Delivered to ${maskedEmail}`, variant: "success" });
        setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to resend verification code.");
    } finally {
      setLoading(false);
    }
  };

  const emailValid = useMemo(() => isValidEmail(email), [email]);
  const otpFilledCount = otpDigits.filter(Boolean).length;
  const otpProgressRatio = Math.max(0, Math.min(1, countdown / totalExpiry));
  const ringCircumference = 2 * Math.PI * 18;
  const ringDashOffset = ringCircumference * (1 - otpProgressRatio);

  const countdownUrgency =
    countdown === 0
      ? "text-rose-600 dark:text-rose-400"
      : countdown <= 60
      ? "text-amber-600 dark:text-amber-300"
      : "text-slate-800 dark:text-emerald-50";

  return (
    <section className="lg:col-span-5 relative flex flex-col justify-between min-h-screen bg-white dark:bg-[#05110e] px-6 sm:px-10 xl:px-12 py-5 sm:py-6">
      {/* Top Utility Row */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex lg:hidden items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 flex items-center justify-center shadow-sm">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-[15px] font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
              NovaERP
            </div>
            <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/60">Commerce OS</div>
          </div>
        </div>

        <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/75 dark:border-emerald-300/[0.10] p-1">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all ${
              mode === "login"
                ? "bg-white dark:bg-[#0d2a22] text-slate-900 dark:text-emerald-50 shadow-xs"
                : "text-emerald-600 dark:text-emerald-300"
            }`}
          >
            {mode === "otp" ? (
              <Check className="h-3 w-3" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-emerald-400" />
            )}
            Sign in
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all ${
              mode === "otp"
                ? "bg-white dark:bg-[#0d2a22] text-slate-900 dark:text-emerald-50 shadow-xs"
                : "text-slate-400 dark:text-emerald-200/45"
            }`}
          >
            {mode === "otp" && (
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-emerald-400 animate-pulse" />
            )}
            Verify OTP
          </span>
        </div>

        <div className="flex items-center gap-2">
          {device && (
            <button
              type="button"
              onClick={handleCopyFingerprint}
              title={`${device.device_name} · Click to copy device signature`}
              className="inline-flex items-center gap-1.5 h-9 rounded-xl bg-slate-50 dark:bg-emerald-300/[0.05] border border-slate-200/85 dark:border-emerald-300/[0.12] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-2.5 text-[11px] font-medium text-slate-600 dark:text-emerald-100/80 transition max-w-[165px]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0" />
              <DeviceIcon os={device.os} className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/75 shrink-0" />
              <span className="truncate">{device.browser}</span>
            </button>
          )}
          <ThemeToggle compact />
        </div>
      </header>

      {/* Form Stage */}
      <div className="w-full max-w-[404px] mx-auto my-auto py-4">
        <motion.div
          animate={{ x: shakeError ? [0, -7, 7, -5, 5, 0] : 0 }}
          transition={{ duration: 0.38 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {mode === "login" ? (
              <motion.div
                key="login-form"
                variants={APPLE_TAB_CONTENT_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="will-change-transform"
              >
                <div className="flex lg:hidden flex-wrap items-center gap-1.5 mb-5">
                  {SHOWCASE_PILLARS.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-emerald-300/[0.07] border border-slate-200/75 dark:border-emerald-300/[0.10] px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-600 dark:text-emerald-200/80"
                    >
                      <m.icon className="h-3 w-3 text-indigo-500 dark:text-emerald-300" />
                      {m.label}
                    </span>
                  ))}
                </div>

                <div className="mb-5">
                  <h2 className="text-[25px] sm:text-[27px] font-semibold tracking-[-0.03em] text-slate-950 dark:text-white leading-tight">
                    Sign in to your store
                  </h2>
                  <p className="mt-1 text-[13px] text-slate-500 dark:text-emerald-100/65 leading-relaxed">
                    Enter your workspace credentials to manage sales, payments, and e-commerce.
                  </p>
                </div>

                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/90 dark:border-rose-400/30 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200 flex items-center gap-2.5"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span className="leading-snug">{error}</span>
                    </motion.div>
                  )}
                  {notice && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/90 dark:border-emerald-400/30 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2.5"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span className="leading-snug">{notice}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-email"
                        className="text-[13px] font-medium text-slate-700 dark:text-emerald-50/90"
                      >
                        Work email or username
                      </label>
                      {emailValid && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                          <Check className="h-3 w-3" />
                          Valid
                        </span>
                      )}
                    </div>
                    <div className="relative group">
                      <Mail className="h-4 w-4 text-slate-400 dark:text-emerald-200/50 group-focus-within:text-indigo-600 dark:group-focus-within:text-emerald-300 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors" />
                      <input
                        id="login-email"
                        type="text"
                        required
                        autoFocus
                        autoComplete="username"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="name@company.com or username"
                        className="w-full h-12 rounded-[13px] border border-slate-200/95 dark:border-emerald-300/[0.16] bg-slate-50/50 dark:bg-[#081b16] pl-10 pr-9 text-[14px] text-slate-950 dark:text-white placeholder:text-slate-400 dark:placeholder:text-emerald-200/35 hover:border-slate-300 dark:hover:border-emerald-300/30 focus:bg-white dark:focus:bg-[#0a221b] focus:border-indigo-500 dark:focus:border-emerald-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/15 transition"
                      />
                      {email && (
                        <button
                          type="button"
                          onClick={() => setEmail("")}
                          aria-label="Clear email"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 dark:text-emerald-200/50 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="text-[13px] font-medium text-slate-700 dark:text-emerald-50/90"
                      >
                        Password
                      </label>
                      {capsLockOn && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-400/30 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300">
                          Caps Lock ON
                        </span>
                      )}
                    </div>
                    <div className="relative group">
                      <Lock className="h-4 w-4 text-slate-400 dark:text-emerald-200/50 group-focus-within:text-indigo-600 dark:group-focus-within:text-emerald-300 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors" />
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        onKeyUp={handlePasswordKeyEvent}
                        onKeyDown={handlePasswordKeyEvent}
                        placeholder="Enter your password"
                        className="w-full h-12 rounded-[13px] border border-slate-200/95 dark:border-emerald-300/[0.16] bg-slate-50/50 dark:bg-[#081b16] pl-10 pr-11 text-[14px] text-slate-950 dark:text-white placeholder:text-slate-400 dark:placeholder:text-emerald-200/35 hover:border-slate-300 dark:hover:border-emerald-300/30 focus:bg-white dark:focus:bg-[#0a221b] focus:border-indigo-500 dark:focus:border-emerald-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/15 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 dark:text-emerald-200/55 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <label className="inline-flex items-center gap-2.5 text-[12.5px] text-slate-600 dark:text-emerald-100/75 cursor-pointer select-none font-medium">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rememberEmail}
                        onClick={() => setRememberEmail((prev) => !prev)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          rememberEmail
                            ? "bg-indigo-600 dark:bg-emerald-500"
                            : "bg-slate-200 dark:bg-emerald-950"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                            rememberEmail ? "translate-x-[18px]" : "translate-x-[3px]"
                          }`}
                        />
                      </button>
                      Remember email
                    </label>
                    <span className="text-[11px] text-slate-400 dark:text-emerald-200/45 hidden sm:inline-flex items-center gap-1">
                      Continue <kbd className="kbd-chip">↵</kbd>
                    </span>
                  </div>

                  <div className="pt-2">
                    <motion.button
                      type="submit"
                      disabled={loading || verifyingSuccess}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.99 }}
                      className="group relative w-full h-12 flex items-center justify-center gap-2 rounded-[13px] bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 disabled:opacity-60 text-white font-semibold text-[14px] tracking-[-0.01em] shadow-[0_1px_2px_rgba(15,23,42,0.08),0_12px_28px_-10px_rgba(79,70,229,0.50),inset_0_1px_0_rgba(255,255,255,0.22)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_12px_28px_-10px_rgba(16,185,129,0.42),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all"
                    >
                      {loading ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          Authenticating...
                        </>
                      ) : verifyingSuccess ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Opening Workspace...
                        </>
                      ) : (
                        <>
                          Sign in to Workspace
                          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </>
                      )}
                    </motion.button>
                  </div>
                </form>

                {/* Unified Commerce Stack Quick Selector */}
                <div className="mt-5 pt-5 border-t border-slate-100 dark:border-emerald-300/[0.08]">
                  <div className="text-[11px] font-medium text-slate-400 dark:text-emerald-200/50 mb-3">
                    One sign-in unlocks your full commerce stack
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {SHOWCASE_PILLARS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectModule(m.id)}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border py-2.5 px-1.5 text-center transition-all ${
                          activeModuleId === m.id
                            ? "bg-indigo-50/70 dark:bg-emerald-500/15 border-indigo-200/90 dark:border-emerald-400/35 text-indigo-700 dark:text-emerald-200"
                            : "bg-slate-50/75 dark:bg-emerald-300/[0.03] border-slate-200/70 dark:border-emerald-300/[0.08] text-slate-500 dark:text-emerald-200/60 hover:border-slate-300 dark:hover:border-emerald-300/20"
                        }`}
                      >
                        <m.icon className="h-4 w-4" />
                        <span className="text-[10.5px] font-semibold leading-none">{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : (
              /* Step 2: 3+3 Grouped Email OTP */
              <motion.div
                key="otp-form"
                variants={APPLE_TAB_CONTENT_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="will-change-transform"
              >
                <div className="flex items-start justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-[24px] font-semibold tracking-[-0.025em] text-slate-950 dark:text-white leading-tight">
                      Verify new device
                    </h2>
                    <p className="mt-1.5 text-[13px] text-slate-500 dark:text-emerald-100/65 leading-relaxed">
                      Enter the 6-digit code sent to{" "}
                      <span className="font-semibold text-slate-800 dark:text-emerald-100">
                        {maskedEmail}
                      </span>
                    </p>
                  </div>

                  <div
                    className="relative h-11 w-11 flex items-center justify-center shrink-0"
                    title="Verification code expiry timer"
                  >
                    <svg className="h-11 w-11 -rotate-90" viewBox="0 0 42 42">
                      <circle
                        cx="21"
                        cy="21"
                        r="18"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.75"
                        className="text-slate-200 dark:text-emerald-950"
                      />
                      <circle
                        cx="21"
                        cy="21"
                        r="18"
                        fill="none"
                        stroke={
                          countdown === 0
                            ? "#e11d48"
                            : countdown <= 60
                            ? "#f59e0b"
                            : "url(#otpRingGrad)"
                        }
                        strokeWidth="2.75"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        className="transition-all duration-500"
                      />
                      <defs>
                        <linearGradient id="otpRingGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor={isDark ? "#006A4E" : "#4f46e5"} />
                          <stop offset="100%" stopColor={isDark ? "#5eead4" : "#38bdf8"} />
                        </linearGradient>
                      </defs>
                    </svg>
                    <span className={`absolute text-[9.5px] font-mono font-bold tabular-nums ${countdownUrgency}`}>
                      {formatCountdown(countdown)}
                    </span>
                  </div>
                </div>

                {error && (
                  <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/90 dark:border-rose-400/30 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
                {notice && (
                  <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/90 dark:border-emerald-400/30 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{notice}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  {mfaMethods.length > 1 && (
                    <div className="flex items-center gap-1.5 rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.12] p-1">
                      {mfaMethods.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setMfaMethod(m as "EMAIL_OTP" | "TOTP" | "RECOVERY_CODE");
                            setError(null);
                          }}
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                            mfaMethod === m
                              ? "bg-white dark:bg-[#0d2a22] text-indigo-700 dark:text-emerald-100 shadow-xs"
                              : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-800"
                          }`}
                        >
                          {m === "TOTP" ? "Authenticator App" : m === "RECOVERY_CODE" ? "Recovery Code" : "Email OTP"}
                        </button>
                      ))}
                    </div>
                  )}

                  {mfaMethod === "RECOVERY_CODE" ? (
                    <div>
                      <label className="block text-[12.5px] font-medium text-slate-600 dark:text-emerald-100/75 mb-2">
                        Backup recovery code (e.g. ABCD-1234)
                      </label>
                      <input
                        type="text"
                        value={recoveryCode}
                        onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                        placeholder="XXXX-XXXX"
                        className="w-full h-12 rounded-[13px] border border-slate-200/95 dark:border-emerald-300/[0.16] bg-slate-50/50 dark:bg-[#081b16] px-4 font-mono text-sm font-bold tracking-widest text-slate-950 dark:text-white focus:border-indigo-500 dark:focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[12.5px] font-medium text-slate-600 dark:text-emerald-100/75">
                          {mfaMethod === "TOTP" ? "6-digit authenticator code" : "6-digit security code"}
                        </span>
                        <button
                          type="button"
                          onClick={handlePasteFromClipboard}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:bg-indigo-50 dark:hover:bg-emerald-500/15 transition"
                        >
                          <ClipboardPaste className="h-3 w-3" />
                          Paste code
                        </button>
                      </div>

                    <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                      {otpDigits.map((digit, idx) => (
                        <React.Fragment key={idx}>
                          {idx === 3 && (
                            <span className="w-2.5 h-0.5 rounded-full bg-slate-300 dark:bg-emerald-300/25 shrink-0" />
                          )}
                          <motion.input
                            ref={(el) => {
                              otpInputRefs.current[idx] = el;
                            }}
                            animate={digit ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                            transition={{ duration: 0.14 }}
                            type="text"
                            inputMode="numeric"
                            autoComplete={idx === 0 ? "one-time-code" : "off"}
                            maxLength={6}
                            value={digit}
                            onChange={(e) => handleOtpChange(idx, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                            aria-label={`OTP digit ${idx + 1}`}
                            className={`h-[52px] w-full max-w-[54px] text-center text-lg font-bold font-mono rounded-[13px] border bg-slate-50/50 dark:bg-[#081b16] text-slate-950 dark:text-white focus:bg-white dark:focus:bg-[#0a221b] focus:border-indigo-500 dark:focus:border-emerald-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/15 transition ${
                              digit
                                ? "border-indigo-400 dark:border-emerald-400/70 shadow-xs"
                                : "border-slate-200/95 dark:border-emerald-300/[0.16]"
                            }`}
                          />
                        </React.Fragment>
                      ))}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400 dark:text-emerald-200/50">
                      <span className="tabular-nums">{otpFilledCount}/6 digits</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3 w-3" />
                        {countdown > 0 ? `Expires in ${formatCountdown(countdown)}` : "Expired"}
                      </span>
                    </div>
                  </div>
                  )}

                  <div className="flex items-center justify-between gap-3 rounded-[13px] bg-slate-50/90 dark:bg-emerald-300/[0.045] border border-slate-200/80 dark:border-emerald-300/[0.11] px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-slate-800 dark:text-emerald-50 flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                        Trust this device
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/60 truncate mt-0.5">
                        Skip OTP on {device?.browser} · {device?.os}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={trustDevice}
                      onClick={() => setTrustDevice((prev) => !prev)}
                      className={`relative shrink-0 inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        trustDevice
                          ? "bg-indigo-600 dark:bg-emerald-500"
                          : "bg-slate-300 dark:bg-emerald-950"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                          trustDevice ? "translate-x-[18px]" : "translate-x-[3px]"
                        }`}
                      />
                    </button>
                  </div>

                  <motion.button
                    type="submit"
                    disabled={loading || countdown === 0 || verifyingSuccess}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    className="w-full h-12 flex items-center justify-center gap-2 rounded-[13px] bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 disabled:opacity-60 text-white font-semibold text-[14px] shadow-[0_1px_2px_rgba(15,23,42,0.08),0_12px_28px_-10px_rgba(79,70,229,0.50),inset_0_1px_0_rgba(255,255,255,0.22)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_12px_28px_-10px_rgba(16,185,129,0.42),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Verifying code...
                      </>
                    ) : (
                      <>
                        Verify &amp; enter workspace
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </motion.button>
                </form>

                <div className="mt-5 flex items-center justify-between text-[12.5px] text-slate-500 dark:text-emerald-200/65">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice(null);
                      setMode("login");
                    }}
                    className="inline-flex items-center gap-1.5 font-medium hover:text-slate-900 dark:hover:text-emerald-50 transition"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to sign in
                  </button>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={handleResendOtp}
                    className="font-semibold text-indigo-600 dark:text-emerald-300 hover:underline disabled:text-slate-400 dark:disabled:text-emerald-200/40 tabular-nums"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Security Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-100 dark:border-emerald-300/[0.08] text-[11px] text-slate-400 dark:text-emerald-200/50">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" />
            TLS 1.3
          </span>
          <span className="inline-flex items-center gap-1">
            <KeyRound className="h-3 w-3" />
            SHA-256 OTP
          </span>
          <span className="inline-flex items-center gap-1">
            <Fingerprint className="h-3 w-3" />
            Zero-Trust
          </span>
        </div>
        <span className="inline-flex items-center gap-1">
          <Globe className="h-3 w-3" />
          &copy; 2026 NovaERP
        </span>
      </footer>
    </section>
  );
}
