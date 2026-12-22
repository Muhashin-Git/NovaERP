"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Clock,
  History,
  PauseCircle,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Tag,
  Trash2,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/format";
import type { PosTerminalState } from "../hooks/usePosTerminal";
import type { PosProduct, PosReceipt, PosVariant } from "../types";
import { formatMoney } from "../utils";
import { ProductArtwork } from "./ProductArtwork";
import { ModalShell } from "./forms/ModalShell";

/* 1. Variant Picker Modal */
export function VariantPickerModal({
  product,
  onClose,
  onConfirm,
}: {
  product: PosProduct | null;
  onClose: () => void;
  onConfirm: (product: PosProduct, variant: PosVariant, qty: number) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>("");
  const [qty, setQty] = useState<number>(1);

  const activeVariant = useMemo(() => {
    if (!product?.variants?.length) return null;
    return product.variants.find((v) => v.id === selectedId) ?? product.variants[0];
  }, [product, selectedId]);

  const effectivePrice = product ? product.price + (activeVariant?.priceDelta ?? 0) : 0;

  return (
    <ModalShell
      open={Boolean(product)}
      onClose={() => {
        setQty(1);
        setSelectedId("");
        onClose();
      }}
      title={product?.name || "Select Variant"}
      subtitle={product ? `${product.sku} · ${product.stock} ${product.uom} in stock` : ""}
      icon={product ? <ProductArtwork product={product} size="sm" /> : <Plus className="h-4 w-4" />}
      maxWidth="max-w-md"
    >
      {product && activeVariant && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50">
              Choose Configuration
            </div>
            <div className="space-y-2">
              {product.variants?.map((v) => {
                const selected = v.id === activeVariant.id;
                const price = product.price + v.priceDelta;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    className={`w-full flex items-center justify-between rounded-xl border p-3 text-left transition ${
                      selected
                        ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50/85 dark:bg-emerald-500/15"
                        : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-emerald-300/[0.04] hover:border-indigo-300"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">
                        {v.label}
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/55">
                        {product.sku}-{v.skuSuffix}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                        {formatMoney(price)}
                      </span>
                      {selected && (
                        <span className="h-5 w-5 rounded-full bg-indigo-600 dark:bg-emerald-500 text-white flex items-center justify-center">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl surface-subtle px-3.5 py-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-emerald-100">
              Quantity
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="h-8 w-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-white dark:bg-[#09201a] font-bold text-slate-700 dark:text-emerald-100"
              >
                -
              </button>
              <span className="w-8 text-center text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                className="h-8 w-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-white dark:bg-[#09201a] font-bold text-slate-700 dark:text-emerald-100"
              >
                +
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onConfirm(product, activeVariant, qty);
              setQty(1);
              setSelectedId("");
              onClose();
            }}
            className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold shadow-luminous dark:shadow-luminous-emerald transition hover:opacity-95"
          >
            Add to Ticket · {formatMoney(effectivePrice * qty)}
          </button>
        </div>
      )}
    </ModalShell>
  );
}

/* 2. Held / Parked Orders Recall Modal */
export function HeldOrdersModal({
  open,
  pos,
  onClose,
}: {
  open: boolean;
  pos: PosTerminalState;
  onClose: () => void;
}) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Held / Parked Tickets"
      subtitle="Resume any suspended cart instantaneously — active carts are auto-protected"
      icon={<PauseCircle className="h-4 w-4" />}
      badge={`${pos.heldOrders.length} Parked`}
    >
      {pos.heldOrders.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-emerald-50">
            No parked orders right now
          </p>
          <p className="text-xs text-slate-500 dark:text-emerald-200/60 mt-1">
            Press <kbd className="kbd-chip">F4</kbd> or click Hold on the ticket to suspend a sale.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {pos.heldOrders.map((held) => (
            <div
              key={held.id}
              className="rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-[#09201a]/75 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-indigo-600 dark:text-emerald-300">
                    {held.reference}
                  </span>
                  {held.tag && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/30 px-2 py-0.2 text-[10px] font-semibold text-indigo-700 dark:text-emerald-200">
                      <Tag className="h-2.5 w-2.5" />
                      {held.tag}
                    </span>
                  )}
                  <span className="rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/30 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    {held.items.reduce((s, i) => s + i.qty, 0)} items
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    {formatRelativeTime(held.heldAt)}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-emerald-50 mt-1">
                  {held.note}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-emerald-200/60 truncate mt-0.5">
                  {held.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-extrabold tabular-nums text-slate-950 dark:text-white mr-1">
                  {formatMoney(held.total)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    pos.recallHeldOrder(held.id);
                    onClose();
                  }}
                  className="h-8 px-3 rounded-lg bg-indigo-600 dark:bg-emerald-500 text-white text-xs font-semibold hover:opacity-95 transition"
                >
                  Recall
                </button>
                <button
                  type="button"
                  onClick={() => pos.discardHeldOrder(held.id)}
                  aria-label="Discard held ticket"
                  className="h-8 w-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 text-slate-400 hover:text-rose-600 flex items-center justify-center transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
}

/* 3. Recent Orders, Reprints & Refund Trigger Modal */
export function OrderHistoryModal({
  open,
  pos,
  onClose,
  onInspectReceipt,
  onRequestRefund,
}: {
  open: boolean;
  pos: PosTerminalState;
  onClose: () => void;
  onInspectReceipt: (receipt: PosReceipt) => void;
  onRequestRefund: (receipt: PosReceipt) => void;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "REFUNDED">("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pos.receipts.filter((r) => {
      if (statusFilter === "COMPLETED" && r.status !== "COMPLETED") return false;
      if (statusFilter === "REFUNDED" && r.status === "COMPLETED") return false;
      if (!q) return true;
      return (
        r.receiptNo.toLowerCase().includes(q) ||
        (r.customer?.name || "walk-in").toLowerCase().includes(q) ||
        r.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [pos.receipts, query, statusFilter]);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Recent Orders, Reprints & Returns"
      subtitle="Audit completed tickets, reprint receipts, or open the full/partial Return Authorization form"
      icon={<History className="h-4 w-4" />}
      badge={`${pos.receipts.length} Receipts`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by receipt #, customer name, or product..."
              className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-slate-50 dark:bg-emerald-300/[0.05] pl-8 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
            />
          </div>
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.11] p-0.5 shrink-0">
            {(["ALL", "COMPLETED", "REFUNDED"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition ${
                  statusFilter === st
                    ? "bg-white dark:bg-[#10362b] text-indigo-700 dark:text-emerald-100 shadow-xs"
                    : "text-slate-500 dark:text-emerald-200/60"
                }`}
              >
                {st === "ALL" ? "All" : st === "COMPLETED" ? "Paid" : "Returns"}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-emerald-200/60">
              No matching receipts found.
            </div>
          ) : (
            filtered.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.11] bg-white dark:bg-[#09201a]/75 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {r.receiptNo}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.2 text-[10px] font-bold border ${
                        r.status === "REFUNDED"
                          ? "bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300"
                          : r.status === "PARTIAL_REFUND"
                          ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {r.status === "PARTIAL_REFUND" ? "PARTIAL REFUND" : r.status}
                    </span>
                    <span className="text-[10.5px] text-slate-400">
                      {formatRelativeTime(r.createdAt)} · {r.channel.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-700 dark:text-emerald-100/85 mt-1">
                    {r.customer ? r.customer.name : "Walk-In Customer"} ·{" "}
                    {r.items.reduce((s, i) => s + i.qty, 0)} item(s) ·{" "}
                    {r.tenders.map((t) => t.walletProvider || t.cardBrand || t.method.toUpperCase()).join(" + ")}
                  </div>
                  {r.refundedAmount && r.refundedAmount > 0 ? (
                    <div className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-300 mt-0.5 tabular-nums">
                      Refunded: {formatMoney(r.refundedAmount)}
                      {r.refundReason ? ` · ${r.refundReason}` : ""}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-extrabold tabular-nums text-slate-950 dark:text-white mr-1">
                    {formatMoney(r.grandTotal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectReceipt(r);
                    }}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.06] text-xs font-semibold text-slate-700 dark:text-emerald-100 inline-flex items-center gap-1 hover:border-indigo-300 transition"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Receipt
                  </button>
                  {r.status !== "REFUNDED" && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequestRefund(r);
                      }}
                      className="h-8 px-2.5 rounded-lg border border-rose-200 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/15 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1 hover:bg-rose-100 dark:hover:bg-rose-500/25 transition"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Return
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </ModalShell>
  );
}
