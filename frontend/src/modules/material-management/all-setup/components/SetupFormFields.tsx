"use client";

import React, { useMemo } from "react";
import { CalendarClock, KeyRound } from "lucide-react";
import {
  INPUT_CLASS,
  LABEL_CLASS,
  READONLY_INPUT_CLASS,
  SearchableSelect,
  ToggleSwitch,
  type SelectOption,
} from "@/modules/shared/setup";
import {
  ITEM_GENERIC_OPTIONS,
  ITEM_MANUFACTURER_OPTIONS,
  ITEM_METHOD_OPTIONS,
  ITEM_PRODUCT_TYPE_OPTIONS,
} from "../constants";
import type {
  AllSetupTabKey,
  GroupFormState,
  ItemFormState,
  ItemGroupRecord,
  ItemIdentifyType,
  ItemInfoRecord,
  ItemTypeFormState,
  ItemTypeRecord,
  ReturnTypeFormState,
  UomFormState,
  UomRecord,
} from "../types";

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="sm:col-span-2 lg:col-span-3 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
      <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
        {title}
      </h3>
      {subtitle && (
        <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
          {subtitle}
        </span>
      )}
    </div>
  );
}

export function ItemFormFields({
  form,
  onChange,
  parentItemOptions,
  activeUoms,
  activeGroups,
  activeItemTypes,
  onJumpToTab,
}: {
  form: ItemFormState;
  onChange: (patch: Partial<ItemFormState>) => void;
  parentItemOptions: ItemInfoRecord[];
  activeUoms: UomRecord[];
  activeGroups: ItemGroupRecord[];
  activeItemTypes: ItemTypeRecord[];
  onJumpToTab: (tab: AllSetupTabKey) => void;
}) {
  const parentOptions = useMemo<SelectOption[]>(
    () =>
      parentItemOptions.map((item) => ({
        value: String(item.item_no),
        code: item.ud_item_no,
        label: item.item_name || `Item #${item.item_no}`,
        sublabel: `Item No #${item.item_no}`,
      })),
    [parentItemOptions]
  );

  const uomOptions = useMemo<SelectOption[]>(
    () =>
      activeUoms.map((u) => ({
        value: String(u.uom_no),
        code: u.uom_code,
        label: u.uom_name,
        sublabel:
          u.is_fraction === "Y"
            ? "Fractional quantities allowed (Y)"
            : "Whole units only (N)",
      })),
    [activeUoms]
  );

  const groupOptions = useMemo<SelectOption[]>(
    () =>
      activeGroups.map((g) => ({
        value: String(g.group_no),
        code: `#${g.group_no}`,
        label: g.group_name,
        sublabel: g.description || undefined,
      })),
    [activeGroups]
  );

  const itemTypeOptions = useMemo<SelectOption[]>(
    () =>
      activeItemTypes.map((t) => ({
        value: String(t.type_no),
        code: `#${t.type_no}`,
        label: t.type_name,
        sublabel: t.description || undefined,
      })),
    [activeItemTypes]
  );

  const identifyOptions: ReadonlyArray<{
    value: ItemIdentifyType;
    code: string;
    label: string;
    hint: string;
  }> = [
    { value: "G", code: "G", label: "Group", hint: "Default group tracking" },
    { value: "U", code: "U", label: "Unique", hint: "Unique unit identification" },
  ];

  return (
    <div className="space-y-5">
      {/* Section 1: Core Item Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SectionTitle
          title="Item Identity"
          subtitle="MM_ITEMINFO · Primary Key & General Information"
        />

        <div>
          <label className={LABEL_CLASS}>Item No (Primary Key)</label>
          <div className="relative">
            <KeyRound className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.item_no !== null ? `#${form.item_no}` : "Auto Increment"}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono font-semibold`}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>UD Item No *</label>
          <input
            type="text"
            required
            maxLength={30}
            placeholder="e.g. ITM-0001"
            value={form.ud_item_no}
            onChange={(e) => onChange({ ud_item_no: e.target.value })}
            className={`${INPUT_CLASS} font-mono uppercase`}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Created At (Current Date Time)</label>
          <div className="relative">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.created_at}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className={LABEL_CLASS}>Item Name *</label>
          <input
            type="text"
            required
            maxLength={200}
            placeholder="e.g. Surgical Gloves (Medium)"
            value={form.item_name}
            onChange={(e) => onChange({ item_name: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className={LABEL_CLASS}>Description</label>
          <textarea
            rows={2}
            maxLength={1000}
            placeholder="Item specification, handling notes, or description..."
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Section 2: Classification & Lookups (Select List with Search) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SectionTitle
          title="Hierarchy & Classification"
          subtitle="Searchable Select Lists"
        />

        <div>
          <label className={LABEL_CLASS}>Parent Item</label>
          <SearchableSelect
            value={form.parent_item_no}
            onChange={(value) => onChange({ parent_item_no: value })}
            options={parentOptions}
            placeholder="Select parent item..."
            searchPlaceholder="Search parent item..."
            emptyMessage="No parent items available"
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>UoM</label>
          <SearchableSelect
            value={form.uom_no}
            onChange={(value) => onChange({ uom_no: value })}
            options={uomOptions}
            placeholder="Select UoM..."
            searchPlaceholder="Search UoM..."
            emptyMessage="No active UoMs configured"
            emptyActionLabel="Configure in UoM Setup tab →"
            onEmptyAction={() => onJumpToTab("uom-setup")}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Method</label>
          <SearchableSelect
            value={form.method_no}
            onChange={(value) => onChange({ method_no: value })}
            options={ITEM_METHOD_OPTIONS}
            placeholder="Select method..."
            searchPlaceholder="Search valuation/issue method..."
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Generic</label>
          <SearchableSelect
            value={form.generic_no}
            onChange={(value) => onChange({ generic_no: value })}
            options={ITEM_GENERIC_OPTIONS}
            placeholder="Select generic..."
            searchPlaceholder="Search generic..."
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Product Type</label>
          <SearchableSelect
            value={form.product_type_no}
            onChange={(value) => onChange({ product_type_no: value })}
            options={ITEM_PRODUCT_TYPE_OPTIONS}
            placeholder="Select product type..."
            searchPlaceholder="Search product type..."
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Group</label>
          <SearchableSelect
            value={form.group_no}
            onChange={(value) => onChange({ group_no: value })}
            options={groupOptions}
            placeholder="Select group..."
            searchPlaceholder="Search item group..."
            emptyMessage="No active groups configured"
            emptyActionLabel="Configure in Item Group tab →"
            onEmptyAction={() => onJumpToTab("group-setup")}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Manufacturer</label>
          <SearchableSelect
            value={form.manufacturer_no}
            onChange={(value) => onChange({ manufacturer_no: value })}
            options={ITEM_MANUFACTURER_OPTIONS}
            placeholder="Select manufacturer..."
            searchPlaceholder="Search manufacturer..."
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Item Type</label>
          <SearchableSelect
            value={form.item_type_no}
            onChange={(value) => onChange({ item_type_no: value })}
            options={itemTypeOptions}
            placeholder="Select item type..."
            searchPlaceholder="Search item type..."
            emptyMessage="No active item types configured"
            emptyActionLabel="Configure in Item Type tab →"
            onEmptyAction={() => onJumpToTab("item-type-setup")}
          />
        </div>
      </div>

      {/* Section 3: Pricing, Reorder & Identify Type */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SectionTitle
          title="Pricing, Inventory & Identification"
          subtitle="Text Fields & Identify Type Radio Group"
        />

        <div>
          <label className={LABEL_CLASS}>Reorder Level</label>
          <input
            type="text"
            inputMode="numeric"
            placeholder="e.g. 50"
            value={form.reorder_level}
            onChange={(e) => onChange({ reorder_level: e.target.value })}
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Price</label>
          <input
            type="text"
            inputMode="decimal"
            placeholder="e.g. 120.00"
            value={form.price}
            onChange={(e) => onChange({ price: e.target.value })}
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>MRP</label>
          <input
            type="text"
            inputMode="decimal"
            placeholder="e.g. 150.00"
            value={form.mrp}
            onChange={(e) => onChange({ mrp: e.target.value })}
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className={LABEL_CLASS}>Identify Type</label>
          <div
            role="radiogroup"
            aria-label="Identify Type"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {identifyOptions.map((opt) => {
              const selected = form.identify_type === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer transition-all ${
                    selected
                      ? "border-indigo-500/80 dark:border-emerald-400/50 bg-indigo-50/70 dark:bg-emerald-500/15 shadow-xs"
                      : "border-slate-200/90 dark:border-emerald-300/[0.12] bg-slate-50/70 dark:bg-emerald-300/[0.03] hover:border-slate-300 dark:hover:border-emerald-300/[0.22]"
                  }`}
                >
                  <input
                    type="radio"
                    name="identify_type"
                    value={opt.value}
                    checked={selected}
                    onChange={() => onChange({ identify_type: opt.value })}
                    className="h-4 w-4 text-indigo-600 dark:text-emerald-500 border-slate-300 focus:ring-indigo-500 dark:focus:ring-emerald-400"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-white/90 dark:bg-[#09201a] border border-slate-200/80 dark:border-emerald-300/20 font-mono text-[10.5px] font-bold text-indigo-700 dark:text-emerald-300">
                        {opt.code}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50">
                        {opt.label}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/55 mt-0.5">
                      {opt.hint}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 4: Switch Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <SectionTitle
          title="Item Controls & Status"
          subtitle="Toggle Switches"
        />

        <ToggleSwitch
          label="Expirable"
          description="Track expiration dates"
          checked={form.is_expireable === 1}
          onChange={(checked) => onChange({ is_expireable: checked ? 1 : 0 })}
        />

        <ToggleSwitch
          label="Batch Required"
          description="Require batch / lot number"
          checked={form.is_batch_required === 1}
          onChange={(checked) => onChange({ is_batch_required: checked ? 1 : 0 })}
        />

        <ToggleSwitch
          label="Replaceable"
          description="Allow item replacement"
          checked={form.is_replaceable === 1}
          onChange={(checked) => onChange({ is_replaceable: checked ? 1 : 0 })}
        />

        <ToggleSwitch
          label="Is Item"
          description="Transactable inventory item"
          checked={form.is_item === 1}
          onChange={(checked) => onChange({ is_item: checked ? 1 : 0 })}
        />

        <ToggleSwitch
          label="Active"
          description="Available for transactions"
          checked={form.is_active === 1}
          onChange={(checked) => onChange({ is_active: checked ? 1 : 0 })}
        />
      </div>
    </div>
  );
}

export function UomFormFields({
  form,
  onChange,
}: {
  form: UomFormState;
  onChange: (patch: Partial<UomFormState>) => void;
}) {
  return (
    <div className="space-y-5">
      {/* Section 1: UoM Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
            UoM Identity
          </h3>
          <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
            MM_UOMINFO · Primary Key & Details
          </span>
        </div>

        <div>
          <label className={LABEL_CLASS}>UoM No (Primary Key)</label>
          <div className="relative">
            <KeyRound className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.uom_no !== null ? `#${form.uom_no}` : "Auto Increment"}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono font-semibold`}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>Created At (Current Date Time)</label>
          <div className="relative">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.created_at}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>UoM Code *</label>
          <input
            type="text"
            required
            maxLength={10}
            placeholder="e.g. PCS, BOX, KG"
            value={form.uom_code}
            onChange={(e) => onChange({ uom_code: e.target.value })}
            className={`${INPUT_CLASS} font-mono uppercase`}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>UoM Name *</label>
          <input
            type="text"
            required
            maxLength={100}
            placeholder="e.g. Piece, Carton Box, Kilogram"
            value={form.uom_name}
            onChange={(e) => onChange({ uom_name: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label className={LABEL_CLASS}>Description</label>
          <textarea
            rows={2}
            maxLength={500}
            placeholder="Usage notes or handling instructions for this unit of measure..."
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Section 2: Controls & Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
            UoM Controls & Status
          </h3>
          <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
            Toggle Switches
          </span>
        </div>

        <ToggleSwitch
          label="Allow Fraction (Is Fraction)"
          description={
            form.is_fraction === "Y"
              ? "Yes (Y) — Decimal quantities allowed"
              : "No (N) — Whole quantities only"
          }
          checked={form.is_fraction === "Y"}
          onChange={(checked) => onChange({ is_fraction: checked ? "Y" : "N" })}
        />

        <ToggleSwitch
          label="Active"
          description="Available in Item Info & transactions"
          checked={form.is_active === 1}
          onChange={(checked) => onChange({ is_active: checked ? 1 : 0 })}
        />
      </div>
    </div>
  );
}

export function GroupFormFields({
  form,
  onChange,
}: {
  form: GroupFormState;
  onChange: (patch: Partial<GroupFormState>) => void;
}) {
  return (
    <div className="space-y-5">
      {/* Section 1: Item Group Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
            Item Group Identity
          </h3>
          <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
            MM_ITEMGROUP · Primary Key & Details
          </span>
        </div>

        <div>
          <label className={LABEL_CLASS}>Group No (Primary Key)</label>
          <div className="relative">
            <KeyRound className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.group_no !== null ? `#${form.group_no}` : "Auto Increment"}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono font-semibold`}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>Created At (Current Date Time)</label>
          <div className="relative">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.created_at}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className={LABEL_CLASS}>Group Name *</label>
          <input
            type="text"
            required
            maxLength={100}
            placeholder="e.g. Surgical Consumables, Laboratory Supplies"
            value={form.group_name}
            onChange={(e) => onChange({ group_name: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label className={LABEL_CLASS}>Description</label>
          <textarea
            rows={3}
            maxLength={500}
            placeholder="Describe items categorized under this group..."
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Section 2: Status */}
      <div className="grid grid-cols-1 gap-3">
        <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
            Group Status
          </h3>
          <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
            Toggle Switch
          </span>
        </div>

        <ToggleSwitch
          label="Active"
          description="Available in Item Info & inventory classification"
          checked={form.is_active === 1}
          onChange={(checked) => onChange({ is_active: checked ? 1 : 0 })}
        />
      </div>
    </div>
  );
}

export function ItemTypeFormFields({
  form,
  onChange,
}: {
  form: ItemTypeFormState;
  onChange: (patch: Partial<ItemTypeFormState>) => void;
}) {
  return (
    <div className="space-y-5">
      {/* Section 1: Item Type Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
            Item Type Identity
          </h3>
          <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
            MM_ITEMTYPE · Primary Key & Details
          </span>
        </div>

        <div>
          <label className={LABEL_CLASS}>Type No (Primary Key)</label>
          <div className="relative">
            <KeyRound className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.type_no !== null ? `#${form.type_no}` : "Auto Increment"}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono font-semibold`}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>Created At (Current Date Time)</label>
          <div className="relative">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.created_at}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className={LABEL_CLASS}>Type Name *</label>
          <input
            type="text"
            required
            maxLength={100}
            placeholder="e.g. Raw Material, Consumable, Finished Goods"
            value={form.type_name}
            onChange={(e) => onChange({ type_name: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label className={LABEL_CLASS}>Description</label>
          <textarea
            rows={3}
            maxLength={1000}
            placeholder="Define inventory or accounting classification details for this item type..."
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Section 2: Status */}
      <div className="grid grid-cols-1 gap-3">
        <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
            Item Type Status
          </h3>
          <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
            Toggle Switch
          </span>
        </div>

        <ToggleSwitch
          label="Active"
          description="Available in Item Info & inventory transactions"
          checked={form.is_active === 1}
          onChange={(checked) => onChange({ is_active: checked ? 1 : 0 })}
        />
      </div>
    </div>
  );
}

export function ReturnTypeFormFields({
  form,
  onChange,
}: {
  form: ReturnTypeFormState;
  onChange: (patch: Partial<ReturnTypeFormState>) => void;
}) {
  return (
    <div className="space-y-5">
      {/* Section 1: Return Type Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
            Return Type Identity
          </h3>
          <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
            MM_RETURNTYPE · Primary Key & Details
          </span>
        </div>

        <div>
          <label className={LABEL_CLASS}>Return Type No (Primary Key)</label>
          <div className="relative">
            <KeyRound className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.rettype_no !== null ? `#${form.rettype_no}` : "Auto Increment"}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono font-semibold`}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>Created At (Current Date Time)</label>
          <div className="relative">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              disabled
              value={form.created_at}
              className={`${READONLY_INPUT_CLASS} pl-8 font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label className="text-[11px] font-semibold text-slate-700 dark:text-emerald-100/80">
              Return Type Name *
            </label>
            <span className="text-[10px] font-mono text-slate-400 dark:text-emerald-200/50 tabular-nums">
              {form.rettype_name.length}/20
            </span>
          </div>
          <input
            type="text"
            required
            maxLength={20}
            placeholder="e.g. Damaged, Expired"
            value={form.rettype_name}
            onChange={(e) => onChange({ rettype_name: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label className={LABEL_CLASS}>Description</label>
          <textarea
            rows={3}
            maxLength={500}
            placeholder="When should store operators select this return type?"
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Section 2: Status */}
      <div className="grid grid-cols-1 gap-3">
        <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
            Return Type Status
          </h3>
          <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
            Toggle Switch
          </span>
        </div>

        <ToggleSwitch
          label="Active"
          description="Available in supplier & internal return forms"
          checked={form.is_active === 1}
          onChange={(checked) => onChange({ is_active: checked ? 1 : 0 })}
        />
      </div>
    </div>
  );
}
