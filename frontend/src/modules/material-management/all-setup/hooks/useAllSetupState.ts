"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/providers/ToastProvider";
import {
  ALL_SETUP_TABS,
  EMPTY_SETUP_DATA,
  INITIAL_GROUP_FORM,
  INITIAL_ITEM_FORM,
  INITIAL_ITEM_TYPE_FORM,
  INITIAL_RETURN_TYPE_FORM,
  INITIAL_UOM_FORM,
} from "../constants";
import type {
  AllSetupData,
  AllSetupForms,
  AllSetupTabKey,
  DeleteTarget,
  EditingRecord,
  GroupFormState,
  ItemFormState,
  ItemGroupRecord,
  ItemInfoRecord,
  ItemTypeFormState,
  ItemTypeRecord,
  ReturnTypeFormState,
  ReturnTypeRecord,
  StatusFilter,
  UomFormState,
  UomRecord,
} from "../types";
import { exportAllSetupTabCsv } from "../utils/exportCsv";

export function useAllSetupState() {
  const { toast } = useToast();
  const nextIdRef = useRef(1);

  const [activeTab, setActiveTab] = useState<AllSetupTabKey>("item-info");
  const [data, setData] = useState<AllSetupData>(EMPTY_SETUP_DATA);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditingRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const [forms, setForms] = useState<AllSetupForms>({
    item: INITIAL_ITEM_FORM,
    uom: INITIAL_UOM_FORM,
    group: INITIAL_GROUP_FORM,
    itemType: INITIAL_ITEM_TYPE_FORM,
    returnType: INITIAL_RETURN_TYPE_FORM,
  });

  const activeTabDef = useMemo(
    () => ALL_SETUP_TABS.find((t) => t.key === activeTab) ?? ALL_SETUP_TABS[0],
    [activeTab]
  );

  // Sync initial tab from URL query (?tab=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get(
      "tab"
    ) as AllSetupTabKey | null;
    if (tabParam && ALL_SETUP_TABS.some((t) => t.key === tabParam)) {
      setActiveTab(tabParam);
    }
  }, []);

  // Close open dialogs on Escape
  useEffect(() => {
    if (!modalOpen && !deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (deleteTarget) setDeleteTarget(null);
      else if (modalOpen) setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, deleteTarget]);

  const handleTabChange = useCallback((nextTab: AllSetupTabKey) => {
    setActiveTab(nextTab);
    setSearchQuery("");
    setStatusFilter("ALL");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextTab);
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const handleRefresh = useCallback(() => {
    setSearchQuery("");
    setStatusFilter("ALL");
    toast({
      title: `${activeTabDef.label} refreshed`,
      description: "Cleared active search and status filters.",
      variant: "info",
    });
  }, [activeTabDef.label, toast]);

  const matchesStatus = useCallback(
    (isActive: number) =>
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && isActive === 1) ||
      (statusFilter === "INACTIVE" && isActive === 0),
    [statusFilter]
  );

  const filteredData = useMemo<AllSetupData>(() => {
    const q = searchQuery.trim().toLowerCase();
    const includes = (...fields: Array<string | null | undefined>) =>
      !q || fields.some((f) => (f || "").toLowerCase().includes(q));

    return {
      items: data.items.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(
            r.item_code,
            r.item_name,
            r.short_name,
            r.group_name,
            r.type_name,
            r.uom_name,
            r.uom_code,
            r.brand_name
          )
      ),
      uoms: data.uoms.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(r.uom_code, r.uom_name, r.short_name, r.description)
      ),
      groups: data.groups.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(r.group_code, r.group_name, r.parent_group_name, r.description)
      ),
      item_types: data.item_types.filter(
        (r) =>
          matchesStatus(r.is_active) && includes(r.type_code, r.type_name, r.description)
      ),
      return_types: data.return_types.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(r.return_code, r.return_name, r.return_category, r.description)
      ),
    };
  }, [data, searchQuery, matchesStatus]);

  const tabCounts = useMemo<Record<AllSetupTabKey, number>>(
    () => ({
      "item-info": data.items.length,
      "uom-setup": data.uoms.length,
      "group-setup": data.groups.length,
      "item-type-setup": data.item_types.length,
      "return-type-setup": data.return_types.length,
    }),
    [data]
  );

  const currentFilteredCount =
    activeTab === "item-info"
      ? filteredData.items.length
      : activeTab === "uom-setup"
      ? filteredData.uoms.length
      : activeTab === "group-setup"
      ? filteredData.groups.length
      : activeTab === "item-type-setup"
      ? filteredData.item_types.length
      : filteredData.return_types.length;

  const activeUoms = useMemo(() => data.uoms.filter((u) => u.is_active === 1), [data.uoms]);
  const activeGroups = useMemo(
    () => data.groups.filter((g) => g.is_active === 1),
    [data.groups]
  );
  const activeItemTypes = useMemo(
    () => data.item_types.filter((t) => t.is_active === 1),
    [data.item_types]
  );

  const editingGroupNo = editing?.tab === "group-setup" ? editing.record.group_no : null;
  const parentGroupOptions = useMemo(
    () =>
      data.groups.filter(
        (g) => g.is_active === 1 && (editingGroupNo === null || g.group_no !== editingGroupNo)
      ),
    [data.groups, editingGroupNo]
  );

  const updateItemForm = useCallback((patch: Partial<ItemFormState>) => {
    setForms((prev) => ({ ...prev, item: { ...prev.item, ...patch } }));
  }, []);

  const updateUomForm = useCallback((patch: Partial<UomFormState>) => {
    setForms((prev) => ({ ...prev, uom: { ...prev.uom, ...patch } }));
  }, []);

  const updateGroupForm = useCallback((patch: Partial<GroupFormState>) => {
    setForms((prev) => ({ ...prev, group: { ...prev.group, ...patch } }));
  }, []);

  const updateItemTypeForm = useCallback((patch: Partial<ItemTypeFormState>) => {
    setForms((prev) => ({ ...prev, itemType: { ...prev.itemType, ...patch } }));
  }, []);

  const updateReturnTypeForm = useCallback((patch: Partial<ReturnTypeFormState>) => {
    setForms((prev) => ({ ...prev, returnType: { ...prev.returnType, ...patch } }));
  }, []);

  const openCreateModal = useCallback(() => {
    setFormError(null);
    setEditing(null);
    setForms((prev) => {
      switch (activeTab) {
        case "item-info":
          return { ...prev, item: INITIAL_ITEM_FORM };
        case "uom-setup":
          return { ...prev, uom: INITIAL_UOM_FORM };
        case "group-setup":
          return { ...prev, group: INITIAL_GROUP_FORM };
        case "item-type-setup":
          return { ...prev, itemType: INITIAL_ITEM_TYPE_FORM };
        case "return-type-setup":
          return { ...prev, returnType: INITIAL_RETURN_TYPE_FORM };
      }
    });
    setModalOpen(true);
  }, [activeTab]);

  const openEditModal = useCallback((target: EditingRecord) => {
    setFormError(null);
    setEditing(target);
    setForms((prev) => {
      switch (target.tab) {
        case "item-info": {
          const row = target.record;
          return {
            ...prev,
            item: {
              item_code: row.item_code,
              item_name: row.item_name,
              short_name: row.short_name || "",
              uom_no: row.uom_no ? String(row.uom_no) : "",
              group_no: row.group_no ? String(row.group_no) : "",
              item_type_no: row.item_type_no ? String(row.item_type_no) : "",
              brand_name: row.brand_name || "",
              manufacturer: row.manufacturer || "",
              purchase_price: String(row.purchase_price ?? 0),
              sales_price: String(row.sales_price ?? 0),
              reorder_level: String(row.reorder_level ?? 0),
              is_expirable: row.is_expirable,
              is_batch_tracked: row.is_batch_tracked,
              description: row.description || "",
              is_active: row.is_active,
            },
          };
        }
        case "uom-setup": {
          const row = target.record;
          return {
            ...prev,
            uom: {
              uom_code: row.uom_code,
              uom_name: row.uom_name,
              short_name: row.short_name || "",
              precision_scale: String(row.precision_scale ?? 2),
              description: row.description || "",
              is_active: row.is_active,
            },
          };
        }
        case "group-setup": {
          const row = target.record;
          return {
            ...prev,
            group: {
              group_code: row.group_code,
              group_name: row.group_name,
              parent_group_no: row.parent_group_no ? String(row.parent_group_no) : "",
              description: row.description || "",
              is_active: row.is_active,
            },
          };
        }
        case "item-type-setup": {
          const row = target.record;
          return {
            ...prev,
            itemType: {
              type_code: row.type_code,
              type_name: row.type_name,
              is_stockable: row.is_stockable,
              description: row.description || "",
              is_active: row.is_active,
            },
          };
        }
        case "return-type-setup": {
          const row = target.record;
          return {
            ...prev,
            returnType: {
              return_code: row.return_code,
              return_name: row.return_name,
              return_category: row.return_category,
              affects_stock: row.affects_stock,
              description: row.description || "",
              is_active: row.is_active,
            },
          };
        }
      }
    });
    setModalOpen(true);
  }, []);

  const handleSave = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);

      if (activeTab === "item-info") {
        const f = forms.item;
        const code = f.item_code.trim().toUpperCase();
        const name = f.item_name.trim();
        if (!code || !name) {
          setFormError("Item code and item name are required.");
          return;
        }
        const editId = editing?.tab === "item-info" ? editing.record.item_no : null;
        if (data.items.some((r) => r.item_code.toUpperCase() === code && r.item_no !== editId)) {
          setFormError(`Item code "${code}" already exists.`);
          return;
        }

        const uomNo = f.uom_no ? Number(f.uom_no) : null;
        const groupNo = f.group_no ? Number(f.group_no) : null;
        const itemTypeNo = f.item_type_no ? Number(f.item_type_no) : null;
        const matchedUom = data.uoms.find((u) => u.uom_no === uomNo);
        const matchedGroup = data.groups.find((g) => g.group_no === groupNo);
        const matchedType = data.item_types.find((t) => t.item_type_no === itemTypeNo);

        const record: ItemInfoRecord = {
          item_no: editId ?? nextIdRef.current++,
          item_code: code,
          item_name: name,
          short_name: f.short_name.trim() || null,
          uom_no: uomNo,
          uom_code: matchedUom?.uom_code ?? null,
          uom_name: matchedUom?.uom_name ?? null,
          group_no: groupNo,
          group_code: matchedGroup?.group_code ?? null,
          group_name: matchedGroup?.group_name ?? null,
          item_type_no: itemTypeNo,
          type_code: matchedType?.type_code ?? null,
          type_name: matchedType?.type_name ?? null,
          brand_name: f.brand_name.trim() || null,
          manufacturer: f.manufacturer.trim() || null,
          purchase_price: Math.max(0, Number(f.purchase_price) || 0),
          sales_price: Math.max(0, Number(f.sales_price) || 0),
          reorder_level: Math.max(0, Number(f.reorder_level) || 0),
          is_expirable: f.is_expirable,
          is_batch_tracked: f.is_batch_tracked,
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setData((prev) => ({
          ...prev,
          items:
            editId !== null
              ? prev.items.map((r) => (r.item_no === editId ? record : r))
              : [record, ...prev.items],
        }));
      } else if (activeTab === "uom-setup") {
        const f = forms.uom;
        const code = f.uom_code.trim().toUpperCase();
        const name = f.uom_name.trim();
        if (!code || !name) {
          setFormError("UoM code and UoM name are required.");
          return;
        }
        const editId = editing?.tab === "uom-setup" ? editing.record.uom_no : null;
        if (data.uoms.some((r) => r.uom_code.toUpperCase() === code && r.uom_no !== editId)) {
          setFormError(`UoM code "${code}" already exists.`);
          return;
        }

        const record: UomRecord = {
          uom_no: editId ?? nextIdRef.current++,
          uom_code: code,
          uom_name: name,
          short_name: f.short_name.trim() || null,
          precision_scale: Math.min(6, Math.max(0, Number(f.precision_scale) || 0)),
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setData((prev) => ({
          ...prev,
          uoms:
            editId !== null
              ? prev.uoms.map((r) => (r.uom_no === editId ? record : r))
              : [record, ...prev.uoms],
          items:
            editId !== null
              ? prev.items.map((item) =>
                  item.uom_no === editId
                    ? { ...item, uom_code: record.uom_code, uom_name: record.uom_name }
                    : item
                )
              : prev.items,
        }));
      } else if (activeTab === "group-setup") {
        const f = forms.group;
        const code = f.group_code.trim().toUpperCase();
        const name = f.group_name.trim();
        if (!code || !name) {
          setFormError("Group code and group name are required.");
          return;
        }
        const editId = editing?.tab === "group-setup" ? editing.record.group_no : null;
        if (
          data.groups.some((r) => r.group_code.toUpperCase() === code && r.group_no !== editId)
        ) {
          setFormError(`Group code "${code}" already exists.`);
          return;
        }

        const parentGroupNo = f.parent_group_no ? Number(f.parent_group_no) : null;
        const parentGroup = data.groups.find((g) => g.group_no === parentGroupNo);

        const record: ItemGroupRecord = {
          group_no: editId ?? nextIdRef.current++,
          group_code: code,
          group_name: name,
          parent_group_no: parentGroupNo,
          parent_group_name: parentGroup?.group_name ?? null,
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setData((prev) => ({
          ...prev,
          groups:
            editId !== null
              ? prev.groups.map((r) => {
                  if (r.group_no === editId) return record;
                  if (r.parent_group_no === editId) {
                    return { ...r, parent_group_name: record.group_name };
                  }
                  return r;
                })
              : [record, ...prev.groups],
          items:
            editId !== null
              ? prev.items.map((item) =>
                  item.group_no === editId
                    ? { ...item, group_code: record.group_code, group_name: record.group_name }
                    : item
                )
              : prev.items,
        }));
      } else if (activeTab === "item-type-setup") {
        const f = forms.itemType;
        const code = f.type_code.trim().toUpperCase();
        const name = f.type_name.trim();
        if (!code || !name) {
          setFormError("Type code and item type name are required.");
          return;
        }
        const editId = editing?.tab === "item-type-setup" ? editing.record.item_type_no : null;
        if (
          data.item_types.some(
            (r) => r.type_code.toUpperCase() === code && r.item_type_no !== editId
          )
        ) {
          setFormError(`Item type code "${code}" already exists.`);
          return;
        }

        const record: ItemTypeRecord = {
          item_type_no: editId ?? nextIdRef.current++,
          type_code: code,
          type_name: name,
          is_stockable: f.is_stockable,
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setData((prev) => ({
          ...prev,
          item_types:
            editId !== null
              ? prev.item_types.map((r) => (r.item_type_no === editId ? record : r))
              : [record, ...prev.item_types],
          items:
            editId !== null
              ? prev.items.map((item) =>
                  item.item_type_no === editId
                    ? { ...item, type_code: record.type_code, type_name: record.type_name }
                    : item
                )
              : prev.items,
        }));
      } else {
        const f = forms.returnType;
        const code = f.return_code.trim().toUpperCase();
        const name = f.return_name.trim();
        if (!code || !name) {
          setFormError("Return code and return type name are required.");
          return;
        }
        const editId =
          editing?.tab === "return-type-setup" ? editing.record.return_type_no : null;
        if (
          data.return_types.some(
            (r) => r.return_code.toUpperCase() === code && r.return_type_no !== editId
          )
        ) {
          setFormError(`Return type code "${code}" already exists.`);
          return;
        }

        const record: ReturnTypeRecord = {
          return_type_no: editId ?? nextIdRef.current++,
          return_code: code,
          return_name: name,
          return_category: f.return_category,
          affects_stock: f.affects_stock,
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setData((prev) => ({
          ...prev,
          return_types:
            editId !== null
              ? prev.return_types.map((r) => (r.return_type_no === editId ? record : r))
              : [record, ...prev.return_types],
        }));
      }

      toast({
        title: `${activeTabDef.singular} ${editing ? "updated" : "added"}`,
        description: `Updated ${activeTabDef.label} in current UI session.`,
        variant: "success",
      });
      setModalOpen(false);
    },
    [activeTab, activeTabDef, data, editing, forms, toast]
  );

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    const { tab, id, label } = deleteTarget;

    if (tab === "item-info") {
      setData((prev) => ({ ...prev, items: prev.items.filter((r) => r.item_no !== id) }));
    } else if (tab === "uom-setup") {
      setData((prev) => ({
        ...prev,
        uoms: prev.uoms.filter((r) => r.uom_no !== id),
        items: prev.items.map((item) =>
          item.uom_no === id ? { ...item, uom_no: null, uom_code: null, uom_name: null } : item
        ),
      }));
    } else if (tab === "group-setup") {
      setData((prev) => ({
        ...prev,
        groups: prev.groups
          .filter((r) => r.group_no !== id)
          .map((g) =>
            g.parent_group_no === id
              ? { ...g, parent_group_no: null, parent_group_name: null }
              : g
          ),
        items: prev.items.map((item) =>
          item.group_no === id
            ? { ...item, group_no: null, group_code: null, group_name: null }
            : item
        ),
      }));
    } else if (tab === "item-type-setup") {
      setData((prev) => ({
        ...prev,
        item_types: prev.item_types.filter((r) => r.item_type_no !== id),
        items: prev.items.map((item) =>
          item.item_type_no === id
            ? { ...item, item_type_no: null, type_code: null, type_name: null }
            : item
        ),
      }));
    } else {
      setData((prev) => ({
        ...prev,
        return_types: prev.return_types.filter((r) => r.return_type_no !== id),
      }));
    }

    toast({
      title: "Record removed",
      description: `Removed "${label}" from ${activeTabDef.label}.`,
      variant: "success",
    });
    setDeleteTarget(null);
  }, [activeTabDef.label, deleteTarget, toast]);

  const handleExportCsv = useCallback(() => {
    exportAllSetupTabCsv(activeTab, filteredData);
    toast({
      title: `${activeTabDef.label} exported`,
      description: "Downloaded CSV file for the active setup tab.",
      variant: "success",
    });
  }, [activeTab, activeTabDef.label, filteredData, toast]);

  return {
    activeTab,
    activeTabDef,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    filteredData,
    tabCounts,
    currentFilteredCount,
    activeUoms,
    activeGroups,
    activeItemTypes,
    parentGroupOptions,
    modalOpen,
    setModalOpen,
    formError,
    isEditing: Boolean(editing),
    forms,
    updateItemForm,
    updateUomForm,
    updateGroupForm,
    updateItemTypeForm,
    updateReturnTypeForm,
    deleteTarget,
    setDeleteTarget,
    handleTabChange,
    handleRefresh,
    handleExportCsv,
    openCreateModal,
    openEditModal,
    handleSave,
    handleConfirmDelete,
  };
}
