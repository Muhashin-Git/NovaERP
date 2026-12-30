"use client";

import React, { useEffect, useState } from "react";
import {
  Clock,
  Cloud,
  CloudOff,
  Database,
  History,
  Maximize2,
  Minimize2,
  PauseCircle,
  PlusCircle,
  RefreshCw,
  ScanBarcode,
  Store,
  Wallet,
} from "lucide-react";
import type { PosTerminalState } from "../usePosTerminal";
import { formatMoney } from "../utils";

interface PosTopStripProps {
  pos: PosTerminalState;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
  onOpenHeld: () => void;
  onOpenHistory: () => void;
  onOpenShift: () => void;
  onOpenCustomItem: () => void;
}

export function PosTopStrip({
  pos,
  isFocusMode,
  onToggleFocusMode,
  onOpenHeld,
  onOpenHistory,
  onOpenShift,
  onOpenCustomItem,
}: PosTopStripProps) {
  const [clock, setClock] = useState("");

  useEffect(() => {
    const tick = () => {
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="surface-card rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3">
      <div className="top-sheen" />
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Terminal Identity + Branch Selector + Live Shift Status */}
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-500 dark:to-teal-400 text-white flex items-center justify-center shadow-sm ring-1 ring-white/25 shrink-0">
              <ScanBarcode className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-[14.5px] sm:text-[15.5px] font-bold tracking-tight text-slate-950 dark:text-white leading-none">
                  Point Of Sales
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                    pos.shift.status === "OPEN"
                      ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/30 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      pos.shift.status === "OPEN"
                        ? "bg-emerald-500 dark:bg-emerald-400 animate-pulse"
                        : "bg-amber-500"
                    }`}
                  />
                  {pos.shift.status === "OPEN" ? "Register Open" : "Shift Closed"}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-emerald-200/60">
                <span className="font-mono font-medium text-slate-600 dark:text-emerald-200/80">
                  {pos.activeBranch.code}
                </span>
                <span>·</span>
                <span className="truncate max-w-[140px]">Cashier: {pos.cashierName}</span>
                {clock && (
                  <>
                    <span className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3 opacity-65" />
                      {clock}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="hidden xl:block h-6 w-px bg-slate-200/80 dark:bg-emerald-300/[0.12] mx-0.5" />

          {/* Branch Switcher */}
          <div className="relative flex items-center">
            <Store className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 absolute left-2.5 pointer-events-none" />
            <select
              aria-label="Select POS branch"
              value={pos.activeBranch.id}
              onChange={(e) => pos.setActiveBranchId(e.target.value)}
              className="h-8 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-slate-50/90 dark:bg-emerald-300/[0.05] pl-8 pr-7 text-[11.5px] font-semibold text-slate-700 dark:text-emerald-100 focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition cursor-pointer"
            >
              {pos.branches.map((branch) => (
                <option
                  key={branch.id}
                  value={branch.id}
                  className="bg-white dark:bg-[#081b16] text-slate-900 dark:text-emerald-50"
                >
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right: Operational Action Pills */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Today's Shift Revenue & Cash Drawer Trigger */}
          <button
            type="button"
            onClick={onOpenShift}
            title="Cash Drawer & Shift X/Z Report (F10)"
            className="inline-flex items-center gap-2 h-8 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-2.5 text-[11.5px] font-semibold text-slate-700 dark:text-emerald-100 transition"
          >
            <Wallet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
            <span className="hidden md:inline text-slate-400 dark:text-emerald-200/55 font-medium">
              Shift:
            </span>
            <span className="tabular-nums font-bold text-slate-900 dark:text-white">
              {formatMoney(pos.shiftMetrics.grossSales)}
            </span>
            <kbd className="kbd-chip hidden 2xl:inline-flex">F10</kbd>
          </button>

          {/* Held / Parked Orders */}
          <button
            type="button"
            onClick={onOpenHeld}
            title="Recall Held Tickets (F8)"
            className={`relative inline-flex items-center gap-1.5 h-8 rounded-xl border px-2.5 text-[11.5px] font-semibold transition ${
              pos.heldOrders.length > 0
                ? "border-amber-300/90 dark:border-amber-400/35 bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200"
                : "border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/95 dark:bg-emerald-300/[0.06] text-slate-700 dark:text-emerald-100 hover:border-indigo-300 dark:hover:border-emerald-400/40"
            }`}
          >
            <PauseCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Held</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                pos.heldOrders.length > 0
                  ? "bg-amber-500 text-white"
                  : "bg-slate-100 dark:bg-emerald-300/10 text-slate-500 dark:text-emerald-200/70"
              }`}
            >
              {pos.heldOrders.length}
            </span>
          </button>

          {/* Sales History & Refunds */}
          <button
            type="button"
            onClick={onOpenHistory}
            title="Receipts & Returns"
            className="inline-flex items-center gap-1.5 h-8 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-2.5 text-[11.5px] font-semibold text-slate-700 dark:text-emerald-100 transition"
          >
            <History className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
            <span className="hidden sm:inline">Orders</span>
            <span className="rounded-full bg-slate-100 dark:bg-emerald-300/10 px-1.5 text-[10px] font-bold tabular-nums text-slate-600 dark:text-emerald-200">
              {pos.receipts.length}
            </span>
          </button>

          {/* Custom / Miscellaneous Item */}
          <button
            type="button"
            onClick={onOpenCustomItem}
            title="Add Custom / Manual Sale Item"
            className="inline-flex items-center gap-1.5 h-8 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-2.5 text-[11.5px] font-semibold text-slate-700 dark:text-emerald-100 transition"
          >
            <PlusCircle className="h-3.5 w-3.5 text-sky-600 dark:text-teal-300" />
            <span className="hidden md:inline">Custom Item</span>
          </button>

          {/* Offline-First PWA Cloud Sync Pill */}
          <button
            type="button"
            onClick={() => pos.syncOfflineQueueNow(false)}
            disabled={pos.cloudSyncing}
            title={
              pos.isOnline
                ? `Online · ${pos.pendingSyncCount} receipt(s) pending cloud sync. Click to sync now.`
                : `Offline Mode · ${pos.pendingSyncCount} receipt(s) safely queued in IndexedDB.`
            }
            className={`inline-flex items-center gap-1.5 h-8 rounded-xl border px-2.5 text-[11.5px] font-semibold transition disabled:opacity-60 ${
              !pos.isOnline
                ? "border-amber-300/90 dark:border-amber-400/40 bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200"
                : pos.pendingSyncCount > 0
                ? "border-sky-300/90 dark:border-sky-400/35 bg-sky-50/90 dark:bg-sky-500/15 text-sky-700 dark:text-sky-200"
                : "border-emerald-200/85 dark:border-emerald-400/25 bg-emerald-50/75 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
            }`}
          >
            {pos.cloudSyncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : pos.isOnline ? (
              <Cloud className="h-3.5 w-3.5" />
            ) : (
              <CloudOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden xl:inline">
              {!pos.isOnline
                ? `Offline (${pos.pendingSyncCount})`
                : pos.pendingSyncCount > 0
                ? `Sync Queue (${pos.pendingSyncCount})`
                : "PWA Synced"}
            </span>
          </button>

          {/* Read-Only ERP Master Sync */}
          <button
            type="button"
            onClick={() => pos.syncFromErpCatalog(false)}
            disabled={pos.erpSyncing}
            title="Load existing items from Material Management (Read-Only, no DB objects created)"
            className="inline-flex items-center gap-1.5 h-8 rounded-xl border border-indigo-200/85 dark:border-emerald-400/25 bg-indigo-50/75 dark:bg-emerald-500/10 hover:bg-indigo-100/75 dark:hover:bg-emerald-500/20 px-2.5 text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-200 transition disabled:opacity-60"
          >
            {pos.erpSyncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Database className="h-3.5 w-3.5" />
            )}
            <span className="hidden xl:inline">
              {pos.erpItemCount > 0 ? `ERP (${pos.erpItemCount})` : "Sync ERP"}
            </span>
          </button>

          {/* Focus / Fullscreen Toggle */}
          <button
            type="button"
            onClick={onToggleFocusMode}
            title={isFocusMode ? "Exit Fullscreen POS" : "Fullscreen POS Focus Mode"}
            aria-label={isFocusMode ? "Exit Fullscreen POS" : "Enter Fullscreen POS"}
            className={`h-8 w-8 rounded-xl border flex items-center justify-center transition ${
              isFocusMode
                ? "border-indigo-400 dark:border-emerald-400/50 bg-indigo-600 dark:bg-emerald-500 text-white"
                : "border-slate-200/85 dark:border-emerald-300/[0.14] bg-white/95 dark:bg-emerald-300/[0.06] text-slate-600 dark:text-emerald-200 hover:border-indigo-300 dark:hover:border-emerald-400/40"
            }`}
          >
            {isFocusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </section>
  );
}
