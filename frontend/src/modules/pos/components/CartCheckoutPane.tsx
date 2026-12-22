"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  CreditCard,
  MapPin,
  Minus,
  PauseCircle,
  Percent,
  Plus,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Truck,
  UserPlus,
  X,
} from "lucide-react";
import { EASE_CURVE } from "@/config/motion";
import { POS_PROMO_CODES } from "../catalog";
import type { PosTerminalState } from "../hooks/usePosTerminal";
import type { DiscountMode, OrderChannel } from "../types";
import { formatMoney, getLineDiscount, getLineNet } from "../utils";

interface CartCheckoutPaneProps {
  pos: PosTerminalState;
  onOpenCustomerModal: () => void;
  onOpenFulfillmentModal: () => void;
  onOpenHoldModal: () => void;
  onOpenPaymentModal: () => void;
}

const CHANNEL_OPTIONS: Array<{
  id: OrderChannel;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "walk-in", label: "Walk-In", icon: Store },
  { id: "pickup", label: "Pickup", icon: ShoppingBag },
  { id: "delivery", label: "Delivery", icon: Truck },
];

const QUICK_LINE_DISCOUNTS = [5, 10, 15, 20];
const QUICK_LINE_NOTES = ["Gift Wrap", "Fragile", "1-Yr Care", "VIP Priority"];

