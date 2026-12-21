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
  Pencil,
  Plus,
  Rows3,
  Search,
  Sparkles,
  Trash2,
  Warehouse,
  X,
  XCircle,
} from "lucide-react";
import { useToast } from "@/providers/ToastProvider";
import { StatusBadge } from "../../all-setup/components/SetupSharedUi";
import { formatCurrentDateTime } from "../../all-setup/constants";
import { DEPT_TYPE_OPTIONS } from "../constants";
import type {
  StoreDeleteTarget,
  StoreEditingTarget,
  StoreRecord,
  StoreStatusFilter,
  StoreTabDefinition,
} from "../types";
import { StoreDetailDrawer } from "./StoreDetailDrawer";

type GridDensity = "compact" | "comfortable" | "spacious";
type GridViewMode = "table" | "cards";
type SortDirection = "asc" | "desc";
type SortField =
  | "dept_no"
  | "ud_dept_no"
  | "dept_name"
  | "dept_type"
  | "effective_date"
  | "created_at"
  | "is_active";

type StoreColumnKey =
  | "ud_dept_no"
  | "dept_no"
  | "dept_name"
  | "dept_type"
  | "parent_dept_no"
  | "dept_location"
  | "effective_date"
  | "permissions"
  | "created_at"
  | "is_active";

interface StoreColumnDef {
  key: StoreColumnKey;
  label: string;
  defaultVisible: boolean;
  locked?: boolean;
  sortField?: SortField;
}

// Note: Manager & Phone column intentionally omitted from the data grid per design;
// manager & phone remain accessible in the inline expandable row and Quick Inspector drawer.
const ALL_STORE_COLUMNS: StoreColumnDef[] = [
  { key: "ud_dept_no", label: "UD Dept No", defaultVisible: true, locked: true, sortField: "ud_dept_no" },
  { key: "dept_no", label: "Dept No", defaultVisible: true, sortField: "dept_no" },
  { key: "dept_name", label: "Store / Dept Name", defaultVisible: true, locked: true, sortField: "dept_name" },
  { key: "dept_type", label: "Type", defaultVisible: true, sortField: "dept_type" },
  { key: "parent_dept_no", label: "Parent Store", defaultVisible: true },
  { key: "dept_location", label: "Location", defaultVisible: true },
  { key: "effective_date", label: "Effective Date", defaultVisible: true, sortField: "effective_date" },
  { key: "permissions", label: "Permissions", defaultVisible: true },
  { key: "created_at", label: "Created At", defaultVisible: false, sortField: "created_at" },
  { key: "is_active", label: "Status", defaultVisible: true, sortField: "is_active" },
];

const DEFAULT_VISIBLE_STORE_COLUMNS = new Set<StoreColumnKey>(
  ALL_STORE_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key)
);

const STATUS_OPTIONS: ReadonlyArray<{ value: StoreStatusFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
];

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

interface StoreFacetFilters {
  deptType: string;
  onlyAllowIssue: boolean;
  onlyAllowReceive: boolean;
  onlyAllowPr: boolean;
  onlyAllowPo: boolean;
  onlyAllowGr: boolean;
  onlyTopLevel: boolean;
}

const EMPTY_STORE_FACETS: StoreFacetFilters = {
  deptType: "ALL",
  onlyAllowIssue: false,
  onlyAllowReceive: false,
  onlyAllowPr: false,
  onlyAllowPo: false,
  onlyAllowGr: false,
  onlyTopLevel: false,
};

interface StoreSetupDataGridProps {
  allStores: StoreRecord[];
  filteredStores: StoreRecord[];
  activeTabDef: StoreTabDefinition;
  isLoading: boolean;
  statusFilter: StoreStatusFilter;
  onStatusFilterChange: (status: StoreStatusFilter) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onCreate: () => void;
  onEdit: (target: StoreEditingTarget) => void;
  onDuplicate: (store: StoreRecord) => void;
  onRequestDelete: (target: StoreDeleteTarget) => void;
  onBulkToggleStatus: (deptNos: number[], nextActive: 0 | 1) => Promise<void>;
  onBulkDelete: (deptNos: number[]) => Promise<void>;
  onExportSelected: (stores: StoreRecord[]) => void;
}

