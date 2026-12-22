"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Lock,
  Unlock,
  Wallet,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/format";
import type { PosTerminalState } from "../../hooks/usePosTerminal";
import { formatMoney, round2 } from "../../utils";
import { ModalShell } from "./ModalShell";

const DENOMINATIONS = [
  { key: "100", label: "$100 Bills", value: 100 },
  { key: "50", label: "$50 Bills", value: 50 },
  { key: "20", label: "$20 Bills", value: 20 },
  { key: "10", label: "$10 Bills", value: 10 },
  { key: "5", label: "$5 Bills", value: 5 },
  { key: "1", label: "$1 Bills", value: 1 },
];

const DRAWER_REASON_CHIPS = [
  "Change Float Replenish",
  "Mid-Shift Safe Drop",
  "Petty Cash Expense",
  "Courier COD Settlement",
];

export function ShiftReconcileModal({
  open,
  pos,
  onClose,
}: {
  open: boolean;
  pos: PosTerminalState;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"summary" | "z-close">("summary");
  const [cashAmt, setCashAmt] = useState("");
  const [cashNote, setCashNote] = useState("");
  const [denomCounts, setDenomCounts] = useState<Record<string, string>>({
    "100": "3",
    "50": "2",
    "20": "5",
    "10": "0",
    "5": "0",
    "1": "0",
  });
  const [coinsTotal, setCoinsTotal] = useState("0");
  const [closingNote, setClosingNote] = useState("");
  const [nextFloat, setNextFloat] = useState("500");

  const m = pos.shiftMetrics;

  const countedCash = useMemo(() => {
    let total = 0;
    for (const d of DENOMINATIONS) {
      const count = Math.max(0, parseInt(denomCounts[d.key] || "0", 10) || 0);
      total += count * d.value;
    }
    const coins = Math.max(0, parseFloat(coinsTotal) || 0);
    return round2(total + coins);
  }, [denomCounts, coinsTotal]);

  const variance = round2(countedCash - m.expectedDrawerCash);

  const submitCashMove = (type: "PAY_IN" | "PAY_OUT") => {
    const val = parseFloat(cashAmt);
    if (!Number.isFinite(val) || val <= 0) return;
    pos.recordCashDrawerEvent(type, val, cashNote);
    setCashAmt("");
    setCashNote("");
  };

  const autofillExpected = () => {
    let rem = Math.floor(m.expectedDrawerCash);
    const coins = round2(m.expectedDrawerCash - rem);
    const next: Record<string, string> = {};
    for (const d of DENOMINATIONS) {
      const qty = Math.floor(rem / d.value);
      next[d.key] = String(qty);
      rem -= qty * d.value;
    }
    setDenomCounts(next);
    setCoinsTotal(coins.toFixed(2));
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={`Register Shift & Cash Drawer (${pos.shift.shiftId})`}
      subtitle={`${pos.activeBranch.name} · X-Report telemetry, Pay-In/Drop & Denomination Z-Close`}
      icon={<Wallet className="h-4 w-4" />}
      badge={pos.shift.status}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Sub-Tabs */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.12] p-1">
          <button
            type="button"
            onClick={() => setTab("summary")}
            className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === "summary"
                ? "bg-white dark:bg-[#10362b] text-indigo-700 dark:text-emerald-100 shadow-xs"
                : "text-slate-500 dark:text-emerald-200/60"
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            Live X-Report &amp; Drawer Ops
          </button>
          <button
            type="button"
            onClick={() => setTab("z-close")}
            className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === "z-close"
                ? "bg-white dark:bg-[#10362b] text-indigo-700 dark:text-emerald-100 shadow-xs"
                : "text-slate-500 dark:text-emerald-200/60"
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            Denomination Count &amp; Z-Close
          </button>
        </div>

        {tab === "summary" ? (
          <>
            {/* 4 Shift KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: "Net Sales", value: formatMoney(m.grossSales), sub: `${m.completedCount} orders` },
                { label: "Expected Cash", value: formatMoney(m.expectedDrawerCash), sub: `Float ${formatMoney(pos.shift.openingFloat)}` },
                { label: "Card & Wallet", value: formatMoney(m.cardSales + m.walletSales), sub: "Digital rails" },
                { label: "Avg. Ticket", value: formatMoney(m.avgTicket), sub: `${m.refundCount} refund(s)` },
              ].map((card) => (
                <div key={card.label} className="rounded-xl surface-subtle p-3">
                  <div className="text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/60">
                    {card.label}
                  </div>
                  <div className="text-lg font-extrabold tabular-nums text-slate-950 dark:text-white mt-1">
                    {card.value}
                  </div>
                  <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/50 mt-0.5">
                    {card.sub}
                  </div>
                </div>
              ))}
            </div>

            {/* Cash Pay-In / Safe Drop Form */}
            {pos.shift.status === "OPEN" && (
              <div className="rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white/80 dark:bg-[#09201a]/70 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">
                  Cash Movement (Pay-In / Safe Drop)
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {DRAWER_REASON_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setCashNote(chip)}
                      className={`rounded-lg px-2 py-1 text-[10.5px] font-semibold border transition ${
                        cashNote === chip
                          ? "border-indigo-400 bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-200"
                          : "border-slate-200 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/65"
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={cashAmt}
                    onChange={(e) => setCashAmt(e.target.value)}
                    placeholder="Amount ($)"
                    className="sm:col-span-3 h-9 rounded-xl border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-[#081b16] px-3 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={cashNote}
                    onChange={(e) => setCashNote(e.target.value)}
                    placeholder="Reason / Voucher ref..."
                    className="sm:col-span-5 h-9 rounded-xl border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-[#081b16] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => submitCashMove("PAY_IN")}
                    className="sm:col-span-2 h-9 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-emerald-500 transition"
                  >
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                    Pay-In
                  </button>
                  <button
                    type="button"
                    onClick={() => submitCashMove("PAY_OUT")}
                    className="sm:col-span-2 h-9 rounded-xl bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-amber-500 transition"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Drop
                  </button>
                </div>
              </div>
            )}

            {/* Drawer Audit Log */}
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {pos.shift.events.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-emerald-300/[0.04] px-3 py-2 text-[11.5px]"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-slate-800 dark:text-emerald-50">{evt.type}</span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-emerald-100/75">{evt.note}</span>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                    {evt.type === "PAY_OUT" || evt.type === "DROP" ? "-" : "+"}
                    {formatMoney(evt.amount)}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : pos.shift.status === "OPEN" ? (
          <div className="space-y-4">
            {/* Live Count vs Expected Banner */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl surface-subtle p-3">
                <div className="text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/60">
                  Expected Cash
                </div>
                <div className="text-lg font-extrabold tabular-nums text-slate-950 dark:text-white mt-0.5">
                  {formatMoney(m.expectedDrawerCash)}
                </div>
              </div>
              <div className="rounded-xl surface-subtle p-3">
                <div className="text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/60">
                  Counted Cash
                </div>
                <div className="text-lg font-extrabold tabular-nums text-indigo-600 dark:text-emerald-300 mt-0.5">
                  {formatMoney(countedCash)}
                </div>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  variance === 0
                    ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30"
                    : "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30"
                }`}
              >
                <div className="text-[10.5px] font-semibold text-slate-600 dark:text-emerald-100/80">
                  Over / Short Variance
                </div>
                <div
                  className={`text-lg font-extrabold tabular-nums mt-0.5 ${
                    variance === 0
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-amber-700 dark:text-amber-200"
                  }`}
                >
                  {variance === 0
                    ? "$0.00 Balanced"
                    : `${variance > 0 ? "+" : ""}${formatMoney(variance)}`}
                </div>
              </div>
            </div>

            {/* Denomination Breakdown Grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55">
                  Physical Cash Denomination Count
                </span>
                <button
                  type="button"
                  onClick={autofillExpected}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
                >
                  Auto-Match Expected Cash
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DENOMINATIONS.map((d) => {
                  const qty = Math.max(0, parseInt(denomCounts[d.key] || "0", 10) || 0);
                  return (
                    <div
                      key={d.key}
                      className="rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-[#09201a]/75 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">
                          {d.label}
                        </div>
                        <div className="text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/55">
                          = {formatMoney(qty * d.value)}
                        </div>
                      </div>
                      <input
                        type="number"
                        min="0"
                        value={denomCounts[d.key] ?? "0"}
                        onChange={(e) =>
                          setDenomCounts((prev) => ({ ...prev, [d.key]: e.target.value }))
                        }
                        className="w-16 h-8 rounded-lg border border-slate-200 dark:border-emerald-300/20 bg-slate-50 dark:bg-[#081b16] text-center text-xs font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 mb-1">
                    Loose Coins ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={coinsTotal}
                    onChange={(e) => setCoinsTotal(e.target.value)}
                    className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-[#081b16] px-3 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-8">
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 mb-1">
                    Supervisor Sign-off / Variance Note
                  </label>
                  <input
                    type="text"
                    value={closingNote}
                    onChange={(e) => setClosingNote(e.target.value)}
                    placeholder="Optional Z-Report reconciliation remarks..."
                    className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-[#081b16] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                pos.closeShiftWithCount(countedCash, m.expectedDrawerCash, closingNote);
                setTab("summary");
              }}
              className="w-full h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
            >
              <Lock className="h-4 w-4" />
              Finalize Z-Report &amp; Close Shift ({formatMoney(countedCash)})
            </button>
          </div>
        ) : (
          <div className="rounded-2xl surface-subtle p-5 text-center space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Shift {pos.shift.shiftId} Closed &amp; Reconciled
              </h4>
              <p className="text-xs text-slate-500 dark:text-emerald-200/60 mt-1">
                Closed {formatRelativeTime(pos.shift.closedAt)} · Counted{" "}
                <strong>{formatMoney(pos.shift.countedCash ?? 0)}</strong> · Variance{" "}
                <strong>{formatMoney(pos.shift.cashVariance ?? 0)}</strong>
              </p>
            </div>
            <div className="max-w-xs mx-auto space-y-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75">
                Opening Cash Float for Next Shift ($)
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={nextFloat}
                onChange={(e) => setNextFloat(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#081b16] text-center text-sm font-extrabold tabular-nums text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  pos.openNewShift(parseFloat(nextFloat) || 500);
                  setTab("summary");
                }}
                className="w-full h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Unlock className="h-4 w-4" />
                Open New Register Shift
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
