"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Copy,
  Download,
  Eye,
  Filter,
  LayoutGrid,
  List,
  Package,
  Pencil,
  Plus,
  Rows3,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { formatCurrentDateTime } from "@/lib/format";
import { EmptyTableRow, StatusBadge } from "@/modules/shared/setup";
import { useToast } from "@/providers/ToastProvider";
import {
  ITEM_GENERIC_OPTIONS,
  ITEM_MANUFACTURER_OPTIONS,
  ITEM_METHOD_OPTIONS,
  ITEM_PRODUCT_TYPE_OPTIONS,
  resolveLookupLabel,
} from "../constants";
import type {
  DeleteTarget,
  EditingRecord,
  ItemIdentifyType,
  ItemInfoRecord,
  StatusFilter,
  TabDefinition,
} from "../types";
import { ItemDetailDrawer } from "./ItemDetailDrawer";

type GridDensity = "compact" | "comfortable" | "spacious";
type GridViewMode = "table" | "cards";
type SortDirection = "asc" | "desc";
type SortField =
  | "item_no"
  | "ud_item_no"
  | "item_name"
  | "reorder_level"
  | "price"
  | "mrp"
  | "identify_type"
  | "is_active"
  | "created_at";

type ColumnKey =
  | "item_no"
  | "ud_item_no"
  | "item_name"
  | "parent_item_no"
  | "group_no"
  | "item_type_no"
  | "product_type_no"
  | "generic_no"
  | "manufacturer_no"
  | "uom_no"
  | "method_no"
  | "identify_type"
  | "reorder_level"
  | "price"
  | "mrp"
  | "created_at"
  | "is_active";

interface ColumnDef {
  key: ColumnKey;
  label: string;
  defaultVisible: boolean;
  locked?: boolean;
  sortField?: SortField;
  align?: "left" | "right";
}

const ALL_COLUMNS: ColumnDef[] = [
  { key: "ud_item_no", label: "UD Item No", defaultVisible: true, locked: true, sortField: "ud_item_no" },
  { key: "item_no", label: "Item No", defaultVisible: true, sortField: "item_no" },
  { key: "item_name", label: "Item Name", defaultVisible: true, locked: true, sortField: "item_name" },
  { key: "parent_item_no", label: "Parent Item", defaultVisible: false },
  { key: "group_no", label: "Group", defaultVisible: true },
  { key: "item_type_no", label: "Item Type", defaultVisible: true },
  { key: "product_type_no", label: "Product Type", defaultVisible: false },
  { key: "generic_no", label: "Generic", defaultVisible: false },
  { key: "manufacturer_no", label: "Manufacturer", defaultVisible: false },
  { key: "uom_no", label: "UoM", defaultVisible: true },
  { key: "method_no", label: "Method", defaultVisible: true },
  { key: "identify_type", label: "Identify Type", defaultVisible: true, sortField: "identify_type" },
  { key: "reorder_level", label: "Reorder Level", defaultVisible: true, sortField: "reorder_level", align: "right" },
  { key: "price", label: "Price", defaultVisible: true, sortField: "price", align: "right" },
  { key: "mrp", label: "MRP & Margin", defaultVisible: true, sortField: "mrp", align: "right" },
  { key: "created_at", label: "Created At", defaultVisible: false, sortField: "created_at" },
  { key: "is_active", label: "Status", defaultVisible: true, sortField: "is_active" },
];

const DEFAULT_VISIBLE_COLUMNS = new Set<ColumnKey>(
  ALL_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key)
);

const STATUS_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
];

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

interface FacetFilters {
  identifyType: "ALL" | ItemIdentifyType;
  onlyExpirable: boolean;
  onlyBatchRequired: boolean;
  onlyReplaceable: boolean;
  onlyIsItem: boolean;
}

const EMPTY_FACETS: FacetFilters = {
  identifyType: "ALL",
  onlyExpirable: false,
  onlyBatchRequired: false,
  onlyReplaceable: false,
  onlyIsItem: false,
};

interface ItemInfoDataGridProps {
  allItems: ItemInfoRecord[];
  filteredItems: ItemInfoRecord[];
  activeTabDef: TabDefinition;
  isLoading: boolean;
  statusFilter: StatusFilter;
  onStatusFilterChange: (status: StatusFilter) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onCreate: () => void;
  onEdit: (target: EditingRecord) => void;
  onDuplicate: (item: ItemInfoRecord) => void;
  onRequestDelete: (target: DeleteTarget) => void;
  onBulkToggleStatus: (itemNos: number[], nextActive: 0 | 1) => Promise<void>;
  onBulkDelete: (itemNos: number[]) => Promise<void>;
  onExportSelected: (items: ItemInfoRecord[]) => void;
}

