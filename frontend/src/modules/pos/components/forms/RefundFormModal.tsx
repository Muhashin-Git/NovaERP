"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CreditCard,
  Gift,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { PosReceipt, RefundRail } from "../../types";
import { formatMoney, getLineNet, round2 } from "../../utils";
import { ModalShell } from "./ModalShell";

const REFUND_REASONS = [
  "Customer Changed Mind",
  "Defective / Damaged",
  "Wrong Item / Variant",
  "Price Adjustment",
  "Duplicate Charge",
];

export function RefundFormModal({
  receipt,
  onClose,
  onConfirm,
}: {
  receipt: PosReceipt | null;
  onClose: () => void;
  onConfirm: (payload: {
    receiptId: string;
    lineQuantities: Record<string, number>;
    reason: string;
    note: string;
    rail: RefundRail;
    restockItems: boolean;
  }) => void;
}) {
  const [lineQtys, setLineQtys] = useState<Record<string, number>>({});
  const [reason, setReason] = useState(REFUND_REASONS[0]);
  const [note, setNote] = useState("");
  const [rail, setRail] = useState<RefundRail>("original");
  const [restockItems, setRestockItems] = useState(true);

  useEffect(() => {
    if (receipt) {
      const initial: Record<string, number> = {};
      for (const item of receipt.items) {
        initial[item.lineId] = item.qty;
      }
      setLineQtys(initial);
      setReason(REFUND_REASONS[0]);
      setNote("");
      setRail("original");
      setRestockItems(true);
    }
  }, [receipt]);

  const estimatedRefund = useMemo(() => {
    if (!receipt) return 0;
    const taxMultiplier = receipt.subtotal > 0 ? 1 + receipt.taxTotal / receipt.subtotal : 1;
    let sum = 0;
    for (const item of receipt.items) {
      const q = lineQtys[item.lineId] || 0;
      if (q <= 0) continue;
      const unitNet = item.qty > 0 ? getLineNet(item) / item.qty : item.unitPrice;
      sum += unitNet * q * taxMultiplier;
    }
    const maxRem = Math.max(0, receipt.grandTotal - (receipt.refundedAmount ?? 0));
    return round2(Math.min(maxRem, sum));
  }, [receipt, lineQtys]);

  const selectedUnitCount = useMemo(
    () => Object.values(lineQtys).reduce((s, q) => s + q, 0),
    [lineQtys]
  );

  const setAllQuantities = (full: boolean) => {
    if (!receipt) return;
    const next: Record<string, number> = {};
    for (const item of receipt.items) {
      next[item.lineId] = full ? item.qty : 0;
    }
    setLineQtys(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receipt || selectedUnitCount <= 0) return;
    onConfirm({
      receiptId: receipt.id,
      lineQuantities: lineQtys,
      reason,
      note,
      rail,
      restockItems,
    });
    onClose();
  };

  return (
    <ModalShell
      open={Boolean(receipt)}
      onClose={onClose}
      title={receipt ? `Return & Refund Authorization (${receipt.receiptNo})` : "Return & Refund"}
      subtitle="Select full or partial line quantities, inventory restock policy & refund rail"
      icon={<RotateCcw className="h-4 w-4" />}
      badge="RMA Control"
      maxWidth="max-w-xl"
    >
      {receipt && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Select Items & Quantities */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55">
                Select Items to Return
              </span>
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setAllQuantities(true)}
                  className="text-indigo-600 dark:text-emerald-300 hover:underline"
                >
                  Select Full Order
                </button>
                <span className="text-slate-300 dark:text-emerald-300/30">·</span>
                <button
                  type="button"
                  onClick={() => setAllQuantities(false)}
                  className="text-slate-500 dark:text-emerald-200/60 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
              {receipt.items.map((item) => {
                const chosen = lineQtys[item.lineId] || 0;
                return (
                  <div
                    key={item.lineId}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 transition ${
                      chosen > 0
                        ? "border-rose-300/90 dark:border-rose-400/35 bg-rose-50/50 dark:bg-rose-500/10"
                        : "border-slate-200/80 dark:border-emerald-300/[0.10] bg-white dark:bg-[#09201a]/60"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-emerald-50 truncate">
                        {item.name}
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/55">
                        Purchased: {item.qty} × {formatMoney(item.unitPrice)}
                      </div>
                    </div>

                    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-white dark:bg-[#081b16] overflow-hidden shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setLineQtys((prev) => ({
                            ...prev,
                            [item.lineId]: Math.max(0, (prev[item.lineId] || 0) - 1),
                          }))
                        }
                        className="h-7 w-7 flex items-center justify-center text-slate-600 dark:text-emerald-200 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                        {chosen}/{item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setLineQtys((prev) => ({
                            ...prev,
                            [item.lineId]: Math.min(item.qty, (prev[item.lineId] || 0) + 1),
                          }))
                        }
                        className="h-7 w-7 flex items-center justify-center text-slate-600 dark:text-emerald-200 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reason Chips */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55 mb-1.5">
              Return Reason
            </div>
            <div className="flex flex-wrap gap-1.5">
              {REFUND_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                    reason === r
                      ? "border-rose-400 bg-rose-600 text-white"
                      : "border-slate-200/85 dark:border-emerald-300/[0.12] text-slate-600 dark:text-emerald-200/75"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Refund Rail */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55 mb-1.5">
              Refund Disbursement Method
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "original" as const, label: "Original Rail", icon: CreditCard, disabled: false },
                { id: "cash" as const, label: "Cash Drawer", icon: Banknote, disabled: false },
                {
                  id: "store-credit" as const,
                  label: "Store Credit",
                  icon: Gift,
                  disabled: !receipt.customer,
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setRail(opt.id)}
                  className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    rail === opt.id
                      ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-200"
                      : "border-slate-200/85 dark:border-emerald-300/[0.12] text-slate-600 dark:text-emerald-200/70"
                  } disabled:opacity-40 disabled:cursor-not-allowed`}
                >
                  <opt.icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Restock Toggle & Note */}
          <div className="rounded-xl surface-subtle p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <PackageCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-slate-900 dark:text-emerald-50">
                  Restock Returned Units
                </div>
                <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/60">
                  Disable if items are damaged or unsellable
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRestockItems((p) => !p)}
              className={`h-6 w-11 rounded-full transition-colors p-0.5 ${
                restockItems ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  restockItems ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional inspection note or supervisor reference..."
            className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
          />

          {/* Refund Total CTA */}
          <button
            type="submit"
            disabled={selectedUnitCount <= 0}
            className="w-full h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="h-4 w-4" />
            Authorize Refund · {formatMoney(estimatedRefund)} ({selectedUnitCount} unit
            {selectedUnitCount === 1 ? "" : "s"})
          </button>
        </form>
      )}
    </ModalShell>
  );
}