export function StoreSetupDataGrid({
  allStores,
  filteredStores,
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
}: StoreSetupDataGridProps) {
  const { toast } = useToast();

  const [facets, setFacets] = useState<StoreFacetFilters>(EMPTY_STORE_FACETS);
  const [sortField, setSortField] = useState<SortField>("dept_no");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [density, setDensity] = useState<GridDensity>("comfortable");
  const [viewMode, setViewMode] = useState<GridViewMode>("table");
  const [visibleColumns, setVisibleColumns] = useState<Set<StoreColumnKey>>(
    () => new Set(DEFAULT_VISIBLE_STORE_COLUMNS)
  );
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [inspectedStore, setInspectedStore] = useState<StoreRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);

  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);
  const [filtersMenuOpen, setFiltersMenuOpen] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const columnsMenuRef = useRef<HTMLDivElement | null>(null);
  const filtersMenuRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (!inspectedStore) return;
    const fresh = allStores.find((s) => s.dept_no === inspectedStore.dept_no) ?? null;
    setInspectedStore(fresh);
  }, [allStores, inspectedStore]);

  useEffect(() => {
    const valid = new Set(allStores.map((s) => s.dept_no));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<number>();
      prev.forEach((id) => {
        if (valid.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [allStores]);

  // Live KPI metrics
  const metrics = useMemo(() => {
    let active = 0;
    let issueAndReceive = 0;
    let procurementEnabled = 0;
    let grEnabled = 0;

    for (const s of allStores) {
      if (s.is_active === 1) active++;
      if (s.allow_issue === 1 && s.allow_receive === 1) issueAndReceive++;
      if (s.allow_pr === 1 || s.allow_po === 1) procurementEnabled++;
      if (s.allow_gr === 1) grEnabled++;
    }

    return {
      total: allStores.length,
      active,
      inactive: allStores.length - active,
      issueAndReceive,
      procurementEnabled,
      grEnabled,
    };
  }, [allStores]);

  const gridStores = useMemo(() => {
    return filteredStores.filter((row) => {
      if (facets.deptType !== "ALL" && (row.dept_type || "") !== facets.deptType) {
        return false;
      }
      if (facets.onlyAllowIssue && row.allow_issue !== 1) return false;
      if (facets.onlyAllowReceive && row.allow_receive !== 1) return false;
      if (facets.onlyAllowPr && row.allow_pr !== 1) return false;
      if (facets.onlyAllowPo && row.allow_po !== 1) return false;
      if (facets.onlyAllowGr && row.allow_gr !== 1) return false;
      if (facets.onlyTopLevel && row.parent_dept_no !== null) return false;
      return true;
    });
  }, [filteredStores, facets]);

  const sortedStores = useMemo(() => {
    const copy = [...gridStores];
    const dir = sortDir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      switch (sortField) {
        case "dept_no":
          return (a.dept_no - b.dept_no) * dir;
        case "ud_dept_no":
          return (a.ud_dept_no || "").localeCompare(b.ud_dept_no || "") * dir;
        case "dept_name":
          return a.dept_name.localeCompare(b.dept_name) * dir;
        case "dept_type":
          return (a.dept_type || "").localeCompare(b.dept_type || "") * dir;
        case "effective_date":
          return (a.effective_date || "").localeCompare(b.effective_date || "") * dir;
        case "created_at":
          return (a.created_at || "").localeCompare(b.created_at || "") * dir;
        case "is_active":
          return (a.is_active - b.is_active) * dir;
      }
    });
    return copy;
  }, [gridStores, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedStores.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, facets, pageSize]);

  const paginatedStores = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedStores.slice(start, start + pageSize);
  }, [sortedStores, safePage, pageSize]);

  const activeFacetCount =
    (facets.deptType !== "ALL" ? 1 : 0) +
    (facets.onlyAllowIssue ? 1 : 0) +
    (facets.onlyAllowReceive ? 1 : 0) +
    (facets.onlyAllowPr ? 1 : 0) +
    (facets.onlyAllowPo ? 1 : 0) +
    (facets.onlyAllowGr ? 1 : 0) +
    (facets.onlyTopLevel ? 1 : 0);

  const hasAnyFilter = Boolean(
    searchQuery.trim() || statusFilter !== "ALL" || activeFacetCount > 0
  );

  const allPageSelected =
    paginatedStores.length > 0 && paginatedStores.every((r) => selectedIds.has(r.dept_no));
  const somePageSelected =
    paginatedStores.some((r) => selectedIds.has(r.dept_no)) && !allPageSelected;

  const selectedRecords = useMemo(
    () => sortedStores.filter((s) => selectedIds.has(s.dept_no)),
    [sortedStores, selectedIds]
  );

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const toggleColumn = (key: StoreColumnKey) => {
    const col = ALL_STORE_COLUMNS.find((c) => c.key === key);
    if (col?.locked) return;
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleRowSelect = (deptNo: number) => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(deptNo)) next.delete(deptNo);
      else next.add(deptNo);
      return next;
    });
  };

  const togglePageSelectAll = () => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        paginatedStores.forEach((r) => next.delete(r.dept_no));
      } else {
        paginatedStores.forEach((r) => next.add(r.dept_no));
      }
      return next;
    });
  };

  const toggleRowExpand = (deptNo: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(deptNo)) next.delete(deptNo);
      else next.add(deptNo);
      return next;
    });
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setCopiedCode(code);
        toast({ title: "Copied UD Dept No", description: code, variant: "info" });
        setTimeout(() => setCopiedCode((curr) => (curr === code ? null : curr)), 1600);
      })
      .catch(() => {});
  };

  const handleResetAllFilters = () => {
    setFacets(EMPTY_STORE_FACETS);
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
    () => ALL_STORE_COLUMNS.filter((c) => visibleColumns.has(c.key)),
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

  const renderCell = (row: StoreRecord, colKey: StoreColumnKey) => {
    switch (colKey) {
      case "ud_dept_no":
        return row.ud_dept_no ? (
          <div className="inline-flex items-center gap-1.5 group/code">
            <span className="font-mono text-[11.5px] font-bold text-indigo-700 dark:text-emerald-300">
              {row.ud_dept_no}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopyCode(row.ud_dept_no!);
              }}
              title="Copy UD Dept No"
              className="opacity-0 group-hover/code:opacity-100 focus:opacity-100 p-0.5 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 transition"
            >
              {copiedCode === row.ud_dept_no ? (
                <Check className="h-3 w-3 text-emerald-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "dept_no":
        return (
          <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 tabular-nums">
            #{row.dept_no}
          </span>
        );

      case "dept_name":
        return (
          <div className="min-w-[180px] max-w-[280px]">
            <div className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
              {row.dept_name}
            </div>
            {row.description && (
              <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 truncate mt-0.5">
                {row.description}
              </div>
            )}
          </div>
        );

      case "dept_type":
        return row.dept_type ? (
          <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] border border-slate-200/75 dark:border-emerald-300/[0.12] px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:text-emerald-200">
            {row.dept_type}
          </span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "parent_dept_no":
        return row.parent_dept_name ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-emerald-100">
            {row.parent_ud_dept_no && (
              <span className="font-mono text-[10px] text-indigo-600 dark:text-emerald-300">
                {row.parent_ud_dept_no}
              </span>
            )}
            <span className="truncate max-w-[150px]">{row.parent_dept_name}</span>
          </span>
        ) : (
          <span className="text-[11px] text-slate-400 dark:text-emerald-200/45">
            Top-Level
          </span>
        );

      case "dept_location":
        return row.dept_location ? (
          <span className="text-slate-700 dark:text-emerald-100/80 block max-w-[200px] truncate">
            {row.dept_location}
          </span>
        ) : (
          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
        );

      case "effective_date":
        return (
          <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-emerald-100/75">
            {row.effective_date || "—"}
          </span>
        );

      case "permissions":
        return (
          <div className="flex flex-wrap items-center gap-1 max-w-[210px]">
            {row.allow_issue === 1 && (
              <span className="rounded-md bg-sky-50 dark:bg-teal-500/15 border border-sky-200/80 dark:border-teal-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-teal-200">
                Issue
              </span>
            )}
            {row.allow_receive === 1 && (
              <span className="rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                Receive
              </span>
            )}
            {row.allow_pr === 1 && (
              <span className="rounded-md bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-200">
                PR
              </span>
            )}
            {row.allow_po === 1 && (
              <span className="rounded-md bg-violet-50 dark:bg-violet-500/15 border border-violet-200/80 dark:border-violet-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-200">
                PO
              </span>
            )}
            {row.allow_gr === 1 && (
              <span className="rounded-md bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                GR
              </span>
            )}
            {row.allow_issue === 0 &&
              row.allow_receive === 0 &&
              row.allow_pr === 0 &&
              row.allow_po === 0 &&
              row.allow_gr === 0 && (
                <span className="text-[11px] text-slate-400 dark:text-emerald-200/40">
                  None
                </span>
              )}
          </div>
        );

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
              Total Stores
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-slate-950 dark:text-white">
                {metrics.total}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50">
                HR_DEPTINFO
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
              setFacets((prev) => {
                const active = prev.onlyAllowIssue && prev.onlyAllowReceive;
                return {
                  ...prev,
                  onlyAllowIssue: !active,
                  onlyAllowReceive: !active,
                };
              })
            }
            className={`text-left rounded-xl border px-3.5 py-2.5 transition-all ${
              facets.onlyAllowIssue && facets.onlyAllowReceive
                ? "border-sky-400/80 dark:border-teal-400/45 bg-sky-50/70 dark:bg-teal-500/15 shadow-xs"
                : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-white/70 dark:bg-emerald-300/[0.03] hover:border-sky-300/80"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-700/85 dark:text-teal-300/80">
              Issue & Receive
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-sky-700 dark:text-teal-200">
                {metrics.issueAndReceive}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50">
                Full stock flow
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setFacets((prev) => ({
                ...prev,
                onlyAllowPr: !prev.onlyAllowPr,
              }))
            }
            className={`text-left rounded-xl border px-3.5 py-2.5 transition-all ${
              facets.onlyAllowPr
                ? "border-violet-400/80 dark:border-violet-400/45 bg-violet-50/70 dark:bg-violet-500/15 shadow-xs"
                : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-white/70 dark:bg-emerald-300/[0.03] hover:border-violet-300/80"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-violet-700/85 dark:text-violet-300/80">
              PR / PO Enabled
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-violet-700 dark:text-violet-200">
                {metrics.procurementEnabled}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50">
                Procurement
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setFacets((prev) => ({ ...prev, onlyAllowGr: !prev.onlyAllowGr }))
            }
            className={`col-span-2 sm:col-span-1 text-left rounded-xl border px-3.5 py-2.5 transition-all ${
              facets.onlyAllowGr
                ? "border-amber-400/80 dark:border-amber-400/45 bg-amber-50/70 dark:bg-amber-500/15 shadow-xs"
                : "border-slate-200/80 dark:border-emerald-300/[0.1] bg-white/70 dark:bg-emerald-300/[0.03] hover:border-amber-300/80"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/85 dark:text-amber-300/80">
              GR Enabled
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold tabular-nums text-amber-700 dark:text-amber-300">
                {metrics.grEnabled}
              </span>
              <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/50">
                Goods Receive
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* 2. Enterprise Grid Command Bar */}
      <div className="px-5 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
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

          {/* Search */}
          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search dept no, code, name, location..."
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

          {/* Facet Filters Popover */}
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
                    Store Filters
                  </span>
                  {activeFacetCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setFacets(EMPTY_STORE_FACETS)}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/65 mb-1">
                    Dept / Store Type
                  </label>
                  <select
                    value={facets.deptType}
                    onChange={(e) =>
                      setFacets((p) => ({ ...p, deptType: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.14] bg-slate-50 dark:bg-[#0c241e] px-2.5 py-1.5 text-xs text-slate-800 dark:text-emerald-50 focus:outline-none"
                  >
                    <option value="ALL">All Store Types</option>
                    {DEPT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 pt-1 border-t border-slate-200/75 dark:border-emerald-300/[0.1]">
                  <div className="text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/65">
                    Permissions & Hierarchy
                  </div>
                  {(
                    [
                      ["onlyAllowIssue", "Allow Issue"],
                      ["onlyAllowReceive", "Allow Receive"],
                      ["onlyAllowPr", "Allow PR (Requisition)"],
                      ["onlyAllowPo", "Allow PO (Purchase Order)"],
                      ["onlyAllowGr", "Allow GR (Goods Receive)"],
                      ["onlyTopLevel", "Top-Level Stores Only"],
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

        {/* Right: Columns + Density + View Mode */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400 dark:text-emerald-200/50 tabular-nums mr-1">
            {sortedStores.length} of {allStores.length} store
            {allStores.length === 1 ? "" : "s"}
          </span>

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
                  {visibleColumns.size}/{ALL_STORE_COLUMNS.length}
                </span>
              </button>

              {columnsMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 z-40 rounded-2xl border border-slate-200/90 dark:border-emerald-300/[0.18] bg-white dark:bg-[#09201a] shadow-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-emerald-200">
                      Visible Columns
                    </span>
                    <div className="flex items-center gap-2 text-[10.5px] font-semibold">
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleColumns(
                            new Set(ALL_STORE_COLUMNS.map((c) => c.key))
                          )
                        }
                        className="text-indigo-600 dark:text-emerald-300 hover:underline"
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleColumns(new Set(DEFAULT_VISIBLE_STORE_COLUMNS))
                        }
                        className="text-slate-500 dark:text-emerald-200/65 hover:underline"
                      >
                        Default
                      </button>
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                    {ALL_STORE_COLUMNS.map((col) => {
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
            {selectedIds.size < sortedStores.length && (
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(new Set(sortedStores.map((s) => s.dept_no)))
                }
                className="font-semibold text-indigo-700 dark:text-emerald-200 hover:underline"
              >
                Select all {sortedStores.length} matching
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
                <th className="sticky left-0 z-30 bg-slate-50/95 dark:bg-[#071914]/95 border-b border-slate-200/80 dark:border-emerald-300/[0.1] pl-4 pr-2 py-3 w-10 min-w-[40px]">
                  <input
                    type="checkbox"
                    aria-label="Select all stores on page"
                    checked={allPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = somePageSelected;
                    }}
                    onChange={togglePageSelectAll}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </th>

                <th className="sticky left-10 z-30 bg-slate-50/95 dark:bg-[#071914]/95 border-b border-slate-200/80 dark:border-emerald-300/[0.1] px-1 py-3 w-8 min-w-[32px]" />

                {visibleColDefs.map((col) => {
                  const isStickyCode = col.key === "ud_dept_no";
                  return (
                    <th
                      key={col.key}
                      className={`border-b border-slate-200/80 dark:border-emerald-300/[0.1] px-3.5 py-3 whitespace-nowrap text-left ${
                        isStickyCode
                          ? "sticky left-[72px] z-30 bg-slate-50/95 dark:bg-[#071914]/95 shadow-[2px_0_6px_-3px_rgba(15,23,42,0.08)] dark:shadow-[2px_0_8px_-3px_rgba(0,0,0,0.45)]"
                          : ""
                      }`}
                    >
                      {col.sortField ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.sortField!)}
                          className="group/th inline-flex items-center gap-1.5 hover:text-indigo-700 dark:hover:text-emerald-200 transition"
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

                <th className="sticky right-0 z-30 bg-slate-50/95 dark:bg-[#071914]/95 border-b border-slate-200/80 dark:border-emerald-300/[0.1] px-4 py-3 text-right whitespace-nowrap shadow-[-2px_0_6px_-3px_rgba(15,23,42,0.08)] dark:shadow-[-2px_0_8px_-3px_rgba(0,0,0,0.45)]">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {isLoading && allStores.length === 0 ? (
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
              ) : paginatedStores.length === 0 ? (
                <tr>
                  <td colSpan={totalTableColSpan} className="px-6 py-14 text-center">
                    <div className="max-w-md mx-auto space-y-3">
                      <div className="mx-auto h-11 w-11 rounded-xl surface-subtle flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                        <Warehouse className="h-5 w-5" />
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                        {hasAnyFilter
                          ? "No matching Store Setup records"
                          : "No Store Setup records yet"}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-emerald-200/60 leading-relaxed">
                        {hasAnyFilter
                          ? "Try adjusting your search query, status, or permission filters."
                          : activeTabDef.description}
                      </p>
                      {!hasAnyFilter && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={onCreate}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add First Store
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedStores.map((row) => {
                  const isSelected = selectedIds.has(row.dept_no);
                  const isExpanded = expandedIds.has(row.dept_no);
                  const rowBg = isSelected
                    ? "bg-indigo-50/75 dark:bg-emerald-500/[0.11]"
                    : "bg-white dark:bg-[#081b16] group-hover/row:bg-slate-50/95 dark:group-hover/row:bg-[#0b231c]";

                  return (
                    <React.Fragment key={row.dept_no}>
                      <tr
                        onDoubleClick={() => setInspectedStore(row)}
                        className={`group/row transition-colors ${
                          isSelected
                            ? "bg-indigo-50/60 dark:bg-emerald-500/[0.09]"
                            : "hover:bg-slate-50/85 dark:hover:bg-emerald-300/[0.035]"
                        }`}
                      >
                        <td
                          className={`sticky left-0 z-10 w-10 min-w-[40px] border-b border-slate-200/60 dark:border-emerald-300/[0.07] pl-4 pr-2 ${rowBg} transition-colors`}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.dept_name}`}
                            checked={isSelected}
                            onChange={() => toggleRowSelect(row.dept_no)}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                        </td>

                        <td
                          className={`sticky left-10 z-10 w-8 min-w-[32px] border-b border-slate-200/60 dark:border-emerald-300/[0.07] px-1 ${rowBg} transition-colors`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleRowExpand(row.dept_no)}
                            title={isExpanded ? "Collapse details" : "Expand details"}
                            className="h-6 w-6 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
                          >
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                isExpanded
                                  ? "rotate-180 text-indigo-600 dark:text-emerald-300"
                                  : ""
                              }`}
                            />
                          </button>
                        </td>

                        {visibleColDefs.map((col) => {
                          const isStickyCode = col.key === "ud_dept_no";
                          return (
                            <td
                              key={col.key}
                              className={`${cellPadClass} border-b border-slate-200/60 dark:border-emerald-300/[0.07] whitespace-nowrap ${
                                isStickyCode
                                  ? `sticky left-[72px] z-10 ${rowBg} shadow-[2px_0_6px_-3px_rgba(15,23,42,0.08)] dark:shadow-[2px_0_8px_-3px_rgba(0,0,0,0.45)] transition-colors`
                                  : ""
                              }`}
                            >
                              {renderCell(row, col.key)}
                            </td>
                          );
                        })}

                        <td
                          className={`sticky right-0 z-10 border-b border-slate-200/60 dark:border-emerald-300/[0.07] px-3 text-right whitespace-nowrap ${rowBg} shadow-[-2px_0_6px_-3px_rgba(15,23,42,0.08)] dark:shadow-[-2px_0_8px_-3px_rgba(0,0,0,0.45)] transition-colors`}
                        >
                          <div className="inline-flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() => setInspectedStore(row)}
                              title="Quick Inspect"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-sky-600 dark:hover:text-teal-200 hover:bg-sky-50 dark:hover:bg-teal-500/15 transition"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEdit({ tab: "store-setup", record: row })}
                              title="Edit Store"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-indigo-50 dark:hover:bg-emerald-500/15 transition"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicate(row)}
                              title="Duplicate Store"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-violet-600 dark:hover:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/15 transition"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onRequestDelete({
                                  tab: "store-setup",
                                  id: row.dept_no,
                                  label: `${
                                    row.ud_dept_no ? `${row.ud_dept_no} — ` : ""
                                  }${row.dept_name}`,
                                })
                              }
                              title="Delete Store"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Inline Specification Row */}
                      {isExpanded && (
                        <tr className="bg-slate-50/90 dark:bg-[#061511]">
                          <td
                            colSpan={totalTableColSpan}
                            className="px-6 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.1]"
                          >
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-[11px]">
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Parent Store / Dept
                                </div>
                                <div className="font-semibold text-slate-800 dark:text-emerald-100 mt-0.5">
                                  {row.parent_dept_name || "Top-Level"}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Location
                                </div>
                                <div className="font-semibold text-slate-800 dark:text-emerald-100 mt-0.5">
                                  {row.dept_location || "—"}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Manager / In-Charge
                                </div>
                                <div className="font-semibold text-slate-800 dark:text-emerald-100 mt-0.5">
                                  {row.dept_manager || "—"}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-emerald-200/50">
                                  Phone No
                                </div>
                                <div className="font-mono text-slate-700 dark:text-emerald-100/85 mt-0.5">
                                  {row.dept_phone_no || "—"}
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
                                <div className="col-span-2 sm:col-span-3 lg:col-span-5 pt-2 border-t border-slate-200/70 dark:border-emerald-300/[0.08]">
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
          {paginatedStores.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="mx-auto h-11 w-11 rounded-xl surface-subtle flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                <Warehouse className="h-5 w-5" />
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                {hasAnyFilter ? "No matching stores" : "No Store Setup records yet"}
              </div>
              {!hasAnyFilter && (
                <button
                  type="button"
                  onClick={onCreate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add First Store
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {paginatedStores.map((row) => {
                const isSelected = selectedIds.has(row.dept_no);
                return (
                  <div
                    key={row.dept_no}
                    onClick={() => setInspectedStore(row)}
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
                          onChange={() => toggleRowSelect(row.dept_no)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="font-mono text-xs font-bold text-indigo-700 dark:text-emerald-300 truncate">
                          {row.ud_dept_no || `#${row.dept_no}`}
                        </span>
                        {row.ud_dept_no && (
                          <span className="font-mono text-[10px] text-slate-400">
                            #{row.dept_no}
                          </span>
                        )}
                      </div>
                      <StatusBadge active={row.is_active} />
                    </div>

                    <div className="mt-2.5">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {row.dept_name}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 line-clamp-2 mt-0.5 min-h-[1.5rem]">
                        {row.description || row.dept_location || "No description provided."}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                      {row.dept_type && (
                        <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 font-semibold text-slate-700 dark:text-emerald-200">
                          {row.dept_type}
                        </span>
                      )}
                      {row.allow_issue === 1 && (
                        <span className="rounded-md bg-sky-50 dark:bg-teal-500/15 px-1.5 py-0.5 font-semibold text-sky-700 dark:text-teal-200">
                          Issue
                        </span>
                      )}
                      {row.allow_receive === 1 && (
                        <span className="rounded-md bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                          Receive
                        </span>
                      )}
                      {row.allow_pr === 1 && (
                        <span className="rounded-md bg-indigo-50 dark:bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-700 dark:text-indigo-200">
                          PR
                        </span>
                      )}
                      {row.allow_po === 1 && (
                        <span className="rounded-md bg-violet-50 dark:bg-violet-500/15 px-1.5 py-0.5 font-semibold text-violet-700 dark:text-violet-200">
                          PO
                        </span>
                      )}
                      {row.allow_gr === 1 && (
                        <span className="rounded-md bg-amber-50 dark:bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                          GR
                        </span>
                      )}
                    </div>

                    <div
                      className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-emerald-300/[0.08] flex items-center justify-between"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[10.5px] text-slate-400 font-mono">
                        {row.effective_date || "No effective date"}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit({ tab: "store-setup", record: row })}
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
            {sortedStores.length === 0
              ? "0 records"
              : `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(
                  safePage * pageSize,
                  sortedStores.length
                )} of ${sortedStores.length} store${sortedStores.length === 1 ? "" : "s"}`}
          </span>
          <span className="hidden md:inline text-slate-300 dark:text-emerald-300/20">|</span>
          <span className="hidden md:inline text-[11px] text-slate-400 dark:text-emerald-200/50">
            Double-click any row to inspect all HR_DEPTINFO fields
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
      <StoreDetailDrawer
        store={inspectedStore}
        onClose={() => setInspectedStore(null)}
        onEdit={(store) => onEdit({ tab: "store-setup", record: store })}
        onDuplicate={onDuplicate}
        onDelete={(store) =>
          onRequestDelete({
            tab: "store-setup",
            id: store.dept_no,
            label: `${store.ud_dept_no ? `${store.ud_dept_no} — ` : ""}${store.dept_name}`,
          })
        }
        onCopyCode={handleCopyCode}
      />
    </div>
  );
}
