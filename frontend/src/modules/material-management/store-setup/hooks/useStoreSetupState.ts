"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "@/lib/api";
import { formatCurrentDateTime } from "@/lib/format";
import { useToast } from "@/providers/ToastProvider";
import {
  EMPTY_STORE_SETUP_DATA,
  STORE_SETUP_TABS,
  createInitialStoreForm,
  createInitialStorePrivilegeForm,
  createInitialVerifierDeptForm,
} from "../constants";
import type {
  EmployeeOption,
  EmployeeVerifierDeptFormState,
  EmployeeVerifierDeptRecord,
  StoreDeleteTarget,
  StoreEditingTarget,
  StoreFormState,
  StorePrivilegeFormState,
  StorePrivilegeRecord,
  StoreRecord,
  StoreSetupData,
  StoreSetupForms,
  StoreSetupTabKey,
  StoreStatusFilter,
} from "../types";
import { exportStoreSetupTabCsv, exportStoresCsv } from "../utils/exportCsv";

export function useStoreSetupState() {
  const { toast } = useToast();
  const nextVerifierNoRef = useRef(1);

  const [activeTab, setActiveTab] = useState<StoreSetupTabKey>("store-setup");
  const [data, setData] = useState<StoreSetupData>(EMPTY_STORE_SETUP_DATA);
  const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StoreStatusFilter>("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [isLoadingStores, setIsLoadingStores] = useState(true);
  const [isLoadingStorePrivileges, setIsLoadingStorePrivileges] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editing, setEditing] = useState<StoreEditingTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StoreDeleteTarget | null>(null);

  const [forms, setForms] = useState<StoreSetupForms>(() => ({
    store: createInitialStoreForm(),
    storePrivilege: createInitialStorePrivilegeForm(),
    verifierDept: createInitialVerifierDeptForm(),
  }));

  const activeTabDef = useMemo(
    () => STORE_SETUP_TABS.find((t) => t.key === activeTab) ?? STORE_SETUP_TABS[0],
    [activeTab]
  );

  const loadStoresFromApi = useCallback(
    async (silent = false) => {
      setIsLoadingStores(true);
      try {
        const stores = await apiRequest<StoreRecord[]>("/material-management/stores");
        setData((prev) => ({
          ...prev,
          stores,
          store_privileges: prev.store_privileges.map((sp) => {
            const matched = stores.find((s) => s.dept_no === sp.dept_no);
            return matched
              ? {
                  ...sp,
                  ud_dept_no: matched.ud_dept_no,
                  dept_name: matched.dept_name,
                  dept_type: matched.dept_type,
                }
              : sp;
          }),
          verifier_departments: prev.verifier_departments.map((vd) => {
            if (!vd.dept_no) return vd;
            const matched = stores.find((s) => s.dept_no === vd.dept_no);
            return matched
              ? { ...vd, ud_dept_no: matched.ud_dept_no, dept_name: matched.dept_name }
              : vd;
          }),
        }));
      } catch (err) {
        if (!silent) {
          toast({
            title: "Could not load Store Setup",
            description:
              err instanceof Error ? err.message : "Failed to fetch HR_DEPTINFO records.",
            variant: "error",
          });
        }
      } finally {
        setIsLoadingStores(false);
      }
    },
    [toast]
  );

  const loadStorePrivilegesFromApi = useCallback(
    async (silent = false) => {
      setIsLoadingStorePrivileges(true);
      try {
        const privileges = await apiRequest<StorePrivilegeRecord[]>(
          "/material-management/store-privileges"
        );
        setData((prev) => ({
          ...prev,
          store_privileges: privileges,
        }));
      } catch (err) {
        if (!silent) {
          toast({
            title: "Could not load Store Privilege",
            description:
              err instanceof Error
                ? err.message
                : "Failed to fetch HR_EMPWORKINGDEPT records.",
            variant: "error",
          });
        }
      } finally {
        setIsLoadingStorePrivileges(false);
      }
    },
    [toast]
  );

  const loadEmployeesFromApi = useCallback(async () => {
    try {
      const employees = await apiRequest<EmployeeOption[]>(
        "/material-management/employees"
      );
      setEmployeeOptions(employees);
    } catch {
      // Optional lookup helper; user can still enter numeric emp_no directly
    }
  }, []);

  useEffect(() => {
    void Promise.all([
      loadStoresFromApi(true),
      loadStorePrivilegesFromApi(true),
      loadEmployeesFromApi(),
    ]);
  }, [loadStoresFromApi, loadStorePrivilegesFromApi, loadEmployeesFromApi]);

  // Sync initial tab from URL (?tab=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("tab");
    const mapped =
      raw === "employee-working-area" || raw === "employee-working-department"
        ? "store-privilege"
        : raw === "employee-verifier-department"
        ? "verify-privilege"
        : raw;
    if (mapped && STORE_SETUP_TABS.some((t) => t.key === mapped)) {
      setActiveTab(mapped as StoreSetupTabKey);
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

  const handleTabChange = useCallback((nextTab: StoreSetupTabKey) => {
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
    if (activeTab === "store-setup") {
      await loadStoresFromApi(false);
    } else if (activeTab === "store-privilege") {
      await Promise.all([
        loadStorePrivilegesFromApi(false),
        loadStoresFromApi(true),
        loadEmployeesFromApi(),
      ]);
    }
    toast({
      title: `${activeTabDef.label} refreshed`,
      description:
        activeTab === "store-setup"
          ? "Reloaded HR_DEPTINFO records from PostgreSQL and cleared filters."
          : activeTab === "store-privilege"
          ? "Reloaded HR_EMPWORKINGDEPT records from PostgreSQL and cleared filters."
          : "Cleared active search and status filters.",
      variant: "info",
    });
  }, [
    activeTab,
    activeTabDef.label,
    loadEmployeesFromApi,
    loadStorePrivilegesFromApi,
    loadStoresFromApi,
    toast,
  ]);

  const matchesStatus = useCallback(
    (isActive: number) =>
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && isActive === 1) ||
      (statusFilter === "INACTIVE" && isActive === 0),
    [statusFilter]
  );

  const filteredData = useMemo<StoreSetupData>(() => {
    const q = searchQuery.trim().toLowerCase();
    const includes = (...fields: Array<string | null | undefined>) =>
      !q || fields.some((f) => (f || "").toLowerCase().includes(q));

    return {
      stores: data.stores.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(
            String(r.dept_no),
            r.ud_dept_no,
            r.dept_name,
            r.dept_type,
            r.parent_dept_name,
            r.dept_location,
            r.dept_manager,
            r.dept_phone_no,
            r.description
          )
      ),
      store_privileges: data.store_privileges.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(
            String(r.workindept_no),
            String(r.emp_no),
            r.emp_name,
            r.emp_email,
            String(r.dept_no),
            r.ud_dept_no,
            r.dept_name,
            r.dept_type
          )
      ),
      verifier_departments: data.verifier_departments.filter(
        (r) =>
          matchesStatus(r.is_active) &&
          includes(
            String(r.verifier_no),
            r.employee_code,
            r.employee_name,
            r.designation,
            r.ud_dept_no,
            r.dept_name,
            r.verification_level,
            r.document_scope,
            r.remarks
          )
      ),
    };
  }, [data, searchQuery, matchesStatus]);

  const tabCounts = useMemo<Record<StoreSetupTabKey, number>>(
    () => ({
      "store-setup": data.stores.length,
      "store-privilege": data.store_privileges.length,
      "verify-privilege": data.verifier_departments.length,
    }),
    [data]
  );

  const currentFilteredCount =
    activeTab === "store-setup"
      ? filteredData.stores.length
      : activeTab === "store-privilege"
      ? filteredData.store_privileges.length
      : filteredData.verifier_departments.length;

  const activeStores = useMemo(
    () => data.stores.filter((s) => s.is_active === 1),
    [data.stores]
  );

  const editingDeptNo = editing?.tab === "store-setup" ? editing.record.dept_no : null;
  const parentStoreOptions = useMemo(
    () =>
      data.stores.filter(
        (s) => s.is_active === 1 && (editingDeptNo === null || s.dept_no !== editingDeptNo)
      ),
    [data.stores, editingDeptNo]
  );

  const updateStoreForm = useCallback((patch: Partial<StoreFormState>) => {
    setForms((prev) => ({ ...prev, store: { ...prev.store, ...patch } }));
  }, []);

  const updateStorePrivilegeForm = useCallback(
    (patch: Partial<StorePrivilegeFormState>) => {
      setForms((prev) => ({
        ...prev,
        storePrivilege: { ...prev.storePrivilege, ...patch },
      }));
    },
    []
  );

  const updateVerifierDeptForm = useCallback(
    (patch: Partial<EmployeeVerifierDeptFormState>) => {
      setForms((prev) => ({
        ...prev,
        verifierDept: { ...prev.verifierDept, ...patch },
      }));
    },
    []
  );

  const openCreateModal = useCallback(() => {
    setFormError(null);
    setEditing(null);
    setForms((prev) => {
      if (activeTab === "store-setup") {
        return { ...prev, store: createInitialStoreForm() };
      }
      if (activeTab === "store-privilege") {
        return { ...prev, storePrivilege: createInitialStorePrivilegeForm() };
      }
      return { ...prev, verifierDept: createInitialVerifierDeptForm() };
    });
    setModalOpen(true);
  }, [activeTab]);

  const openEditModal = useCallback((target: StoreEditingTarget) => {
    setFormError(null);
    setEditing(target);
    setForms((prev) => {
      if (target.tab === "store-setup") {
        const row = target.record;
        return {
          ...prev,
          store: {
            dept_no: row.dept_no,
            ud_dept_no: row.ud_dept_no || "",
            dept_name: row.dept_name,
            parent_dept_no: row.parent_dept_no ? String(row.parent_dept_no) : "",
            effective_date: row.effective_date || "",
            dept_type: row.dept_type || "",
            dept_location: row.dept_location || "",
            dept_manager: row.dept_manager || "",
            dept_phone_no: row.dept_phone_no || "",
            allow_issue: row.allow_issue ?? 1,
            allow_receive: row.allow_receive ?? 1,
            allow_pr: row.allow_pr ?? 1,
            allow_po: row.allow_po ?? 1,
            allow_gr: row.allow_gr ?? 1,
            description: row.description || "",
            is_active: row.is_active ?? 1,
            created_at: formatCurrentDateTime(row.created_at),
          },
        };
      }

      if (target.tab === "store-privilege") {
        const row = target.record;
        return {
          ...prev,
          storePrivilege: {
            workindept_no: row.workindept_no,
            emp_no: String(row.emp_no),
            dept_no: String(row.dept_no),
            is_active: row.is_active ?? 1,
            created_at: formatCurrentDateTime(row.created_at),
          },
        };
      }

      const row = target.record;
      return {
        ...prev,
        verifierDept: {
          verifier_no: row.verifier_no,
          employee_code: row.employee_code,
          employee_name: row.employee_name,
          designation: row.designation || "",
          dept_no: row.dept_no ? String(row.dept_no) : "",
          verification_level: row.verification_level,
          document_scope: row.document_scope,
          max_approval_limit:
            row.max_approval_limit !== null && row.max_approval_limit !== undefined
              ? String(row.max_approval_limit)
              : "",
          effective_from: row.effective_from || "",
          remarks: row.remarks || "",
          can_verify_req: row.can_verify_req,
          can_approve_issue: row.can_approve_issue,
          can_reject: row.can_reject,
          is_active: row.is_active,
          created_at: row.created_at,
        },
      };
    });
    setModalOpen(true);
  }, []);

  const handleSave = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);

      if (activeTab === "store-setup") {
        const f = forms.store;
        const name = f.dept_name.trim();
        if (!name) {
          setFormError("Store / Department Name is required.");
          return;
        }
        const editId = editing?.tab === "store-setup" ? editing.record.dept_no : null;
        const payload = {
          ud_dept_no: f.ud_dept_no.trim() ? f.ud_dept_no.trim().toUpperCase() : null,
          dept_name: name,
          parent_dept_no: f.parent_dept_no ? Number(f.parent_dept_no) : null,
          effective_date: f.effective_date || null,
          dept_type: f.dept_type.trim() || null,
          dept_location: f.dept_location.trim() || null,
          dept_manager: f.dept_manager.trim() || null,
          dept_phone_no: f.dept_phone_no.trim() || null,
          allow_issue: f.allow_issue,
          allow_receive: f.allow_receive,
          allow_pr: f.allow_pr,
          allow_po: f.allow_po,
          allow_gr: f.allow_gr,
          description: f.description.trim() || null,
          is_active: f.is_active,
        };

        setIsSaving(true);
        try {
          const saved =
            editId !== null
              ? await apiRequest<StoreRecord>(`/material-management/stores/${editId}`, {
                  method: "PUT",
                  body: JSON.stringify(payload),
                })
              : await apiRequest<StoreRecord>("/material-management/stores", {
                  method: "POST",
                  body: JSON.stringify(payload),
                });

          setData((prev) => ({
            ...prev,
            stores:
              editId !== null
                ? prev.stores.map((r) => {
                    if (r.dept_no === editId) return saved;
                    if (r.parent_dept_no === editId) {
                      return {
                        ...r,
                        parent_ud_dept_no: saved.ud_dept_no,
                        parent_dept_name: saved.dept_name,
                      };
                    }
                    return r;
                  })
                : [saved, ...prev.stores],
            store_privileges:
              editId !== null
                ? prev.store_privileges.map((sp) =>
                    sp.dept_no === editId
                      ? {
                          ...sp,
                          ud_dept_no: saved.ud_dept_no,
                          dept_name: saved.dept_name,
                          dept_type: saved.dept_type,
                        }
                      : sp
                  )
                : prev.store_privileges,
            verifier_departments:
              editId !== null
                ? prev.verifier_departments.map((vd) =>
                    vd.dept_no === editId
                      ? { ...vd, ud_dept_no: saved.ud_dept_no, dept_name: saved.dept_name }
                      : vd
                  )
                : prev.verifier_departments,
          }));

          toast({
            title: `Store ${editId !== null ? "updated" : "created"}`,
            description: `Saved "${saved.dept_name}" to HR_DEPTINFO.`,
            variant: "success",
          });
          setModalOpen(false);
        } catch (err) {
          setFormError(
            err instanceof Error
              ? err.message
              : "Failed to save store record to HR_DEPTINFO."
          );
        } finally {
          setIsSaving(false);
        }
        return;
      }

      if (activeTab === "store-privilege") {
        const f = forms.storePrivilege;
        const rawEmp = f.emp_no.trim();
        const rawDept = f.dept_no.trim();
        const empNo = Number(rawEmp);
        const deptNo = Number(rawDept);

        if (!rawEmp || !Number.isInteger(empNo) || empNo < 1) {
          setFormError("Employee is required.");
          return;
        }
        if (!rawDept || !Number.isInteger(deptNo) || deptNo < 1) {
          setFormError("Store / Department (Dept No) is required.");
          return;
        }

        const editId =
          editing?.tab === "store-privilege"
            ? editing.record.workindept_no
            : null;
        const payload = {
          emp_no: empNo,
          dept_no: deptNo,
          is_active: f.is_active,
        };

        setIsSaving(true);
        try {
          const saved =
            editId !== null
              ? await apiRequest<StorePrivilegeRecord>(
                  `/material-management/store-privileges/${editId}`,
                  {
                    method: "PUT",
                    body: JSON.stringify(payload),
                  }
                )
              : await apiRequest<StorePrivilegeRecord>(
                  "/material-management/store-privileges",
                  {
                    method: "POST",
                    body: JSON.stringify(payload),
                  }
                );

          setData((prev) => ({
            ...prev,
            store_privileges:
              editId !== null
                ? prev.store_privileges.map((r) =>
                    r.workindept_no === editId ? saved : r
                  )
                : [saved, ...prev.store_privileges],
          }));

          toast({
            title: `Store Privilege ${editId !== null ? "updated" : "created"}`,
            description: `Saved #${saved.workindept_no} (Emp #${saved.emp_no} → ${
              saved.dept_name || `Dept #${saved.dept_no}`
            }) to HR_EMPWORKINGDEPT.`,
            variant: "success",
          });
          setModalOpen(false);
        } catch (err) {
          setFormError(
            err instanceof Error
              ? err.message
              : "Failed to save store privilege to HR_EMPWORKINGDEPT."
          );
        } finally {
          setIsSaving(false);
        }
        return;
      }

      // Verify Privilege (UI-only session state)
      const f = forms.verifierDept;
      const empCode = f.employee_code.trim().toUpperCase();
      const empName = f.employee_name.trim();
      if (!empCode || !empName) {
        setFormError("Employee ID and Employee Name are required.");
        return;
      }

      let maxLimit: number | null = null;
      if (f.max_approval_limit.trim()) {
        const parsed = Number(f.max_approval_limit.trim());
        if (!Number.isFinite(parsed) || parsed < 0) {
          setFormError("Max Approval Limit must be a valid non-negative number.");
          return;
        }
        maxLimit = Number(parsed.toFixed(2));
      }

      const editId =
        editing?.tab === "verify-privilege"
          ? editing.record.verifier_no
          : null;
      const deptNo = f.dept_no ? Number(f.dept_no) : null;
      const matchedStore = data.stores.find((s) => s.dept_no === deptNo);

      const record: EmployeeVerifierDeptRecord = {
        verifier_no: editId ?? nextVerifierNoRef.current++,
        employee_code: empCode,
        employee_name: empName,
        designation: f.designation.trim() || null,
        dept_no: deptNo,
        ud_dept_no: matchedStore?.ud_dept_no ?? null,
        dept_name: matchedStore?.dept_name ?? null,
        verification_level: f.verification_level || "Level 1 — Department Verifier",
        document_scope: f.document_scope || "All Requisitions & Issues",
        max_approval_limit: maxLimit,
        effective_from: f.effective_from || null,
        remarks: f.remarks.trim() || null,
        can_verify_req: f.can_verify_req,
        can_approve_issue: f.can_approve_issue,
        can_reject: f.can_reject,
        is_active: f.is_active,
        created_at: editId !== null ? f.created_at : formatCurrentDateTime(),
      };

      setData((prev) => ({
        ...prev,
        verifier_departments:
          editId !== null
            ? prev.verifier_departments.map((r) =>
                r.verifier_no === editId ? record : r
              )
            : [record, ...prev.verifier_departments],
      }));

      toast({
        title: `${activeTabDef.singular} ${editing ? "updated" : "added"}`,
        description: `Updated ${activeTabDef.label} in current UI session.`,
        variant: "success",
      });
      setModalOpen(false);
    },
    [activeTab, activeTabDef, data.stores, editing, forms, toast]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const { tab, id, label } = deleteTarget;

    if (tab === "store-setup") {
      try {
        await apiRequest(`/material-management/stores/${id}`, { method: "DELETE" });
        setData((prev) => ({
          ...prev,
          stores: prev.stores
            .filter((r) => r.dept_no !== id)
            .map((s) =>
              s.parent_dept_no === id
                ? {
                    ...s,
                    parent_dept_no: null,
                    parent_ud_dept_no: null,
                    parent_dept_name: null,
                  }
                : s
            ),
          verifier_departments: prev.verifier_departments.map((vd) =>
            vd.dept_no === id
              ? { ...vd, dept_no: null, ud_dept_no: null, dept_name: null }
              : vd
          ),
        }));
        toast({
          title: "Store deleted",
          description: `Removed "${label}" from HR_DEPTINFO.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Delete failed",
          description:
            err instanceof Error ? err.message : "Could not delete store record.",
          variant: "error",
        });
      } finally {
        setDeleteTarget(null);
      }
      return;
    }

    if (tab === "store-privilege") {
      try {
        await apiRequest(`/material-management/store-privileges/${id}`, {
          method: "DELETE",
        });
        setData((prev) => ({
          ...prev,
          store_privileges: prev.store_privileges.filter(
            (r) => r.workindept_no !== id
          ),
        }));
        toast({
          title: "Store Privilege deleted",
          description: `Removed "${label}" from HR_EMPWORKINGDEPT.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Delete failed",
          description:
            err instanceof Error
              ? err.message
              : "Could not delete store privilege record.",
          variant: "error",
        });
      } finally {
        setDeleteTarget(null);
      }
      return;
    }

    setData((prev) => ({
      ...prev,
      verifier_departments: prev.verifier_departments.filter(
        (r) => r.verifier_no !== id
      ),
    }));

    toast({
      title: "Record removed",
      description: `Removed "${label}" from ${activeTabDef.label}.`,
      variant: "success",
    });
    setDeleteTarget(null);
  }, [activeTabDef.label, deleteTarget, toast]);

  const openDuplicateStoreModal = useCallback((row: StoreRecord) => {
    setFormError(null);
    setEditing(null);
    setForms((prev) => ({
      ...prev,
      store: {
        dept_no: null,
        ud_dept_no: row.ud_dept_no ? `${row.ud_dept_no}-COPY`.slice(0, 24) : "",
        dept_name: `${row.dept_name} (Copy)`.slice(0, 150),
        parent_dept_no: row.parent_dept_no ? String(row.parent_dept_no) : "",
        effective_date: row.effective_date || new Date().toISOString().slice(0, 10),
        dept_type: row.dept_type || "",
        dept_location: row.dept_location || "",
        dept_manager: row.dept_manager || "",
        dept_phone_no: row.dept_phone_no || "",
        allow_issue: row.allow_issue ?? 1,
        allow_receive: row.allow_receive ?? 1,
        allow_pr: row.allow_pr ?? 1,
        allow_po: row.allow_po ?? 1,
        allow_gr: row.allow_gr ?? 1,
        description: row.description || "",
        is_active: row.is_active ?? 1,
        created_at: formatCurrentDateTime(),
      },
    }));
    setModalOpen(true);
  }, []);

  const handleBulkToggleStoreStatus = useCallback(
    async (deptNos: number[], nextActive: 0 | 1) => {
      if (deptNos.length === 0) return;
      const targets = data.stores.filter((s) => deptNos.includes(s.dept_no));
      if (targets.length === 0) return;

      try {
        const updatedRows = await Promise.all(
          targets.map((row) =>
            apiRequest<StoreRecord>(`/material-management/stores/${row.dept_no}`, {
              method: "PUT",
              body: JSON.stringify({
                ud_dept_no: row.ud_dept_no,
                dept_name: row.dept_name,
                parent_dept_no: row.parent_dept_no,
                effective_date: row.effective_date,
                dept_type: row.dept_type,
                dept_location: row.dept_location,
                dept_manager: row.dept_manager,
                dept_phone_no: row.dept_phone_no,
                allow_issue: row.allow_issue,
                allow_receive: row.allow_receive,
                allow_pr: row.allow_pr,
                allow_po: row.allow_po,
                allow_gr: row.allow_gr,
                description: row.description,
                is_active: nextActive,
              }),
            })
          )
        );
        const updatedMap = new Map(updatedRows.map((r) => [r.dept_no, r]));
        setData((prev) => ({
          ...prev,
          stores: prev.stores.map((s) => updatedMap.get(s.dept_no) ?? s),
        }));
        toast({
          title: `Updated ${updatedRows.length} store${updatedRows.length === 1 ? "" : "s"}`,
          description: `Marked selected store${updatedRows.length === 1 ? "" : "s"} as ${
            nextActive === 1 ? "Active" : "Inactive"
          }.`,
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Status update failed",
          description:
            err instanceof Error ? err.message : "Could not update selected stores.",
          variant: "error",
        });
      }
    },
    [data.stores, toast]
  );

  const handleBulkDeleteStores = useCallback(
    async (deptNos: number[]) => {
      if (deptNos.length === 0) return;
      try {
        await Promise.all(
          deptNos.map((id) =>
            apiRequest(`/material-management/stores/${id}`, { method: "DELETE" })
          )
        );
        const idSet = new Set(deptNos);
        setData((prev) => ({
          ...prev,
          stores: prev.stores
            .filter((r) => !idSet.has(r.dept_no))
            .map((s) =>
              s.parent_dept_no && idSet.has(s.parent_dept_no)
                ? {
                    ...s,
                    parent_dept_no: null,
                    parent_ud_dept_no: null,
                    parent_dept_name: null,
                  }
                : s
            ),
          verifier_departments: prev.verifier_departments.map((vd) =>
            vd.dept_no && idSet.has(vd.dept_no)
              ? { ...vd, dept_no: null, ud_dept_no: null, dept_name: null }
              : vd
          ),
        }));
        toast({
          title: `Deleted ${deptNos.length} store${deptNos.length === 1 ? "" : "s"}`,
          description: "Removed selected records from HR_DEPTINFO.",
          variant: "success",
        });
      } catch (err) {
        toast({
          title: "Bulk delete failed",
          description:
            err instanceof Error ? err.message : "Could not delete selected stores.",
          variant: "error",
        });
      }
    },
    [toast]
  );

  const handleExportSelectedStoresCsv = useCallback(
    (stores: StoreRecord[]) => {
      exportStoresCsv(stores, "selected");
      toast({
        title: `Exported ${stores.length} selected store${stores.length === 1 ? "" : "s"}`,
        description: "Downloaded CSV file for selected HR_DEPTINFO records.",
        variant: "success",
      });
    },
    [toast]
  );

  const handleExportCsv = useCallback(() => {
    exportStoreSetupTabCsv(activeTab, filteredData);
    toast({
      title: `${activeTabDef.label} exported`,
      description: "Downloaded CSV file for the active tab.",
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
    allData: data,
    filteredData,
    tabCounts,
    currentFilteredCount,
    activeStores,
    parentStoreOptions,
    employeeOptions,
    modalOpen,
    setModalOpen,
    isLoadingStores,
    isLoadingStorePrivileges,
    isSaving,
    formError,
    isEditing: Boolean(editing),
    forms,
    updateStoreForm,
    updateStorePrivilegeForm,
    updateVerifierDeptForm,
    deleteTarget,
    setDeleteTarget,
    handleTabChange,
    handleRefresh,
    handleExportCsv,
    handleExportSelectedStoresCsv,
    openCreateModal,
    openEditModal,
    openDuplicateStoreModal,
    handleBulkToggleStoreStatus,
    handleBulkDeleteStores,
    handleSave,
    handleConfirmDelete,
  };
}
