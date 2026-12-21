"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarClock,
  CheckCircle2,
  Copy,
  Layers,
  Package,
  Pencil,
  Tag,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  APPLE_BACKDROP_VARIANTS,
  APPLE_DRAWER_VARIANTS,
} from "@/config/motion";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { formatCurrentDateTime } from "@/lib/format";
import { StatusBadge } from "@/modules/shared/setup";
import {
  ITEM_GENERIC_OPTIONS,
  ITEM_MANUFACTURER_OPTIONS,
  ITEM_METHOD_OPTIONS,
  ITEM_PRODUCT_TYPE_OPTIONS,
  resolveLookupLabel,
} from "../constants";
import type { ItemInfoRecord } from "../types";

interface ItemDetailDrawerProps {
  item: ItemInfoRecord | null;
  onClose: () => void;
  onEdit: (item: ItemInfoRecord) => void;
  onDuplicate: (item: ItemInfoRecord) => void;
  onDelete: (item: ItemInfoRecord) => void;
  onCopyCode: (code: string) => void;
}

function DetailTile({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | number | null | undefined;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.1] bg-slate-50/75 dark:bg-emerald-300/[0.03] px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50">
        {label}
      </div>
      <div
        className={`mt-1 text-xs font-semibold text-slate-800 dark:text-emerald-50 truncate ${
          mono ? "font-mono tabular-nums" : ""
        }`}
      >
        {value !== null && value !== undefined && value !== "" ? value : "—"}
      </div>
    </div>
  );
}

