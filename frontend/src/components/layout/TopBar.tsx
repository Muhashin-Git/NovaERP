"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Command,
  Copy,
  Download,
  Keyboard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  Moon,
  PanelLeftOpen,
  Plus,
  Radio,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  WifiOff,
} from "lucide-react";
import { getNavByPath } from "@/config/navigation";
import { APPLE_POPOVER_VARIANTS } from "@/config/motion";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { formatRelativeTime } from "@/lib/format";
import { findErpScreenByPath } from "@/modules/shared/registry";
import { useAccess } from "@/providers/AccessProvider";
import { usePwa } from "@/providers/PwaProvider";
import { useRealtime } from "@/providers/RealtimeProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { useToast } from "@/providers/ToastProvider";
import ThemeToggle from "@/components/ui/ThemeToggle";
import type { UserProfile, WorkspaceStats } from "@/types";

interface TopBarProps {
  pathname: string;
  collapsed: boolean;
  user: UserProfile | null;
  stats: WorkspaceStats;
  copiedEmail: boolean;
  onOpenMobile: () => void;
  onExpandSidebar: () => void;
  onOpenSearch: () => void;
  onOpenShortcuts: () => void;
  onCopyEmail: () => void;
  onLogout: () => void;
}

export default function TopBar({
  pathname,
  collapsed,
  user,
  stats,
  copiedEmail,
  onOpenMobile,
  onExpandSidebar,
  onOpenSearch,
  onOpenShortcuts,
  onCopyEmail,
  onLogout,
}: TopBarProps) {
  const { preference, density, setTheme, setDensity } = useTheme();
  const { toast } = useToast();
  const { allowedNavItems, canAccessPath, primaryRoleLabel, getDynamicLabel } = useAccess();
  const { isOnline, canInstall, promptInstall } = usePwa();

  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<"all" | "unread">("all");
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadIds, setUnreadIds] = useState<string[]>(["session", "otp", "devices"]);

  const {
    status: wsStatus,
    connected: wsConnected,
    onlineUsers: wsOnlineUsers,
    notifications: wsNotifs,
    unreadNotifCount: wsUnreadCount,
    sendingTest: wsSendingTest,
    markNotifRead: markWsRead,
    markAllNotifsRead: markAllWsRead,
    sendTestAlert: sendWsTestAlert,
    totalChatUnread,
    dockOpen: chatDockOpen,
    toggleDock: toggleChatDock,
  } = useRealtime();

  const quickRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (quickRef.current && !quickRef.current.contains(target)) setQuickOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setQuickOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const currentNav = getNavByPath(pathname);
  const erpMatch = findErpScreenByPath(pathname);
  const CurrentIcon = currentNav.icon;

  const notifications = useMemo(() => {
    const liveMapped = wsNotifs.map((n) => ({
      id: n.id,
      title: n.title,
      desc: n.message,
      time: formatRelativeTime(n.created_at),
      href: n.href || "/dashboard",
      tone:
        n.severity === "success"
          ? ("emerald" as const)
          : n.severity === "error" || n.severity === "warning"
          ? ("amber" as const)
          : ("sky" as const),
      icon:
        n.severity === "success"
          ? CheckCircle2
          : n.severity === "error" || n.severity === "warning"
          ? AlertTriangle
          : Radio,
      isLive: true,
      isUnread: user?.user_no ? !n.read_by.includes(user.user_no) : false,
    }));

    const systemAlerts = [
      {
        id: "session",
        title: "Zero-Trust session verified",
        desc: "Authenticated with rotated JWT + JTI revocation guard.",
        time: "Active now",
        href: "/dashboard",
        tone: "emerald" as const,
        icon: CheckCircle2,
        isLive: false,
        isUnread: unreadIds.includes("session"),
      },
      {
        id: "devices",
        title: `${stats.devices} trusted ${stats.devices === 1 ? "device" : "devices"} registered`,
        desc: "Unrecognized endpoints automatically trigger Email OTP.",
        time: "PostgreSQL live",
        href: "/settings",
        tone: "indigo" as const,
        icon: ShieldCheck,
        isLive: false,
        isUnread: unreadIds.includes("devices"),
      },
      {
        id: "otp",
        title: stats.latestEventDevice
          ? `Latest OTP: ${stats.latestEventStatus || "VERIFIED"}`
          : "Email OTP protection armed",
        desc: stats.latestEventDevice
          ? `Recorded for ${stats.latestEventDevice}`
          : "6-digit SHA-256 hashed verification enabled.",
        time: `${stats.verified} verified`,
        href: canAccessPath("/user-access-control/reports/audit-security")
          ? "/user-access-control/reports/audit-security"
          : "/settings",
        tone: "sky" as const,
        icon: Activity,
        isLive: false,
        isUnread: unreadIds.includes("otp"),
      },
    ];

    return [...liveMapped, ...systemAlerts];
  }, [stats, unreadIds, user?.user_no, wsNotifs]);

  const totalUnreadCount = unreadIds.length + wsUnreadCount;

  const visibleNotifs =
    notifTab === "unread" ? notifications.filter((n) => n.isUnread) : notifications;

  return (
    <header className="sticky top-0 z-20 h-[64px] bg-white/85 dark:bg-[#05110e]/85 backdrop-blur-2xl border-b border-slate-200/80 dark:border-emerald-300/[0.09] px-3 sm:px-4 flex items-center justify-between gap-3">
      {/* Left: Mobile Trigger + Collapsed Sidebar Expand + Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden h-9 w-9 rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.12] bg-white/80 dark:bg-emerald-300/[0.05] text-slate-600 dark:text-emerald-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-emerald-300/[0.10] transition"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        {collapsed && (
          <button
            type="button"
            onClick={onExpandSidebar}
            title="Expand sidebar (Ctrl+B)"
            aria-label="Expand sidebar"
            className="hidden lg:inline-flex h-9 w-9 rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.12] bg-white/80 dark:bg-emerald-300/[0.05] text-slate-500 dark:text-emerald-200/75 hover:text-slate-900 dark:hover:text-emerald-50 hover:border-indigo-300 dark:hover:border-emerald-400/35 items-center justify-center transition"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-center gap-2 text-[13px] min-w-0">
          <span className="hidden sm:inline-flex h-8 w-8 rounded-xl bg-indigo-50/90 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 items-center justify-center shrink-0">
            <CurrentIcon className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12.5px] leading-tight">
              <Link
                href={erpMatch?.screen ? erpMatch.moduleDef.href : "/dashboard"}
                className="text-slate-400 dark:text-emerald-200/55 hover:text-slate-700 dark:hover:text-emerald-100 hidden md:inline transition-colors truncate"
              >
                {erpMatch?.screen ? erpMatch.moduleDef.label : currentNav.section}
              </Link>
              <ChevronRight className="h-3 w-3 text-slate-300 dark:text-emerald-300/35 hidden md:inline shrink-0" />
              {erpMatch?.screen && (
                <>
                  <span className="text-slate-400 dark:text-emerald-200/55 hidden xl:inline shrink-0">
                    {erpMatch.screen.subGroup
                      ? `${erpMatch.screen.group} · ${erpMatch.screen.subGroup}`
                      : erpMatch.screen.group}
                  </span>
                  <ChevronRight className="h-3 w-3 text-slate-300 dark:text-emerald-300/35 hidden xl:inline shrink-0" />
                </>
              )}
              <span className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                {erpMatch?.screen
                  ? getDynamicLabel(erpMatch.screen.href, erpMatch.screen.label)
                  : getDynamicLabel(currentNav.href, currentNav.label)}
              </span>
            </div>
            <p className="hidden xl:block text-[11px] text-slate-400 dark:text-emerald-200/50 truncate leading-tight mt-0.5">
              {erpMatch?.screen ? erpMatch.screen.description : currentNav.desc}
            </p>
          </div>
        </div>
      </div>

      {/* Right: Search + Status + Quick Jump + Theme + Alerts + Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden md:flex items-center gap-2.5 w-52 lg:w-64 xl:w-72 h-9 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.13] bg-white/90 dark:bg-emerald-300/[0.05] hover:border-indigo-300/85 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.10] px-3 text-xs text-slate-400 dark:text-emerald-200/60 shadow-xs transition-all"
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-emerald-300/70" />
          <span className="flex-1 text-left truncate">Search commands &amp; modules...</span>
          <kbd className="kbd-chip">
            <Command className="h-2.5 w-2.5" />K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="md:hidden h-9 w-9 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.13] bg-white/85 dark:bg-emerald-300/[0.06] text-slate-600 dark:text-emerald-100 flex items-center justify-center"
          aria-label="Search commands"
        >
          <Search className="h-4 w-4" />
        </button>

        {!isOnline ? (
          <div
            title="Network unavailable — cached screens & POS offline queue remain active"
            className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-amber-200/85 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/[0.12] px-2.5 sm:px-3 text-[11px] font-semibold text-amber-700 dark:text-amber-200"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Offline</span>
          </div>
        ) : (
          <div className="hidden 2xl:inline-flex items-center gap-2 h-9 rounded-xl border border-emerald-200/75 dark:border-emerald-400/20 bg-emerald-50/75 dark:bg-emerald-500/[0.09] px-3 text-[11px] font-semibold text-emerald-700 dark:text-emerald-200">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 dark:bg-emerald-400" />
            </span>
            Enterprise OS Live
          </div>
        )}

        {canInstall && (
          <button
            type="button"
            onClick={async () => {
              const outcome = await promptInstall();
              if (outcome === "accepted") {
                toast({
                  title: "NovaERP app installed",
                  description: "Launch anytime from your desktop or home screen.",
                  variant: "success",
                });
              }
            }}
            title="Install NovaERP as a desktop or mobile app"
            aria-label="Install NovaERP App"
            className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-indigo-200/85 dark:border-emerald-400/30 bg-indigo-50/85 dark:bg-emerald-500/15 hover:bg-indigo-100/85 dark:hover:bg-emerald-500/25 px-2.5 sm:px-3 text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-200 shadow-xs transition-all active:scale-95"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Install App</span>
          </button>
        )}

        {/* Quick Jump Popover */}
        <div ref={quickRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setQuickOpen((p) => !p);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            title="Quick jump"
            aria-label="Quick jump"
            aria-expanded={quickOpen}
            className="h-9 w-9 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/90 dark:bg-emerald-300/[0.06] text-slate-600 dark:text-emerald-100 hover:border-indigo-300/80 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.12] flex items-center justify-center shadow-xs transition-all"
          >
            <Plus
              className={`h-4 w-4 transition-transform duration-200 ${
                quickOpen ? "rotate-45 text-indigo-600 dark:text-emerald-300" : ""
              }`}
            />
          </button>

          <AnimatePresence>
            {quickOpen && (
              <motion.div
                variants={APPLE_POPOVER_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="absolute right-0 mt-2.5 w-60 origin-top-right rounded-2xl glass-elevated overflow-hidden z-50 will-change-transform"
              >
                <div className="top-sheen" />
                <div className="px-3.5 py-2.5 border-b border-slate-200/70 dark:border-emerald-300/[0.10] text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-emerald-200/55">
                  Quick Jump
                </div>
                <div className="p-1.5 space-y-0.5 max-h-80 overflow-y-auto">
                  {allowedNavItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setQuickOpen(false)}
                      className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-emerald-100 hover:bg-slate-100/85 dark:hover:bg-emerald-300/[0.08] transition"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <item.icon className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <kbd className="kbd-chip shrink-0">{item.shortcut}</kbd>
                    </Link>
                  ))}
                  <div className="my-1 border-t border-slate-200/70 dark:border-emerald-300/[0.09]" />
                  <button
                    type="button"
                    onClick={() => {
                      setQuickOpen(false);
                      onOpenShortcuts();
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-emerald-100 hover:bg-slate-100/85 dark:hover:bg-emerald-300/[0.08] transition"
                  >
                    <span className="flex items-center gap-2.5">
                      <Keyboard className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/65" />
                      Keyboard Shortcuts
                    </span>
                    <kbd className="kbd-chip">?</kbd>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <ThemeToggle compact />

        {/* Live Chat Quick Toggle */}
        <button
          type="button"
          onClick={toggleChatDock}
          title={
            wsConnected
              ? `Live Chat (${wsOnlineUsers} online · Alt+C)`
              : "Live Chat (Alt+C)"
          }
          aria-label="Toggle Live Chat"
          aria-expanded={chatDockOpen}
          className={`relative h-9 w-9 rounded-xl border flex items-center justify-center shadow-xs transition-all ${
            chatDockOpen || pathname.startsWith("/chat")
              ? "bg-indigo-50 dark:bg-emerald-500/20 border-indigo-300/90 dark:border-emerald-400/45 text-indigo-600 dark:text-emerald-200"
              : "border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/90 dark:bg-emerald-300/[0.06] text-slate-600 dark:text-emerald-100 hover:border-indigo-300/80 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.12]"
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          {totalChatUnread > 0 ? (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 rounded-full bg-indigo-600 dark:bg-emerald-500 px-1 text-[9.5px] font-bold text-white flex items-center justify-center tabular-nums ring-2 ring-white dark:ring-[#05110e]">
              {totalChatUnread > 9 ? "9+" : totalChatUnread}
            </span>
          ) : (
            wsConnected && (
              <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
            )
          )}
        </button>

        {/* Alerts Popover */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((p) => !p);
              setProfileOpen(false);
              setQuickOpen(false);
            }}
            className="relative h-9 w-9 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/90 dark:bg-emerald-300/[0.06] text-slate-600 dark:text-emerald-100 hover:border-indigo-300/80 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.12] flex items-center justify-center shadow-xs transition-all"
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Bell className="h-4 w-4" />
            {totalUnreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 dark:bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600 dark:bg-emerald-400" />
              </span>
            )}
          </button>

          <AnimatePresence>
            {notifOpen && (
              <motion.div
                variants={APPLE_POPOVER_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="absolute right-0 mt-2.5 w-[340px] origin-top-right rounded-2xl glass-elevated overflow-hidden z-50 will-change-transform"
              >
                <div className="top-sheen" />
                <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200/75 dark:border-emerald-300/[0.10]">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50">
                      Workspace Alerts
                    </span>
                    <span
                      title={
                        wsConnected
                          ? `${wsOnlineUsers} online via WebSocket`
                          : `WebSocket ${wsStatus}`
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold ${
                        wsConnected
                          ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/70 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300"
                          : "bg-slate-100 dark:bg-emerald-300/[0.08] border-slate-200/70 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/60"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          wsConnected
                            ? "bg-emerald-500 dark:bg-emerald-400"
                            : "bg-amber-400"
                        }`}
                      />
                      {wsConnected ? `WS Live (${wsOnlineUsers})` : "WS Offline"}
                    </span>
                    {totalUnreadCount > 0 && (
                      <span className="rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-emerald-300 tabular-nums">
                        {totalUnreadCount} new
                      </span>
                    )}
                  </div>
                  {totalUnreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setUnreadIds([]);
                        markAllWsRead();
                        toast({ title: "All alerts marked as read", variant: "info" });
                      }}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="px-3 pt-2.5 pb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(["all", "unread"] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setNotifTab(tab)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                          notifTab === tab
                            ? "bg-indigo-50 dark:bg-emerald-500/15 text-indigo-700 dark:text-emerald-200"
                            : "text-slate-500 dark:text-emerald-200/55 hover:text-slate-800 dark:hover:text-emerald-100"
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={wsSendingTest}
                    onClick={() => void sendWsTestAlert()}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-500/10 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20 disabled:opacity-50 transition"
                  >
                    <Send className="h-2.5 w-2.5" />
                    {wsSendingTest ? "Sending..." : "Test WS"}
                  </button>
                </div>

                <div className="p-2 space-y-1 max-h-72 overflow-y-auto">
                  {visibleNotifs.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 dark:text-emerald-200/55">
                      You&apos;re all caught up.
                    </div>
                  ) : (
                    visibleNotifs.map((n) => {
                      const isUnread = n.isUnread;
                      const toneClass =
                        n.tone === "emerald"
                          ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/70 dark:border-emerald-400/25 text-emerald-600 dark:text-emerald-300"
                          : n.tone === "amber"
                          ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200/70 dark:border-amber-400/25 text-amber-600 dark:text-amber-300"
                          : n.tone === "sky"
                          ? "bg-sky-50 dark:bg-teal-500/15 border-sky-200/70 dark:border-teal-400/25 text-sky-600 dark:text-teal-300"
                          : "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/70 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300";
                      return (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => {
                            if (n.isLive) {
                              markWsRead(n.id);
                            } else {
                              setUnreadIds((prev) => prev.filter((id) => id !== n.id));
                            }
                            setNotifOpen(false);
                          }}
                          className="flex gap-3 rounded-xl p-2.5 hover:bg-slate-50 dark:hover:bg-emerald-300/[0.06] transition"
                        >
                          <span
                            className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${toneClass}`}
                          >
                            <n.icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                                {n.title}
                              </span>
                              {isUnread && (
                                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-emerald-400 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-emerald-100/65 mt-0.5 leading-snug">
                              {n.desc}
                            </div>
                            <div className="text-[10px] font-medium text-slate-400 dark:text-emerald-200/45 mt-1">
                              {n.time}
                            </div>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </div>

                {canAccessPath("/user-access-control/reports/audit-security") && (
                  <div className="px-3.5 py-2.5 border-t border-slate-200/70 dark:border-emerald-300/[0.10] bg-slate-50/60 dark:bg-emerald-300/[0.025]">
                    <Link
                      href="/user-access-control/reports/audit-security"
                      onClick={() => setNotifOpen(false)}
                      className="flex items-center justify-center gap-1 text-[11.5px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
                    >
                      View full audit stream
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="h-5 w-px bg-slate-200/90 dark:bg-emerald-300/[0.12] mx-0.5" />

        {/* Account Popover */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((p) => !p);
              setNotifOpen(false);
              setQuickOpen(false);
            }}
            aria-label="User account menu"
            aria-expanded={profileOpen}
            className={`flex items-center gap-2 rounded-full pl-1 pr-1 sm:pr-2.5 py-1 border transition-all focus:outline-none ${
              profileOpen
                ? "bg-white dark:bg-emerald-300/[0.10] border-indigo-400/80 dark:border-emerald-400/50 ring-2 ring-indigo-500/20 dark:ring-emerald-400/25"
                : "bg-white/85 dark:bg-emerald-300/[0.05] border-slate-200/85 dark:border-emerald-300/[0.14] hover:border-indigo-300/80 dark:hover:border-emerald-400/35"
            }`}
          >
            <UserAvatar src={user?.avatar_url} name={user?.full_name} size="xs" shape="circle" />
            <span className="hidden sm:block text-xs font-semibold text-slate-800 dark:text-emerald-50 max-w-[110px] truncate">
              {user?.full_name?.split(" ")[0] || "Admin"}
            </span>
            <ChevronDown
              className={`hidden sm:block h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 transition-transform ${
                profileOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                variants={APPLE_POPOVER_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="absolute right-0 mt-2.5 w-[336px] origin-top-right rounded-2xl glass-elevated overflow-hidden z-50 will-change-transform"
              >
                <div className="top-sheen" />

                <div className="p-4 pb-3.5 bg-gradient-to-b from-slate-50/95 via-slate-50/35 to-transparent dark:from-emerald-300/[0.06] dark:via-emerald-300/[0.02] dark:to-transparent">
                  <div className="flex items-center gap-3">
                    <div className="relative h-11 w-11 shrink-0">
                      <UserAvatar
                        src={user?.avatar_url}
                        name={user?.full_name}
                        size="md"
                        shape="circle"
                        className="h-11 w-11 shadow-sm"
                      />
                      <span
                        title="Online"
                        className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 dark:bg-emerald-400 ring-2 ring-white dark:ring-[#09201a]"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold tracking-tight text-slate-900 dark:text-emerald-50 truncate">
                          {user?.full_name || "Administrator"}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-emerald-200 shrink-0">
                          {primaryRoleLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                        <span className="text-xs text-slate-500 dark:text-emerald-100/70 truncate">
                          {user?.email}
                        </span>
                        {user?.email && (
                          <button
                            type="button"
                            onClick={onCopyEmail}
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

                  {/* Live Telemetry Strip */}
                  <div className="mt-3.5 rounded-xl bg-white dark:bg-emerald-300/[0.045] border border-slate-200/80 dark:border-emerald-300/[0.11] overflow-hidden">
                    <div className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300 shrink-0" />
                        <span className="text-[11.5px] font-semibold text-slate-700 dark:text-emerald-50 truncate">
                          {stats.companyName}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-md bg-slate-100 dark:bg-emerald-300/[0.09] px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-500 dark:text-emerald-200/75">
                        #{user?.company_no ?? 1}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 divide-x divide-slate-200/70 dark:divide-emerald-300/[0.09] border-t border-slate-200/70 dark:border-emerald-300/[0.09] bg-slate-50/55 dark:bg-emerald-300/[0.025]">
                      <Link
                        href="/settings"
                        onClick={() => setProfileOpen(false)}
                        className="py-2 px-2 text-center hover:bg-slate-100/75 dark:hover:bg-emerald-300/[0.06] transition"
                      >
                        <div className="text-[13px] font-bold tabular-nums text-slate-900 dark:text-emerald-50 leading-none">
                          {stats.devices}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-emerald-200/60 mt-1 leading-none">
                          Devices
                        </div>
                      </Link>
                      <Link
                        href={
                          canAccessPath("/user-access-control/reports/audit-security")
                            ? "/user-access-control/reports/audit-security"
                            : "/settings"
                        }
                        onClick={() => setProfileOpen(false)}
                        className="py-2 px-2 text-center hover:bg-slate-100/75 dark:hover:bg-emerald-300/[0.06] transition"
                      >
                        <div className="text-[13px] font-bold tabular-nums text-slate-900 dark:text-emerald-50 leading-none">
                          {stats.verified}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-emerald-200/60 mt-1 leading-none">
                          Verified
                        </div>
                      </Link>
                      <div className="py-2 px-2 text-center">
                        <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 leading-none">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                          2FA On
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-emerald-200/60 mt-1 leading-none">
                          Zero-Trust
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Account Links */}
                <div className="px-2 pb-2 space-y-0.5">
                  {[
                    {
                      href: "/dashboard",
                      label: "Command Overview",
                      desc: "Commerce OS & session telemetry",
                      icon: LayoutDashboard,
                    },
                    {
                      href: "/user-access-control",
                      label: "User & Security Control",
                      desc: "IAM, RBAC/ABAC, sessions & audit",
                      icon: ShieldCheck,
                      badge: `${stats.devices} devices`,
                    },
                    {
                      href: canAccessPath("/user-access-control/reports/audit-security")
          ? "/user-access-control/reports/audit-security"
          : "/settings",
                      label: "Audit & Security Alerts",
                      desc: "SHA-256 tamper-resistant audit trail",
                      icon: Activity,
                    },
                    {
                      href: "/settings",
                      label: "Workspace Settings",
                      desc: "Identity, theme & density",
                      icon: Settings,
                    },
                  ]
                    .filter((item) => canAccessPath(item.href))
                    .map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setProfileOpen(false)}
                      className="group flex items-center gap-3 px-2.5 py-2 rounded-xl text-slate-700 dark:text-emerald-100 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.07] transition-colors"
                    >
                      <span className="h-8 w-8 rounded-lg bg-slate-50 dark:bg-emerald-300/[0.06] border border-slate-200/75 dark:border-emerald-300/[0.11] text-slate-500 dark:text-emerald-200/70 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 flex items-center justify-center shrink-0 transition-colors">
                        <item.icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12.5px] font-semibold text-slate-800 dark:text-emerald-50 leading-tight">
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-slate-400 dark:text-emerald-200/55 truncate mt-0.5 leading-tight">
                          {item.desc}
                        </span>
                      </span>
                      {item.badge ? (
                        <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                          {item.badge}
                        </span>
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-emerald-300/35 shrink-0" />
                      )}
                    </Link>
                  ))}
                </div>

                {/* Inline Appearance & Density */}
                <div className="px-4 py-2.5 border-t border-slate-200/70 dark:border-emerald-300/[0.10] space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11.5px] font-semibold text-slate-600 dark:text-emerald-100/80">
                      Theme
                    </span>
                    <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-emerald-300/[0.07] p-0.5 border border-slate-200/70 dark:border-emerald-300/[0.11]">
                      {[
                        { id: "light" as const, label: "Light", icon: Sun },
                        { id: "dark" as const, label: "Dark", icon: Moon },
                        { id: "system" as const, label: "Auto", icon: Monitor },
                      ].map((mode) => {
                        const active = preference === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setTheme(mode.id)}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold transition-all ${
                              active
                                ? "bg-white dark:bg-[#10362b] text-slate-900 dark:text-emerald-50 shadow-xs ring-1 ring-slate-200/80 dark:ring-emerald-300/25"
                                : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100"
                            }`}
                          >
                            <mode.icon className="h-3 w-3" />
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11.5px] font-semibold text-slate-600 dark:text-emerald-100/80">
                      Density
                    </span>
                    <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-emerald-300/[0.07] p-0.5 border border-slate-200/70 dark:border-emerald-300/[0.11]">
                      {(["comfortable", "compact"] as const).map((d) => {
                        const active = density === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDensity(d)}
                            className={`rounded-md px-2.5 py-1 text-[10.5px] font-semibold capitalize transition-all ${
                              active
                                ? "bg-white dark:bg-[#10362b] text-slate-900 dark:text-emerald-50 shadow-xs ring-1 ring-slate-200/80 dark:ring-emerald-300/25"
                                : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100"
                            }`}
                          >
                            {d}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="p-2 border-t border-slate-200/70 dark:border-emerald-300/[0.10] bg-slate-50/55 dark:bg-emerald-300/[0.02]">
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full group flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-[12.5px] font-semibold text-slate-600 dark:text-emerald-100/80 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50/90 dark:hover:bg-rose-500/15 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <LogOut className="h-4 w-4 text-slate-400 dark:text-emerald-200/60 group-hover:text-rose-600 dark:group-hover:text-rose-300 transition-colors" />
                      <span>Sign out</span>
                    </span>
                    <span className="text-[11px] font-normal text-slate-400 dark:text-emerald-200/50 group-hover:text-rose-500/80 dark:group-hover:text-rose-300/85">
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
  );
}
