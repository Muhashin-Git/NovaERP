"use client";

import React, { useMemo, useState } from "react";
import {
  Barcode,
  Box,
  Check,
  PackagePlus,
  PlusCircle,
  Sparkles,
  Wand2,
} from "lucide-react";
import type { DiscountMode, PosCategoryId, PosIconKey } from "../../types";
import { formatMoney, generateEan13Barcode, round2 } from "../../utils";
import { ProductArtwork } from "../ProductArtwork";
import { ModalShell } from "./ModalShell";

const QUICK_SERVICE_PRESETS = [
  { name: "Express Gift Wrapping", price: 5.0, tax: 5, uom: "SVC" },
  { name: "Same-Day Courier Express", price: 12.0, tax: 0, uom: "SVC" },
  { name: "Device Setup & Calibration", price: 25.0, tax: 7.5, uom: "SVC" },
  { name: "1-Year Extended Care Plan", price: 39.0, tax: 7.5, uom: "PLAN" },
];

const TAX_PRESETS = [0, 5, 7.5, 10, 15];

const ACCENT_PRESETS = [
  { label: "Sapphire", from: "from-indigo-500", to: "to-sky-500" },
  { label: "Emerald", from: "from-emerald-500", to: "to-teal-500" },
  { label: "Amber", from: "from-amber-500", to: "to-orange-500" },
  { label: "Violet", from: "from-violet-500", to: "to-indigo-500" },
  { label: "Rose", from: "from-rose-500", to: "to-indigo-500" },
];

const ICON_OPTIONS: PosIconKey[] = [
  "box",
  "headphones",
  "watch",
  "smartphone",
  "laptop",
  "coffee",
  "backpack",
  "keyboard",
  "speaker",
  "bottle",
];

interface ItemEntryFormModalProps {
  open: boolean;
  onClose: () => void;
  onAddCustomLine: (payload: {
    name: string;
    sku?: string;
    price: number;
    qty: number;
    taxRate: number;
    discountValue?: number;
    discountMode?: DiscountMode;
    uom?: string;
    note?: string;
  }) => void;
  onAddCatalogProduct: (payload: {
    name: string;
    subtitle: string;
    sku: string;
    barcode: string;
    category: Exclude<PosCategoryId, "all" | "favorites">;
    price: number;
    mrp?: number;
    taxRate: number;
    stock: number;
    uom: string;
    iconKey: PosIconKey;
    accentFrom: string;
    accentTo: string;
    addToTicket?: boolean;
  }) => void;
}

