"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ShieldAlert, Sparkles } from "lucide-react";
import {
  apiRequest,
  getStoredToken,
  getStoredUser,
  logoutSession,
  USER_UPDATED_EVENT,
  USER_STORAGE_KEY,
} from "@/lib/api";
import { APPLE_PAGE_VARIANTS } from "@/config/motion";
import { AccessProvider, useAccess } from "@/providers/AccessProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { useToast } from "@/providers/ToastProvider";
import { RealtimeProvider, useRealtime } from "@/providers/RealtimeProvider";
import Sidebar from "@/components/layout/Sidebar";
import TopBar from "@/components/layout/TopBar";
import type { DashboardSummary, UserProfile, WorkspaceStats } from "@/types";

const CommandPalette = dynamic(() => import("@/components/layout/CommandPalette"), {
  ssr: false,
});
const ShortcutsModal = dynamic(() => import("@/components/layout/ShortcutsModal"), {
  ssr: false,
});
const LiveChatDock = dynamic(() => import("@/modules/live-chat/LiveChatDock"), {
  ssr: false,
});

const SIDEBAR_KEY = "novaerp_sidebar_collapsed";

export default function ErpShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const { preference, density, toggleTheme, setTheme, setDensity } = useTheme();

  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [stats, setStats] = useState<WorkspaceStats>({
    devices: 0,
    verified: 0,
    events: 0,
    activeUsers: 0,
    companyName: "NovaERP",
  });

  const chordRef = useRef<{ key: string; time: number } | null>(null);

  const handleCopyEmail = useCallback(() => {
    if (!user?.email) return;
    navigator.clipboard
      ?.writeText(user.email)
      .then(() => {
        setCopiedEmail(true);
        toast({ title: "Email copied", description: user.email, variant: "info" });
        setTimeout(() => setCopiedEmail(false), 1800);
      })
      .catch(() => {});
  }, [toast, user?.email]);

  const handleLogout = useCallback(async () => {
    await logoutSession();
    router.replace("/login");
  }, [router]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      return next;
    });
  }, []);

  useEffect(() => {
    if (!getStoredToken()) {
      router.replace("/login");
      return;
    }
    setUser(getStoredUser<UserProfile>());
    setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "1");
    setReady(true);

    // Keep cached user profile (including avatar_url) synced with PostgreSQL
    apiRequest<UserProfile>("/auth/me")
      .then((fresh) => {
        setUser(fresh);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(fresh));
      })
      .catch(() => {});

    const onUserUpdated = () => {
      setUser(getStoredUser<UserProfile>());
    };
    window.addEventListener(USER_UPDATED_EVENT, onUserUpdated);

    apiRequest<DashboardSummary>("/dashboard/summary")
      .then((res) => {
        const events = res.recent_security_events || [];
        setStats({
          devices: res.kpis?.trusted_devices ?? 0,
          verified: res.kpis?.verified_otps ?? 0,
          activeUsers: res.kpis?.active_users ?? 0,
          events: events.length,
          companyName: res.company_name || "NovaERP",
          latestEventDevice: events[0]?.device_name,
          latestEventStatus: events[0]?.status,
        });
      })
      .catch(() => {});

    return () => {
      window.removeEventListener(USER_UPDATED_EVENT, onUserUpdated);
    };
  }, [router]);

  // Global keyboard shortcuts (Ctrl+K, Ctrl+B, Alt+T, ?)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      const mod = e.metaKey || e.ctrlKey;
      const lower = e.key.toLowerCase();

      if (mod && lower === "k") {
        e.preventDefault();
        setSearchOpen((p) => !p);
        setShortcutsOpen(false);
        return;
      }
      if (mod && lower === "b") {
        e.preventDefault();
        toggleCollapsed();
        return;
      }
      if (e.altKey && lower === "t") {
        e.preventDefault();
        toggleTheme();
        return;
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setShortcutsOpen(false);
        setMobileOpen(false);
        return;
      }

      if (isTyping || mod || e.altKey) return;

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed, toggleTheme]);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7fc] dark:bg-[#040d0a] workspace-ambient">
        <div className="flex flex-col items-center gap-3">
          <div className="relative h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-emerald-100/80">
            <div className="h-3.5 w-3.5 rounded-full border-2 border-indigo-600 dark:border-emerald-400 border-t-transparent animate-spin" />
            Preparing Commerce OS workspace...
          </div>
        </div>
      </div>
    );
  }

  return (
    <AccessProvider user={user}>
      <RealtimeProvider user={user}>
        <ErpShellInner
          pathname={pathname}
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          searchOpen={searchOpen}
          shortcutsOpen={shortcutsOpen}
          copiedEmail={copiedEmail}
          user={user}
          stats={stats}
          preference={preference}
          density={density}
          chordRef={chordRef}
          setMobileOpen={setMobileOpen}
          setSearchOpen={setSearchOpen}
          setShortcutsOpen={setShortcutsOpen}
          toggleCollapsed={toggleCollapsed}
          handleCopyEmail={handleCopyEmail}
          handleLogout={handleLogout}
          onNavigate={(href) => router.push(href)}
          onSetTheme={(t) => {
            setTheme(t);
            toast({ title: `Theme switched to ${t}`, variant: "info" });
          }}
          onSetDensity={(d) => {
            setDensity(d);
            toast({ title: `Interface density set to ${d}`, variant: "info" });
          }}
        >
          {children}
        </ErpShellInner>
      </RealtimeProvider>
    </AccessProvider>
  );
}