export function ItemInfoDataGrid({
  allItems,
  filteredItems,
  activeTabDef,
  isLoading,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  onCreate,
  onEdit,
  onDuplicate,
  onRequestDelete,
  onBulkToggleStatus,
  onBulkDelete,
  onExportSelected,
}: ItemInfoDataGridProps) {
  const { toast } = useToast();

  const [facets, setFacets] = useState<FacetFilters>(EMPTY_FACETS);
  const [sortField, setSortField] = useState<SortField>("item_no");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [density, setDensity] = useState<GridDensity>("comfortable");
  const [viewMode, setViewMode] = useState<GridViewMode>("table");
  const [visibleColumns, setVisibleColumns] = useState<Set<ColumnKey>>(
    () => new Set(DEFAULT_VISIBLE_COLUMNS)
  );
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [inspectedItem, setInspectedItem] = useState<ItemInfoRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);

  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);
  const [filtersMenuOpen, setFiltersMenuOpen] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const columnsMenuRef = useRef<HTMLDivElement | null>(null);
  const filtersMenuRef = useRef<HTMLDivElement | null>(null);

  // Close popovers on outside click
  useEffect(() => {
    if (!columnsMenuOpen && !filtersMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (columnsMenuOpen && !columnsMenuRef.current?.contains(target)) {
        setColumnsMenuOpen(false);
      }
      if (filtersMenuOpen && !filtersMenuRef.current?.contains(target)) {
        setFiltersMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [columnsMenuOpen, filtersMenuOpen]);

  // Keep inspected item fresh when data updates
  useEffect(() => {
    if (!inspectedItem) return;
    const fresh = allItems.find((item) => item.item_no === inspectedItem.item_no) ?? null;
    setInspectedItem(fresh);
  }, [allItems, inspectedItem]);

  // Prune selections that no longer exist
  useEffect(() => {
    const valid = new Set(allItems.map((i) => i.item_no));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<number>();
      prev.forEach((id) => {
        if (valid.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [allItems]);

  // KPI metrics computed across all MM_ITEMINFO rows
  const metrics = useMemo(() => {
    let active = 0;
    let expirable = 0;
    let batchRequired = 0;
    let uniqueCount = 0;
    let groupCount = 0;

    for (const item of allItems) {
      if (item.is_active === 1) active++;
      if (item.is_expireable === 1) expirable++;
      if (item.is_batch_required === 1) batchRequired++;
      if (item.identify_type === "U") uniqueCount++;
      else groupCount++;
    }

    return {
      total: allItems.length,
      active,
      inactive: allItems.length - active,
      expirable,
      batchRequired,
      uniqueCount,
      groupCount,
    };
  }, [allItems]);

  // Apply grid-level facet filters on top of workspace search/status filters
  const gridItems = useMemo(() => {
    return filteredItems.filter((row) => {
      if (facets.identifyType !== "ALL" && row.identify_type !== facets.identifyType) {
        return false;
      }
      if (facets.onlyExpirable && row.is_expireable !== 1) return false;
      if (facets.onlyBatchRequired && row.is_batch_required !== 1) return false;
      if (facets.onlyReplaceable && row.is_replaceable !== 1) return false;
      if (facets.onlyIsItem && row.is_item !== 1) return false;
      return true;
    });
  }, [filteredItems, facets]);

  // Multi-field sorting
  const sortedItems = useMemo(() => {
    const copy = [...gridItems];
    const dir = sortDir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      switch (sortField) {
        case "item_no":
          return (a.item_no - b.item_no) * dir;
        case "ud_item_no":
          return a.ud_item_no.localeCompare(b.ud_item_no) * dir;
        case "item_name":
          return (a.item_name || "").localeCompare(b.item_name || "") * dir;
        case "reorder_level":
          return ((a.reorder_level ?? -1) - (b.reorder_level ?? -1)) * dir;
        case "price":
          return ((a.price ?? -1) - (b.price ?? -1)) * dir;
        case "mrp":
          return ((a.mrp ?? -1) - (b.mrp ?? -1)) * dir;
        case "identify_type":
          return a.identify_type.localeCompare(b.identify_type) * dir;
        case "is_active":
          return (a.is_active - b.is_active) * dir;
        case "created_at":
          return (a.created_at || "").localeCompare(b.created_at || "") * dir;
      }
    });
    return copy;
  }, [gridItems, sortField, sortDir]);

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, facets, pageSize]);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedItems.slice(start, start + pageSize);
  }, [sortedItems, safePage, pageSize]);

  const activeFacetCount =
    (facets.identifyType !== "ALL" ? 1 : 0) +
    (facets.onlyExpirable ? 1 : 0) +
    (facets.onlyBatchRequired ? 1 : 0) +
    (facets.onlyReplaceable ? 1 : 0) +
    (facets.onlyIsItem ? 1 : 0);

  const hasAnyFilter = Boolean(
    searchQuery.trim() || statusFilter !== "ALL" || activeFacetCount > 0
  );

  const allPageSelected =
    paginatedItems.length > 0 && paginatedItems.every((r) => selectedIds.has(r.item_no));
  const somePageSelected =
    paginatedItems.some((r) => selectedIds.has(r.item_no)) && !allPageSelected;

  const selectedRecords = useMemo(
    () => sortedItems.filter((item) => selectedIds.has(item.item_no)),
    [sortedItems, selectedIds]
  );

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const toggleColumn = (key: ColumnKey) => {
    const col = ALL_COLUMNS.find((c) => c.key === key);
    if (col?.locked) return;
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleRowSelect = (itemNo: number) => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemNo)) next.delete(itemNo);
      else next.add(itemNo);
      return next;
    });
  };

  const togglePageSelectAll = () => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        paginatedItems.forEach((r) => next.delete(r.item_no));
      } else {
        paginatedItems.forEach((r) => next.add(r.item_no));
      }
      return next;
    });
  };

  const toggleRowExpand = (itemNo: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemNo)) next.delete(itemNo);
      else next.add(itemNo);
      return next;
    });
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setCopiedCode(code);
        toast({ title: "Copied UD Item No", description: code, variant: "info" });
        setTimeout(() => setCopiedCode((curr) => (curr === code ? null : curr)), 1600);
      })
      .catch(() => {});
  };

  const handleResetAllFilters = () => {
    setFacets(EMPTY_FACETS);
    onStatusFilterChange("ALL");
    onSearchQueryChange("");
  };

  const runBulkStatus = async (nextActive: 0 | 1) => {
    setBulkBusy(true);
    try {
      await onBulkToggleStatus(Array.from(selectedIds), nextActive);
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkDelete = async () => {
    setBulkBusy(true);
    try {
      await onBulkDelete(Array.from(selectedIds));
      setSelectedIds(new Set());
      setConfirmBulkDelete(false);
    } finally {
      setBulkBusy(false);
    }
  };

  const cellPadClass =
    density === "compact"
      ? "px-3 py-2"
      : density === "spacious"
      ? "px-4 py-4"
      : "px-3.5 py-3";

  const visibleColDefs = useMemo(
    () => ALL_COLUMNS.filter((c) => visibleColumns.has(c.key)),
    [visibleColumns]
  );

  const totalTableColSpan = visibleColDefs.length + 3; // checkbox + expand + actions

  const renderSortIcon = (field?: SortField) => {
    if (!field) return null;
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 opacity-35 group-hover/th:opacity-75 transition" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="h-3 w-3 text-indigo-600 dark:text-emerald-300" />
    ) : (
      <ArrowDown className="h-3 w-3 text-indigo-600 dark:text-emerald-300" />
    );
  };

  const renderCell = (row: ItemInfoRecord, colKey: ColumnKey) => {
    const productTypeLabel = resolveLookupLabel(ITEM_PRODUCT_TYPE_OPTIONS, row.product_type_no);
    const methodLabel = resolveLookupLabel(ITEM_METHOD_OPTIONS, row.method_no);
    const genericLabel = resolveLookupLabel(ITEM_GENERIC_OPTIONS, row.generic_no);
    const manufacturerLabel = resolveLookupLabel(ITEM_MANUFACTURER_OPTIONS, row.manufacturer_no);

    switch (colKey) {
      case "item_no":
        return (
          <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 tabular-nums">
            #{row.item_no}
          </span>
        );

      case "ud_item_no":
        return (
          <div className="inline-flex items-center gap-1.5 group/code">
            <span className="font-mono text-[11.5px] font-bold text-indigo-700 dark:text-emerald-300">
              {row.ud_item_no}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopyCode(row.ud_item_no);
              }}
              title="Copy UD Item No"
              className="opacity-0 group-hover/code:opacity-100 focus:opacity-100 p-0.5 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 transition"
            >
              {copiedCode === row.ud_item_no ? (
                <Check className="h-3 w-3 text-emerald-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
        );

      case "item_name":
        return (
          <div className="min-w-[180px] max-w-[280px]">
            <div className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
              {row.item_name || "—"}
            </div>
            {row.description && (
              <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 truncate mt-0.5">
                {row.description}
              </div>
            )}
          </div>
        );

      case "parent_item_no":
        return row.parent_item_name ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-emerald-100">
            {row.parent_ud_item_no && (
              <span className="font-mono text-[10px] text-indigo-600 dark:text-emerald-300">
                {row.parent_ud_item_no}
              </span>
            )}
            <span className="truncate max-w-[140px]">{row.parent_item_name}</span>
          </span>
        ) : row.parent_item_no ? (
          <span className="font-mono text-[11px] text-slate-500">#{row.parent_item_no}</span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "group_no":
        return row.group_name ? (
          <span className="text-slate-700 dark:text-emerald-100/85 font-medium">
            {row.group_name}
          </span>
        ) : row.group_no ? (
          <span className="font-mono text-[11px] text-slate-500">Group #{row.group_no}</span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "item_type_no":
        return row.type_name ? (
          <span className="text-slate-700 dark:text-emerald-100/85">{row.type_name}</span>
        ) : row.item_type_no ? (
          <span className="font-mono text-[11px] text-slate-500">Type #{row.item_type_no}</span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "product_type_no":
        return productTypeLabel ? (
          <span className="text-slate-700 dark:text-emerald-100/85">{productTypeLabel}</span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "generic_no":
        return genericLabel ? (
          <span className="text-slate-700 dark:text-emerald-100/85">{genericLabel}</span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "manufacturer_no":
        return manufacturerLabel ? (
          <span className="text-slate-700 dark:text-emerald-100/85">{manufacturerLabel}</span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "uom_no":
        return row.uom_code ? (
          <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] border border-slate-200/75 dark:border-emerald-300/[0.12] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 dark:text-emerald-200">
            {row.uom_code}
          </span>
        ) : row.uom_no ? (
          <span className="font-mono text-[11px] text-slate-500">UoM #{row.uom_no}</span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "method_no":
        return methodLabel ? (
          <span className="inline-flex items-center rounded-md bg-slate-100/90 dark:bg-emerald-300/[0.06] px-2 py-0.5 text-[10.5px] font-medium text-slate-700 dark:text-emerald-100/85">
            {methodLabel}
          </span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "identify_type":
        return (
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
              row.identify_type === "U"
                ? "bg-violet-50 dark:bg-violet-500/15 border-violet-200/80 dark:border-violet-400/30 text-violet-700 dark:text-violet-200"
                : "bg-slate-100 dark:bg-emerald-300/[0.08] border-slate-200/80 dark:border-emerald-300/[0.14] text-slate-700 dark:text-emerald-200"
            }`}
          >
            <span className="font-mono font-bold">{row.identify_type}</span>
            <span>{row.identify_type === "U" ? "Unique" : "Group"}</span>
          </span>
        );

      case "reorder_level":
        return row.reorder_level !== null ? (
          <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-emerald-100">
            {row.reorder_level}
          </span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "price":
        return row.price !== null ? (
          <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-emerald-50">
            {row.price.toFixed(2)}
          </span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "mrp": {
        const marginPct =
          row.price !== null && row.mrp !== null && row.price > 0
            ? ((row.mrp - row.price) / row.price) * 100
            : null;
        return row.mrp !== null ? (
          <div className="inline-flex items-center justify-end gap-1.5">
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-emerald-50">
              {row.mrp.toFixed(2)}
            </span>
            {marginPct !== null && (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold tabular-nums ${
                  marginPct >= 0
                    ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                }`}
              >
                {marginPct >= 0 ? "+" : ""}
                {marginPct.toFixed(0)}%
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );
      }

      case "created_at":
        return (
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-emerald-200/60">
            {formatCurrentDateTime(row.created_at) || "—"}
          </span>
        );

      case "is_active":
        return <StatusBadge active={row.is_active} />;
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* 1. Interactive KPI Summary Strip */}
      <div className="px-5 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.09] bg-gradient-to-r from-slate-50/80 via-white to-indigo-50/35 dark:from-emerald-300/[0.02] dark:via-[#081b16]/40 dark:to-emerald-500/[0.04]">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <button
            type="button"
            onClick={handleResetAllFilters}
            className={`text-left rounded-xl border px-3.5 py-2.5 transition-all ${
              !hasAnyFilter
                ? "border-indigo-300/90 dark:border-emerald-400/35 bg-white dark:bg-[#0b231d] shadow-xs"
                : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-white/70 dark:bg-emerald-300/[0.03] hover:border-indigo-300/70 dark:hover:border-emerald-400/25"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/55">
              Total Items
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-slate-950 dark:text-white">
                {metrics.total}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50">
                MM_ITEMINFO
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onStatusFilterChange(statusFilter === "ACTIVE" ? "ALL" : "ACTIVE")
            }
            className={`text-left rounded-xl border px-3.5 py-2.5 transition-all ${
              statusFilter === "ACTIVE"
                ? "border-emerald-400/80 dark:border-emerald-400/45 bg-emerald-50/70 dark:bg-emerald-500/15 shadow-xs"
                : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-white/70 dark:bg-emerald-300/[0.03] hover:border-emerald-300/80"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700/80 dark:text-emerald-300/80">
              Active / Inactive
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {metrics.active}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50 tabular-nums">
                {metrics.inactive} inactive
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setFacets((prev) => ({ ...prev, onlyExpirable: !prev.onlyExpirable }))
            }
            className={`text-left rounded-xl border px-3.5 py-2.5 transition-all ${
              facets.onlyExpirable
                ? "border-amber-400/80 dark:border-amber-400/45 bg-amber-50/70 dark:bg-amber-500/15 shadow-xs"
                : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-white/70 dark:bg-emerald-300/[0.03] hover:border-amber-300/80"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/85 dark:text-amber-300/80">
              Expirable
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-amber-700 dark:text-amber-300">
                {metrics.expirable}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50">
                Expiry tracked
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setFacets((prev) => ({
                ...prev,
                onlyBatchRequired: !prev.onlyBatchRequired,
              }))
            }
            className={`text-left rounded-xl border px-3.5 py-2.5 transition-all ${
              facets.onlyBatchRequired
                ? "border-sky-400/80 dark:border-teal-400/45 bg-sky-50/70 dark:bg-teal-500/15 shadow-xs"
                : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-white/70 dark:bg-emerald-300/[0.03] hover:border-sky-300/80"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-700/85 dark:text-teal-300/80">
              Batch Required
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-sky-700 dark:text-teal-200">
                {metrics.batchRequired}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50">
                Lot controlled
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setFacets((prev) => ({
                ...prev,
                identifyType:
                  prev.identifyType === "ALL"
                    ? "U"
                    : prev.identifyType === "U"
                    ? "G"
                    : "ALL",
              }))
            }
            className={`col-span-2 sm:col-span-1 text-left rounded-xl border px-3.5 py-2.5 transition-all ${
              facets.identifyType !== "ALL"
                ? "border-violet-400/80 dark:border-violet-400/45 bg-violet-50/70 dark:bg-violet-500/15 shadow-xs"
                : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-white/70 dark:bg-emerald-300/[0.03] hover:border-violet-300/80"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-violet-700/85 dark:text-violet-300/80">
              Identify (G / U)
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-violet-700 dark:text-violet-200">
                {metrics.groupCount}
                <span className="text-xs font-normal text-slate-400 mx-1">/</span>
                {metrics.uniqueCount}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50">
                {facets.identifyType === "ALL"
                  ? "Grp / Uniq"
                  : facets.identifyType === "U"
                  ? "Unique only"
                  : "Group only"}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* 2. Enterprise Grid Command Bar */}
      <div className="px-5 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Left: Status Pills + Facet Filters + Search */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status segmented toggle */}
          <div className="inline-flex items-center rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-100/70 dark:bg-emerald-300/[0.04] p-0.5">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onStatusFilterChange(opt.value)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  statusFilter === opt.value
                    ? "bg-white dark:bg-emerald-500/25 text-indigo-700 dark:text-emerald-100 shadow-xs"
                    : "text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search input */}
          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search item no, code, name, group..."
              className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-7 py-1.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Advanced Filters Popover */}
          <div ref={filtersMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setFiltersMenuOpen((p) => !p);
                setColumnsMenuOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                activeFacetCount > 0 || filtersMenuOpen
                  ? "border-indigo-300 dark:border-emerald-400/40 bg-indigo-50/80 dark:bg-emerald-500/15 text-indigo-700 dark:text-emerald-200"
                  : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-emerald-300/[0.04] text-slate-600 dark:text-emerald-100/80 hover:border-indigo-300/70"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeFacetCount > 0 && (
                <span className="rounded-full bg-indigo-600 dark:bg-emerald-500 text-white px-1.5 py-0.2 text-[10px] font-bold tabular-nums">
                  {activeFacetCount}
                </span>
              )}
            </button>

            {filtersMenuOpen && (
              <div className="absolute left-0 mt-2 w-72 z-40 rounded-2xl border border-slate-200/90 dark:border-emerald-300/[0.18] bg-white dark:bg-[#09201a] shadow-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-emerald-200">
                    Facet Filters
                  </span>
                  {activeFacetCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setFacets(EMPTY_FACETS)}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                <div>
                  <div className="text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/65 mb-1.5">
                    Identify Type
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["ALL", "G", "U"] as const).map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setFacets((p) => ({ ...p, identifyType: val }))}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                          facets.identifyType === val
                            ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-100"
                            : "border-slate-200/80 dark:border-emerald-300/[0.12] text-slate-600 dark:text-emerald-200/70"
                        }`}
                      >
                        {val === "ALL" ? "All" : val === "G" ? "Group (G)" : "Unique (U)"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 pt-1 border-t border-slate-200/75 dark:border-emerald-300/[0.1]">
                  <div className="text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/65">
                    Control Flags
                  </div>
                  {(
                    [
                      ["onlyExpirable", "Expirable items only"],
                      ["onlyBatchRequired", "Batch required only"],
                      ["onlyReplaceable", "Replaceable items only"],
                      ["onlyIsItem", "Transactable items (Is Item)"],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 text-xs text-slate-700 dark:text-emerald-100 cursor-pointer py-0.5"
                    >
                      <input
                        type="checkbox"
                        checked={facets[key]}
                        onChange={(e) =>
                          setFacets((p) => ({ ...p, [key]: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>

        {/* Right: Columns Chooser + Density + View Mode */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400 dark:text-emerald-200/50 tabular-nums mr-1">
            {sortedItems.length} of {allItems.length} item{allItems.length === 1 ? "" : "s"}
          </span>

          {/* Column Visibility Chooser */}
          {viewMode === "table" && (
            <div ref={columnsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setColumnsMenuOpen((p) => !p);
                  setFiltersMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  columnsMenuOpen
                    ? "border-indigo-300 dark:border-emerald-400/40 bg-indigo-50/80 dark:bg-emerald-500/15 text-indigo-700 dark:text-emerald-200"
                    : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-emerald-300/[0.04] text-slate-600 dark:text-emerald-100/80 hover:border-indigo-300/70"
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span>Columns</span>
                <span className="rounded-md bg-slate-100 dark:bg-emerald-300/10 px-1.5 py-0.2 font-mono text-[10px] tabular-nums">
                  {visibleColumns.size}/{ALL_COLUMNS.length}
                </span>
              </button>

              {columnsMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 z-40 rounded-2xl border border-slate-200/90 dark:border-emerald-300/[0.18] bg-white dark:bg-[#09201a] shadow-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-emerald-200">
                      Visible Columns
                    </span>
                    <div className="flex items-center gap-2 text-[10.5px] font-semibold">
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleColumns(new Set(ALL_COLUMNS.map((c) => c.key)))
                        }
                        className="text-indigo-600 dark:text-emerald-300 hover:underline"
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleColumns(new Set(DEFAULT_VISIBLE_COLUMNS))}
                        className="text-slate-500 dark:text-emerald-200/65 hover:underline"
                      >
                        Default
                      </button>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
                    {ALL_COLUMNS.map((col) => {
                      const checked = visibleColumns.has(col.key);
                      return (
                        <label
                          key={col.key}
                          className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition ${
                            col.locked
                              ? "opacity-60 cursor-not-allowed"
                              : "cursor-pointer hover:bg-slate-50 dark:hover:bg-emerald-300/[0.06]"
                          }`}
                        >
                          <span className="flex items-center gap-2 text-slate-700 dark:text-emerald-100">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={col.locked}
                              onChange={() => toggleColumn(col.key)}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>{col.label}</span>
                          </span>
                          {col.locked && (
                            <span className="text-[9.5px] font-mono uppercase text-slate-400">
                              Pinned
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Density Toggle */}
          {viewMode === "table" && (
            <div
              title="Row density"
              className="inline-flex items-center rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-100/70 dark:bg-emerald-300/[0.04] p-0.5"
            >
              {(
                [
                  ["compact", "Compact"],
                  ["comfortable", "Standard"],
                  ["spacious", "Relaxed"],
                ] as const
              ).map(([d, label]) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDensity(d)}
                  className={`rounded-lg px-2 py-1 text-[10.5px] font-semibold transition ${
                    density === d
                      ? "bg-white dark:bg-emerald-500/25 text-indigo-700 dark:text-emerald-100 shadow-xs"
                      : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Table / Card View Switcher */}
          <div className="inline-flex items-center rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-100/70 dark:bg-emerald-300/[0.04] p-0.5">
            <button
              type="button"
              title="Data Grid View"
              onClick={() => setViewMode("table")}
              className={`rounded-lg p-1.5 transition ${
                viewMode === "table"
                  ? "bg-white dark:bg-emerald-500/25 text-indigo-700 dark:text-emerald-100 shadow-xs"
                  : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-800"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Catalog Card View"
              onClick={() => setViewMode("cards")}
              className={`rounded-lg p-1.5 transition ${
                viewMode === "cards"
                  ? "bg-white dark:bg-emerald-500/25 text-indigo-700 dark:text-emerald-100 shadow-xs"
                  : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-800"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Contextual Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="px-5 py-2.5 border-b border-indigo-200/80 dark:border-emerald-400/25 bg-indigo-50/85 dark:bg-emerald-500/[0.12] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 dark:bg-emerald-500 px-2.5 py-1 font-bold text-white tabular-nums">
              <Sparkles className="h-3 w-3" />
              {selectedIds.size} selected
            </span>
            {selectedIds.size < sortedItems.length && (
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(new Set(sortedItems.map((i) => i.item_no)))
                }
                className="font-semibold text-indigo-700 dark:text-emerald-200 hover:underline"
              >
                Select all {sortedItems.length} matching
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedIds(new Set());
                setConfirmBulkDelete(false);
              }}
              className="text-slate-500 dark:text-emerald-200/70 hover:text-slate-800 dark:hover:text-emerald-100"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void runBulkStatus(1)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-400/30 bg-white dark:bg-[#09201a] px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 disabled:opacity-50 transition"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Set Active
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void runBulkStatus(0)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-emerald-100 hover:bg-slate-50 dark:hover:bg-emerald-300/10 disabled:opacity-50 transition"
            >
              <XCircle className="h-3.5 w-3.5" />
              Set Inactive
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => onExportSelected(selectedRecords)}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-emerald-300/25 bg-white dark:bg-[#09201a] px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-emerald-200 hover:bg-indigo-50 dark:hover:bg-emerald-500/15 disabled:opacity-50 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export Selected
            </button>
            {!confirmBulkDelete ? (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setConfirmBulkDelete(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-500/25 disabled:opacity-50 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete ({selectedIds.size})
              </button>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-lg border border-rose-300 dark:border-rose-400/40 bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white">
                <span>Confirm delete?</span>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkDelete()}
                  className="rounded bg-white/20 hover:bg-white/30 px-1.5 py-0.5 font-bold"
                >
                  Yes
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkDelete(false)}
                  className="rounded hover:bg-white/15 px-1 py-0.5"
                >
                  No
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4A. Enterprise Table View */}
      {viewMode === "table" && (
        <div className="flex-1 overflow-x-auto max-h-[62vh] overflow-y-auto relative">
          <table className="w-full text-left text-xs border-separate border-spacing-0">
            <thead className="sticky top-0 z-20 bg-slate-50/95 dark:bg-[#071914]/95 backdrop-blur-md text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/65">
              <tr>
                {/* Sticky Select-All Checkbox */}
                <th className="sticky left-0 z-30 bg-slate-50/95 dark:bg-[#071914]/95 border-b border-slate-200/80 dark:border-emerald-300/[0.1] pl-4 pr-2 py-3 w-10 min-w-[40px]">
                  <input
                    type="checkbox"
                    aria-label="Select all rows on page"
                    checked={allPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = somePageSelected;
                    }}
                    onChange={togglePageSelectAll}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </th>

                {/* Sticky Expand Chevron Column */}
                <th className="sticky left-10 z-30 bg-slate-50/95 dark:bg-[#071914]/95 border-b border-slate-200/80 dark:border-emerald-300/[0.1] px-1 py-3 w-8 min-w-[32px]" />

                {visibleColDefs.map((col) => {
                  const isStickyCode = col.key === "ud_item_no";
                  return (
                    <th
                      key={col.key}
                      className={`border-b border-slate-200/80 dark:border-emerald-300/[0.1] px-3.5 py-3 whitespace-nowrap ${
                        col.align === "right" ? "text-right" : "text-left"
                      } ${
                        isStickyCode
                          ? "sticky left-[72px] z-30 bg-slate-50/95 dark:bg-[#071914]/95 shadow-[2px_0_6px_-3px_rgba(15,23,42,0.08)] dark:shadow-[2px_0_8px_-3px_rgba(0,0,0,0.45)]"
                          : ""
                      }`}
                    >
                      {col.sortField ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.sortField!)}
                          className={`group/th inline-flex items-center gap-1.5 hover:text-indigo-700 dark:hover:text-emerald-200 transition ${
                            col.align === "right" ? "flex-row-reverse" : ""
                          }`}
                        >
                          <span>{col.label}</span>
                          {renderSortIcon(col.sortField)}
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  );
                })}

                {/* Sticky Right Actions */}
                <th className="sticky right-0 z-30 bg-slate-50/95 dark:bg-[#071914]/95 border-b border-slate-200/80 dark:border-emerald-300/[0.1] px-4 py-3 text-right whitespace-nowrap shadow-[-2px_0_6px_-3px_rgba(15,23,42,0.08)] dark:shadow-[-2px_0_8px_-3px_rgba(0,0,0,0.45)]">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {isLoading && allItems.length === 0 ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td
                      colSpan={totalTableColSpan}
                      className="px-5 py-3.5 border-b border-slate-200/60 dark:border-emerald-300/[0.07]"
                    >
                      <div className="h-5 w-full rounded-lg skeleton-shimmer" />
                    </td>
                  </tr>
                ))
              ) : paginatedItems.length === 0 ? (
                <EmptyTableRow
                  colSpan={totalTableColSpan}
                  tab={activeTabDef}
                  hasQuery={hasAnyFilter}
                  onCreate={onCreate}
                />
              ) : (
                paginatedItems.map((row) => {
                  const isSelected = selectedIds.has(row.item_no);
                  const isExpanded = expandedIds.has(row.item_no);
                  const rowBg = isSelected
                    ? "bg-indigo-50/75 dark:bg-emerald-500/[0.11]"
                    : "bg-white dark:bg-[#081b16] group-hover/row:bg-slate-50/95 dark:group-hover/row:bg-[#0b231c]";

                  return (
                    <React.Fragment key={row.item_no}>
                      <tr
                        onDoubleClick={() => setInspectedItem(row)}
                        className={`group/row transition-colors ${
                          isSelected
                            ? "bg-indigo-50/60 dark:bg-emerald-500/[0.09]"
                            : "hover:bg-slate-50/85 dark:hover:bg-emerald-300/[0.035]"
                        }`}
                      >
                        {/* Sticky Left Checkbox */}
                        <td
                          className={`sticky left-0 z-10 w-10 min-w-[40px] border-b border-slate-200/60 dark:border-emerald-300/[0.07] pl-4 pr-2 ${rowBg} transition-colors`}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.ud_item_no}`}
                            checked={isSelected}
                            onChange={() => toggleRowSelect(row.item_no)}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                        </td>

                        {/* Sticky Expand Row Chevron */}
                        <td
                          className={`sticky left-10 z-10 w-8 min-w-[32px] border-b border-slate-200/60 dark:border-emerald-300/[0.07] px-1 ${rowBg} transition-colors`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleRowExpand(row.item_no)}
                            title={isExpanded ? "Collapse details" : "Expand details"}
                            className="h-6 w-6 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
                          >
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                isExpanded ? "rotate-180 text-indigo-600 dark:text-emerald-300" : ""
                              }`}
                            />
                          </button>
                        </td>

                        {visibleColDefs.map((col) => {
                          const isStickyCode = col.key === "ud_item_no";
                          return (
                            <td
                              key={col.key}
                              className={`${cellPadClass} border-b border-slate-200/60 dark:border-emerald-300/[0.07] whitespace-nowrap ${
                                col.align === "right" ? "text-right" : "text-left"
                              } ${
                                isStickyCode
                                  ? `sticky left-[72px] z-10 ${rowBg} shadow-[2px_0_6px_-3px_rgba(15,23,42,0.08)] dark:shadow-[2px_0_8px_-3px_rgba(0,0,0,0.45)] transition-colors`
                                  : ""
                              }`}
                            >
                              {renderCell(row, col.key)}
                            </td>
                          );
                        })}

                        {/* Sticky Right Actions */}
                        <td
                          className={`sticky right-0 z-10 border-b border-slate-200/60 dark:border-emerald-300/[0.07] px-3 text-right whitespace-nowrap ${rowBg} shadow-[-2px_0_6px_-3px_rgba(15,23,42,0.08)] dark:shadow-[-2px_0_8px_-3px_rgba(0,0,0,0.45)] transition-colors`}
                        >
                          <div className="inline-flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() => setInspectedItem(row)}
                              title="Quick Inspect"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-sky-600 dark:hover:text-teal-200 hover:bg-sky-50 dark:hover:bg-teal-500/15 transition"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEdit({ tab: "item-info", record: row })}
                              title="Edit Item"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-indigo-50 dark:hover:bg-emerald-500/15 transition"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicate(row)}
                              title="Duplicate Item"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-violet-600 dark:hover:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/15 transition"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onRequestDelete({
                                  tab: "item-info",
                                  id: row.item_no,
                                  label: `${row.ud_item_no}${
                                    row.item_name ? ` — ${row.item_name}` : ""
                                  }`,
                                })
                              }
                              title="Delete Item"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Inline Specification Drawer */}
                      {isExpanded && (
                        <tr className="bg-slate-50/90 dark:bg-[#061511]">
                          <td
                            colSpan={totalTableColSpan}
                            className="px-6 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.1]"
                          >
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-[11px]">
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Parent Item
                                </div>
                                <div className="font-semibold text-slate-800 dark:text-emerald-100 mt-0.5">
                                  {row.parent_item_name ||
                                    (row.parent_item_no ? `#${row.parent_item_no}` : "—")}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Product Type
                                </div>
                                <div className="font-semibold text-slate-800 dark:text-emerald-100 mt-0.5">
                                  {resolveLookupLabel(
                                    ITEM_PRODUCT_TYPE_OPTIONS,
                                    row.product_type_no
                                  ) || "—"}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Generic
                                </div>
                                <div className="font-semibold text-slate-800 dark:text-emerald-100 mt-0.5">
                                  {resolveLookupLabel(ITEM_GENERIC_OPTIONS, row.generic_no) || "—"}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Manufacturer
                                </div>
                                <div className="font-semibold text-slate-800 dark:text-emerald-100 mt-0.5">
                                  {resolveLookupLabel(
                                    ITEM_MANUFACTURER_OPTIONS,
                                    row.manufacturer_no
                                  ) || "—"}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Method
                                </div>
                                <div className="font-semibold text-slate-800 dark:text-emerald-100 mt-0.5">
                                  {resolveLookupLabel(ITEM_METHOD_OPTIONS, row.method_no) || "—"}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Created At
                                </div>
                                <div className="font-mono text-slate-700 dark:text-emerald-100/85 mt-0.5 tabular-nums">
                                  {formatCurrentDateTime(row.created_at) || "—"}
                                </div>
                              </div>
                              {row.description && (
                                <div className="col-span-2 sm:col-span-3 lg:col-span-6 pt-2 border-t border-slate-200/70 dark:border-emerald-300/[0.08]">
                                  <span className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50 mr-2">
                                    Description:
                                  </span>
                                  <span className="text-slate-700 dark:text-emerald-100/85">
                                    {row.description}
                                  </span>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 4B. Visual Catalog Card View */}
      {viewMode === "cards" && (
        <div className="flex-1 p-5">
          {paginatedItems.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="mx-auto h-11 w-11 rounded-xl surface-subtle flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                <Package className="h-5 w-5" />
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                {hasAnyFilter ? "No matching Item Info records" : "No Item Info records yet"}
              </div>
              {!hasAnyFilter && (
                <button
                  type="button"
                  onClick={onCreate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add First Item
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {paginatedItems.map((row) => {
                const isSelected = selectedIds.has(row.item_no);
                const productTypeLabel = resolveLookupLabel(
                  ITEM_PRODUCT_TYPE_OPTIONS,
                  row.product_type_no
                );
                const methodLabel = resolveLookupLabel(ITEM_METHOD_OPTIONS, row.method_no);
                return (
                  <div
                    key={row.item_no}
                    onClick={() => setInspectedItem(row)}
                    className={`rounded-2xl border p-4 cursor-pointer transition-all hover:-translate-y-0.5 ${
                      isSelected
                        ? "border-indigo-400 dark:border-emerald-400/50 bg-indigo-50/40 dark:bg-emerald-500/10 shadow-sm"
                        : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white/90 dark:bg-[#0a211b]/80 hover:border-indigo-300 dark:hover:border-emerald-400/35 hover:shadow-md"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleRowSelect(row.item_no)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="font-mono text-xs font-bold text-indigo-700 dark:text-emerald-300 truncate">
                          {row.ud_item_no}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          #{row.item_no}
                        </span>
                      </div>
                      <StatusBadge active={row.is_active} />
                    </div>

                    <div className="mt-2.5">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {row.item_name || "Unnamed Item"}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 line-clamp-2 mt-0.5 min-h-[1.5rem]">
                        {row.description || "No description provided."}
                      </p>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50/90 dark:bg-emerald-300/[0.04] border border-slate-200/70 dark:border-emerald-300/[0.08] p-2.5 text-center">
                      <div>
                        <div className="text-[9.5px] uppercase font-semibold text-slate-400">
                          Price
                        </div>
                        <div className="font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {row.price !== null ? row.price.toFixed(2) : "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9.5px] uppercase font-semibold text-slate-400">
                          MRP
                        </div>
                        <div className="font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {row.mrp !== null ? row.mrp.toFixed(2) : "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9.5px] uppercase font-semibold text-slate-400">
                          Reorder
                        </div>
                        <div className="font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {row.reorder_level ?? "—"}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded-md bg-violet-50 dark:bg-violet-500/15 border border-violet-200/75 dark:border-violet-400/25 px-1.5 py-0.5 font-semibold text-violet-700 dark:text-violet-200">
                        {row.identify_type === "U" ? "Unique (U)" : "Group (G)"}
                      </span>
                      {productTypeLabel && (
                        <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 font-medium text-slate-600 dark:text-emerald-200/80">
                          {productTypeLabel}
                        </span>
                      )}
                      {methodLabel && (
                        <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 font-medium text-slate-600 dark:text-emerald-200/80">
                          {methodLabel}
                        </span>
                      )}
                      {row.is_expireable === 1 && (
                        <span className="rounded-md bg-amber-50 dark:bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                          Expiry
                        </span>
                      )}
                      {row.is_batch_required === 1 && (
                        <span className="rounded-md bg-sky-50 dark:bg-teal-500/15 px-1.5 py-0.5 font-semibold text-sky-700 dark:text-teal-200">
                          Batch
                        </span>
                      )}
                    </div>

                    <div
                      className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-emerald-300/[0.08] flex items-center justify-between"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[10.5px] text-slate-400 font-mono">
                        {row.uom_code || (row.uom_no ? `UoM #${row.uom_no}` : "No UoM")}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit({ tab: "item-info", record: row })}
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:bg-indigo-50 dark:hover:bg-emerald-500/15 transition"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicate(row)}
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
                        >
                          Clone
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. Enterprise Pagination Footer */}
      <div className="px-5 py-3 border-t border-slate-200/75 dark:border-emerald-300/[0.09] bg-slate-50/60 dark:bg-emerald-300/[0.02] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 text-slate-500 dark:text-emerald-200/65">
          <span className="tabular-nums">
            {sortedItems.length === 0
              ? "0 records"
              : `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(
                  safePage * pageSize,
                  sortedItems.length
                )} of ${sortedItems.length} item${sortedItems.length === 1 ? "" : "s"}`}
          </span>
          <span className="hidden md:inline text-slate-300 dark:text-emerald-300/20">|</span>
          <span className="hidden md:inline text-[11px] text-slate-400 dark:text-emerald-200/50">
            Double-click any row to inspect all MM_ITEMINFO fields
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-emerald-200/65">
            <Rows3 className="h-3.5 w-3.5 opacity-60" />
            <span>Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.14] bg-white dark:bg-[#09201a] px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-emerald-100 focus:outline-none"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(1)}
              aria-label="First page"
              className="h-7 w-7 rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-[#09201a] inline-flex items-center justify-center text-slate-600 dark:text-emerald-200 disabled:opacity-40 hover:border-indigo-300 dark:hover:border-emerald-400/35 transition"
            >
              <ChevronsLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="h-7 w-7 rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-[#09201a] inline-flex items-center justify-center text-slate-600 dark:text-emerald-200 disabled:opacity-40 hover:border-indigo-300 dark:hover:border-emerald-400/35 transition"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2.5 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-emerald-100">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="h-7 w-7 rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-[#09201a] inline-flex items-center justify-center text-slate-600 dark:text-emerald-200 disabled:opacity-40 hover:border-indigo-300 dark:hover:border-emerald-400/35 transition"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(totalPages)}
              aria-label="Last page"
              className="h-7 w-7 rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-[#09201a] inline-flex items-center justify-center text-slate-600 dark:text-emerald-200 disabled:opacity-40 hover:border-indigo-300 dark:hover:border-emerald-400/35 transition"
            >
              <ChevronsRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Inspector Slide-Over Drawer */}
      <ItemDetailDrawer
        item={inspectedItem}
        onClose={() => setInspectedItem(null)}
        onEdit={(item) => onEdit({ tab: "item-info", record: item })}
        onDuplicate={onDuplicate}
        onDelete={(item) =>
          onRequestDelete({
            tab: "item-info",
            id: item.item_no,
            label: `${item.ud_item_no}${item.item_name ? ` — ${item.item_name}` : ""}`,
          })
        }
        onCopyCode={handleCopyCode}
      />
    </div>
  );
}