export function ItemEntryFormModal({
  open,
  onClose,
  onAddCustomLine,
  onAddCatalogProduct,
}: ItemEntryFormModalProps) {
  const [tab, setTab] = useState<"custom" | "catalog">("custom");

  // Tab 1: One-Time Ticket Item
  const [cName, setCName] = useState("");
  const [cSku, setCSku] = useState("");
  const [cPrice, setCPrice] = useState("25.00");
  const [cQty, setCQty] = useState(1);
  const [cTax, setCTax] = useState(7.5);
  const [cDiscVal, setCDiscVal] = useState("0");
  const [cDiscMode, setCDiscMode] = useState<DiscountMode>("percent");
  const [cUom, setCUom] = useState("SVC");
  const [cNote, setCNote] = useState("");

  // Tab 2: Quick Catalog Product (local session, zero DB objects)
  const [pName, setPName] = useState("");
  const [pSubtitle, setPSubtitle] = useState("");
  const [pSku, setPSku] = useState("NV-NEW-201");
  const [pBarcode, setPBarcode] = useState(() => generateEan13Barcode());
  const [pCategory, setPCategory] =
    useState<Exclude<PosCategoryId, "all" | "favorites">>("accessories");
  const [pPrice, setPPrice] = useState("49.00");
  const [pMrp, setPMrp] = useState("59.00");
  const [pTax, setPTax] = useState(7.5);
  const [pStock, setPStock] = useState("25");
  const [pUom, setPUom] = useState("PCS");
  const [pIcon, setPIcon] = useState<PosIconKey>("box");
  const [pAccentIdx, setPAccentIdx] = useState(0);
  const [pAddImmediately, setPAddImmediately] = useState(true);

  const customPreview = useMemo(() => {
    const unit = Math.max(0, parseFloat(cPrice) || 0);
    const gross = round2(unit * cQty);
    const dRaw = Math.max(0, parseFloat(cDiscVal) || 0);
    const disc =
      cDiscMode === "percent"
        ? round2(gross * (Math.min(dRaw, 100) / 100))
        : round2(Math.min(gross, dRaw));
    const net = round2(Math.max(0, gross - disc));
    const tax = round2(net * (cTax / 100));
    return { gross, disc, net, tax, total: round2(net + tax) };
  }, [cPrice, cQty, cDiscVal, cDiscMode, cTax]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseFloat(cPrice);
    if (!Number.isFinite(p) || p <= 0) return;
    onAddCustomLine({
      name: cName.trim() || "Miscellaneous Item",
      sku: cSku.trim() || undefined,
      price: p,
      qty: cQty,
      taxRate: cTax,
      discountValue: parseFloat(cDiscVal) || 0,
      discountMode: cDiscMode,
      uom: cUom,
      note: cNote,
    });
    setCName("");
    setCSku("");
    setCNote("");
    setCDiscVal("0");
    setCQty(1);
    onClose();
  };

  const handleCatalogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseFloat(pPrice);
    if (!pName.trim() || !Number.isFinite(p) || p <= 0) return;
    const accent = ACCENT_PRESETS[pAccentIdx] ?? ACCENT_PRESETS[0];
    onAddCatalogProduct({
      name: pName,
      subtitle: pSubtitle,
      sku: pSku || `NV-CUS-${Math.floor(100 + Math.random() * 899)}`,
      barcode: pBarcode || generateEan13Barcode(),
      category: pCategory,
      price: p,
      mrp: parseFloat(pMrp) || undefined,
      taxRate: pTax,
      stock: parseInt(pStock, 10) || 10,
      uom: pUom,
      iconKey: pIcon,
      accentFrom: accent.from,
      accentTo: accent.to,
      addToTicket: pAddImmediately,
    });
    setPName("");
    setPSubtitle("");
    setPSku(`NV-NEW-${Math.floor(202 + Math.random() * 790)}`);
    setPBarcode(generateEan13Barcode());
    onClose();
  };

  const activeAccent = ACCENT_PRESETS[pAccentIdx] ?? ACCENT_PRESETS[0];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Quick Item & Service Entry"
      subtitle="Charge a one-time service or publish a new SKU to the POS session catalog (No DB changes)"
      icon={tab === "custom" ? <PlusCircle className="h-4 w-4" /> : <PackagePlus className="h-4 w-4" />}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.12] p-1">
          <button
            type="button"
            onClick={() => setTab("custom")}
            className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === "custom"
                ? "bg-white dark:bg-[#10362b] text-indigo-700 dark:text-emerald-100 shadow-xs"
                : "text-slate-500 dark:text-emerald-200/60"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            One-Time Service / Charge
          </button>
          <button
            type="button"
            onClick={() => setTab("catalog")}
            className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === "catalog"
                ? "bg-white dark:bg-[#10362b] text-indigo-700 dark:text-emerald-100 shadow-xs"
                : "text-slate-500 dark:text-emerald-200/60"
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            Add Product to POS Catalog
          </button>
        </div>

        {tab === "custom" ? (
          <form onSubmit={handleCustomSubmit} className="space-y-4">
            {/* 1-Tap Service Presets */}
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50 mb-1.5">
                Quick 1-Tap Presets
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_SERVICE_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setCName(preset.name);
                      setCPrice(preset.price.toFixed(2));
                      setCTax(preset.tax);
                      setCUom(preset.uom);
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/75 dark:bg-emerald-300/[0.04] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-3 py-2 text-left transition"
                  >
                    <span className="text-[11.5px] font-semibold text-slate-800 dark:text-emerald-50 truncate">
                      {preset.name}
                    </span>
                    <span className="text-[11.5px] font-bold tabular-nums text-indigo-600 dark:text-emerald-300 shrink-0">
                      {formatMoney(preset.price)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Item / Service Title <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="e.g. Custom Engraving & Gift Packaging"
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Reference SKU (Optional)
                </label>
                <input
                  type="text"
                  value={cSku}
                  onChange={(e) => setCSku(e.target.value.toUpperCase())}
                  placeholder="Auto-generated"
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 font-mono text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Unit Price ($)
                </label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={cPrice}
                  onChange={(e) => setCPrice(e.target.value)}
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Quantity
                </label>
                <div className="flex items-center h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setCQty((q) => Math.max(1, q - 1))}
                    className="h-full w-9 font-bold text-slate-600 dark:text-emerald-200 hover:bg-slate-200/60 dark:hover:bg-emerald-300/10"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={cQty}
                    onChange={(e) => setCQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full bg-transparent text-center text-xs font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setCQty((q) => q + 1)}
                    className="h-full w-9 font-bold text-slate-600 dark:text-emerald-200 hover:bg-slate-200/60 dark:hover:bg-emerald-300/10"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Line Discount
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={cDiscVal}
                    onChange={(e) => setCDiscVal(e.target.value)}
                    className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-2.5 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCDiscMode((m) => (m === "percent" ? "fixed" : "percent"))
                    }
                    className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-emerald-300/15 bg-white dark:bg-emerald-300/10 text-xs font-bold text-indigo-600 dark:text-emerald-200"
                  >
                    {cDiscMode === "percent" ? "%" : "$"}
                  </button>
                </div>
              </div>

              <div className="sm:col-span-7">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Tax / VAT Rate
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {TAX_PRESETS.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setCTax(rate)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border transition ${
                        cTax === rate
                          ? "border-indigo-500 dark:border-emerald-400 bg-indigo-600 dark:bg-emerald-500 text-white"
                          : "border-slate-200 dark:border-emerald-300/15 text-slate-600 dark:text-emerald-200/70"
                      }`}
                    >
                      {rate}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Unit (UoM)
                </label>
                <input
                  type="text"
                  value={cUom}
                  onChange={(e) => setCUom(e.target.value.toUpperCase())}
                  className="w-full h-8 rounded-lg border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-2.5 text-xs font-mono text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-12">
                <input
                  type="text"
                  value={cNote}
                  onChange={(e) => setCNote(e.target.value)}
                  placeholder="Optional specification, warranty code, or handling note..."
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
              </div>
            </div>

            {/* Live Calculation Preview Bar */}
            <div className="rounded-xl bg-indigo-50/75 dark:bg-emerald-500/10 border border-indigo-200/80 dark:border-emerald-400/25 px-4 py-3 flex items-center justify-between gap-3">
              <div className="text-[11px] text-slate-600 dark:text-emerald-100/80 space-x-2.5 tabular-nums">
                <span>Net: <strong>{formatMoney(customPreview.net)}</strong></span>
                <span>Tax ({cTax}%): <strong>{formatMoney(customPreview.tax)}</strong></span>
                {customPreview.disc > 0 && (
                  <span className="text-emerald-600 dark:text-emerald-300">
                    Saved {formatMoney(customPreview.disc)}
                  </span>
                )}
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-emerald-200/60">
                  Line Total
                </div>
                <div className="text-lg font-extrabold tabular-nums text-slate-950 dark:text-white leading-none">
                  {formatMoney(customPreview.total)}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold shadow-luminous dark:shadow-luminous-emerald flex items-center justify-center gap-1.5 hover:opacity-95 transition"
            >
              <Check className="h-4 w-4" />
              Add Charge to Ticket · {formatMoney(customPreview.total)}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCatalogSubmit} className="space-y-4">
            {/* Live Tile Preview */}
            <div className="rounded-xl surface-subtle p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ProductArtwork
                  product={{
                    iconKey: pIcon,
                    accentFrom: activeAccent.from,
                    accentTo: activeAccent.to,
                  }}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-emerald-50 truncate">
                    {pName.trim() || "New Product Preview"}
                  </div>
                  <div className="text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/55 truncate">
                    {pSku} · {pBarcode}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-extrabold tabular-nums text-slate-950 dark:text-white">
                  {formatMoney(parseFloat(pPrice) || 0)}
                </div>
                <div className="text-[10.5px] text-emerald-600 dark:text-emerald-300 font-semibold">
                  {pStock || 0} {pUom}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Product Name <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g. Titanium USB-C Hub 8-in-1"
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Category
                </label>
                <select
                  value={pCategory}
                  onChange={(e) =>
                    setPCategory(e.target.value as Exclude<PosCategoryId, "all" | "favorites">)
                  }
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs font-semibold text-slate-900 dark:text-emerald-50 focus:outline-none"
                >
                  <option value="electronics" className="bg-white dark:bg-[#081b16]">Tech &amp; Devices</option>
                  <option value="audio" className="bg-white dark:bg-[#081b16]">Audio</option>
                  <option value="accessories" className="bg-white dark:bg-[#081b16]">Accessories</option>
                  <option value="lifestyle" className="bg-white dark:bg-[#081b16]">Lifestyle</option>
                  <option value="beverages" className="bg-white dark:bg-[#081b16]">Café &amp; Bar</option>
                </select>
              </div>

              <div className="sm:col-span-12">
                <input
                  type="text"
                  value={pSubtitle}
                  onChange={(e) => setPSubtitle(e.target.value)}
                  placeholder="Short spec line (e.g. 4K HDMI · 100W PD Pass-Through)"
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  SKU Code
                </label>
                <input
                  required
                  type="text"
                  value={pSku}
                  onChange={(e) => setPSku(e.target.value.toUpperCase())}
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 font-mono text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-7">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  EAN-13 Barcode
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Barcode className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="text"
                      value={pBarcode}
                      onChange={(e) => setPBarcode(e.target.value)}
                      className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] pl-8 pr-2.5 font-mono text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPBarcode(generateEan13Barcode())}
                    title="Auto-generate EAN-13 barcode"
                    className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-emerald-300/15 bg-white dark:bg-emerald-300/[0.06] text-xs font-semibold text-indigo-600 dark:text-emerald-300 inline-flex items-center gap-1 shrink-0"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Gen
                  </button>
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Sell Price ($)
                </label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-2.5 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  MRP ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={pMrp}
                  onChange={(e) => setPMrp(e.target.value)}
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-2.5 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Stock Qty
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-2.5 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                  Tax (%) / UoM
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={pTax}
                    onChange={(e) => setPTax(parseFloat(e.target.value) || 0)}
                    className="w-1/2 h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-2 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={pUom}
                    onChange={(e) => setPUom(e.target.value.toUpperCase())}
                    className="w-1/2 h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-2 font-mono text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                  />
                </div>
              </div>

              {/* Color & Icon Picker */}
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1.5">
                  Tile Accent
                </label>
                <div className="flex items-center gap-1.5">
                  {ACCENT_PRESETS.map((a, idx) => (
                    <button
                      key={a.label}
                      type="button"
                      onClick={() => setPAccentIdx(idx)}
                      title={a.label}
                      className={`h-7 w-7 rounded-lg bg-gradient-to-br ${a.from} ${a.to} flex items-center justify-center text-white transition ${
                        pAccentIdx === idx ? "ring-2 ring-offset-2 ring-indigo-500 dark:ring-emerald-400 dark:ring-offset-[#081b16]" : "opacity-75 hover:opacity-100"
                      }`}
                    >
                      {pAccentIdx === idx && <Check className="h-3.5 w-3.5" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-6">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1.5">
                  Product Icon
                </label>
                <div className="flex items-center gap-1 flex-wrap">
                  {ICON_OPTIONS.slice(0, 6).map((ik) => (
                    <button
                      key={ik}
                      type="button"
                      onClick={() => setPIcon(ik)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold capitalize border transition ${
                        pIcon === ik
                          ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-200"
                          : "border-slate-200 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/60"
                      }`}
                    >
                      {ik}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-emerald-100 cursor-pointer">
              <input
                type="checkbox"
                checked={pAddImmediately}
                onChange={(e) => setPAddImmediately(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Also add 1 unit directly to current ticket after saving
            </label>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold shadow-luminous dark:shadow-luminous-emerald flex items-center justify-center gap-1.5 hover:opacity-95 transition"
            >
              <PackagePlus className="h-4 w-4" />
              Save to POS Session Catalog
            </button>
          </form>
        )}
      </div>
    </ModalShell>
  );
}
