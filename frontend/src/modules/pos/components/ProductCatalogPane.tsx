"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  ArrowUpDown,
  Barcode,
  Check,
  LayoutGrid,
  List,
  Plus,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { EASE_CURVE } from "@/config/motion";
import { POS_CATEGORIES } from "../catalog";
import type { PosTerminalState } from "../hooks/usePosTerminal";
import type { PosProduct } from "../types";
import { formatMoney } from "../utils";
import { ProductArtwork } from "./ProductArtwork";

interface ProductCatalogPaneProps {
  pos: PosTerminalState;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectProduct: (product: PosProduct) => void;
}

export function ProductCatalogPane({
  pos,
  searchInputRef,
  onSelectProduct,
}: ProductCatalogPaneProps) {
  const cartQtyByProduct = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of pos.cart) {
      map[line.productId] = (map[line.productId] || 0) + line.qty;
    }
    return map;
  }, [pos.cart]);

  return (
    <section className="surface-card rounded-2xl flex flex-col min-h-0 overflow-hidden h-full">
      <div className="top-sheen" />

      {/* Search & Barcode Scanner Bar */}
      <div className="p-3 sm:p-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.09] space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-indigo-500 dark:text-emerald-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={pos.searchQuery}
              onChange={(e) => pos.setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const matched = pos.handleScanOrSubmitSearch();
                  if (!matched && pos.filteredProducts.length === 1) {
                    onSelectProduct(pos.filteredProducts[0]);
                    pos.setSearchQuery("");
                  }
                }
              }}
              placeholder="Scan barcode, enter SKU, or search product name..."
              className="w-full h-10 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/90 dark:bg-emerald-300/[0.05] pl-9 pr-20 text-[13px] text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0b221c] focus:border-indigo-400 dark:focus:border-emerald-400/55 focus:ring-2 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/15 focus:outline-none transition"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {pos.searchQuery ? (
                <button
                  type="button"
                  onClick={() => pos.setSearchQuery("")}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-200/60 dark:hover:bg-emerald-300/10"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="kbd-chip">F2</kbd>
              )}
            </div>
          </div>

          {/* Simulate Barcode Scan */}
          <button
            type="button"
            onClick={pos.simulateRandomScan}
            title="Test rapid barcode scan into ticket"
            className="inline-flex items-center gap-1.5 h-10 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-3 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition shrink-0"
          >
            <Barcode className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
            <span className="hidden sm:inline">Quick Scan</span>
          </button>

          {/* Sort Select */}
          <div className="relative hidden md:flex items-center shrink-0">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/60 absolute left-2.5 pointer-events-none" />
            <select
              aria-label="Sort products"
              value={pos.sortBy}
              onChange={(e) => pos.setSortBy(e.target.value as typeof pos.sortBy)}
              className="h-10 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white dark:bg-emerald-300/[0.06] pl-8 pr-6 text-xs font-semibold text-slate-700 dark:text-emerald-100 focus:border-indigo-400 dark:focus:border-emerald-400/45 focus:outline-none cursor-pointer"
            >
              <option value="featured" className="bg-white dark:bg-[#081b16]">
                Featured
              </option>
              <option value="price-asc" className="bg-white dark:bg-[#081b16]">
                Price: Low → High
              </option>
              <option value="price-desc" className="bg-white dark:bg-[#081b16]">
                Price: High → Low
              </option>
              <option value="name" className="bg-white dark:bg-[#081b16]">
                Name A–Z
              </option>
            </select>
          </div>

          {/* View Mode Switch */}
          <div className="inline-flex items-center h-10 rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.12] p-1 shrink-0">
            <button
              type="button"
              onClick={() => pos.setViewMode("grid")}
              aria-label="Grid view"
              className={`h-full px-2.5 rounded-lg flex items-center justify-center transition ${
                pos.viewMode === "grid"
                  ? "bg-white dark:bg-[#10362b] text-indigo-600 dark:text-emerald-200 shadow-xs"
                  : "text-slate-400 dark:text-emerald-200/55 hover:text-slate-700 dark:hover:text-emerald-100"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => pos.setViewMode("list")}
              aria-label="List view"
              className={`h-full px-2.5 rounded-lg flex items-center justify-center transition ${
                pos.viewMode === "list"
                  ? "bg-white dark:bg-[#10362b] text-indigo-600 dark:text-emerald-200 shadow-xs"
                  : "text-slate-400 dark:text-emerald-200/55 hover:text-slate-700 dark:hover:text-emerald-100"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {POS_CATEGORIES.filter((cat) => cat.id !== "erp" || pos.categoryCounts.erp > 0).map(
            (cat) => {
              const active = pos.activeCategory === cat.id;
              const count = pos.categoryCounts[cat.id] || 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => pos.setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11.5px] font-semibold whitespace-nowrap transition-all shrink-0 ${
                    active
                      ? "bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-600 text-white shadow-sm"
                      : "surface-subtle text-slate-600 dark:text-emerald-100/75 hover:border-indigo-300/80 dark:hover:border-emerald-400/35 hover:text-slate-900 dark:hover:text-emerald-50"
                  }`}
                >
                  {cat.id === "favorites" && (
                    <Star
                      className={`h-3 w-3 ${
                        active ? "fill-amber-300 text-amber-300" : "text-amber-500"
                      }`}
                    />
                  )}
                  <span>{cat.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.2 text-[10px] font-mono tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-200/70 dark:bg-emerald-300/10 text-slate-500 dark:text-emerald-200/65"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Product Grid / List Viewport */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-3.5">
        {pos.filteredProducts.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6 py-12">
            <div className="h-12 w-12 rounded-2xl surface-subtle flex items-center justify-center mb-3 text-slate-400 dark:text-emerald-300/50">
              <Search className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-emerald-50">
              No matching products found
            </p>
            <p className="text-xs text-slate-500 dark:text-emerald-200/60 mt-1 max-w-xs">
              Try a different keyword, clear category filters, or scan a valid EAN-13 barcode.
            </p>
            <button
              type="button"
              onClick={() => {
                pos.setSearchQuery("");
                pos.setActiveCategory("all");
              }}
              className="mt-4 rounded-xl bg-indigo-600 dark:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 transition"
            >
              Reset Catalog Filters
            </button>
          </div>
        ) : pos.viewMode === "grid" ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-2.5 sm:gap-3">
            {pos.filteredProducts.map((product) => {
              const inCartQty = cartQtyByProduct[product.id] || 0;
              const isFav = pos.favoriteIds.includes(product.id);
              const isFlashing = pos.lastScannedId === product.id;
              const isOut = product.stock <= 0;
              const isLow = product.stock > 0 && product.stock <= 5;
              const hasDiscount = product.mrp && product.mrp > product.price;
              const savePct = hasDiscount
                ? Math.round(((product.mrp! - product.price) / product.mrp!) * 100)
                : 0;

              return (
                <motion.div
                  key={product.id}
                  layout="position"
                  transition={{ duration: 0.16, ease: EASE_CURVE }}
                  onClick={() => !isOut && onSelectProduct(product)}
                  role="button"
                  tabIndex={isOut ? -1 : 0}
                  onKeyDown={(e) => {
                    if (!isOut && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onSelectProduct(product);
                    }
                  }}
                  className={`group relative rounded-2xl border p-3 flex flex-col justify-between text-left transition-all duration-150 select-none ${
                    isOut
                      ? "opacity-55 cursor-not-allowed bg-slate-50/80 dark:bg-emerald-300/[0.02] border-slate-200/70 dark:border-emerald-300/[0.07]"
                      : isFlashing
                      ? "cursor-pointer bg-emerald-50/90 dark:bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-400/40 scale-[0.98]"
                      : inCartQty > 0
                      ? "cursor-pointer bg-indigo-50/50 dark:bg-emerald-500/[0.10] border-indigo-300/90 dark:border-emerald-400/45 shadow-sm hover:-translate-y-0.5"
                      : "cursor-pointer bg-white/90 dark:bg-[#09201a]/75 border-slate-200/85 dark:border-emerald-300/[0.11] hover:border-indigo-300/90 dark:hover:border-emerald-400/35 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.985]"
                  }`}
                >
                  {/* Top Row: Artwork + Badges + Star */}
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <ProductArtwork product={product} size="md" />

                      <div className="flex items-center gap-1">
                        {inCartQty > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-600 dark:bg-emerald-500 px-2 py-0.5 text-[10.5px] font-bold text-white tabular-nums shadow-xs">
                            <Check className="h-2.5 w-2.5" />
                            {inCartQty}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            pos.toggleFavorite(product.id);
                          }}
                          aria-label={isFav ? "Unpin item" : "Pin item"}
                          className={`p-1 rounded-lg transition ${
                            isFav
                              ? "text-amber-500 bg-amber-50 dark:bg-amber-400/15"
                              : "text-slate-300 dark:text-emerald-200/30 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isFav ? "fill-amber-400" : ""}`} />
                        </button>
                      </div>
                    </div>

                    {/* Product Title & SKU */}
                    <div className="mt-2.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[10px] font-medium text-slate-400 dark:text-emerald-200/50">
                          {product.sku}
                        </span>
                        {product.variants && product.variants.length > 0 && (
                          <span className="rounded-md bg-indigo-50 dark:bg-emerald-400/15 px-1.5 py-0.2 text-[9.5px] font-semibold text-indigo-600 dark:text-emerald-300">
                            {product.variants.length} opts
                          </span>
                        )}
                        {product.source === "erp" && (
                          <span className="rounded-md bg-emerald-50 dark:bg-teal-400/15 px-1.5 py-0.2 text-[9.5px] font-semibold text-emerald-700 dark:text-teal-200">
                            ERP
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-[12.5px] font-semibold text-slate-900 dark:text-emerald-50 leading-snug line-clamp-2">
                        {product.name}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/55 line-clamp-1">
                        {product.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Price & Stock Bar */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-emerald-300/[0.08] flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[15px] font-bold tracking-tight tabular-nums text-slate-950 dark:text-white">
                          {formatMoney(product.price)}
                        </span>
                        {hasDiscount && (
                          <span className="text-[10.5px] line-through tabular-nums text-slate-400 dark:text-emerald-200/40">
                            {formatMoney(product.mrp!)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`text-[10px] font-semibold tabular-nums ${
                            isOut
                              ? "text-rose-600 dark:text-rose-400"
                              : isLow
                              ? "text-amber-600 dark:text-amber-300"
                              : "text-emerald-600 dark:text-emerald-300/80"
                          }`}
                        >
                          {isOut ? "Out of stock" : `${product.stock} ${product.uom}`}
                        </span>
                        {savePct > 0 && (
                          <span className="rounded bg-rose-50 dark:bg-rose-500/15 px-1 text-[9.5px] font-bold text-rose-600 dark:text-rose-300">
                            -{savePct}%
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`h-7 w-7 rounded-xl flex items-center justify-center shrink-0 transition ${
                        isOut
                          ? "bg-slate-200 dark:bg-emerald-300/10 text-slate-400"
                          : "bg-indigo-50 dark:bg-emerald-500/15 text-indigo-600 dark:text-emerald-300 group-hover:bg-indigo-600 dark:group-hover:bg-emerald-500 group-hover:text-white"
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          /* Compact List Mode for high-density SKU scanning */
          <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.08] rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.10] overflow-hidden bg-white/80 dark:bg-[#081b16]/60">
            {pos.filteredProducts.map((product) => {
              const inCartQty = cartQtyByProduct[product.id] || 0;
              const isOut = product.stock <= 0;
              return (
                <div
                  key={product.id}
                  onClick={() => !isOut && onSelectProduct(product)}
                  role="button"
                  tabIndex={isOut ? -1 : 0}
                  onKeyDown={(e) => {
                    if (!isOut && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onSelectProduct(product);
                    }
                  }}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition ${
                    isOut
                      ? "opacity-50 cursor-not-allowed"
                      : "cursor-pointer hover:bg-indigo-50/50 dark:hover:bg-emerald-300/[0.05]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ProductArtwork product={product} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50 truncate">
                          {product.name}
                        </span>
                        {product.variants && product.variants.length > 0 && (
                          <span className="rounded bg-indigo-50 dark:bg-emerald-500/15 px-1.5 py-0.2 text-[9.5px] font-semibold text-indigo-600 dark:text-emerald-300 shrink-0">
                            Variants
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/50 truncate">
                        {product.sku} · {product.barcode} · {product.stock} {product.uom}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-bold tabular-nums text-slate-950 dark:text-white">
                        {formatMoney(product.price)}
                      </div>
                      <div className="text-[10px] text-slate-400 dark:text-emerald-200/45">
                        Tax {product.taxRate}%
                      </div>
                    </div>
                    <span className="h-7 min-w-[28px] px-2 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 text-indigo-700 dark:text-emerald-200 text-xs font-bold flex items-center justify-center tabular-nums">
                      {inCartQty > 0 ? `${inCartQty}` : <Plus className="h-3.5 w-3.5" />}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Subtle Footer Keyboard Legend */}
      <div className="px-3.5 py-2 border-t border-slate-200/70 dark:border-emerald-300/[0.08] bg-slate-50/70 dark:bg-emerald-300/[0.025] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-emerald-200/55">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1">
            <kbd className="kbd-chip">F2</kbd> Search/Scan
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="kbd-chip">F4</kbd> Hold Ticket
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="kbd-chip">F9</kbd> Pay Now
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-emerald-300">
          <Sparkles className="h-3 w-3" />
          Showing {pos.filteredProducts.length} of {pos.products.length} SKUs
        </span>
      </div>
    </section>
  );
}
