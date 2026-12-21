"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import { formatCurrentDateTime } from "@/lib/format";
import { useToast } from "@/providers/ToastProvider";
import {
  ALL_SETUP_TABS,
  EMPTY_SETUP_DATA,
  ITEM_GENERIC_OPTIONS,
  ITEM_MANUFACTURER_OPTIONS,
  ITEM_METHOD_OPTIONS,
  ITEM_PRODUCT_TYPE_OPTIONS,
  createInitialGroupForm,
  createInitialItemForm,
  createInitialItemTypeForm,
  createInitialReturnTypeForm,
  createInitialUomForm,
  resolveLookupLabel,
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
import { exportAllSetupTabCsv, exportItemInfoCsv } from "../utils/exportCsv";

function parseOptionalInt(raw: string): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: "must be a non-negative whole number." };
  }
  return { value: Number(trimmed) };
}

function parseOptionalDecimal(raw: string): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) {
    return { value: null, error: "must be a valid non-negative number." };
  }
  return { value: Number(num.toFixed(2)) };
}

export function useAllSetupState() {
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<AllSetupTabKey>("item-info");
  const [data, setData] = useState<AllSetupData>(EMPTY_SETUP_DATA);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditingRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const [forms, setForms] = useState<AllSetupForms>(() => ({
    item: createInitialItemForm(),
    uom: createInitialUomForm(),
    group: createInitialGroupForm(),
    itemType: createInitialItemTypeForm(),
    returnType: createInitialReturnTypeForm(),
  }));

  const activeTabDef = useMemo(
    () => ALL_SETUP_TABS.find((t) => t.key === activeTab) ?? ALL_SETUP_TABS[0],
    [activeTab]
  );

  const loadItemsFromApi = useCallback(async (silent = false) => {
    setIsLoadingItems(true);
    try {
      const items = await apiRequest<ItemInfoRecord[]>("/material-management/items");
      setData((prev) => ({
        ...prev,
        items: items.map((item) => {
          const matchedUom = prev.uoms.find((u) => u.uom_no === item.uom_no);
          const matchedGroup = prev.groups.find((g) => g.group_no === item.group_no);
          const matchedType = prev.item_types.find((t) => t.type_no === item.item_type_no);
          return {
            ...item,
            uom_code: matchedUom?.uom_code ?? item.uom_code ?? null,
            uom_name: matchedUom?.uom_name ?? item.uom_name ?? null,
            group_name: matchedGroup?.group_name ?? item.group_name ?? null,
            type_name: matchedType?.type_name ?? item.type_name ?? null,
          };
        }),
      }));
    } catch (err) {
      if (!silent) {
        toast({
          title: "Could not load Item Info",
          description: err instanceof Error ? err.message : "Failed to fetch MM_ITEMINFO records.",
          variant: "error",
        });
      }
    } finally {
      setIsLoadingItems(false);
    }
  }, [toast]);

  const loadUomsFromApi = useCallback(
    async (silent = false) => {
      try {
        const uoms = await apiRequest<UomRecord[]>("/material-management/uoms");
        setData((prev) => ({
          ...prev,
          uoms,
          items: prev.items.map((item) => {
            if (!item.uom_no) return item;
            const matched = uoms.find((u) => u.uom_no === item.uom_no);
            return matched
              ? { ...item, uom_code: matched.uom_code, uom_name: matched.uom_name }
              : item;
          }),
        }));
      } catch (err) {
        if (!silent) {
          toast({
            title: "Could not load UoM Setup",
            description:
              err instanceof Error ? err.message : "Failed to fetch MM_UOMINFO records.",
            variant: "error",
          });
        }
      }
    },
    [toast]
  );

  const loadGroupsFromApi = useCallback(
    async (silent = false) => {
      try {
        const groups = await apiRequest<ItemGroupRecord[]>("/material-management/groups");
        setData((prev) => ({
          ...prev,
          groups,
          items: prev.items.map((item) => {
            if (!item.group_no) return item;
            const matched = groups.find((g) => g.group_no === item.group_no);
            return matched ? { ...item, group_name: matched.group_name } : item;
          }),
        }));
      } catch (err) {
        if (!silent) {
          toast({
            title: "Could not load Item Group",
            description:
              err instanceof Error ? err.message : "Failed to fetch MM_ITEMGROUP records.",
            variant: "error",
          });
        }
      }
    },
    [toast]
  );

  const loadItemTypesFromApi = useCallback(
    async (silent = false) => {
      try {
        const itemTypes = await apiRequest<ItemTypeRecord[]>(
          "/material-management/item-types"
        );
        setData((prev) => ({
          ...prev,
          item_types: itemTypes,
          items: prev.items.map((item) => {
            if (!item.item_type_no) return item;
            const matched = itemTypes.find((t) => t.type_no === item.item_type_no);
            return matched ? { ...item, type_name: matched.type_name } : item;
          }),
        }));
      } catch (err) {
        if (!silent) {
          toast({
            title: "Could not load Item Type",
            description:
              err instanceof Error ? err.message : "Failed to fetch MM_ITEMTYPE records.",
            variant: "error",
          });
        }
      }
    },
    [toast]
  );

  const loadReturnTypesFromApi = useCallback(
    async (silent = false) => {
      try {
        const returnTypes = await apiRequest<ReturnTypeRecord[]>(
          "/material-management/return-types"
        );
        setData((prev) => ({
          ...prev,
          return_types: returnTypes,
        }));
      } catch (err) {
        if (!silent) {
          toast({
            title: "Could not load Return Type",
            description:
              err instanceof Error ? err.message : "Failed to fetch MM_RETURNTYPE records.",
            variant: "error",
          });
        }
      }
    },
    [toast]
  );

  // Load all 5 All Setup tables from PostgreSQL on mount
  useEffect(() => {
    void Promise.all([
      loadItemsFromApi(true),
      loadUomsFromApi(true),
      loadGroupsFromApi(true),
      loadItemTypesFromApi(true),
      loadReturnTypesFromApi(true),
    ]);
  }, [
    loadItemsFromApi,
    loadUomsFromApi,
    loadGroupsFromApi,
    loadItemTypesFromApi,
    loadReturnTypesFromApi,
  ]);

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

  const handleRefresh = useCallback(async () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    if (activeTab === "item-info") {
      await Promise.all([
        loadItemsFromApi(false),
        loadUomsFromApi(true),
        loadGroupsFromApi(true),
        loadItemTypesFromApi(true),
      ]);
    } else if (activeTab === "uom-setup") {
      await loadUomsFromApi(false);
    } else if (activeTab === "group-setup") {
      await loadGroupsFromApi(false);
    } else if (activeTab === "item-type-setup") {
      await loadItemTypesFromApi(false);
    } else if (activeTab === "return-type-setup") {
      await loadReturnTypesFromApi(false);
    }
    toast({
      title: `${activeTabDef.label} refreshed`,
      description:
        activeTab === "item-info"
          ? "Reloaded MM_ITEMINFO records from PostgreSQL and cleared filters."
          : activeTab === "uom-setup"
          ? "Reloaded MM_UOMINFO records from PostgreSQL and cleared filters."
          : activeTab === "group-setup"
          ? "Reloaded MM_ITEMGROUP records from PostgreSQL and cleared filters."
          : activeTab === "item-type-setup"
          ? "Reloaded MM_ITEMTYPE records from PostgreSQL and cleared filters."
          : "Reloaded MM_RETURNTYPE records from PostgreSQL and cleared filters.",
      variant: "info",
    });
  }, [
    activeTab,
    activeTabDef.label,
    loadItemsFromApi,
    loadUomsFromApi,
    loadGroupsFromApi,
    loadItemTypesFromApi,
    loadReturnTypesFromApi,
    toast,
  ]);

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
            String(r.item_no),
            r.ud_item_no,
            r.item_name,
            r.description,
            r.parent_item_name,
            r.parent_ud_item_no,
            r.group_name,
            r.type_name,
            r.uom_name,
            r.uom_code,
            r.identify_type === "U" ? "unique" : "group",
            resolveLookupLabel(ITEM_METHOD_OPTIONS, r.method_no),
            resolveLookupLabel(ITEM_GENERIC_OPTIONS, r.generic_no),
            resolveLookupLabel(ITEM_PRODUCT_TYPE_OPTIONS, r.product_type_no),
            resolveLookupLabel(ITEM_MANUFACTURER_OPTIONS, r.manufacturer_no)
          )
      ),
      uoms: data.uoms.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(
            String(r.uom_no),
            r.uom_code,
            r.uom_name,
            r.is_fraction === "Y" ? "fraction yes" : "whole no",
            r.description
          )
      ),
      groups: data.groups.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(String(r.group_no), r.group_name, r.description)
      ),
      item_types: data.item_types.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(String(r.type_no), r.type_name, r.description)
      ),
      return_types: data.return_types.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(String(r.rettype_no), r.rettype_name, r.description)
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

  const editingItemNo = editing?.tab === "item-info" ? editing.record.item_no : null;
  const parentItemOptions = useMemo(
    () =>
      data.items.filter(
        (item) => item.is_active === 1 && (editingItemNo === null || item.item_no !== editingItemNo)
      ),
    [data.items, editingItemNo]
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
          return { ...prev, item: createInitialItemForm() };
        case "uom-setup":
          return { ...prev, uom: createInitialUomForm() };
        case "group-setup":
          return { ...prev, group: createInitialGroupForm() };
        case "item-type-setup":
          return { ...prev, itemType: createInitialItemTypeForm() };
        case "return-type-setup":
          return { ...prev, returnType: createInitialReturnTypeForm() };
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
              item_no: row.item_no,
              ud_item_no: row.ud_item_no,
              item_name: row.item_name || "",
              description: row.description || "",
              parent_item_no: row.parent_item_no ? String(row.parent_item_no) : "",
              reorder_level:
                row.reorder_level !== null && row.reorder_level !== undefined
                  ? String(row.reorder_level)
                  : "",
              is_expireable: row.is_expireable ?? 1,
              is_batch_required: row.is_batch_required ?? 1,
              identify_type: row.identify_type === "U" ? "U" : "G",
              uom_no: row.uom_no ? String(row.uom_no) : "",
              method_no: row.method_no ? String(row.method_no) : "",
              generic_no: row.generic_no ? String(row.generic_no) : "",
              product_type_no: row.product_type_no ? String(row.product_type_no) : "",
              is_replaceable: row.is_replaceable ?? 1,
              group_no: row.group_no ? String(row.group_no) : "",
              manufacturer_no: row.manufacturer_no ? String(row.manufacturer_no) : "",
              is_item: row.is_item ?? 1,
              item_type_no: row.item_type_no ? String(row.item_type_no) : "",
              price: row.price !== null && row.price !== undefined ? String(row.price) : "",
              mrp: row.mrp !== null && row.mrp !== undefined ? String(row.mrp) : "",
              is_active: row.is_active ?? 1,
              created_at: formatCurrentDateTime(row.created_at),
            },
          };
        }
        case "uom-setup": {
          const row = target.record;
          return {
            ...prev,
            uom: {
              uom_no: row.uom_no,
              uom_code: row.uom_code,
              uom_name: row.uom_name,
              description: row.description || "",
              is_fraction: row.is_fraction === "Y" ? "Y" : "N",
              is_active: row.is_active ?? 1,
              created_at: formatCurrentDateTime(row.created_at),
            },
          };
        }
        case "group-setup": {
          const row = target.record;
          return {
            ...prev,
            group: {
              group_no: row.group_no,
              group_name: row.group_name,
              description: row.description || "",
              is_active: row.is_active ?? 1,
              created_at: formatCurrentDateTime(row.created_at),
            },
          };
        }
        case "item-type-setup": {
          const row = target.record;
          return {
            ...prev,
            itemType: {
              type_no: row.type_no,
              type_name: row.type_name,
              description: row.description || "",
              is_active: row.is_active ?? 1,
              created_at: formatCurrentDateTime(row.created_at),
            },
          };
        }
        case "return-type-setup": {
          const row = target.record;
          return {
            ...prev,
            returnType: {
              rettype_no: row.rettype_no,
              rettype_name: row.rettype_name,
              description: row.description || "",
              is_active: row.is_active ?? 1,
              created_at: formatCurrentDateTime(row.created_at),
            },
          };
        }
      }
    });
    setModalOpen(true);
  }, []);

  const handleSave = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);

      if (activeTab === "item-info") {
        const f = forms.item;
        const udItemNo = f.ud_item_no.trim().toUpperCase();
        const itemName = f.item_name.trim();
        if (!udItemNo || !itemName) {
          setFormError("UD Item No and Item Name are required.");
          return;
        }

        const reorderParsed = parseOptionalInt(f.reorder_level);
        if (reorderParsed.error) {
          setFormError(`Reorder Level ${reorderParsed.error}`);
          return;
        }
        const priceParsed = parseOptionalDecimal(f.price);
        if (priceParsed.error) {
          setFormError(`Price ${priceParsed.error}`);
          return;
        }
        const mrpParsed = parseOptionalDecimal(f.mrp);
        if (mrpParsed.error) {
          setFormError(`MRP ${mrpParsed.error}`);
          return;
        }

        const editId = editing?.tab === "item-info" ? editing.record.item_no : null;
        const payload = {
          ud_item_no: udItemNo,
          item_name: itemName,
          description: f.description.trim() || null,
          parent_item_no: f.parent_item_no ? Number(f.parent_item_no) : null,
          reorder_level: reorderParsed.value,
          is_expireable: f.is_expireable,
          is_batch_required: f.is_batch_required,
          identify_type: f.identify_type,
          uom_no: f.uom_no ? Number(f.uom_no) : null,
          method_no: f.method_no ? Number(f.method_no) : null,
          generic_no: f.generic_no ? Number(f.generic_no) : null,
          product_type_no: f.product_type_no ? Number(f.product_type_no) : null,
          is_replaceable: f.is_replaceable,
          group_no: f.group_no ? Number(f.group_no) : null,
          manufacturer_no: f.manufacturer_no ? Number(f.manufacturer_no) : null,
          is_item: f.is_item,
          item_type_no: f.item_type_no ? Number(f.item_type_no) : null,
          price: priceParsed.value,
          mrp: mrpParsed.value,
          is_active: f.is_active,
        };

        setIsSaving(true);
        try {
          const saved =
            editId !== null
              ? await apiRequest<ItemInfoRecord>(`/material-management/items/${editId}`, {
                  method: "PUT",
                  body: JSON.stringify(payload),
                })
              : await apiRequest<ItemInfoRecord>("/material-management/items", {
                  method: "POST",
                  body: JSON.stringify(payload),
                });

          const matchedUom = data.uoms.find((u) => u.uom_no === saved.uom_no);
          const matchedGroup = data.groups.find((g) => g.group_no === saved.group_no);
          const matchedType = data.item_types.find((t) => t.type_no === saved.item_type_no);
          const enriched: ItemInfoRecord = {
            ...saved,
            uom_code: matchedUom?.uom_code ?? saved.uom_code ?? null,
            uom_name: matchedUom?.uom_name ?? saved.uom_name ?? null,
            group_name: matchedGroup?.group_name ?? saved.group_name ?? null,
            type_name: matchedType?.type_name ?? saved.type_name ?? null,
          };

          setData((prev) => ({
            ...prev,
            items:
              editId !== null
                ? prev.items.map((r) => {
                    if (r.item_no === editId) return enriched;
                    if (r.parent_item_no === editId) {
                      return {
                        ...r,
                        parent_ud_item_no: enriched.ud_item_no,
                        parent_item_name: enriched.item_name,
                      };
                    }
                    return r;
                  })
                : [enriched, ...prev.items],
          }));

          toast({
            title: `Item ${editId !== null ? "updated" : "created"}`,
            description: `Saved "${enriched.ud_item_no}" to MM_ITEMINFO.`,
            variant: "success",
          });
          setModalOpen(false);
        } catch (err) {
          setFormError(
            err instanceof Error ? err.message : "Failed to save item record to MM_ITEMINFO."
          );
        } finally {
          setIsSaving(false);
        }
        return;
      }

      if (activeTab === "uom-setup") {
        const f = forms.uom;
        const code = f.uom_code.trim().toUpperCase();
        const name = f.uom_name.trim();
        if (!code || !name) {
          setFormError("UoM Code and UoM Name are required.");
          return;
        }
        const editId = editing?.tab === "uom-setup" ? editing.record.uom_no : null;
        const payload = {
          uom_code: code,
          uom_name: name,
          description: f.description.trim() || null,
          is_fraction: f.is_fraction,
          is_active: f.is_active,
        };

        setIsSaving(true);
        try {
          const saved =
            editId !== null
              ? await apiRequest<UomRecord>(`/material-management/uoms/${editId}`, {
                  method: "PUT",
                  body: JSON.stringify(payload),
                })
              : await apiRequest<UomRecord>("/material-management/uoms", {
                  method: "POST",
                  body: JSON.stringify(payload),
                });

          setData((prev) => ({
            ...prev,
            uoms:
              editId !== null
                ? prev.uoms.map((r) => (r.uom_no === editId ? saved : r))
                : [saved, ...prev.uoms],
            items:
              editId !== null
                ? prev.items.map((item) =>
                    item.uom_no === editId
                      ? { ...item, uom_code: saved.uom_code, uom_name: saved.uom_name }
                      : item
                  )
                : prev.items,
          }));

          toast({
            title: `UoM ${editId !== null ? "updated" : "created"}`,
            description: `Saved "${saved.uom_code}" to MM_UOMINFO.`,
            variant: "success",
          });
          setModalOpen(false);
        } catch (err) {
          setFormError(
            err instanceof Error ? err.message : "Failed to save UoM record to MM_UOMINFO."
          );
        } finally {
          setIsSaving(false);
        }
        return;
      } else if (activeTab === "group-setup") {
        const f = forms.group;
        const name = f.group_name.trim();
        if (!name) {
          setFormError("Group Name is required.");
          return;
        }
        const editId = editing?.tab === "group-setup" ? editing.record.group_no : null;
        const payload = {
          group_name: name,
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setIsSaving(true);
        try {
          const saved =
            editId !== null
              ? await apiRequest<ItemGroupRecord>(`/material-management/groups/${editId}`, {
                  method: "PUT",
                  body: JSON.stringify(payload),
                })
              : await apiRequest<ItemGroupRecord>("/material-management/groups", {
                  method: "POST",
                  body: JSON.stringify(payload),
                });

          setData((prev) => ({
            ...prev,
            groups:
              editId !== null
                ? prev.groups.map((r) => (r.group_no === editId ? saved : r))
                : [saved, ...prev.groups],
            items:
              editId !== null
                ? prev.items.map((item) =>
                    item.group_no === editId
                      ? { ...item, group_name: saved.group_name }
                      : item
                  )
                : prev.items,
          }));

          toast({
            title: `Item Group ${editId !== null ? "updated" : "created"}`,
            description: `Saved "${saved.group_name}" to MM_ITEMGROUP.`,
            variant: "success",
          });
          setModalOpen(false);
        } catch (err) {
          setFormError(
            err instanceof Error
              ? err.message
              : "Failed to save Item Group record to MM_ITEMGROUP."
          );
        } finally {
          setIsSaving(false);
        }
        return;
      } else if (activeTab === "item-type-setup") {
        const f = forms.itemType;
        const name = f.type_name.trim();
        if (!name) {
          setFormError("Type Name is required.");
          return;
        }
        const editId = editing?.tab === "item-type-setup" ? editing.record.type_no : null;
        const payload = {
          type_name: name,
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setIsSaving(true);
        try {
          const saved =
            editId !== null
              ? await apiRequest<ItemTypeRecord>(
                  `/material-management/item-types/${editId}`,
                  {
                    method: "PUT",
                    body: JSON.stringify(payload),
                  }
                )
              : await apiRequest<ItemTypeRecord>("/material-management/item-types", {
                  method: "POST",
                  body: JSON.stringify(payload),
                });

          setData((prev) => ({
            ...prev,
            item_types:
              editId !== null
                ? prev.item_types.map((r) => (r.type_no === editId ? saved : r))
                : [saved, ...prev.item_types],
            items:
              editId !== null
                ? prev.items.map((item) =>
                    item.item_type_no === editId
                      ? { ...item, type_name: saved.type_name }
                      : item
                  )
                : prev.items,
          }));

          toast({
            title: `Item Type ${editId !== null ? "updated" : "created"}`,
            description: `Saved "${saved.type_name}" to MM_ITEMTYPE.`,
            variant: "success",
          });
          setModalOpen(false);
        } catch (err) {
          setFormError(
            err instanceof Error
              ? err.message
              : "Failed to save Item Type record to MM_ITEMTYPE."
          );
        } finally {
          setIsSaving(false);
        }
        return;
      } else {
        const f = forms.returnType;
        const name = f.rettype_name.trim();
        if (!name) {
          setFormError("Return Type Name is required.");
          return;
        }
        if (name.length > 20) {
          setFormError("Return Type Name must be 20 characters or fewer.");
          return;
        }
        const editId =
          editing?.tab === "return-type-setup" ? editing.record.rettype_no : null;
        const payload = {
          rettype_name: name,
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setIsSaving(true);
        try {
          const saved =
            editId !== null
              ? await apiRequest<ReturnTypeRecord>(
                  `/material-management/return-types/${editId}`,
                  {
                    method: "PUT",
                    body: JSON.stringify(payload),
                  }
                )
              : await apiRequest<ReturnTypeRecord>("/material-management/return-types", {
                  method: "POST",
                  body: JSON.stringify(payload),
                });

          setData((prev) => ({
            ...prev,
            return_types:
              editId !== null
                ? prev.return_types.map((r) => (r.rettype_no === editId ? saved : r))
                : [saved, ...prev.return_types],
          }));

          toast({
            title: `Return Type ${editId !== null ? "updated" : "created"}`,
            description: `Saved "${saved.rettype_name}" to MM_RETURNTYPE.`,
            variant: "success",
          });
          setModalOpen(false);
        } catch (err) {
          setFormError(
            err instanceof Error
              ? err.message
              : "Failed to save Return Type record to MM_RETURNTYPE."
          );
        } finally {
          setIsSaving(false);
        }
        return;
      }
    },
    [activeTab, data, editing, forms, toast]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const { tab, id, label } = deleteTarget;

    if (tab === "item-info") {
      try {
        await apiRequest(`/material-management/items/${id}`, { method: "DELETE" });
        setData((prev) => ({
          ...prev,
          items: prev.items
            .filter((r) => r.item_no !== id)
            .map((r) =>
              r.parent_item_no === id
                ? { ...r, parent_item_no: null, parent_ud_item_no: null, parent_item_name: null }
                : r
            ),
        }));
        toast({
          title: "Item deleted",
          description: `Removed "${label}" from MM_ITEMINFO.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Delete failed",
          description: err instanceof Error ? err.message : "Could not delete item record.",
          variant: "error",
        });
      } finally {
        setDeleteTarget(null);
      }
      return;
    }

    if (tab === "uom-setup") {
      try {
        await apiRequest(`/material-management/uoms/${id}`, { method: "DELETE" });
        setData((prev) => ({
          ...prev,
          uoms: prev.uoms.filter((r) => r.uom_no !== id),
          items: prev.items.map((item) =>
            item.uom_no === id ? { ...item, uom_no: null, uom_code: null, uom_name: null } : item
          ),
        }));
        toast({
          title: "UoM deleted",
          description: `Removed "${label}" from MM_UOMINFO.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Delete failed",
          description: err instanceof Error ? err.message : "Could not delete UoM record.",
          variant: "error",
        });
      } finally {
        setDeleteTarget(null);
      }
      return;
    } else if (tab === "group-setup") {
      try {
        await apiRequest(`/material-management/groups/${id}`, { method: "DELETE" });
        setData((prev) => ({
          ...prev,
          groups: prev.groups.filter((r) => r.group_no !== id),
          items: prev.items.map((item) =>
            item.group_no === id
              ? { ...item, group_no: null, group_code: null, group_name: null }
              : item
          ),
        }));
        toast({
          title: "Item Group deleted",
          description: `Removed "${label}" from MM_ITEMGROUP.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Delete failed",
          description:
            err instanceof Error ? err.message : "Could not delete Item Group record.",
          variant: "error",
        });
      } finally {
        setDeleteTarget(null);
      }
      return;
    } else if (tab === "item-type-setup") {
      try {
        await apiRequest(`/material-management/item-types/${id}`, { method: "DELETE" });
        setData((prev) => ({
          ...prev,
          item_types: prev.item_types.filter((r) => r.type_no !== id),
          items: prev.items.map((item) =>
            item.item_type_no === id
              ? { ...item, item_type_no: null, type_code: null, type_name: null }
              : item
          ),
        }));
        toast({
          title: "Item Type deleted",
          description: `Removed "${label}" from MM_ITEMTYPE.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Delete failed",
          description:
            err instanceof Error ? err.message : "Could not delete Item Type record.",
          variant: "error",
        });
      } finally {
        setDeleteTarget(null);
      }
      return;
    } else {
      try {
        await apiRequest(`/material-management/return-types/${id}`, { method: "DELETE" });
        setData((prev) => ({
          ...prev,
          return_types: prev.return_types.filter((r) => r.rettype_no !== id),
        }));
        toast({
          title: "Return Type deleted",
          description: `Removed "${label}" from MM_RETURNTYPE.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Delete failed",
          description:
            err instanceof Error ? err.message : "Could not delete Return Type record.",
          variant: "error",
        });
      } finally {
        setDeleteTarget(null);
      }
      return;
    }
  }, [deleteTarget, toast]);

  const openDuplicateItemModal = useCallback((row: ItemInfoRecord) => {
    setFormError(null);
    setEditing(null);
    setForms((prev) => ({
      ...prev,
      item: {
        item_no: null,
        ud_item_no: `${row.ud_item_no}-COPY`.slice(0, 30),
        item_name: row.item_name ? `${row.item_name} (Copy)` : "",
        description: row.description || "",
        parent_item_no: row.parent_item_no ? String(row.parent_item_no) : "",
        reorder_level:
          row.reorder_level !== null && row.reorder_level !== undefined
            ? String(row.reorder_level)
            : "",
        is_expireable: row.is_expireable ?? 1,
        is_batch_required: row.is_batch_required ?? 1,
        identify_type: row.identify_type === "U" ? "U" : "G",
        uom_no: row.uom_no ? String(row.uom_no) : "",
        method_no: row.method_no ? String(row.method_no) : "",
        generic_no: row.generic_no ? String(row.generic_no) : "",
        product_type_no: row.product_type_no ? String(row.product_type_no) : "",
        is_replaceable: row.is_replaceable ?? 1,
        group_no: row.group_no ? String(row.group_no) : "",
        manufacturer_no: row.manufacturer_no ? String(row.manufacturer_no) : "",
        is_item: row.is_item ?? 1,
        item_type_no: row.item_type_no ? String(row.item_type_no) : "",
        price: row.price !== null && row.price !== undefined ? String(row.price) : "",
        mrp: row.mrp !== null && row.mrp !== undefined ? String(row.mrp) : "",
        is_active: row.is_active ?? 1,
        created_at: formatCurrentDateTime(),
      },
    }));
    setModalOpen(true);
  }, []);

  const handleBulkToggleItemStatus = useCallback(
    async (itemNos: number[], nextActive: 0 | 1) => {
      if (itemNos.length === 0) return;
      const targets = data.items.filter((item) => itemNos.includes(item.item_no));
      if (targets.length === 0) return;

      try {
        const updatedRows = await Promise.all(
          targets.map((row) =>
            apiRequest<ItemInfoRecord>(`/material-management/items/${row.item_no}`, {
              method: "PUT",
              body: JSON.stringify({
                ud_item_no: row.ud_item_no,
                item_name: row.item_name,
                description: row.description,
                parent_item_no: row.parent_item_no,
                reorder_level: row.reorder_level,
                is_expireable: row.is_expireable,
                is_batch_required: row.is_batch_required,
                identify_type: row.identify_type,
                uom_no: row.uom_no,
                method_no: row.method_no,
                generic_no: row.generic_no,
                product_type_no: row.product_type_no,
                is_replaceable: row.is_replaceable,
                group_no: row.group_no,
                manufacturer_no: row.manufacturer_no,
                is_item: row.is_item,
                item_type_no: row.item_type_no,
                price: row.price,
                mrp: row.mrp,
                is_active: nextActive,
              }),
            })
          )
        );
        const updatedMap = new Map(updatedRows.map((r) => [r.item_no, r]));
        setData((prev) => ({
          ...prev,
          items: prev.items.map((item) => {
            const updated = updatedMap.get(item.item_no);
            if (!updated) return item;
            return {
              ...item,
              ...updated,
            };
          }),
        }));
        toast({
          title: `Updated ${updatedRows.length} item${updatedRows.length === 1 ? "" : "s"}`,
          description: `Marked selected item${updatedRows.length === 1 ? "" : "s"} as ${
            nextActive === 1 ? "Active" : "Inactive"
          }.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Status update failed",
          description: err instanceof Error ? err.message : "Could not update selected items.",
          variant: "error",
        });
      }
    },
    [data.items, toast]
  );

  const handleBulkDeleteItems = useCallback(
    async (itemNos: number[]) => {
      if (itemNos.length === 0) return;
      try {
        await Promise.all(
          itemNos.map((id) =>
            apiRequest(`/material-management/items/${id}`, { method: "DELETE" })
          )
        );
        const idSet = new Set(itemNos);
        setData((prev) => ({
          ...prev,
          items: prev.items
            .filter((r) => !idSet.has(r.item_no))
            .map((r) =>
              r.parent_item_no && idSet.has(r.parent_item_no)
                ? { ...r, parent_item_no: null, parent_ud_item_no: null, parent_item_name: null }
                : r
            ),
        }));
        toast({
          title: `Deleted ${itemNos.length} item${itemNos.length === 1 ? "" : "s"}`,
          description: "Removed selected records from MM_ITEMINFO.",
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Bulk delete failed",
          description: err instanceof Error ? err.message : "Could not delete selected items.",
          variant: "error",
        });
      }
    },
    [toast]
  );

  const handleExportSelectedItemsCsv = useCallback(
    (items: ItemInfoRecord[]) => {
      exportItemInfoCsv(items, "selected");
      toast({
        title: `Exported ${items.length} selected item${items.length === 1 ? "" : "s"}`,
        description: "Downloaded CSV file for selected MM_ITEMINFO records.",
        variant: "success",
      });
    },
    [toast]
  );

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
    parentItemOptions,
    activeUoms,
    activeGroups,
    activeItemTypes,
    modalOpen,
    setModalOpen,
    isLoadingItems,
    isSaving,
    formError,
    isEditing: Boolean(editing),
    allItems: data.items,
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
    handleExportSelectedItemsCsv,
    openCreateModal,
    openEditModal,
    openDuplicateItemModal,
    handleBulkToggleItemStatus,
    handleBulkDeleteItems,
    handleSave,
    handleConfirmDelete,
  };
}
