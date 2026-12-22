"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Delete,
  Gift,
  Mail,
  MessageSquare,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Slash,
  Split,
  Trash2,
  X,
} from "lucide-react";
import { EASE_CURVE } from "@/config/motion";
import type {
  PaymentMethod,
  PosCustomer,
  PosReceipt,
  PosTenderEntry,
  ReceiptDeliveryMode,
} from "../types";
import { formatMoney, round2, uid } from "../utils";

interface PaymentModalProps {
  open: boolean;
  baseTotal: number;
  customer: PosCustomer | null;
  onClose: () => void;
  onComplete: (params: {
    tenders: PosTenderEntry[];
    tipAmount: number;
    receiptDelivery: ReceiptDeliveryMode;
  }) => PosReceipt;
}

const METHODS: Array<{
  id: PaymentMethod;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "cash", label: "Cash", sub: "Drawer & change", icon: Banknote },
  { id: "card", label: "Card / Tap", sub: "NFC · EMV chip", icon: CreditCard },
  { id: "wallet", label: "Wallet / QR", sub: "Instant QR pay", icon: QrCode },
  { id: "credit", label: "Store Credit", sub: "Customer balance", icon: Gift },
];

const CARD_BRANDS = ["Visa", "Mastercard", "Amex"];
const WALLET_PROVIDERS = ["bKash", "Nagad", "Apple Pay", "Google Pay"];

const TIP_PRESETS = [
  { label: "No Tip", pct: 0 },
  { label: "5%", pct: 5 },
  { label: "10%", pct: 10 },
  { label: "15%", pct: 15 },
];

const RECEIPT_MODES: Array<{
  id: ReceiptDeliveryMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "print", label: "Print", icon: Printer },
  { id: "email", label: "Email", icon: Mail },
  { id: "sms", label: "SMS", icon: MessageSquare },
  { id: "none", label: "None", icon: Slash },
];

