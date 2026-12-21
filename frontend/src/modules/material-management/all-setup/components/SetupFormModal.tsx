"use client";

import React from "react";
import { FormModalDialog } from "@/components/ui/ModalDialog";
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

const TAB_TABLE_BADGE: Record<AllSetupTabKey, string> = {
  "item-info": "MM_ITEMINFO",
  "uom-setup": "MM_UOMINFO",
  "group-setup": "MM_ITEMGROUP",
  "item-type-setup": "MM_ITEMTYPE",
  "return-type-setup": "MM_RETURNTYPE",
};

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
  return (
    <FormModalDialog
      open={open}
      size={activeTab === "item-info" ? "lg" : "md"}
      title={isEditing ? `Edit ${activeTabDef.singular}` : `New ${activeTabDef.singular}`}
      isEditing={isEditing}
      moduleLabel="All Setup"
      tabLabel={activeTabDef.label}
      tableBadge={TAB_TABLE_BADGE[activeTab]}
      icon={activeTabDef.icon}
      isSaving={isSaving}
      submitLabel={isEditing ? "Save Changes" : `Create ${activeTabDef.singular}`}
      formError={formError}
      onClose={onClose}
      onSubmit={onSubmit}
    >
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
    </FormModalDialog>
  );
}
