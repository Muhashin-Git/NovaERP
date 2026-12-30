"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, ShoppingBag, Sparkles, Wifi, WifiOff } from "lucide-react";

export default function OfflinePage() {
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      window.location.reload();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f4f7fc] dark:bg-[#040d0a] workspace-ambient text-slate-900 dark:text-emerald-50">
      <div className="surface-card rounded-3xl max-w-md w-full p-7 sm:p-8 text-center space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald ring-1 ring-white/25">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <span className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-xl bg-amber-50 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-400/35 text-amber-600 dark:text-amber-300 flex items-center justify-center shadow-sm">
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-400/30 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-200">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
            {isOnline ? "Connection Restored" : "Offline Mode"}
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-emerald-50">
            You&apos;re currently offline
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-emerald-100/70 leading-relaxed">
            This screen isn&apos;t cached for offline viewing yet. Any offline POS receipts stay
            safely queued on this device and will sync automatically once your connection returns.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-4 py-2.5 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald hover:brightness-105 active:scale-[0.98] transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Connection
          </button>

          <Link
            href="/sales/forms/transaction/point-of-sales"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.16] bg-white/90 dark:bg-emerald-300/[0.06] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-slate-50 dark:hover:bg-emerald-300/[0.12] transition"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300" />
            Open Offline POS
          </Link>
        </div>
      </div>
    </div>
  );
}