export function PaymentModal({
  open,
  baseTotal,
  customer,
  onClose,
  onComplete,
}: PaymentModalProps) {
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [tipPct, setTipPct] = useState<number | null>(0);
  const [customTipInput, setCustomTipInput] = useState<string>("");
  const [tenders, setTenders] = useState<PosTenderEntry[]>([]);
  const [amountInput, setAmountInput] = useState<string>("");
  const [cardBrand, setCardBrand] = useState("Visa");
  const [cardLast4, setCardLast4] = useState("4821");
  const [walletProvider, setWalletProvider] = useState("bKash");
  const [walletRef, setWalletRef] = useState("QR-INSTANT");
  const [receiptDelivery, setReceiptDelivery] = useState<ReceiptDeliveryMode>("print");
  const [processing, setProcessing] = useState(false);

  const tipAmount = useMemo(() => {
    if (tipPct !== null) return round2(baseTotal * (tipPct / 100));
    const parsed = parseFloat(customTipInput);
    return Number.isFinite(parsed) && parsed > 0 ? round2(parsed) : 0;
  }, [baseTotal, tipPct, customTipInput]);

  const totalWithTip = useMemo(() => round2(baseTotal + tipAmount), [baseTotal, tipAmount]);
  const paidSoFar = useMemo(
    () => round2(tenders.reduce((sum, t) => sum + t.amount, 0)),
    [tenders]
  );
  const remainingDue = useMemo(
    () => round2(Math.max(0, totalWithTip - paidSoFar)),
    [totalWithTip, paidSoFar]
  );

  useEffect(() => {
    if (open) {
      setMethod("cash");
      setTipPct(0);
      setCustomTipInput("");
      setTenders([]);
      setAmountInput(baseTotal.toFixed(2));
      setReceiptDelivery(customer?.email && customer.email !== "—" ? "email" : "print");
      setProcessing(false);
    }
  }, [open, baseTotal, customer?.email]);

  useEffect(() => {
    if (open && tenders.length === 0) {
      setAmountInput(totalWithTip.toFixed(2));
    }
  }, [open, totalWithTip, tenders.length]);

  const parsedInput = parseFloat(amountInput);
  const enteredAmount = Number.isFinite(parsedInput) ? round2(Math.max(0, parsedInput)) : 0;

  const previewTotalPaid = round2(paidSoFar + (remainingDue > 0 ? enteredAmount : 0));
  const previewChange = round2(Math.max(0, previewTotalPaid - totalWithTip));
  const canSettleDirectly =
    tenders.length > 0
      ? paidSoFar >= totalWithTip || enteredAmount >= remainingDue
      : enteredAmount >= totalWithTip;

  const quickBills = useMemo(() => {
    const exact = remainingDue > 0 ? remainingDue : totalWithTip;
    const nextTen = Math.ceil(exact / 10) * 10;
    const nextTwenty = Math.ceil(exact / 20) * 20;
    const nextFifty = Math.ceil(exact / 50) * 50;
    const nextHundred = Math.ceil(exact / 100) * 100;
    return Array.from(new Set([exact, nextTen, nextTwenty, nextFifty, nextHundred]))
      .filter((v) => v >= exact)
      .slice(0, 4);
  }, [remainingDue, totalWithTip]);

  const handleKeypadPress = useCallback((key: string) => {
    if (key === "C") {
      setAmountInput("");
      return;
    }
    if (key === "BACK") {
      setAmountInput((prev) => prev.slice(0, -1));
      return;
    }
    if (key === ".") {
      setAmountInput((prev) => (prev.includes(".") ? prev : prev ? `${prev}.` : "0."));
      return;
    }
    setAmountInput((prev) => {
      if (prev === "0") return key;
      const dotIdx = prev.indexOf(".");
      if (dotIdx !== -1 && prev.length - dotIdx > 2) return prev;
      return `${prev}${key}`;
    });
  }, []);

  const buildTenderEntry = useCallback(
    (amt: number): PosTenderEntry => ({
      id: uid("tnd"),
      method,
      amount: round2(amt),
      cardBrand: method === "card" ? cardBrand : undefined,
      last4: method === "card" ? cardLast4.slice(-4) || "4821" : undefined,
      walletProvider: method === "wallet" ? walletProvider : undefined,
      reference:
        method === "wallet"
          ? `${walletProvider.toUpperCase()}-${walletRef || "QR"}`
          : method === "card"
          ? `AUTH-${Math.floor(10000 + Math.random() * 89999)}`
          : undefined,
    }),
    [method, cardBrand, cardLast4, walletProvider, walletRef]
  );

  const handleAddSplitTender = () => {
    if (enteredAmount <= 0) return;
    if (method === "credit" && enteredAmount > (customer?.storeCredit ?? 0)) return;
    const nextEntry = buildTenderEntry(enteredAmount);
    const nextTenders = [...tenders, nextEntry];
    const nextPaid = round2(nextTenders.reduce((s, t) => s + t.amount, 0));
    const nextRem = round2(Math.max(0, totalWithTip - nextPaid));
    setTenders(nextTenders);
    setAmountInput(nextRem > 0 ? nextRem.toFixed(2) : "0.00");
  };

  const handleQuickFiftySplit = () => {
    if (remainingDue <= 0) return;
    const half = round2(remainingDue / 2);
    setAmountInput(half.toFixed(2));
  };

  const handleFinalize = useCallback(() => {
    if (processing) return;
    let finalTenders = [...tenders];

    if (paidSoFar < totalWithTip) {
      if (enteredAmount <= 0) return;
      if (method === "credit" && enteredAmount > (customer?.storeCredit ?? 0)) return;
      finalTenders = [...finalTenders, buildTenderEntry(enteredAmount)];
    }

    const totalCollected = round2(finalTenders.reduce((s, t) => s + t.amount, 0));
    if (totalCollected + 0.001 < totalWithTip) return;

    setProcessing(true);
    setTimeout(() => {
      onComplete({ tenders: finalTenders, tipAmount, receiptDelivery });
      setProcessing(false);
    }, 240);
  }, [
    processing,
    tenders,
    paidSoFar,
    totalWithTip,
    enteredAmount,
    method,
    customer?.storeCredit,
    buildTenderEntry,
    onComplete,
    tipAmount,
    receiptDelivery,
  ]);

  // Direct keyboard numeric support while payment modal is active
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleKeypadPress(e.key);
      } else if (e.key === ".") {
        e.preventDefault();
        handleKeypadPress(".");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKeypadPress("BACK");
      } else if (e.key === "Enter" && canSettleDirectly) {
        e.preventDefault();
        handleFinalize();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, canSettleDirectly, handleFinalize, handleKeypadPress]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-950/55 dark:bg-[#010906]/78 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: EASE_CURVE }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl rounded-2xl glass-elevated overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="top-sheen" />

            {/* Header */}
            <div className="px-5 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 text-white flex items-center justify-center shadow-sm">
                  <CreditCard className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                    Checkout &amp; Multi-Tender Settlement
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                    Cash, NFC Card, Instant QR Wallet, Store Credit &amp; Split Tenders · Type digits or tap keypad
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close payment modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body: 2-column split */}
            <div className="grid grid-cols-1 md:grid-cols-12 overflow-y-auto">
              {/* Left Column: Summary, Rail Controls, Tip & Receipt Preference */}
              <div className="md:col-span-7 p-5 space-y-4 border-b md:border-b-0 md:border-r border-slate-200/75 dark:border-emerald-300/[0.10]">
                {/* Amount Banner */}
                <div className="rounded-2xl bg-gradient-to-br from-indigo-50/90 via-white to-sky-50/80 dark:from-[#006A4E]/30 dark:via-[#081f19] dark:to-teal-500/10 border border-indigo-200/75 dark:border-emerald-400/25 p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-600 dark:text-emerald-300">
                      {remainingDue > 0 ? "Remaining Due" : "Fully Covered"}
                    </div>
                    <div className="text-3xl font-extrabold tracking-tight tabular-nums text-slate-950 dark:text-white mt-0.5">
                      {formatMoney(remainingDue > 0 ? remainingDue : totalWithTip)}
                    </div>
                    {tipAmount > 0 && (
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/65 mt-0.5 tabular-nums">
                        Order {formatMoney(baseTotal)} + Tip {formatMoney(tipAmount)}
                      </div>
                    )}
                  </div>

                  <div className="text-right">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55">
                      Change Due
                    </div>
                    <div className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-300 mt-0.5">
                      {formatMoney(previewChange)}
                    </div>
                  </div>
                </div>

                {/* Payment Method Cards */}
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50 mb-2">
                    Select Payment Rail
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {METHODS.map((m) => {
                      const active = method === m.id;
                      const disabled = m.id === "credit" && (!customer || customer.storeCredit <= 0);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setMethod(m.id);
                            if (m.id === "credit" && customer) {
                              setAmountInput(
                                Math.min(remainingDue, customer.storeCredit).toFixed(2)
                              );
                            } else if (remainingDue > 0) {
                              setAmountInput(remainingDue.toFixed(2));
                            }
                          }}
                          className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                            active
                              ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50/90 dark:bg-emerald-500/20 shadow-xs"
                              : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white/80 dark:bg-emerald-300/[0.04] hover:border-indigo-300 dark:hover:border-emerald-400/35"
                          } disabled:opacity-40 disabled:cursor-not-allowed`}
                        >
                          <span
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                              active
                                ? "bg-indigo-600 dark:bg-emerald-500 text-white"
                                : "bg-slate-100 dark:bg-emerald-300/10 text-slate-600 dark:text-emerald-200"
                            }`}
                          >
                            <m.icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-emerald-50 truncate">
                              {m.label}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-emerald-200/55 truncate">
                              {m.id === "credit" && customer
                                ? `Avail: ${formatMoney(customer.storeCredit)}`
                                : m.sub}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Card Rail Details */}
                {method === "card" && (
                  <div className="rounded-xl surface-subtle p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-emerald-100">
                        <ShieldCheck className="h-4 w-4 text-emerald-500" />
                        Card Network &amp; Terminal Tap
                      </span>
                      <div className="flex items-center gap-1">
                        {CARD_BRANDS.map((brand) => (
                          <button
                            key={brand}
                            type="button"
                            onClick={() => setCardBrand(brand)}
                            className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition ${
                              cardBrand === brand
                                ? "border-indigo-500 dark:border-emerald-400 bg-indigo-600 dark:bg-emerald-500 text-white"
                                : "border-slate-200 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/70"
                            }`}
                          >
                            {brand}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-slate-500 dark:text-emerald-200/65">
                        Card Last 4 Digits (Receipt Reference)
                      </span>
                      <input
                        type="text"
                        maxLength={4}
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ""))}
                        className="w-20 h-7 rounded-lg border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#081b16] text-center font-mono text-xs font-bold text-slate-900 dark:text-emerald-50 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Digital Wallet / QR Rail Details */}
                {method === "wallet" && (
                  <div className="rounded-xl surface-subtle p-3 flex items-center justify-between gap-3">
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex items-center gap-1 flex-wrap">
                        {WALLET_PROVIDERS.map((prov) => (
                          <button
                            key={prov}
                            type="button"
                            onClick={() => setWalletProvider(prov)}
                            className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition ${
                              walletProvider === prov
                                ? "border-indigo-500 dark:border-emerald-400 bg-indigo-600 dark:bg-emerald-500 text-white"
                                : "border-slate-200 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/70"
                            }`}
                          >
                            {prov}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={walletRef}
                        onChange={(e) => setWalletRef(e.target.value)}
                        placeholder="Txn / QR Reference"
                        className="w-full h-7 rounded-lg border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#081b16] px-2 font-mono text-[11px] text-slate-900 dark:text-emerald-50 focus:outline-none"
                      />
                    </div>
                    <div className="h-16 w-16 rounded-xl bg-white p-1.5 border border-slate-200 flex flex-col items-center justify-center shrink-0">
                      <QrCode className="h-10 w-10 text-slate-900" />
                      <span className="text-[8px] font-mono font-bold text-slate-500">SCAN</span>
                    </div>
                  </div>
                )}

                {/* Tip Presets + Custom Tip */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50">
                      Tip / Gratuity
                    </span>
                    {tipAmount > 0 && (
                      <span className="text-[11px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-300">
                        +{formatMoney(tipAmount)}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {TIP_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setTipPct(preset.pct);
                          setCustomTipInput("");
                        }}
                        className={`h-8 rounded-lg text-[11px] font-semibold border transition ${
                          tipPct === preset.pct
                            ? "border-indigo-500 dark:border-emerald-400 bg-indigo-600 dark:bg-emerald-500 text-white"
                            : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-emerald-300/[0.04] text-slate-600 dark:text-emerald-100/75"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={customTipInput}
                      onFocus={() => setTipPct(null)}
                      onChange={(e) => {
                        setTipPct(null);
                        setCustomTipInput(e.target.value);
                      }}
                      placeholder="$ Tip"
                      className="h-8 rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.15] bg-white dark:bg-[#081b16] px-2 text-center text-[11px] font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>

                {/* Receipt Delivery Mode */}
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50 mb-1.5">
                    Receipt Delivery Preference
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {RECEIPT_MODES.map((rm) => (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => setReceiptDelivery(rm.id)}
                        className={`h-8 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition ${
                          receiptDelivery === rm.id
                            ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-200"
                            : "border-slate-200/85 dark:border-emerald-300/[0.12] text-slate-500 dark:text-emerald-200/65"
                        }`}
                      >
                        <rm.icon className="h-3 w-3" />
                        {rm.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Split Payment Ledger */}
                {tenders.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50">
                        Applied Split Tenders ({tenders.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setTenders([]);
                          setAmountInput(totalWithTip.toFixed(2));
                        }}
                        className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-300 hover:underline"
                      >
                        Clear splits
                      </button>
                    </div>
                    <div className="space-y-1">
                      {tenders.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between rounded-xl surface-subtle px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="capitalize font-semibold text-slate-800 dark:text-emerald-50">
                              {t.walletProvider || t.cardBrand || t.method}
                            </span>
                            {t.last4 && (
                              <span className="font-mono text-[10.5px] text-slate-400">
                                •••• {t.last4}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold tabular-nums text-slate-950 dark:text-white">
                              {formatMoney(t.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setTenders((prev) => prev.filter((item) => item.id !== t.id))
                              }
                              className="text-slate-400 hover:text-rose-500"
                              aria-label="Remove tender"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Interactive Tender Keypad & Quick Bills */}
              <div className="md:col-span-5 p-5 flex flex-col justify-between gap-3.5 bg-slate-50/60 dark:bg-[#051510]/60">
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50">
                        Tender Amount ({method.toUpperCase()})
                      </label>
                      {remainingDue > 1 && (
                        <button
                          type="button"
                          onClick={handleQuickFiftySplit}
                          className="inline-flex items-center gap-1 text-[10.5px] font-bold text-indigo-600 dark:text-emerald-300 hover:underline"
                        >
                          <Split className="h-3 w-3" />
                          50/50 Split
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400 dark:text-emerald-200/50">
                        $
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={amountInput}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                          setAmountInput(cleaned);
                        }}
                        className="w-full h-12 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.16] bg-white dark:bg-[#081d17] pl-8 pr-3 text-right text-2xl font-extrabold tabular-nums text-slate-950 dark:text-white focus:border-indigo-400 dark:focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Quick Cash Bills */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {quickBills.map((bill, idx) => (
                      <button
                        key={`${bill}-${idx}`}
                        type="button"
                        onClick={() => setAmountInput(bill.toFixed(2))}
                        className="h-8 rounded-lg border border-slate-200/90 dark:border-emerald-300/[0.14] bg-white dark:bg-emerald-300/[0.06] hover:border-indigo-400 dark:hover:border-emerald-400/45 text-xs font-bold tabular-nums text-slate-800 dark:text-emerald-100 transition"
                      >
                        {idx === 0 ? `Exact ${formatMoney(bill)}` : formatMoney(bill)}
                      </button>
                    ))}
                  </div>

                  {/* Tactile Numeric Keypad */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0", "BACK"].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleKeypadPress(k)}
                        className="h-10 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-[#09201a] hover:bg-slate-100 dark:hover:bg-emerald-300/[0.10] text-sm font-bold text-slate-900 dark:text-emerald-50 flex items-center justify-center active:scale-95 transition"
                      >
                        {k === "BACK" ? <Delete className="h-4 w-4" /> : k}
                      </button>
                    ))}
                  </div>

                  {/* Add Partial Split Button */}
                  {remainingDue > 0 && enteredAmount > 0 && enteredAmount < remainingDue && (
                    <button
                      type="button"
                      onClick={handleAddSplitTender}
                      className="w-full h-9 rounded-xl border border-indigo-300 dark:border-emerald-400/35 bg-indigo-50 dark:bg-emerald-500/15 text-xs font-bold text-indigo-700 dark:text-emerald-200 flex items-center justify-center gap-1.5 hover:bg-indigo-100 dark:hover:bg-emerald-500/25 transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Split Tender ({formatMoney(enteredAmount)})
                    </button>
                  )}
                </div>

                {/* Finalize CTA */}
                <button
                  type="button"
                  disabled={!canSettleDirectly || processing}
                  onClick={handleFinalize}
                  className="w-full h-12 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 dark:from-[#006A4E] dark:to-emerald-500 dark:hover:from-emerald-500 dark:hover:to-teal-400 text-white text-sm font-bold shadow-luminous dark:shadow-luminous-emerald flex items-center justify-center gap-2 transition active:scale-[0.985] disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {processing ? "Authorizing..." : `Complete Sale · ${formatMoney(totalWithTip)}`}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