function ErpShellInner({
  children,
  pathname,
  collapsed,
  mobileOpen,
  searchOpen,
  shortcutsOpen,
  copiedEmail,
  user,
  stats,
  preference,
  density,
  chordRef,
  setMobileOpen,
  setSearchOpen,
  setShortcutsOpen,
  toggleCollapsed,
  handleCopyEmail,
  handleLogout,
  onNavigate,
  onSetTheme,
  onSetDensity,
}: {
  children: React.ReactNode;
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  searchOpen: boolean;
  shortcutsOpen: boolean;
  copiedEmail: boolean;
  user: UserProfile | null;
  stats: WorkspaceStats;
  preference: ReturnType<typeof useTheme>["preference"];
  density: ReturnType<typeof useTheme>["density"];
  chordRef: React.MutableRefObject<{ key: string; time: number } | null>;
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShortcutsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleCollapsed: () => void;
  handleCopyEmail: () => void;
  handleLogout: () => void;
  onNavigate: (href: string) => void;
  onSetTheme: (t: ReturnType<typeof useTheme>["preference"]) => void;
  onSetDensity: (d: ReturnType<typeof useTheme>["density"]) => void;
}) {
  const { toggleDock } = useRealtime();
  const { toast } = useToast();
  const {
    loading: accessLoading,
    allowedNavItems,
    canAccessPath,
    primaryRoleLabel,
    idleTimeoutMinutes,
  } = useAccess();

  // Dynamic policy-driven idle session inactivity auto-logout
  useEffect(() => {
    if (!idleTimeoutMinutes || idleTimeoutMinutes <= 0) return;
    const timeoutMs = idleTimeoutMinutes * 60 * 1000;
    let timer = setTimeout(() => {
      toast({
        title: "Session expired due to inactivity",
        description: `Signed out automatically after ${idleTimeoutMinutes} minute(s) idle per Security Policy.`,
        variant: "info",
      });
      void handleLogout();
    }, timeoutMs);

    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        toast({
          title: "Session expired due to inactivity",
          description: `Signed out automatically after ${idleTimeoutMinutes} minute(s) idle per Security Policy.`,
          variant: "info",
        });
        void handleLogout();
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = ["mousemove", "keydown", "mousedown", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [handleLogout, idleTimeoutMinutes, toast]);

  useEffect(() => {
    const onChordAndChat = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        toggleDock();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const lower = e.key.toLowerCase();
      const now = Date.now();
      if (lower === "g") {
        chordRef.current = { key: "g", time: now };
        return;
      }
      if (chordRef.current && chordRef.current.key === "g" && now - chordRef.current.time < 900) {
        chordRef.current = null;
        const matched = allowedNavItems.find((item) => item.chordKey === lower);
        if (matched) onNavigate(matched.href);
      }
    };
    window.addEventListener("keydown", onChordAndChat);
    return () => window.removeEventListener("keydown", onChordAndChat);
  }, [allowedNavItems, chordRef, onNavigate, toggleDock]);

  const routeAllowed = !accessLoading && canAccessPath(pathname);

  return (
    <div className="min-h-screen flex bg-[#f4f7fc] dark:bg-[#040d0a] workspace-ambient text-slate-900 dark:text-slate-100">
      <Sidebar
        pathname={pathname}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        user={user}
        stats={stats}
        onToggleCollapsed={toggleCollapsed}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenCommandPalette={() => setSearchOpen(true)}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          pathname={pathname}
          collapsed={collapsed}
          user={user}
          stats={stats}
          copiedEmail={copiedEmail}
          onOpenMobile={() => setMobileOpen(true)}
          onExpandSidebar={toggleCollapsed}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onCopyEmail={handleCopyEmail}
          onLogout={handleLogout}
        />

        <main className="flex-1 w-full p-2 sm:p-3 flex flex-col">
          <motion.div
            key={pathname}
            variants={APPLE_PAGE_VARIANTS}
            initial="hidden"
            animate="visible"
            className="flex-1 w-full flex flex-col"
          >
            {accessLoading ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-emerald-200/70">
                  <div className="h-4 w-4 rounded-full border-2 border-indigo-600 dark:border-emerald-400 border-t-transparent animate-spin" />
                  Verifying workspace permissions...
                </div>
              </div>
            ) : routeAllowed ? (
              children
            ) : (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="surface-card rounded-2xl p-8 max-w-md w-full text-center space-y-4">
                  <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-400/30 flex items-center justify-center text-rose-600 dark:text-rose-300">
                    <ShieldAlert className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-emerald-50">
                      Access Denied (403)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-emerald-200/65 leading-relaxed">
                      Your assigned role{" "}
                      <span className="font-semibold text-slate-700 dark:text-emerald-100">
                        {primaryRoleLabel}
                      </span>{" "}
                      does not have permission to view{" "}
                      <code className="font-mono text-[11px] text-rose-600 dark:text-rose-300">
                        {pathname}
                      </code>
                      .
                    </p>
                  </div>
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center justify-center rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-4 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald"
                  >
                    Return to Command Overview
                  </Link>
                </div>
              </div>
            )}
          </motion.div>
        </main>
      </div>

      <LiveChatDock />

      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={onNavigate}
        onToggleSidebar={toggleCollapsed}
        onCopyEmail={handleCopyEmail}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onLogout={handleLogout}
        themePreference={preference}
        onSetTheme={onSetTheme}
        density={density}
        onSetDensity={onSetDensity}
        userEmail={user?.email}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
