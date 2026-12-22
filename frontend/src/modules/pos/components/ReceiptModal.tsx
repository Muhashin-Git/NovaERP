"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Copy,
  Download,
  Mail,
  Printer,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { EASE_CURVE } from "@/config/motion";
import { exportCsvFile } from "@/lib/format";
import { useToast } from "@/providers/ToastProvider";
import type { PosReceipt } from "../types";
import { formatMoney, getLineNet } from "../utils";

interface ReceiptModalProps {
  receipt: PosReceipt | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  const { toast } = useToast();
  const [emailSent, setEmailSent] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleEmailReceipt = () => {
    if (!receipt) return;
    setEmailSent(true);
    toast({
      title: "Digital receipt dispatched",
      description: `Sent ${receipt.receiptNo} to ${receipt.customer?.email || "customer inbox"}.`,
      variant: "success",
    });
    setTimeout(() => setEmailSent(false), 2500);
  };

  const handleDownloadCsv = () => {
    if (!receipt) return;
    exportCsvFile(
      `${receipt.receiptNo}.csv`,
      ["SKU", "Item", "Variant", "Qty", "Unit Price", "Line Total"],
      receipt.items.map((item) => [
        item.sku,
        item.name,
        item.variantLabel || "",
        item.qty,
        item.unitPrice.toFixed(2),
        getLineNet(item).toFixed(2),
      ])
    );
    toast({ title: "Receipt CSV downloaded", description: `${receipt.receiptNo}.csv`, variant: "info" });
  };

  const handleCopyNo = () => {
    if (!receipt) return;
    navigator.clipboard?.writeText(receipt.receiptNo).catch(() => {});
    toast({ title: "Receipt number copied", description: receipt.receiptNo, variant: "info" });
  };