function FlagTile({ label, enabled }: { label: string; enabled: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
        enabled
          ? "border-emerald-200/85 dark:border-emerald-400/30 bg-emerald-50/60 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
          : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-slate-50/70 dark:bg-emerald-300/[0.025] text-slate-500 dark:text-emerald-200/50"
      }`}
    >
      <span>{label}</span>
      {enabled ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
      ) : (
        <XCircle className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/40 shrink-0" />
      )}
    </div>
  );
}

export function ItemDetailDrawer({
  item,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  onCopyCode,
}: ItemDetailDrawerProps) {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  const methodLabel = item ? resolveLookupLabel(ITEM_METHOD_OPTIONS, item.method_no) : null;
  const genericLabel = item ? resolveLookupLabel(ITEM_GENERIC_OPTIONS, item.generic_no) : null;
  const productTypeLabel = item
    ? resolveLookupLabel(ITEM_PRODUCT_TYPE_OPTIONS, item.product_type_no)
    : null;
  const manufacturerLabel = item
    ? resolveLookupLabel(ITEM_MANUFACTURER_OPTIONS, item.manufacturer_no)
    : null;

  const marginPercent =
    item && item.price !== null && item.mrp !== null && item.price > 0
      ? (((item.mrp - item.price) / item.price) * 100).toFixed(1)
      : null;

  return (
    <ModalPortal>
      <AnimatePresence>
        {item && (
          <motion.div
            variants={APPLE_BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-[70] flex justify-end bg-slate-950/45 dark:bg-[#010906]/70 backdrop-blur-md"
            onClick={onClose}
          >
            <motion.aside
              variants={APPLE_DRAWER_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              aria-label="Item Quick Inspector"
              className="glass-elevated w-full max-w-lg h-full flex flex-col border-l border-slate-200/90 dark:border-emerald-300/[0.16] shadow-2xl will-change-transform"
              onClick={(e) => e.stopPropagation()}
            >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-emerald-300/[0.12] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300 shrink-0">
              <Package className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onCopyCode(item.ud_item_no)}
                  title="Copy UD Item No"
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:text-emerald-200 hover:bg-indigo-100 dark:hover:bg-emerald-500/25 transition"
                >
                  {item.ud_item_no}
                  <Copy className="h-2.5 w-2.5 opacity-70" />
                </button>
                <span className="font-mono text-[11px] font-semibold text-slate-400 dark:text-emerald-200/55">
                  PK #{item.item_no}
                </span>
                <StatusBadge active={item.is_active} />
              </div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white mt-1 truncate">
                {item.item_name || "Unnamed Item"}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 flex items-center gap-1.5 mt-0.5">
                <CalendarClock className="h-3 w-3" />
                Created {formatCurrentDateTime(item.created_at) || "—"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Pricing & Inventory Banner */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-indigo-200/75 dark:border-emerald-400/20 bg-indigo-50/55 dark:bg-emerald-500/[0.08] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600/80 dark:text-emerald-300/80">
                Unit Price
              </div>
              <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {item.price !== null ? item.price.toFixed(2) : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-sky-200/75 dark:border-teal-400/20 bg-sky-50/55 dark:bg-teal-500/[0.08] p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-700/80 dark:text-teal-300/80">
                  MRP
                </span>
                {marginPercent !== null && (
                  <span
                    className={`rounded px-1 py-0.2 text-[9.5px] font-bold tabular-nums ${
                      Number(marginPercent) >= 0
                        ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200"
                        : "bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200"
                    }`}
                  >
                    {Number(marginPercent) >= 0 ? "+" : ""}
                    {marginPercent}%
                  </span>
                )}
              </div>
              <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {item.mrp !== null ? item.mrp.toFixed(2) : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200/75 dark:border-amber-400/20 bg-amber-50/55 dark:bg-amber-500/[0.08] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/80 dark:text-amber-300/80">
                Reorder Lvl
              </div>
              <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {item.reorder_level !== null ? item.reorder_level : "—"}
              </div>
            </div>
          </div>

          {/* Description */}
          {item.description && (
            <div className="rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.1] bg-slate-50/65 dark:bg-emerald-300/[0.025] p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50 mb-1">
                Description / Specification
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-emerald-100/85">
                {item.description}
              </p>
            </div>
          )}

          {/* Classification & Lookups */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
              <Layers className="h-3.5 w-3.5" />
              Hierarchy & Classification
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <DetailTile
                label="Parent Item"
                value={
                  item.parent_item_name
                    ? `${item.parent_ud_item_no ? `${item.parent_ud_item_no} — ` : ""}${item.parent_item_name}`
                    : item.parent_item_no
                    ? `Item #${item.parent_item_no}`
                    : null
                }
              />
              <DetailTile
                label="Identify Type"
                value={item.identify_type === "U" ? "Unique (U)" : "Group (G)"}
              />
              <DetailTile
                label="UoM"
                value={
                  item.uom_code
                    ? `${item.uom_code} — ${item.uom_name}`
                    : item.uom_no
                    ? `UoM #${item.uom_no}`
                    : null
                }
              />
              <DetailTile label="Method" value={methodLabel} />
              <DetailTile
                label="Group"
                value={
                  item.group_name
                    ? `${item.group_code ? `${item.group_code} — ` : ""}${item.group_name}`
                    : item.group_no
                    ? `Group #${item.group_no}`
                    : null
                }
              />
              <DetailTile
                label="Item Type"
                value={
                  item.type_name
                    ? `${item.type_code ? `${item.type_code} — ` : ""}${item.type_name}`
                    : item.item_type_no
                    ? `Type #${item.item_type_no}`
                    : null
                }
              />
              <DetailTile label="Product Type" value={productTypeLabel} />
              <DetailTile label="Generic" value={genericLabel} />
              <DetailTile label="Manufacturer" value={manufacturerLabel} />
            </div>
          </div>

          {/* Control Switches */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
              <Tag className="h-3.5 w-3.5" />
              Control Switches
            </div>
            <div className="grid grid-cols-2 gap-2">
              <FlagTile label="Is Item" enabled={item.is_item === 1} />
              <FlagTile label="Expirable" enabled={item.is_expireable === 1} />
              <FlagTile label="Batch Required" enabled={item.is_batch_required === 1} />
              <FlagTile label="Replaceable" enabled={item.is_replaceable === 1} />
              <FlagTile label="Active Status" enabled={item.is_active === 1} />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-emerald-300/[0.12] bg-slate-50/70 dark:bg-emerald-300/[0.025] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(item);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/85 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onDuplicate(item);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.16] bg-white dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(item);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Item
            </button>
          </div>
        </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  );
}
