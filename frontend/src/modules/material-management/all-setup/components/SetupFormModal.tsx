"use client";

import React from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import type {
  AllSetupForms,
  AllSetupTabKey,
  GroupFormState,
  ItemFormState,
  ItemGroupRecord,
  ItemInfoRecord,
  ItemTypeFormState,
  ItemTypeRecord,
  ReturnTypeFormState,
  TabDefinition,
  UomFormState,
  UomRecord,
} from "../types";
import {
  GroupFormFields,
  ItemFormFields,
  ItemTypeFormFields,
  ReturnTypeFormFields,
  UomFormFields,
} from "./SetupFormFields";

interface SetupFormModalProps {
  open: boolean;
  isEditing: boolean;
  isSaving?: boolean;
  activeTab: AllSetupTabKey;
  activeTabDef: TabDefinition;
  formError: string | null;
  forms: AllSetupForms;
  parentItemOptions: ItemInfoRecord[];
  activeUoms: UomRecord[];
  activeGroups: ItemGroupRecord[];
  activeItemTypes: ItemTypeRecord[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onJumpToTab: (tab: AllSetupTabKey) => void;
  onChangeItem: (patch: Partial<ItemFormState>) => void;
  onChangeUom: (patch: Partial<UomFormState>) => void;
  onChangeGroup: (patch: Partial<GroupFormState>) => void;
  onChangeItemType: (patch: Partial<ItemTypeFormState>) => void;
  onChangeReturnType: (patch: Partial<ReturnTypeFormState>) => void;
}

export function SetupFormModal({
  open,
  isEditing,
  isSaving = false,
  activeTab,
  activeTabDef,
  formError,
  forms,
  parentItemOptions,
  activeUoms,
  activeGroups,
  activeItemTypes,
  onClose,
  onSubmit,
  onJumpToTab,
  onChangeItem,
  onChangeUom,
  onChangeGroup,
  onChangeItemType,
  onChangeReturnType,
}: SetupFormModalProps) {
  if (!open) return null;

  const TabIcon = activeTabDef.icon;
  const modalWidthClass = activeTab === "item-info" ? "max-w-4xl" : "max-w-2xl";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className={`glass-elevated w-full ${modalWidthClass} rounded-2xl overflow-hidden max-h-[92vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-emerald-300/[0.12] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
              <TabIcon className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                {isEditing ? `Edit ${activeTabDef.singular}` : `New ${activeTabDef.singular}`}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                All Setup · {activeTabDef.label}
                {activeTab === "item-info"
                  ? " · MM_ITEMINFO"
                  : activeTab === "uom-setup"
                  ? " · MM_UOMINFO"
                  : activeTab === "group-setup"
                  ? " · MM_ITEMGROUP"
                  : activeTab === "item-type-setup"
                  ? " · MM_ITEMTYPE"
                  : " · MM_RETURNTYPE"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="overflow-y-auto p-5 space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {activeTab === "item-info" && (
            <ItemFormFields
              form={forms.item}
              onChange={onChangeItem}
              parentItemOptions={parentItemOptions}
              activeUoms={activeUoms}
              activeGroups={activeGroups}
              activeItemTypes={activeItemTypes}
              onJumpToTab={onJumpToTab}
            />
          )}

          {activeTab === "uom-setup" && (
            <UomFormFields form={forms.uom} onChange={onChangeUom} />
          )}

          {activeTab === "group-setup" && (
            <GroupFormFields form={forms.group} onChange={onChangeGroup} />
          )}

          {activeTab === "item-type-setup" && (
            <ItemTypeFormFields form={forms.itemType} onChange={onChangeItemType} />
          )}

          {activeTab === "return-type-setup" && (
            <ReturnTypeFormFields form={forms.returnType} onChange={onChangeReturnType} />
          )}

          <div className="pt-3 border-t border-slate-200/75 dark:border-emerald-300/[0.1] flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] disabled:opacity-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEditing ? "Save Changes" : `Create ${activeTabDef.singular}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
