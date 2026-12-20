"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { apiRequest, getStoredToken, getStoredUser, logoutSession } from "@/lib/api";
import { NAV_ITEMS } from "@/config/navigation";
import { EASE_CURVE } from "@/config/motion";
import { useTheme } from "@/providers/ThemeProvider";
import { useToast } from "@/providers/ToastProvider";
import Sidebar from "@/components/layout/Sidebar";
import TopBar from "@/components/layout/TopBar";
import type { DashboardSummary, UserProfile, WorkspaceStats } from "@/types";

const CommandPalette = dynamic(() => import("@/components/layout/CommandPalette"), {
  ssr: false,
});
const ShortcutsModal = dynamic(() => import("@/components/layout/ShortcutsModal"), {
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
  }, [router]);

  // Global keyboard shortcuts (Ctrl+K, Ctrl+B, Alt+T, ?, and G + chord)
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
        return;
      }

      const now = Date.now();
      if (lower === "g") {
        chordRef.current = { key: "g", time: now };
        return;
      }
      if (chordRef.current && chordRef.current.key === "g" && now - chordRef.current.time < 900) {
        chordRef.current = null;
        const matched = NAV_ITEMS.find((item) => item.chordKey === lower);
        if (matched) router.push(matched.href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, toggleCollapsed, toggleTheme]);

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
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: EASE_CURVE }}
            className="flex-1 w-full flex flex-col"
          >
            {children}
          </motion.div>
        </main>
      </div>

      {searchOpen && (
        <CommandPalette
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onNavigate={(href) => router.push(href)}
          onToggleSidebar={toggleCollapsed}
          onCopyEmail={handleCopyEmail}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onLogout={handleLogout}
          themePreference={preference}
          onSetTheme={(t) => {
            setTheme(t);
            toast({ title: `Theme switched to ${t}`, variant: "info" });
          }}
          density={density}
          onSetDensity={(d) => {
            setDensity(d);
            toast({ title: `Interface density set to ${d}`, variant: "info" });
          }}
          userEmail={user?.email}
        />
      )}

      {shortcutsOpen && (
        <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      )}
    </div>
  );
}