  return (
    <AnimatePresence>
      {receipt && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-950/55 dark:bg-[#010906]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: EASE_CURVE }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl glass-elevated overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="top-sheen" />

            {/* Top Success Header */}
            <div className="px-5 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-400/35 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                    {receipt.status === "REFUNDED" ? "Refunded Receipt" : "Sale Completed"}
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyNo}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-indigo-600 dark:text-emerald-300 hover:underline"
                  >
                    {receipt.receiptNo}
                    <Copy className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close receipt"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Thermal Receipt Paper Surface */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-100/80 dark:bg-[#040f0c]">
              <div className="pos-receipt-print rounded-2xl bg-white dark:bg-[#0a211b] border border-slate-200/90 dark:border-emerald-300/[0.14] p-5 shadow-sm text-xs space-y-4">
                {/* Brand & Store */}
                <div className="text-center border-b border-dashed border-slate-300 dark:border-emerald-300/20 pb-3.5">
                  <div className="inline-flex items-center gap-1.5 font-extrabold text-sm tracking-tight text-slate-950 dark:text-white">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-400" />
                    NovaERP Commerce OS
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80 mt-0.5">
                    {receipt.branchName}
                  </div>
                  <div className="text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/55 mt-1">
                    {receipt.terminalId} · {new Date(receipt.createdAt).toLocaleString()}
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/60 mt-0.5">
                    Cashier: {receipt.cashierName} · Channel: {receipt.channel.toUpperCase()}
                  </div>
                </div>

                {/* Customer Info */}
                {receipt.customer && (
                  <div className="rounded-xl bg-slate-50 dark:bg-emerald-300/[0.05] px-3 py-2 flex items-center justify-between text-[11px]">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-emerald-50">
                        {receipt.customer.name}
                      </span>
                      <span className="ml-1.5 text-slate-400">({receipt.customer.tier})</span>
                    </div>
                    {receipt.pointsEarned > 0 && (
                      <span className="font-bold text-emerald-600 dark:text-emerald-300">
                        +{receipt.pointsEarned} pts
                      </span>
                    )}
                  </div>
                )}

                  {receipt.fulfillment && (
                    <div className="rounded-xl bg-indigo-50/75 dark:bg-emerald-500/10 px-3 py-2 text-[10.5px] text-slate-600 dark:text-emerald-100/80 space-y-0.5">
                      <div className="font-bold text-indigo-700 dark:text-emerald-200">
                        {receipt.channel === "delivery" ? "Delivery Dispatch" : "Counter Pickup"} ·{" "}
                        {receipt.fulfillment.scheduledTime}
                      </div>
                      {receipt.fulfillment.recipientName && (
                        <div>
                          {receipt.fulfillment.recipientName}
                          {receipt.fulfillment.phone ? ` · ${receipt.fulfillment.phone}` : ""}
                        </div>
                      )}
                      {receipt.fulfillment.address && (
                        <div className="truncate">{receipt.fulfillment.address}</div>
                      )}
                    </div>
                  )}

                  {/* Items */}
                <div className="space-y-2 border-b border-dashed border-slate-300 dark:border-emerald-300/20 pb-3.5">
                  {receipt.items.map((item) => (
                    <div key={item.lineId} className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-emerald-50">
                          {item.qty} × {item.name}
                        </div>
                        <div className="text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/55">
                          {item.sku}
                          {item.variantLabel ? ` · ${item.variantLabel}` : ""} @{" "}
                          {formatMoney(item.unitPrice)}
                        </div>
                      </div>
                      <div className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                        {formatMoney(getLineNet(item))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="space-y-1 text-[11.5px] border-b border-dashed border-slate-300 dark:border-emerald-300/20 pb-3.5">
                  <div className="flex justify-between text-slate-500 dark:text-emerald-200/65">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatMoney(receipt.subtotal)}</span>
                  </div>
                  {receipt.lineDiscountTotal + receipt.orderDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-300">
                      <span>Discounts</span>
                      <span className="tabular-nums">
                        -{formatMoney(receipt.lineDiscountTotal + receipt.orderDiscountAmount)}
                      </span>
                    </div>
                  )}
                  {receipt.loyaltyDiscountAmount > 0 && (
                    <div className="flex justify-between text-amber-600 dark:text-amber-300">
                      <span>Loyalty Redeemed</span>
                      <span className="tabular-nums">
                        -{formatMoney(receipt.loyaltyDiscountAmount)}
                      </span>
                    </div>
                  )}
                  {receipt.deliveryFee && receipt.deliveryFee > 0 ? (
                    <div className="flex justify-between text-slate-500 dark:text-emerald-200/65">
                      <span>Delivery Fee</span>
                      <span className="tabular-nums">+{formatMoney(receipt.deliveryFee)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-slate-500 dark:text-emerald-200/65">
                    <span>Tax / VAT</span>
                    <span className="tabular-nums">{formatMoney(receipt.taxTotal)}</span>
                  </div>
                  {receipt.tipAmount > 0 && (
                    <div className="flex justify-between text-slate-500 dark:text-emerald-200/65">
                      <span>Tip / Gratuity</span>
                      <span className="tabular-nums">{formatMoney(receipt.tipAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 text-sm font-extrabold text-slate-950 dark:text-white">
                    <span>TOTAL</span>
                    <span className="tabular-nums">{formatMoney(receipt.grandTotal)}</span>
                  </div>
                </div>

                {/* Tenders */}
                <div className="space-y-1 text-[11px]">
                  {receipt.tenders.map((t) => (
                    <div key={t.id} className="flex justify-between text-slate-600 dark:text-emerald-100/80">
                      <span className="uppercase font-semibold">
                        {t.method}
                        {t.last4 ? ` •••• ${t.last4}` : ""}
                      </span>
                      <span className="font-mono tabular-nums">{formatMoney(t.amount)}</span>
                    </div>
                  ))}
                  {receipt.changeDue > 0 && (
                    <div className="flex justify-between font-bold text-emerald-600 dark:text-emerald-300 pt-1">
                      <span>CHANGE DUE</span>
                      <span className="font-mono tabular-nums">{formatMoney(receipt.changeDue)}</span>
                    </div>
                  )}
                </div>

                {/* Stylized Vector Receipt Barcode */}
                <div className="pt-2 text-center">
                  <div className="inline-flex items-end justify-center gap-[2px] h-9 px-4 opacity-80">
                    {Array.from(receipt.receiptNo).map((ch, idx) => {
                      const code = ch.charCodeAt(0);
                      const w = (code % 3) + 1;
                      return (
                        <React.Fragment key={idx}>
                          <span
                            style={{ width: `${w}px` }}
                            className="h-full bg-slate-900 dark:bg-emerald-100 rounded-[0.5px]"
                          />
                          <span className="w-[1px] h-full bg-transparent" />
                          <span
                            style={{ width: `${((code + idx) % 2) + 1}px` }}
                            className="h-full bg-slate-900 dark:bg-emerald-100 rounded-[0.5px]"
                          />
                        </React.Fragment>
                      );
                    })}
                  </div>
                  <div className="font-mono text-[10px] tracking-[0.2em] text-slate-400 dark:text-emerald-200/55 mt-1">
                    {receipt.receiptNo}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-3.5 border-t border-slate-200/75 dark:border-emerald-300/[0.10] bg-white/95 dark:bg-[#081b16] space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-slate-50 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 text-xs font-semibold text-slate-700 dark:text-emerald-100 flex items-center justify-center gap-1.5 transition"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={handleEmailReceipt}
                  className="h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-slate-50 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 text-xs font-semibold text-slate-700 dark:text-emerald-100 flex items-center justify-center gap-1.5 transition"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {emailSent ? "Sent!" : "Email"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-slate-50 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 text-xs font-semibold text-slate-700 dark:text-emerald-100 flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold shadow-luminous dark:shadow-luminous-emerald flex items-center justify-center gap-1.5 hover:opacity-95 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Start Next Sale
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
