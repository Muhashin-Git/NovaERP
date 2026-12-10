"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Command,
  Copy,
  CornerDownLeft,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  X,
} from "lucide-react";
import { apiRequest, getStoredToken, getStoredUser, logoutSession } from "@/lib/api";
import { useTheme } from "@/components/ThemeProvider";
import ThemeToggle from "@/components/ThemeToggle";

interface StoredUser {
  user_no: number;
  full_name: string;
  email: string;
  role: string;
  avatar_url?: string | null;
  company_no: number;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", desc: "Workspace summary & telemetry", icon: LayoutDashboard },
  { href: "/security", label: "Security & Devices", desc: "Trusted OTP devices & sessions", icon: ShieldCheck },
];

const SIDEBAR_KEY = "novaerp_sidebar_collapsed";
const easeCurve = [0.22, 1, 0.36, 1] as const;

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({
  pathname,
  collapsed,
  onNavigate,
  layoutId,
}: {
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
  layoutId: string;
}) {
  return (
    <nav className="space-y-1.5">
      {NAV_ITEMS.map((item) => {
        const active = isActivePath(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`group relative flex items-center rounded-xl text-[13px] font-medium transition-all ${
              collapsed ? "justify-center h-10 w-10 mx-auto" : "gap-3 px-3 h-10"
            } ${
              active
                ? "text-indigo-700 dark:text-emerald-50"
                : "text-slate-600 dark:text-emerald-100/65 hover:text-slate-900 dark:hover:text-emerald-50 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-500/[0.11] via-indigo-500/[0.06] to-sky-500/[0.05] dark:from-[#006A4E]/45 dark:via-emerald-500/20 dark:to-teal-500/15 border border-indigo-200/80 dark:border-emerald-400/30 shadow-sm"
              />
            )}
            {active && !collapsed && (
              <span className="relative z-10 h-4 w-[3px] -ml-1 rounded-full bg-gradient-to-b from-indigo-500 to-sky-500 dark:from-emerald-400 dark:to-teal-300" />
            )}
            <Icon
              className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
                active
                  ? "text-indigo-600 dark:text-emerald-300"
                  : "text-slate-400 dark:text-emerald-200/50 group-hover:text-slate-700 dark:group-hover:text-emerald-100"
              }`}
            />
            {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}

            {collapsed && (
              <span className="pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-lg bg-slate-900 dark:bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-white dark:text-[#031410] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shadow-lg">
                {item.label}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export default function ErpShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [profileStats, setProfileStats] = useState({
    devices: 0,
    verified: 0,
    companyName: "NovaERP",
  });
  const [unread, setUnread] = useState(true);
  const { theme, setTheme } = useTheme();

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const handleCopyEmail = useCallback(() => {
    if (!user?.email) return;
    navigator.clipboard?.writeText(user.email).then(() => {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    }).catch(() => {});
  }, [user?.email]);

  const handleLogout = useCallback(async () => {
    await logoutSession();
    router.replace("/login");
  }, [router]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      localStorage.setItem(SIDEBAR_KEY, prev ? "0" : "1");
      return !prev;
    });
  }, []);

  useEffect(() => {
    if (!getStoredToken()) {
      router.replace("/login");
      return;
    }
    setUser(getStoredUser<StoredUser>());
    setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "1");
    setReady(true);

    apiRequest<{
      company_name?: string;
      kpis?: { trusted_devices?: number; verified_otps?: number };
    }>("/dashboard/summary")
      .then((res) => {
        setProfileStats({
          devices: res.kpis?.trusted_devices ?? 0,
          verified: res.kpis?.verified_otps ?? 0,
          companyName: res.company_name || "NovaERP",
        });
      })
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuery("");
        setActiveIdx(0);
        setSearchOpen((p) => !p);
      } else if (mod && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleCollapsed();
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed]);

  const currentNav = NAV_ITEMS.find((i) => isActivePath(pathname, i.href)) ?? NAV_ITEMS[0];
  const results = NAV_ITEMS.filter(
    (i) =>
      i.label.toLowerCase().includes(query.toLowerCase()) ||
      i.desc.toLowerCase().includes(query.toLowerCase())
  );

  const goTo = (href: string) => {
    setSearchOpen(false);
    router.push(href);
  };

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] dark:bg-[#031410] workspace-ambient">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600 dark:text-emerald-100/85">
          <div className="h-4 w-4 rounded-full border-2 border-indigo-600 dark:border-emerald-400 border-t-transparent animate-spin" />
          Loading workspace...
        </div>
      </div>
    );
  }

  const initials = (user?.full_name || "A")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const CurrentIcon = currentNav.icon;

  return (
    <div className="min-h-screen flex bg-[#f4f6fb] dark:bg-[#031410] workspace-ambient text-slate-900 dark:text-emerald-50">
      {/* ============ Seamless Full-Height Desktop Sidebar ============ */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 256 }}
        transition={{ duration: 0.22, ease: easeCurve }}
        className="hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-white/85 dark:bg-[#051c16]/90 backdrop-blur-2xl border-r border-slate-200/80 dark:border-emerald-300/[0.09] z-30"
      >
        {/* Brand Header */}
        <div
          className={`h-[64px] flex items-center border-b border-slate-200/70 dark:border-emerald-300/[0.08] ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0 group">
            <div className="relative shrink-0">
              <div className="pointer-events-none absolute -inset-0.5 rounded-xl bg-indigo-500/30 dark:bg-emerald-500/35 blur-sm opacity-75 group-hover:opacity-100 transition" />
              <div className="relative h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-sm shadow-indigo-600/30 dark:shadow-emerald-950/60 ring-1 ring-white/20">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
            </div>
            {!collapsed && (
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[15.5px] font-bold tracking-tight text-slate-900 dark:text-emerald-50 truncate">
                  NovaERP
                </span>
                <span className="rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/30 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-emerald-200">
                  Pro
                </span>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Collapse sidebar (Ctrl+B)"
              className="p-1.5 rounded-lg text-slate-400 dark:text-emerald-200/60 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <div className={`flex-1 py-4 ${collapsed ? "px-2 overflow-visible" : "px-3 overflow-y-auto"}`}>
          {!collapsed && (
            <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-400 dark:text-emerald-200/50">
              Workspace
            </div>
          )}
          <SidebarNav pathname={pathname} collapsed={collapsed} layoutId="desktopActiveNav" />

          {collapsed && (
            <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-emerald-300/[0.08] flex justify-center">
              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expand sidebar (Ctrl+B)"
                className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-400 dark:text-emerald-200/60 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Tenant Status Card */}
        <div className="p-3 border-t border-slate-200/70 dark:border-emerald-300/[0.08]">
          {collapsed ? (
            <div
              title={`${profileStats.companyName} (#${user?.company_no ?? 1})`}
              className="mx-auto h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-50 to-sky-50 dark:from-[#006A4E]/35 dark:to-emerald-500/15 border border-indigo-200/60 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300"
            >
              <Building2 className="h-4 w-4" />
            </div>
          ) : (
            <div className="rounded-xl bg-gradient-to-br from-slate-50/90 via-white to-indigo-50/40 dark:from-emerald-300/[0.06] dark:via-emerald-300/[0.03] dark:to-[#006A4E]/20 border border-slate-200/80 dark:border-emerald-300/[0.12] px-3 py-2.5 flex items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-white dark:bg-emerald-300/[0.08] border border-slate-200/80 dark:border-emerald-300/[0.15] flex items-center justify-center shrink-0 shadow-xs">
                  <Building2 className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50 truncate">
                    {profileStats.companyName}
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-emerald-100/65 truncate flex items-center gap-1.5">
                    <span className="font-mono">#{user?.company_no ?? 1}</span>
                    <span>·</span>
                    <span className="text-emerald-600 dark:text-emerald-300 font-medium">Zero-Trust</span>
                  </div>
                </div>
              </div>
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 dark:bg-emerald-400" />
              </span>
            </div>
          )}
        </div>
      </motion.aside>

      {/* ============ Mobile Slide-Over Drawer ============ */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-slate-950/50 dark:bg-[#010b08]/70 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: easeCurve }}
              className="fixed inset-y-0 left-0 z-50 w-64 bg-white/95 dark:bg-[#051c16]/95 backdrop-blur-2xl border-r border-slate-200/80 dark:border-emerald-300/[0.12] shadow-2xl flex flex-col lg:hidden"
            >
              <div className="h-[64px] px-4 flex items-center justify-between border-b border-slate-200/70 dark:border-emerald-300/[0.08]">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 flex items-center justify-center shadow-sm">
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                  <span className="text-[15.5px] font-bold">NovaERP</span>
                </div>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 dark:text-emerald-200/65 hover:text-slate-700 dark:hover:text-emerald-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-3 flex-1">
                <SidebarNav
                  pathname={pathname}
                  collapsed={false}
                  layoutId="mobileActiveNav"
                  onNavigate={() => setMobileOpen(false)}
                />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ============ Main Area: Sticky Glass Top Bar + Content ============ */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-[64px] bg-white/75 dark:bg-[#031410]/80 backdrop-blur-2xl border-b border-slate-200/80 dark:border-emerald-300/[0.09] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Mobile Trigger + Clean Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-500 dark:text-emerald-200/75 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <span className="hidden sm:inline-flex h-7 w-7 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/25 items-center justify-center shrink-0">
                <CurrentIcon className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300" />
              </span>
              <span className="text-slate-400 dark:text-emerald-200/55 hidden sm:inline">Workspace</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-emerald-300/35 hidden sm:inline shrink-0" />
              <span className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          {/* Right: Command Search + Theme + Notifications + Profile */}
          <div className="flex items-center gap-2">
            {/* Elevated Search Trigger */}
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIdx(0);
                setSearchOpen(true);
              }}
              className="hidden md:flex items-center gap-2 w-56 lg:w-64 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/80 dark:bg-emerald-300/[0.06] hover:border-indigo-300/80 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.10] px-3 py-1.5 text-xs text-slate-400 dark:text-emerald-200/60 shadow-sm transition-all"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-emerald-300/65" />
              <span className="flex-1 text-left">Search workspace...</span>
              <kbd className="inline-flex items-center gap-0.5 rounded-md border border-slate-200/90 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-emerald-200/75">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="md:hidden p-2 rounded-xl text-slate-500 dark:text-emerald-200/75 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08]"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>

            <ThemeToggle compact />

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((p) => !p);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.15] bg-white/85 dark:bg-emerald-300/[0.07] text-slate-600 dark:text-emerald-100 hover:border-indigo-300/80 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.13] shadow-sm transition-all"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unread && (
                  <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 dark:bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600 dark:bg-emerald-400" />
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 5, scale: 0.97 }}
                    transition={{ duration: 0.17, ease: easeCurve }}
                    className="absolute right-0 mt-2.5 w-80 origin-top-right rounded-2xl glass-elevated overflow-hidden z-50"
                  >
                    <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/40 dark:via-emerald-400/50 to-transparent" />
                    <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200/70 dark:border-emerald-300/[0.10]">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50">
                          Notifications
                        </span>
                        {unread && (
                          <span className="rounded-full bg-indigo-50 dark:bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-emerald-300">
                            2 new
                          </span>
                        )}
                      </div>
                      {unread && (
                        <button
                          onClick={() => setUnread(false)}
                          className="text-[11px] font-medium text-indigo-600 dark:text-emerald-300 hover:underline"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <div className="p-2 space-y-1">
                      <div className="flex gap-3 rounded-xl p-2.5 hover:bg-slate-50 dark:hover:bg-emerald-300/[0.06] transition">
                        <span className="h-8 w-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                        </span>
                        <div className="text-xs">
                          <div className="font-medium text-slate-900 dark:text-emerald-50">
                            Trusted session active
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-emerald-100/65 mt-0.5">
                            Authenticated via JWT on a verified device.
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-3 rounded-xl p-2.5 hover:bg-slate-50 dark:hover:bg-emerald-300/[0.06] transition">
                        <span className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-teal-500/15 border border-indigo-200/70 dark:border-teal-400/25 flex items-center justify-center shrink-0">
                          <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-teal-300" />
                        </span>
                        <div className="text-xs">
                          <div className="font-medium text-slate-900 dark:text-emerald-50">
                            Email OTP protection on
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-emerald-100/65 mt-0.5">
                            New devices must pass 6-digit email verification.
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="h-5 w-px bg-slate-200 dark:bg-emerald-300/[0.12] mx-0.5" />

            {/* Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((p) => !p);
                  setNotifOpen(false);
                }}
                aria-label="User account menu"
                aria-expanded={profileOpen}
                title={user?.full_name || "Account"}
                className={`relative h-9 w-9 rounded-full overflow-hidden border bg-gradient-to-br from-indigo-600 to-blue-500 dark:from-[#006A4E] dark:to-emerald-500 text-white flex items-center justify-center transition focus:outline-none ${
                  profileOpen
                    ? "border-indigo-500 dark:border-emerald-400 ring-2 ring-indigo-500/30 dark:ring-emerald-400/35"
                    : "border-slate-200/90 dark:border-emerald-300/20 ring-2 ring-transparent hover:ring-indigo-500/25 dark:hover:ring-emerald-400/30"
                }`}
              >
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.full_name || "User avatar"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-semibold tracking-tight text-white">{initials}</span>
                )}
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 5, scale: 0.97 }}
                    transition={{ duration: 0.17, ease: easeCurve }}
                    className="absolute right-0 mt-2.5 w-[328px] origin-top-right rounded-2xl bg-white/95 dark:bg-[#082920]/95 backdrop-blur-2xl border border-slate-200/85 dark:border-emerald-300/[0.14] shadow-[0_24px_64px_-16px_rgba(15,23,42,0.18),0_4px_16px_-4px_rgba(15,23,42,0.06)] dark:shadow-[0_28px_72px_-16px_rgba(0,10,7,0.88)] ring-1 ring-inset ring-white/70 dark:ring-emerald-200/[0.06] overflow-hidden z-50"
                  >
                    {/* Delicate Top Luminous Hairline */}
                    <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/40 dark:via-emerald-400/50 to-transparent" />

                    {/* Architectural Identity Header */}
                    <div className="p-4 pb-3.5 bg-gradient-to-b from-slate-50/95 via-slate-50/35 to-transparent dark:from-emerald-300/[0.06] dark:via-emerald-300/[0.02] dark:to-transparent">
                      <div className="flex items-center gap-3">
                        <div className="relative h-11 w-11 shrink-0">
                          <div className="h-11 w-11 rounded-full overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-500 to-blue-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-sm shadow-indigo-600/20 dark:shadow-emerald-950/60 ring-1 ring-black/5 dark:ring-emerald-200/20">
                            {user?.avatar_url ? (
                              <img
                                src={user.avatar_url}
                                alt={user.full_name || "User avatar"}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-[13px] font-semibold tracking-tight text-white">
                                {initials}
                              </span>
                            )}
                          </div>
                          <span
                            title="Online"
                            className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 dark:bg-emerald-400 ring-2 ring-white dark:ring-[#082920]"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-semibold tracking-tight text-slate-900 dark:text-emerald-50 truncate">
                              {user?.full_name || "Administrator"}
                            </span>
                            <span className="inline-flex items-center rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-emerald-200 shrink-0">
                              {user?.role || "admin"}
                            </span>
                          </div>

                          <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                            <span className="text-xs text-slate-500 dark:text-emerald-100/70 truncate">
                              {user?.email}
                            </span>
                            {user?.email && (
                              <button
                                type="button"
                                onClick={handleCopyEmail}
                                title={copiedEmail ? "Copied!" : "Copy email"}
                                aria-label="Copy email address"
                                className="p-1 rounded-md text-slate-400 dark:text-emerald-200/60 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-200/60 dark:hover:bg-emerald-300/[0.10] transition shrink-0"
                              >
                                {copiedEmail ? (
                                  <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Workspace & Live Security Telemetry Strip */}
                      <div className="mt-3.5 rounded-xl bg-white dark:bg-emerald-300/[0.05] border border-slate-200/80 dark:border-emerald-300/[0.12] shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
                        <div className="px-3 py-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Building2 className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300 shrink-0" />
                            <span className="text-[11.5px] font-medium text-slate-700 dark:text-emerald-50 truncate">
                              {profileStats.companyName}
                            </span>
                          </div>
                          <span className="shrink-0 rounded-md bg-slate-100 dark:bg-emerald-300/[0.09] px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-500 dark:text-emerald-200/75">
                            #{user?.company_no ?? 1}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-slate-200/70 dark:divide-emerald-300/[0.10] border-t border-slate-200/70 dark:border-emerald-300/[0.10] bg-slate-50/50 dark:bg-emerald-300/[0.03]">
                          <Link
                            href="/security"
                            onClick={() => setProfileOpen(false)}
                            className="py-2 px-2 text-center hover:bg-slate-100/70 dark:hover:bg-emerald-300/[0.06] transition"
                          >
                            <div className="text-[13px] font-semibold tabular-nums text-slate-900 dark:text-emerald-50 leading-none">
                              {profileStats.devices}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-emerald-200/65 mt-1 leading-none">
                              Devices
                            </div>
                          </Link>
                          <div className="py-2 px-2 text-center">
                            <div className="text-[13px] font-semibold tabular-nums text-slate-900 dark:text-emerald-50 leading-none">
                              {profileStats.verified}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-emerald-200/65 mt-1 leading-none">
                              Verified
                            </div>
                          </div>
                          <div className="py-2 px-2 text-center">
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 leading-none">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                              2FA On
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-emerald-200/65 mt-1 leading-none">
                              Security
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Structured Account Navigation */}
                    <div className="px-2 pb-2">
                      <div className="px-2.5 pt-0.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-emerald-200/50">
                        Account
                      </div>

                      <div className="space-y-0.5">
                        {[
                          {
                            href: "/dashboard",
                            label: "My Profile",
                            desc: "Workspace overview & session",
                            icon: User,
                          },
                          {
                            href: "/security",
                            label: "Security & Devices",
                            desc: "Trusted devices & Email OTP",
                            icon: ShieldCheck,
                            badge: `${profileStats.devices} active`,
                          },
                          {
                            href: "/security",
                            label: "Account Settings",
                            desc: "Access & session controls",
                            icon: Settings,
                          },
                        ].map((item) => (
                          <Link
                            key={item.label}
                            href={item.href}
                            onClick={() => setProfileOpen(false)}
                            className="group flex items-center gap-3 px-2.5 py-2 rounded-xl text-slate-700 dark:text-emerald-100 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.07] transition-colors"
                          >
                            <span className="h-8 w-8 rounded-lg bg-slate-50 dark:bg-emerald-300/[0.06] border border-slate-200/75 dark:border-emerald-300/[0.12] text-slate-500 dark:text-emerald-200/70 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 group-hover:border-indigo-200/80 dark:group-hover:border-emerald-400/35 group-hover:bg-indigo-50/70 dark:group-hover:bg-emerald-500/15 flex items-center justify-center shrink-0 transition-colors">
                              <item.icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[13px] font-medium text-slate-800 dark:text-emerald-50 leading-tight">
                                {item.label}
                              </span>
                              <span className="block text-[11px] text-slate-400 dark:text-emerald-200/55 truncate mt-0.5 leading-tight">
                                {item.desc}
                              </span>
                            </span>
                            {item.badge ? (
                              <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 shrink-0">
                                {item.badge}
                              </span>
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-emerald-300/35 group-hover:text-slate-500 dark:group-hover:text-emerald-200/75 group-hover:translate-x-0.5 transition-all shrink-0" />
                            )}
                          </Link>
                        ))}

                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            setQuery("");
                            setActiveIdx(0);
                            setSearchOpen(true);
                          }}
                          className="w-full group flex items-center gap-3 px-2.5 py-2 rounded-xl text-left text-slate-700 dark:text-emerald-100 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.07] transition-colors"
                        >
                          <span className="h-8 w-8 rounded-lg bg-slate-50 dark:bg-emerald-300/[0.06] border border-slate-200/75 dark:border-emerald-300/[0.12] text-slate-500 dark:text-emerald-200/70 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 group-hover:border-indigo-200/80 dark:group-hover:border-emerald-400/35 group-hover:bg-indigo-50/70 dark:group-hover:bg-emerald-500/15 flex items-center justify-center shrink-0 transition-colors">
                            <Command className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-medium text-slate-800 dark:text-emerald-50 leading-tight">
                              Quick Command
                            </span>
                            <span className="block text-[11px] text-slate-400 dark:text-emerald-200/55 truncate mt-0.5 leading-tight">
                              Search &amp; jump anywhere
                            </span>
                          </span>
                          <kbd className="inline-flex items-center gap-0.5 rounded-md border border-slate-200/90 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-emerald-200/75 shrink-0">
                            ⌘K
                          </kbd>
                        </button>
                      </div>
                    </div>

                    {/* Inline Theme Segmented Switcher */}
                    <div className="px-4 py-2.5 border-t border-slate-200/70 dark:border-emerald-300/[0.10] flex items-center justify-between gap-3">
                      <span className="text-[12px] font-medium text-slate-600 dark:text-emerald-100/80">
                        Appearance
                      </span>
                      <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-emerald-300/[0.07] p-0.5 border border-slate-200/70 dark:border-emerald-300/[0.12]">
                        {[
                          { id: "light" as const, label: "Light", icon: Sun },
                          { id: "dark" as const, label: "Dark", icon: Moon },
                        ].map((mode) => {
                          const active = theme === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setTheme(mode.id)}
                              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-all ${
                                active
                                  ? "bg-white dark:bg-[#0e3b2e] text-slate-900 dark:text-emerald-50 shadow-sm ring-1 ring-slate-200/80 dark:ring-emerald-300/25"
                                  : "text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
                              }`}
                            >
                              <mode.icon className="h-3 w-3" />
                              {mode.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Footer: Sign Out */}
                    <div className="p-2 border-t border-slate-200/70 dark:border-emerald-300/[0.10] bg-slate-50/50 dark:bg-emerald-300/[0.025]">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full group flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-[13px] font-medium text-slate-600 dark:text-emerald-100/80 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50/90 dark:hover:bg-rose-500/15 transition-colors"
                      >
                        <span className="flex items-center gap-2.5">
                          <LogOut className="h-4 w-4 text-slate-400 dark:text-emerald-200/60 group-hover:text-rose-600 dark:group-hover:text-rose-300 transition-colors" />
                          <span>Sign out</span>
                        </span>
                        <span className="text-[11px] font-normal text-slate-400 dark:text-emerald-200/50 group-hover:text-rose-500/80 dark:group-hover:text-rose-300/85 transition-colors">
                          End session
                        </span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-7 max-w-[1380px] w-full mx-auto">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: easeCurve }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* ============ Command Palette (Ctrl/Cmd+K) ============ */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/40 dark:bg-[#010b08]/65 backdrop-blur-sm flex items-start justify-center pt-[15vh] px-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -6 }}
              transition={{ duration: 0.16, ease: easeCurve }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl glass-elevated overflow-hidden"
            >
              <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200/70 dark:border-emerald-300/[0.10]">
                <Search className="h-4 w-4 text-slate-400 dark:text-emerald-300/70" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setActiveIdx((i) => Math.min(i + 1, results.length - 1));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setActiveIdx((i) => Math.max(i - 1, 0));
                    } else if (e.key === "Enter" && results[activeIdx]) {
                      goTo(results[activeIdx].href);
                    }
                  }}
                  placeholder="Jump to page..."
                  className="flex-1 bg-transparent text-sm placeholder:text-slate-400 dark:placeholder:text-emerald-200/50 focus:outline-none"
                />
                <kbd className="text-[10px] font-mono text-slate-400 dark:text-emerald-200/65 px-1.5 py-0.5 rounded border border-slate-200 dark:border-emerald-300/15">
                  ESC
                </kbd>
              </div>

              <div className="p-2">
                {results.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 dark:text-emerald-200/55">No matching pages.</div>
                ) : (
                  results.map((item, idx) => {
                    const Icon = item.icon;
                    const highlighted = idx === activeIdx;
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => goTo(item.href)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                          highlighted ? "bg-indigo-50 dark:bg-emerald-500/15" : ""
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 ${
                            highlighted ? "text-indigo-600 dark:text-emerald-300" : "text-slate-400 dark:text-emerald-200/55"
                          }`}
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block text-[13px] font-medium">{item.label}</span>
                          <span className="block text-[11px] text-slate-400 dark:text-emerald-200/55">{item.desc}</span>
                        </span>
                        {highlighted && <CornerDownLeft className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/70" />}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="px-4 py-2 border-t border-slate-200/70 dark:border-emerald-300/[0.10] flex items-center gap-4 text-[11px] text-slate-400 dark:text-emerald-200/55">
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
                <span>Ctrl+B Sidebar</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