export function CartCheckoutPane({
  pos,
  onOpenCustomerModal,
  onOpenFulfillmentModal,
  onOpenHoldModal,
  onOpenPaymentModal,
}: CartCheckoutPaneProps) {
  const [expandedLineId, setExpandedLineId] = useState<string | null>(null);
  const [discountDrawerOpen, setDiscountDrawerOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");

  const hasItems = pos.cart.length > 0;
  const maxRedeemablePoints = pos.selectedCustomer
    ? Math.min(
        pos.selectedCustomer.points,
        Math.floor(pos.totals.subtotalAfterLineDiscounts * 100)
      )
    : 0;

  return (
    <aside className="surface-card rounded-2xl flex flex-col min-h-0 overflow-hidden h-full">
      <div className="top-sheen" />

      {/* Header: Order Channel + Ticket Count + Customer Bar */}
      <div className="p-3 sm:p-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.09] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300 flex items-center justify-center">
              <ReceiptText className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="text-[13px] font-bold text-slate-900 dark:text-emerald-50 leading-none">
                Current Ticket
              </h2>
              <p className="text-[10.5px] text-slate-400 dark:text-emerald-200/55 mt-0.5 tabular-nums">
                {pos.totals.itemCount} item{pos.totals.itemCount === 1 ? "" : "s"} ·{" "}
                {pos.totals.uniqueLines} line{pos.totals.uniqueLines === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.11] p-0.5">
            {CHANNEL_OPTIONS.map((opt) => {
              const active = pos.channel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => pos.setChannel(opt.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition ${
                    active
                      ? "bg-white dark:bg-[#10362b] text-indigo-700 dark:text-emerald-100 shadow-xs"
                      : "text-slate-500 dark:text-emerald-200/55 hover:text-slate-800 dark:hover:text-emerald-100"
                  }`}
                >
                  <opt.icon className="h-3 w-3" />
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fulfillment Details Bar for Pickup / Delivery */}
        {pos.channel !== "walk-in" && (
          <button
            type="button"
            onClick={onOpenFulfillmentModal}
            className="w-full flex items-center justify-between gap-2 rounded-xl border border-indigo-200/85 dark:border-emerald-400/25 bg-indigo-50/75 dark:bg-emerald-500/10 hover:bg-indigo-100/75 dark:hover:bg-emerald-500/20 px-3 py-2 text-left transition"
          >
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-indigo-800 dark:text-emerald-100 truncate">
                  {pos.channel === "delivery"
                    ? pos.fulfillment.address || "Set Delivery Address & Fee"
                    : `Pickup · ${pos.fulfillment.scheduledTime}`}
                </div>
                <div className="text-[10px] text-indigo-600/80 dark:text-emerald-200/65 truncate">
                  {pos.fulfillment.recipientName || "Tap to configure recipient & window"}
                  {pos.channel === "delivery" && pos.fulfillment.deliveryFee > 0
                    ? ` · Fee ${formatMoney(pos.fulfillment.deliveryFee)}`
                    : ""}
                </div>
              </div>
            </div>
            <span className="text-[10.5px] font-bold text-indigo-700 dark:text-emerald-300 shrink-0">
              Edit
            </span>
          </button>
        )}

        {/* Customer CRM Bar */}
        <div
          onClick={onOpenCustomerModal}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpenCustomerModal();
            }
          }}
          className="group flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/85 dark:bg-emerald-300/[0.04] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-3 py-2 cursor-pointer transition"
        >
          {pos.selectedCustomer ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {pos.selectedCustomer.name
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50 truncate">
                      {pos.selectedCustomer.name}
                    </span>
                    <span className="rounded-full bg-amber-50 dark:bg-amber-400/15 border border-amber-200/80 dark:border-amber-400/30 px-1.5 py-0.2 text-[9.5px] font-bold text-amber-700 dark:text-amber-300">
                      {pos.selectedCustomer.tier}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/60 tabular-nums flex items-center gap-2">
                    <span>{pos.selectedCustomer.points.toLocaleString()} pts</span>
                    {pos.selectedCustomer.storeCredit > 0 && (
                      <span>· Credit {formatMoney(pos.selectedCustomer.storeCredit)}</span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  pos.setSelectedCustomerId(null);
                  pos.setRedeemPoints(0);
                }}
                aria-label="Detach customer"
                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-emerald-100/75">
                <UserPlus className="h-4 w-4 text-indigo-500 dark:text-emerald-300" />
                <span>Add Customer · Loyalty &amp; CRM</span>
              </div>
              <span className="text-[10.5px] font-semibold text-indigo-600 dark:text-emerald-300 group-hover:underline">
                Select
              </span>
            </>
          )}
        </div>

        {/* Loyalty Redemption Quick Bar */}
        {pos.selectedCustomer && maxRedeemablePoints >= 100 && hasItems && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/75 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-400/25 px-3 py-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200">
              <Award className="h-3.5 w-3.5" />
              {pos.redeemPoints > 0
                ? `Redeeming ${pos.redeemPoints} pts (-${formatMoney(pos.redeemPoints / 100)})`
                : `Use ${maxRedeemablePoints} pts (-${formatMoney(maxRedeemablePoints / 100)})`}
            </span>
            <button
              type="button"
              onClick={() =>
                pos.setRedeemPoints(
                  pos.redeemPoints > 0 ? 0 : Math.floor(maxRedeemablePoints / 100) * 100
                )
              }
              className="rounded-lg bg-amber-500/90 hover:bg-amber-600 text-white px-2 py-0.5 text-[10.5px] font-bold transition"
            >
              {pos.redeemPoints > 0 ? "Undo" : "Apply"}
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Cart Line Items */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 min-h-[180px]">
        {!hasItems ? (
          <div className="h-full min-h-[210px] flex flex-col items-center justify-center text-center px-5">
            <div className="h-12 w-12 rounded-2xl surface-subtle flex items-center justify-center text-slate-400 dark:text-emerald-300/45 mb-2.5">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <p className="text-xs font-semibold text-slate-800 dark:text-emerald-50">
              Ticket is ready
            </p>
            <p className="text-[11px] text-slate-500 dark:text-emerald-200/55 mt-1 max-w-[220px]">
              Tap products on the left or scan a barcode to start ringing up an order.
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {pos.cart.map((item) => {
              const lineNet = getLineNet(item);
              const lineDisc = getLineDiscount(item);
              const expanded = expandedLineId === item.lineId;

              return (
                <motion.div
                  key={item.lineId}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 14 }}
                  transition={{ duration: 0.16, ease: EASE_CURVE }}
                  className="rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.10] bg-white/90 dark:bg-[#09201a]/75 p-2.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[12px] font-semibold text-slate-900 dark:text-emerald-50 line-clamp-1">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[10.5px] text-slate-400 dark:text-emerald-200/55">
                        <span className="font-mono">{item.sku}</span>
                        {item.variantLabel && (
                          <span className="rounded bg-indigo-50 dark:bg-emerald-500/15 px-1.5 py-0.2 font-semibold text-indigo-700 dark:text-emerald-300">
                            {item.variantLabel}
                          </span>
                        )}
                        <span className="tabular-nums">
                          {formatMoney(item.unitPrice)}/{item.uom}
                        </span>
                      </div>
                      {item.note && (
                        <div className="mt-1 text-[10.5px] italic text-indigo-600 dark:text-emerald-300/85 truncate">
                          Note: {item.note}
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[13px] font-bold tabular-nums text-slate-950 dark:text-white">
                        {formatMoney(lineNet)}
                      </div>
                      {lineDisc > 0 && (
                        <div className="text-[10px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-300">
                          -{formatMoney(lineDisc)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Direct Editable Stepper + Line Tools */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-lg border border-slate-200/90 dark:border-emerald-300/[0.14] bg-slate-50/90 dark:bg-emerald-300/[0.05] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => pos.updateCartItemQty(item.lineId, item.qty - 1)}
                        aria-label="Decrease quantity"
                        className="h-7 w-7 flex items-center justify-center text-slate-600 dark:text-emerald-200 hover:bg-slate-200/70 dark:hover:bg-emerald-300/15 transition"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        aria-label="Line quantity"
                        value={item.qty}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          if (!Number.isNaN(parsed) && parsed > 0) {
                            pos.updateCartItemQty(item.lineId, parsed);
                          }
                        }}
                        className="w-10 bg-transparent text-center text-xs font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => pos.updateCartItemQty(item.lineId, item.qty + 1)}
                        aria-label="Increase quantity"
                        className="h-7 w-7 flex items-center justify-center text-slate-600 dark:text-emerald-200 hover:bg-slate-200/70 dark:hover:bg-emerald-300/15 transition"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLineId((cur) => (cur === item.lineId ? null : item.lineId))
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition ${
                          expanded || lineDisc > 0
                            ? "bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-200"
                            : "text-slate-500 dark:text-emerald-200/60 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                        }`}
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        Adjust
                      </button>
                      <button
                        type="button"
                        onClick={() => pos.removeCartItem(item.lineId)}
                        aria-label="Remove item"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Advanced Inline Line Adjustment Form */}
                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-2.5 mt-1 border-t border-slate-100 dark:border-emerald-300/[0.08] space-y-2.5">
                          <div className="grid grid-cols-12 gap-2">
                            <div className="col-span-5">
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[10px] font-semibold text-slate-400 dark:text-emerald-200/55">
                                  Unit Price ($)
                                </label>
                                {item.unitPrice !== item.originalPrice && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      pos.updateCartItemDetails(item.lineId, {
                                        unitPrice: item.originalPrice,
                                      })
                                    }
                                    title="Reset price"
                                    className="text-[9.5px] text-indigo-600 dark:text-emerald-300 hover:underline inline-flex items-center gap-0.5"
                                  >
                                    <RotateCcw className="h-2.5 w-2.5" />
                                    Reset
                                  </button>
                                )}
                              </div>
                              <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (!Number.isNaN(val) && val >= 0) {
                                    pos.updateCartItemDetails(item.lineId, { unitPrice: val });
                                  }
                                }}
                                className="w-full h-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-2 text-xs font-semibold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                              />
                            </div>

                            <div className="col-span-4">
                              <label className="block text-[10px] font-semibold text-slate-400 dark:text-emerald-200/55 mb-1">
                                Discount
                              </label>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={item.discountValue || ""}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    pos.updateCartItemDetails(item.lineId, {
                                      discountValue: Number.isNaN(val) ? 0 : Math.max(0, val),
                                    });
                                  }}
                                  className="w-full h-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-2 text-xs font-semibold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    pos.updateCartItemDetails(item.lineId, {
                                      discountMode:
                                        item.discountMode === "percent" ? "fixed" : "percent",
                                    })
                                  }
                                  className="h-8 px-1.5 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-white dark:bg-emerald-300/10 text-[10.5px] font-bold text-indigo-600 dark:text-emerald-200 shrink-0"
                                >
                                  {item.discountMode === "percent" ? "%" : "$"}
                                </button>
                              </div>
                            </div>

                            <div className="col-span-3">
                              <label className="block text-[10px] font-semibold text-slate-400 dark:text-emerald-200/55 mb-1">
                                Tax %
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={item.taxRate}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  pos.updateCartItemDetails(item.lineId, {
                                    taxRate: Number.isNaN(val) ? 0 : Math.max(0, val),
                                  });
                                }}
                                className="w-full h-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-2 text-xs font-semibold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Quick % Discount Chips */}
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="text-[10px] font-semibold text-slate-400 mr-0.5">
                              Quick:
                            </span>
                            {QUICK_LINE_DISCOUNTS.map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() =>
                                  pos.updateCartItemDetails(item.lineId, {
                                    discountMode: "percent",
                                    discountValue: pct,
                                  })
                                }
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold border transition ${
                                  item.discountMode === "percent" && item.discountValue === pct
                                    ? "border-indigo-500 bg-indigo-600 dark:bg-emerald-500 text-white"
                                    : "border-slate-200 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/70"
                                }`}
                              >
                                -{pct}%
                              </button>
                            ))}
                            {item.discountValue > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  pos.updateCartItemDetails(item.lineId, { discountValue: 0 })
                                }
                                className="text-[10px] font-semibold text-rose-500 hover:underline ml-1"
                              >
                                Clear
                              </button>
                            )}
                          </div>

                          {/* Note Input + Quick Tag Chips */}
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              value={item.note || ""}
                              onChange={(e) =>
                                pos.updateCartItemDetails(item.lineId, { note: e.target.value })
                              }
                              placeholder="Add line note (Serial #, Gift wrap, Warranty)..."
                              className="w-full h-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-2.5 text-[11px] text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                            />
                            <div className="flex items-center gap-1 flex-wrap">
                              {QUICK_LINE_NOTES.map((tag) => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() =>
                                    pos.updateCartItemDetails(item.lineId, { note: tag })
                                  }
                                  className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] hover:bg-indigo-50 dark:hover:bg-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-500 dark:text-emerald-200/75 transition"
                                >
                                  + {tag}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Bottom Summary & Checkout Zone */}
      <div className="border-t border-slate-200/80 dark:border-emerald-300/[0.10] bg-slate-50/75 dark:bg-[#061712]/90 p-3 sm:p-3.5 space-y-2.5">
        {/* Quick Order Modifiers Toggle Row */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setDiscountDrawerOpen((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
              discountDrawerOpen || pos.orderDiscountValue > 0 || pos.appliedPromoCode
                ? "border-indigo-300 dark:border-emerald-400/35 bg-indigo-50 dark:bg-emerald-500/15 text-indigo-700 dark:text-emerald-200"
                : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-emerald-300/[0.04] text-slate-600 dark:text-emerald-200/75 hover:border-indigo-300"
            }`}
          >
            <Tag className="h-3 w-3" />
            {pos.appliedPromoCode
              ? `Promo: ${pos.appliedPromoCode}`
              : pos.orderDiscountValue > 0
              ? `Discount: ${
                  pos.orderDiscountMode === "percent"
                    ? `${pos.orderDiscountValue}%`
                    : formatMoney(pos.orderDiscountValue)
                }`
              : "Discount / Promo"}
          </button>

          <button
            type="button"
            onClick={() => pos.setTaxExempt(!pos.taxExempt)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
              pos.taxExempt
                ? "border-emerald-300 dark:border-emerald-400/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
                : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-emerald-300/[0.04] text-slate-500 dark:text-emerald-200/65"
            }`}
          >
            <Percent className="h-3 w-3" />
            {pos.taxExempt ? "Tax Exempt" : "Tax Active"}
          </button>
        </div>

        {/* Collapsible Promo, Manual Discount & Order Note Form */}
        <AnimatePresence initial={false}>
          {discountDrawerOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-[#09201a] p-2.5 space-y-2.5">
                {/* Promo Code Input + 1-Tap Chips */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (pos.applyPromoCode(promoInput)) setPromoInput("");
                        }
                      }}
                      placeholder="Enter promo code..."
                      className="flex-1 h-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-2.5 text-[11px] font-mono uppercase text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (pos.applyPromoCode(promoInput)) setPromoInput("");
                      }}
                      className="h-8 px-2.5 rounded-lg bg-indigo-600 dark:bg-emerald-500 text-white text-[11px] font-semibold hover:opacity-90 transition"
                    >
                      Apply
                    </button>
                  </div>

                  <div className="flex items-center gap-1 flex-wrap">
                    {POS_PROMO_CODES.map((pc) => (
                      <button
                        key={pc.code}
                        type="button"
                        onClick={() => pos.applyPromoCode(pc.code)}
                        title={pc.label}
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-bold border transition ${
                          pos.appliedPromoCode === pc.code
                            ? "border-emerald-400 bg-emerald-500 text-white"
                            : "border-slate-200 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/70 hover:border-indigo-300"
                        }`}
                      >
                        {pc.code}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Manual Order Discount */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/65">
                    Order Discount
                  </span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={pos.orderDiscountValue || ""}
                      placeholder="0"
                      onChange={(e) => {
                        pos.removePromoCode();
                        const val = parseFloat(e.target.value);
                        pos.setOrderDiscountValue(Number.isNaN(val) ? 0 : Math.max(0, val));
                      }}
                      className="w-16 h-7 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-2 text-xs font-semibold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                    />
                    {(["percent", "fixed"] as DiscountMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => pos.setOrderDiscountMode(m)}
                        className={`h-7 px-2 rounded-lg text-[11px] font-bold border transition ${
                          pos.orderDiscountMode === m
                            ? "bg-indigo-600 dark:bg-emerald-500 text-white border-transparent"
                            : "border-slate-200 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/65"
                        }`}
                      >
                        {m === "percent" ? "%" : "$"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ticket Order Note */}
                <input
                  type="text"
                  value={pos.orderNote}
                  onChange={(e) => pos.setOrderNote(e.target.value)}
                  placeholder="Receipt / Ticket remark (printed on invoice)..."
                  className="w-full h-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-2.5 text-[11px] text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Financial Breakdown */}
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-emerald-200/65">
            <span>Subtotal</span>
            <span className="font-medium tabular-nums text-slate-800 dark:text-emerald-50">
              {formatMoney(pos.totals.grossSubtotal)}
            </span>
          </div>

          {(pos.totals.lineDiscountTotal > 0 || pos.totals.orderDiscountAmount > 0) && (
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-300">
              <span>Discounts</span>
              <span className="font-semibold tabular-nums">
                -{formatMoney(pos.totals.lineDiscountTotal + pos.totals.orderDiscountAmount)}
              </span>
            </div>
          )}

          {pos.totals.loyaltyDiscountAmount > 0 && (
            <div className="flex items-center justify-between text-amber-600 dark:text-amber-300">
              <span>Loyalty Points</span>
              <span className="font-semibold tabular-nums">
                -{formatMoney(pos.totals.loyaltyDiscountAmount)}
              </span>
            </div>
          )}

          {pos.totals.deliveryFee > 0 && (
            <div className="flex items-center justify-between text-slate-500 dark:text-emerald-200/65">
              <span>Delivery Fee</span>
              <span className="font-medium tabular-nums text-slate-800 dark:text-emerald-50">
                +{formatMoney(pos.totals.deliveryFee)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-slate-500 dark:text-emerald-200/65">
            <span>{pos.taxExempt ? "Tax (Exempt)" : "Estimated Tax / VAT"}</span>
            <span className="font-medium tabular-nums text-slate-800 dark:text-emerald-50">
              {formatMoney(pos.totals.taxTotal)}
            </span>
          </div>

          <div className="pt-2 mt-1.5 border-t border-slate-200/80 dark:border-emerald-300/[0.11] flex items-end justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50">
                Total Due
              </div>
              {pos.totals.totalSavings > 0 && (
                <div className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-300 mt-0.5">
                  <Sparkles className="h-3 w-3" />
                  Customer saves {formatMoney(pos.totals.totalSavings)}
                </div>
              )}
            </div>
            <div className="text-[24px] font-extrabold tracking-tight tabular-nums text-slate-950 dark:text-white leading-none">
              {formatMoney(pos.totals.grandTotal)}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-12 gap-2 pt-1">
          <button
            type="button"
            disabled={!hasItems}
            onClick={pos.clearCart}
            title="Clear Ticket"
            className="col-span-3 h-11 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-white dark:bg-emerald-300/[0.05] hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-300 text-xs font-semibold text-slate-600 dark:text-emerald-100/80 flex items-center justify-center gap-1 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>

          <button
            type="button"
            disabled={!hasItems}
            onClick={onOpenHoldModal}
            title="Park / Hold Ticket with Tag (F4)"
            className="col-span-3 h-11 rounded-xl border border-amber-200/90 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/15 hover:bg-amber-100/90 dark:hover:bg-amber-500/25 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center justify-center gap-1 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            <span>Hold</span>
          </button>

          <button
            type="button"
            disabled={!hasItems || pos.shift.status !== "OPEN"}
            onClick={onOpenPaymentModal}
            className="col-span-6 h-11 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 dark:hover:from-emerald-500 dark:hover:to-teal-400 text-white text-[13px] font-bold shadow-luminous dark:shadow-luminous-emerald flex items-center justify-center gap-2 transition active:scale-[0.985] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <CreditCard className="h-4 w-4" />
            <span>Pay {hasItems ? formatMoney(pos.totals.grandTotal) : ""}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
