"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  KeyRound,
  Laptop,
  Lock,
  Mail,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { apiRequest, setAuthSession } from "@/lib/api";
import { DeviceMetadata, getDeviceMetadata } from "@/lib/device";
import { useTheme } from "@/components/ThemeProvider";
import ThemeToggle from "@/components/ThemeToggle";

interface AuthResponse {
  status: "AUTHENTICATED" | "OTP_REQUIRED";
  trusted_device?: boolean;
  access_token?: string;
  refresh_token?: string;
  user?: Record<string, unknown>;
  message?: string;
  session_token?: string;
  masked_email?: string;
  expires_in_seconds?: number;
}

const appleSpring = {
  type: "spring" as const,
  stiffness: 340,
  damping: 30,
  mass: 0.85,
};

export default function LoginPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [mode, setMode] = useState<"login" | "otp">("login");
  const [device, setDevice] = useState<DeviceMetadata | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(true);
  const [shakeError, setShakeError] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 40 });

  // Form states (empty by default for production)
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // OTP states
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [sessionToken, setSessionToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [trustDevice, setTrustDevice] = useState(true);
  const [totalExpiry, setTotalExpiry] = useState(300);
  const [countdown, setCountdown] = useState(300);
  const [resendCooldown, setResendCooldown] = useState(30);

  // UI states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    setDevice(getDeviceMetadata());
    const savedEmail = localStorage.getItem("novaerp_last_email");
    if (savedEmail) setEmail(savedEmail);
  }, []);

  useEffect(() => {
    if (mode !== "otp") return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [mode]);

  const triggerShake = () => {
    setShakeError(true);
    setTimeout(() => setShakeError(false), 450);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handlePasswordKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (rememberEmail) {
        localStorage.setItem("novaerp_last_email", email);
      } else {
        localStorage.removeItem("novaerp_last_email");
      }

      const currentDevice = device || getDeviceMetadata();
      const res = await apiRequest<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          device: currentDevice,
        }),
      });

      if (res.status === "AUTHENTICATED" && res.access_token && res.user) {
        setAuthSession(res.access_token, res.user, res.refresh_token);
        router.push("/dashboard");
        return;
      }

      if (res.status === "OTP_REQUIRED" && res.session_token) {
        const exp = res.expires_in_seconds || 300;
        setSessionToken(res.session_token);
        setMaskedEmail(res.masked_email || email);
        setTotalExpiry(exp);
        setCountdown(exp);
        setResendCooldown(30);
        setOtpDigits(["", "", "", "", "", ""]);
        setMode("otp");
        setTimeout(() => otpInputRefs.current[0]?.focus(), 140);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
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
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join("");
    if (code.length !== 6) {
      setError("Please enter all 6 digits of your verification code.");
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
          trust_device: trustDevice,
        }),
      });
      if (res.access_token && res.user) {
        setAuthSession(res.access_token, res.user, res.refresh_token);
        router.push("/dashboard");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "OTP verification failed.");
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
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
        setNotice("A new 6-digit verification code has been sent to your email.");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to resend verification code.");
    } finally {
      setLoading(false);
    }
  };

  const otpProgressRatio = Math.max(0, Math.min(1, countdown / totalExpiry));
  const ringCircumference = 2 * Math.PI * 18;
  const ringDashOffset = ringCircumference * (1 - otpProgressRatio);

  return (
    <div
      onMouseMove={(e) => {
        setMousePos({
          x: (e.clientX / window.innerWidth) * 100,
          y: (e.clientY / window.innerHeight) * 100,
        });
      }}
      className="min-h-screen relative flex flex-col justify-between overflow-hidden bg-[#eef2ff] dark:bg-[#02120e] transition-colors duration-300"
    >
      {/* Harmonized Light Mode Background */}
      <motion.div
        initial={{ scale: 1.04, opacity: 0.9 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-0 bg-cover bg-center bg-no-repeat dark:hidden"
        style={{ backgroundImage: "url('/images/novaerp-login-bg-light.svg')" }}
      />

      {/* Harmonized Bangla Emerald Dark Mode Background */}
      <motion.div
        initial={{ scale: 1.04, opacity: 0.9 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-0 bg-cover bg-center bg-no-repeat hidden dark:block"
        style={{ backgroundImage: "url('/images/novaerp-login-bg.svg')" }}
      />

      {/* Interactive Cursor Radial Glow */}
      <div
        className="pointer-events-none fixed inset-0 transition-opacity duration-500"
        style={{
          background: isDark
            ? `radial-gradient(640px circle at ${mousePos.x}% ${mousePos.y}%, rgba(16, 185, 129, 0.16), transparent 55%)`
            : `radial-gradient(640px circle at ${mousePos.x}% ${mousePos.y}%, rgba(79, 70, 229, 0.14), transparent 55%)`,
        }}
      />

      {/* Floating Top Header Bar */}
      <header className="relative z-20 w-full max-w-7xl mx-auto px-6 sm:px-10 pt-6 flex items-center justify-between">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={appleSpring}
          className="flex items-center gap-3"
        >
          <div className="relative">
            <div className="pointer-events-none absolute -inset-1 rounded-2xl bg-indigo-500/30 dark:bg-emerald-500/35 blur-md" />
            <div className="relative h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald ring-1 ring-white/25">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-emerald-50">
                NovaERP
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-widest bg-indigo-500/10 dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200 border border-indigo-300/60 dark:border-emerald-400/35 px-2 py-0.5 rounded-full">
                Enterprise
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-emerald-100/65 hidden sm:block">
              Unified Cloud Identity Gateway
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={appleSpring}
          className="flex items-center gap-2.5"
        >
          <div className="hidden sm:inline-flex items-center gap-2 rounded-full bg-white/85 dark:bg-emerald-300/[0.08] border border-slate-200/85 dark:border-emerald-300/[0.16] px-3.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-emerald-100 backdrop-blur-xl shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 dark:bg-emerald-400" />
            </span>
            Zero-Trust Protected
          </div>
          <ThemeToggle />
        </motion.div>
      </header>

      {/* Main Centered Split Bento Layout */}
      <main className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-10 py-10 flex-1 grid lg:grid-cols-12 items-center gap-10 lg:gap-12">
        {/* Left Atmospheric Enterprise Info Column */}
        <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-center pr-4">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...appleSpring, delay: 0.05 }}
            className="inline-flex items-center gap-2 self-start rounded-full bg-white/80 dark:bg-emerald-300/[0.09] border border-indigo-200/70 dark:border-emerald-400/25 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-emerald-200 backdrop-blur-xl shadow-sm mb-6"
          >
            <Zap className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300" />
            Adaptive Device-Aware Email OTP
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...appleSpring, delay: 0.1 }}
            className="text-4xl xl:text-5xl font-bold tracking-tight leading-[1.08] mb-5 text-slate-900 dark:text-emerald-50"
          >
            Enterprise access,{" "}
            <span className="bg-gradient-to-r from-indigo-600 to-sky-500 dark:from-emerald-300 dark:via-teal-300 dark:to-emerald-400 bg-clip-text text-transparent">
              refined to perfection.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...appleSpring, delay: 0.15 }}
            className="text-slate-600 dark:text-emerald-100/75 text-base leading-relaxed max-w-xl mb-8"
          >
            Sign in seamlessly from your trusted devices. Any unrecognized device is automatically protected with a 6-digit SHA-256 Email OTP verification.
          </motion.p>

          {/* Harmonized Frosted Glass Pipeline Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...appleSpring, delay: 0.2 }}
            className="max-w-xl rounded-3xl bg-white/75 dark:bg-[#06221a]/75 border border-slate-200/80 dark:border-emerald-300/20 p-5 backdrop-blur-2xl shadow-apple dark:shadow-apple-dark"
          >
            <div className="flex items-center justify-between text-xs mb-4">
              <span className="font-semibold text-slate-800 dark:text-emerald-50 flex items-center gap-2">
                <Fingerprint className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                Zero-Trust Verification Pipeline
              </span>
              <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                TLS 1.3 · SHA-256
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  step: "01",
                  title: "Credentials",
                  desc: "Encrypted verify",
                  active: mode === "login",
                  done: mode === "otp",
                },
                {
                  step: "02",
                  title: "Email OTP",
                  desc: "New device only",
                  active: mode === "otp",
                  done: false,
                },
                {
                  step: "03",
                  title: "Trusted",
                  desc: "Instant re-login",
                  active: false,
                  done: false,
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className={`rounded-2xl p-3.5 border transition-all duration-300 ${
                    s.active
                      ? "bg-indigo-50/90 dark:bg-[#006A4E]/45 border-indigo-300 dark:border-emerald-400/55 shadow-sm"
                      : s.done
                      ? "bg-emerald-50/90 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-400/45"
                      : "bg-slate-50/80 dark:bg-emerald-300/[0.05] border-slate-200/70 dark:border-emerald-300/15"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-mono font-semibold text-indigo-600/80 dark:text-emerald-300/90">
                      {s.step}
                    </span>
                    {s.done ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
                    ) : s.active ? (
                      <span className="h-2 w-2 rounded-full bg-indigo-600 dark:bg-emerald-300 animate-pulse" />
                    ) : null}
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">{s.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-emerald-100/65 mt-0.5">
                    {s.desc}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Subtle Trust Pills */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...appleSpring, delay: 0.28 }}
            className="mt-6 flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-emerald-100/85"
          >
            {[
              { icon: ShieldCheck, text: "Device Fingerprinting" },
              { icon: Server, text: "Enterprise Security" },
              { icon: Globe, text: "Multi-Company Ready" },
            ].map((b) => (
              <div
                key={b.text}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/75 dark:bg-emerald-300/[0.07] border border-slate-200/80 dark:border-emerald-300/15 px-3.5 py-1.5 backdrop-blur-xl shadow-xs"
              >
                <b.icon className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300" />
                {b.text}
              </div>
            ))}
          </motion.div>
        </div>

        {/* Right Production Luminous-Rim Frosted Glass Login Card */}
        <div className="lg:col-span-6 xl:col-span-5 w-full relative">
          <div className="pointer-events-none absolute -inset-6 rounded-[40px] bg-gradient-to-tr from-indigo-500/15 via-sky-400/10 to-violet-500/15 dark:from-[#006A4E]/35 dark:via-emerald-500/15 dark:to-teal-500/20 blur-3xl" />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              x: shakeError ? [0, -8, 8, -6, 6, 0] : 0,
            }}
            transition={shakeError ? { duration: 0.4 } : appleSpring}
            className="relative w-full max-w-[456px] mx-auto rounded-[30px] p-[1.5px] bg-gradient-to-b from-indigo-300/80 via-white/90 to-sky-300/70 dark:from-emerald-400/45 dark:via-emerald-200/15 dark:to-teal-400/35 shadow-[0_28px_72px_-18px_rgba(30,41,59,0.22)] dark:shadow-[0_32px_84px_-16px_rgba(1,12,8,0.92)]"
          >
            <div className="relative rounded-[28.5px] bg-white/92 dark:bg-[#06211a]/90 backdrop-blur-2xl overflow-hidden">
              {/* Top Luminous Edge Sheen */}
              <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/60 dark:via-emerald-300/65 to-transparent" />

              {/* Precision Card Top Status Strip */}
              <div className="px-7 sm:px-8 pt-6 pb-4 border-b border-slate-200/70 dark:border-emerald-300/[0.10] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-500 dark:from-[#006A4E] dark:to-emerald-500 flex items-center justify-center shadow-md shadow-indigo-600/25 dark:shadow-emerald-950/60">
                    {mode === "login" ? (
                      <Lock className="h-4 w-4 text-white" />
                    ) : (
                      <KeyRound className="h-4 w-4 text-white" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-emerald-50 leading-tight">
                      {mode === "login" ? "Workspace Sign In" : "Device Verification"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-emerald-100/65">
                      {mode === "login" ? "Step 1 · Identity Check" : "Step 2 · 6-Digit Email OTP"}
                    </div>
                  </div>
                </div>

                {mode === "login" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    Secured
                  </span>
                ) : (
                  /* Circular SVG Countdown Ring */
                  <div className="relative h-10 w-10 flex items-center justify-center">
                    <svg className="h-10 w-10 -rotate-90" viewBox="0 0 42 42">
                      <circle
                        cx="21"
                        cy="21"
                        r="18"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        className="text-slate-200 dark:text-emerald-950"
                      />
                      <circle
                        cx="21"
                        cy="21"
                        r="18"
                        fill="none"
                        stroke="url(#otpRingGrad)"
                        strokeWidth="3"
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
                    <span className="absolute text-[9px] font-mono font-bold text-slate-800 dark:text-emerald-50">
                      {formatTimer(countdown)}
                    </span>
                  </div>
                )}
              </div>

              {/* Card Body */}
              <div className="p-7 sm:p-8">
                <AnimatePresence mode="wait">
                  {mode === "login" ? (
                    <motion.div
                      key="login"
                      initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {/* Read-Only Recognized Device Capsule */}
                      {device && (
                        <div className="mb-5 rounded-2xl bg-gradient-to-r from-indigo-50/80 to-sky-50/70 dark:from-[#006A4E]/30 dark:to-emerald-500/[0.10] border border-indigo-200/70 dark:border-emerald-400/25 p-3 flex items-center gap-2.5">
                          <div className="h-9 w-9 rounded-xl bg-white dark:bg-emerald-500/20 border border-indigo-100 dark:border-emerald-400/25 flex items-center justify-center shrink-0 shadow-xs">
                            <Laptop className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50 truncate">
                              {device.device_name}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-emerald-100/65 truncate mt-0.5">
                              Device-aware authentication active
                            </div>
                          </div>
                        </div>
                      )}

                      {error && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mb-4 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/35 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2"
                        >
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>{error}</span>
                        </motion.div>
                      )}
                      {notice && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mb-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/35 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>{notice}</span>
                        </motion.div>
                      )}

                      <form onSubmit={handleLoginSubmit} className="space-y-4">
                        {/* Email Field */}
                        <div>
                          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-emerald-200/75 mb-1.5">
                            Work Email
                          </label>
                          <div className="relative group">
                            <Mail className="h-4 w-4 text-slate-400 dark:text-emerald-300/60 group-focus-within:text-indigo-600 dark:group-focus-within:text-emerald-300 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors" />
                            <input
                              type="email"
                              required
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="name@company.com"
                              className="w-full rounded-2xl border border-slate-200 dark:border-emerald-400/20 bg-slate-50/80 dark:bg-[#041913]/85 pl-10 pr-9 py-2.5 text-sm text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/40 focus:bg-white dark:focus:bg-[#06241b] focus:border-indigo-500 dark:focus:border-emerald-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/20 transition shadow-inner"
                            />
                            {email && (
                              <button
                                type="button"
                                onClick={() => setEmail("")}
                                aria-label="Clear email"
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 dark:text-emerald-200/60 hover:text-slate-600 dark:hover:text-emerald-100"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Password Field with Caps Lock Detection */}
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-emerald-200/75">
                              Password
                            </label>
                            {capsLockOn && (
                              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                                Caps Lock is ON
                              </span>
                            )}
                          </div>
                          <div className="relative group">
                            <Lock className="h-4 w-4 text-slate-400 dark:text-emerald-300/60 group-focus-within:text-indigo-600 dark:group-focus-within:text-emerald-300 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors" />
                            <input
                              type={showPassword ? "text" : "password"}
                              required
                              autoComplete="current-password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              onKeyUp={handlePasswordKeyEvent}
                              onKeyDown={handlePasswordKeyEvent}
                              placeholder="Enter your password"
                              className="w-full rounded-2xl border border-slate-200 dark:border-emerald-400/20 bg-slate-50/80 dark:bg-[#041913]/85 pl-10 pr-11 py-2.5 text-sm text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/40 focus:bg-white dark:focus:bg-[#06241b] focus:border-indigo-500 dark:focus:border-emerald-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/20 transition shadow-inner"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-emerald-200/60 hover:text-slate-700 dark:hover:text-emerald-100 transition"
                              aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        {/* Remember Email Toggle */}
                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <label className="inline-flex items-center gap-2 text-slate-600 dark:text-emerald-100/85 cursor-pointer select-none">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={rememberEmail}
                              onClick={() => setRememberEmail((prev) => !prev)}
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                rememberEmail
                                  ? "bg-indigo-600 dark:bg-emerald-500"
                                  : "bg-slate-300 dark:bg-emerald-950"
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                                  rememberEmail ? "translate-x-4" : "translate-x-1"
                                }`}
                              />
                            </button>
                            Remember email
                          </label>
                        </div>

                        {/* Beveled Apple-Style Primary CTA */}
                        <motion.button
                          type="submit"
                          disabled={loading}
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.985 }}
                          className="group w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 dark:from-[#006A4E] dark:to-emerald-600 dark:hover:from-emerald-600 dark:hover:to-teal-500 disabled:opacity-60 text-white font-semibold py-3 px-4 text-sm shadow-[0_12px_28px_-8px_rgba(79,70,229,0.55),inset_0_1px_0_rgba(255,255,255,0.25)] dark:shadow-[0_12px_28px_-8px_rgba(0,106,78,0.65),inset_0_1px_0_rgba(255,255,255,0.22)] transition"
                        >
                          {loading ? (
                            <RefreshCw className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              Sign In
                              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                            </>
                          )}
                        </motion.button>
                      </form>
                    </motion.div>
                  ) : (
                    /* Email OTP Verification View */
                    <motion.div
                      key="otp"
                      initial={{ opacity: 0, scale: 0.96, filter: "blur(6px)" }}
                      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                      exit={{ opacity: 0, scale: 0.96, filter: "blur(6px)" }}
                      transition={appleSpring}
                    >
                      <div className="mb-4">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-emerald-50 tracking-tight">
                          Check your email
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-emerald-100/70 mt-1">
                          Enter the 6-digit verification code sent to{" "}
                          <span className="font-semibold text-slate-800 dark:text-emerald-100">
                            {maskedEmail}
                          </span>
                        </p>
                      </div>

                      {error && (
                        <div className="mb-4 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/35 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>{error}</span>
                        </div>
                      )}
                      {notice && (
                        <div className="mb-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/35 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>{notice}</span>
                        </div>
                      )}

                      <form onSubmit={handleVerifyOtp} className="space-y-5">
                        <div className="flex items-center justify-between gap-2">
                          {otpDigits.map((digit, idx) => (
                            <motion.input
                              key={idx}
                              ref={(el) => {
                                otpInputRefs.current[idx] = el;
                              }}
                              animate={digit ? { scale: [1, 1.09, 1] } : { scale: 1 }}
                              transition={{ duration: 0.16 }}
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={digit}
                              onChange={(e) => handleOtpChange(idx, e.target.value)}
                              onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                              className={`h-14 w-11 sm:w-14 text-center text-xl font-bold font-mono rounded-2xl border bg-slate-50/90 dark:bg-[#041913]/85 text-slate-900 dark:text-emerald-50 focus:bg-white dark:focus:bg-[#06241b] focus:border-indigo-500 dark:focus:border-emerald-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 dark:focus:ring-emerald-400/20 transition shadow-inner ${
                                digit
                                  ? "border-indigo-400 dark:border-emerald-400/75"
                                  : "border-slate-300 dark:border-emerald-400/20"
                              }`}
                            />
                          ))}
                        </div>

                        {/* Apple iOS Switch for Trusting Device */}
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-100 dark:border-emerald-400/25 bg-indigo-50/50 dark:bg-[#006A4E]/25 p-3.5">
                          <div className="text-xs leading-relaxed">
                            <div className="font-semibold text-slate-800 dark:text-emerald-50 flex items-center gap-1.5">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                              Trust this device
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-emerald-100/65 mt-0.5">
                              Skip Email OTP on future logins ({device?.browser})
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={trustDevice}
                            onClick={() => setTrustDevice((prev) => !prev)}
                            className={`relative shrink-0 inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                              trustDevice
                                ? "bg-indigo-600 dark:bg-emerald-500"
                                : "bg-slate-300 dark:bg-emerald-950"
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                trustDevice ? "translate-x-6" : "translate-x-1"
                              }`}
                            />
                          </button>
                        </div>

                        <motion.button
                          type="submit"
                          disabled={loading || countdown === 0}
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.985 }}
                          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 dark:from-[#006A4E] dark:to-emerald-600 dark:hover:from-emerald-600 dark:hover:to-teal-500 disabled:opacity-60 text-white font-semibold py-3 px-4 text-sm shadow-[0_12px_28px_-8px_rgba(79,70,229,0.55),inset_0_1px_0_rgba(255,255,255,0.25)] dark:shadow-[0_12px_28px_-8px_rgba(0,106,78,0.65),inset_0_1px_0_rgba(255,255,255,0.22)] transition"
                        >
                          {loading ? (
                            <RefreshCw className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              Verify &amp; Sign In
                              <ShieldCheck className="h-4 w-4" />
                            </>
                          )}
                        </motion.button>
                      </form>

                      <div className="mt-5 flex items-center justify-between text-xs text-slate-500 dark:text-emerald-100/70">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setNotice(null);
                            setMode("login");
                          }}
                          className="font-medium hover:text-slate-900 dark:hover:text-emerald-50"
                        >
                          &larr; Back to Sign In
                        </button>
                        <button
                          type="button"
                          disabled={resendCooldown > 0 || loading}
                          onClick={handleResendOtp}
                          className="font-semibold text-indigo-600 dark:text-emerald-300 hover:underline disabled:text-slate-400 dark:disabled:text-emerald-200/40"
                        >
                          {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Production Card Bottom Security Strip */}
              <div className="px-7 sm:px-8 py-3.5 bg-slate-50/90 dark:bg-emerald-300/[0.04] border-t border-slate-200/70 dark:border-emerald-300/[0.10] flex items-center justify-between text-[11px] text-slate-500 dark:text-emerald-100/65">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3 w-3 text-indigo-500 dark:text-emerald-300" />
                  256-bit TLS Encrypted
                </span>
                <span className="font-medium text-slate-600 dark:text-emerald-100/85">
                  Adaptive Email OTP
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pb-5 flex items-center justify-between text-[11px] text-slate-500 dark:text-emerald-100/60">
        <span>&copy; 2026 NovaERP Enterprise Suite</span>
        <span>Protected by Adaptive Email OTP</span>
      </footer>
    </div>
  );
}
