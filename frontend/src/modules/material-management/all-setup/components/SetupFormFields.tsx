"use client";

import React from "react";
import { CHECKBOX_CLASS, CHECKBOX_LABEL_CLASS, INPUT_CLASS, LABEL_CLASS } from "../constants";
import type {
  AllSetupTabKey,
  GroupFormState,
  ItemFormState,
  ItemGroupRecord,
  ItemTypeFormState,
  ItemTypeRecord,
  ReturnCategory,
  ReturnTypeFormState,
  UomFormState,
  UomRecord,
} from "../types";

export function ItemFormFields({
  form,
  onChange,
  activeUoms,
  activeGroups,
  activeItemTypes,
  onJumpToTab,
}: {
  form: ItemFormState;
  onChange: (patch: Partial<ItemFormState>) => void;
  activeUoms: UomRecord[];
  activeGroups: ItemGroupRecord[];
  activeItemTypes: ItemTypeRecord[];
  onJumpToTab: (tab: AllSetupTabKey) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className={LABEL_CLASS}>Item Code *</label>
        <input
          type="text"
          required
          maxLength={40}
          placeholder="e.g. ITM-0001"
          value={form.item_code}
          onChange={(e) => onChange({ item_code: e.target.value })}
          className={`${INPUT_CLASS} font-mono uppercase`}
        />
      </div>
      <div>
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
      <div>
        <label className={LABEL_CLASS}>Short / Generic Name</label>
        <input
          type="text"
          maxLength={100}
          placeholder="Optional short label"
          value={form.short_name}
          onChange={(e) => onChange({ short_name: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label className={LABEL_CLASS}>UoM (Unit of Measure)</label>
        <select
          value={form.uom_no}
          onChange={(e) => onChange({ uom_no: e.target.value })}
          className={INPUT_CLASS}
        >
          <option value="">-- Select UoM --</option>
          {activeUoms.map((u) => (
            <option key={u.uom_no} value={u.uom_no}>
              {u.uom_code} — {u.uom_name}
            </option>
          ))}
        </select>
        {activeUoms.length === 0 && (
          <button
            type="button"
            onClick={() => onJumpToTab("uom-setup")}
            className="mt-1 text-[10.5px] font-medium text-indigo-600 dark:text-emerald-300 hover:underline"
          >
            No UoMs yet — configure in UoM Setup tab →
          </button>
        )}
      </div>
      <div>
        <label className={LABEL_CLASS}>Item Group</label>
        <select
          value={form.group_no}
          onChange={(e) => onChange({ group_no: e.target.value })}
          className={INPUT_CLASS}
        >
          <option value="">-- Select Group --</option>
          {activeGroups.map((g) => (
            <option key={g.group_no} value={g.group_no}>
              {g.group_code} — {g.group_name}
            </option>
          ))}
        </select>
        {activeGroups.length === 0 && (
          <button
            type="button"
            onClick={() => onJumpToTab("group-setup")}
            className="mt-1 text-[10.5px] font-medium text-indigo-600 dark:text-emerald-300 hover:underline"
          >
            No Groups yet — configure in Group Setup tab →
          </button>
        )}
      </div>
      <div>
        <label className={LABEL_CLASS}>Item Type</label>
        <select
          value={form.item_type_no}
          onChange={(e) => onChange({ item_type_no: e.target.value })}
          className={INPUT_CLASS}
        >
          <option value="">-- Select Item Type --</option>
          {activeItemTypes.map((t) => (
            <option key={t.item_type_no} value={t.item_type_no}>
              {t.type_code} — {t.type_name}
            </option>
          ))}
        </select>
        {activeItemTypes.length === 0 && (
          <button
            type="button"
            onClick={() => onJumpToTab("item-type-setup")}
            className="mt-1 text-[10.5px] font-medium text-indigo-600 dark:text-emerald-300 hover:underline"
          >
            No Item Types yet — configure in Item Type Setup tab →
          </button>
        )}
      </div>
      <div>
        <label className={LABEL_CLASS}>Brand Name</label>
        <input
          type="text"
          maxLength={120}
          placeholder="Optional brand"
          value={form.brand_name}
          onChange={(e) => onChange({ brand_name: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label className={LABEL_CLASS}>Manufacturer</label>
        <input
          type="text"
          maxLength={150}
          placeholder="Optional manufacturer"
          value={form.manufacturer}
          onChange={(e) => onChange({ manufacturer: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={LABEL_CLASS}>Purchase Price</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.purchase_price}
            onChange={(e) => onChange({ purchase_price: e.target.value })}
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Sales Price</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.sales_price}
            onChange={(e) => onChange({ sales_price: e.target.value })}
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Reorder Level</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.reorder_level}
            onChange={(e) => onChange({ reorder_level: e.target.value })}
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>
      </div>
      <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.is_expirable === 1}
            onChange={(e) => onChange({ is_expirable: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Expirable Item
        </label>
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.is_batch_tracked === 1}
            onChange={(e) => onChange({ is_batch_tracked: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Batch / Lot Tracked
        </label>
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.is_active === 1}
            onChange={(e) => onChange({ is_active: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Active
        </label>
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL_CLASS}>Description / Specification</label>
        <textarea
          rows={2}
          placeholder="Additional item details or handling notes..."
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          className={INPUT_CLASS}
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
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className={LABEL_CLASS}>UoM Code *</label>
        <input
          type="text"
          required
          maxLength={30}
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
          maxLength={120}
          placeholder="e.g. Piece, Carton Box, Kilogram"
          value={form.uom_name}
          onChange={(e) => onChange({ uom_name: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label className={LABEL_CLASS}>Short Name / Symbol</label>
        <input
          type="text"
          maxLength={40}
          placeholder="e.g. Pcs, Box, Kg"
          value={form.short_name}
          onChange={(e) => onChange({ short_name: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label className={LABEL_CLASS}>Decimal Precision (0–6)</label>
        <input
          type="number"
          min={0}
          max={6}
          value={form.precision_scale}
          onChange={(e) => onChange({ precision_scale: e.target.value })}
          className={`${INPUT_CLASS} tabular-nums`}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL_CLASS}>Description</label>
        <textarea
          rows={2}
          placeholder="Usage notes for this unit of measure..."
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.is_active === 1}
            onChange={(e) => onChange({ is_active: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Active
        </label>
      </div>
    </div>
  );
}

export function GroupFormFields({
  form,
  onChange,
  parentGroupOptions,
}: {
  form: GroupFormState;
  onChange: (patch: Partial<GroupFormState>) => void;
  parentGroupOptions: ItemGroupRecord[];
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className={LABEL_CLASS}>Group Code *</label>
        <input
          type="text"
          required
          maxLength={30}
          placeholder="e.g. GRP-001"
          value={form.group_code}
          onChange={(e) => onChange({ group_code: e.target.value })}
          className={`${INPUT_CLASS} font-mono uppercase`}
        />
      </div>
      <div>
        <label className={LABEL_CLASS}>Group Name *</label>
        <input
          type="text"
          required
          maxLength={150}
          placeholder="e.g. Surgical Consumables"
          value={form.group_name}
          onChange={(e) => onChange({ group_name: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL_CLASS}>Parent Group (Optional)</label>
        <select
          value={form.parent_group_no}
          onChange={(e) => onChange({ parent_group_no: e.target.value })}
          className={INPUT_CLASS}
        >
          <option value="">-- Top-Level Group (No Parent) --</option>
          {parentGroupOptions.map((g) => (
            <option key={g.group_no} value={g.group_no}>
              {g.group_code} — {g.group_name}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL_CLASS}>Description</label>
        <textarea
          rows={2}
          placeholder="Describe items categorized under this group..."
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.is_active === 1}
            onChange={(e) => onChange({ is_active: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Active
        </label>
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
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className={LABEL_CLASS}>Type Code *</label>
        <input
          type="text"
          required
          maxLength={30}
          placeholder="e.g. RAW, FIN, CON"
          value={form.type_code}
          onChange={(e) => onChange({ type_code: e.target.value })}
          className={`${INPUT_CLASS} font-mono uppercase`}
        />
      </div>
      <div>
        <label className={LABEL_CLASS}>Item Type Name *</label>
        <input
          type="text"
          required
          maxLength={150}
          placeholder="e.g. Raw Material, Consumable"
          value={form.type_name}
          onChange={(e) => onChange({ type_name: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div className="sm:col-span-2 flex flex-wrap items-center gap-6">
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.is_stockable === 1}
            onChange={(e) => onChange({ is_stockable: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Stockable (Track in inventory ledger)
        </label>
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.is_active === 1}
            onChange={(e) => onChange({ is_active: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Active
        </label>
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL_CLASS}>Description</label>
        <textarea
          rows={2}
          placeholder="Define accounting or inventory behavior for this item type..."
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          className={INPUT_CLASS}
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
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className={LABEL_CLASS}>Return Code *</label>
        <input
          type="text"
          required
          maxLength={30}
          placeholder="e.g. DMG, EXP, QAR"
          value={form.return_code}
          onChange={(e) => onChange({ return_code: e.target.value })}
          className={`${INPUT_CLASS} font-mono uppercase`}
        />
      </div>
      <div>
        <label className={LABEL_CLASS}>Return Type Name *</label>
        <input
          type="text"
          required
          maxLength={150}
          placeholder="e.g. Damaged on Arrival, Expired Stock"
          value={form.return_name}
          onChange={(e) => onChange({ return_name: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label className={LABEL_CLASS}>Return Category</label>
        <select
          value={form.return_category}
          onChange={(e) => onChange({ return_category: e.target.value as ReturnCategory })}
          className={INPUT_CLASS}
        >
          <option value="Both">Both (External & Internal)</option>
          <option value="External">External (Supplier Return)</option>
          <option value="Internal">Internal (Store / Dept Return)</option>
        </select>
      </div>
      <div className="flex flex-col justify-end gap-2 pb-1">
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.affects_stock === 1}
            onChange={(e) => onChange({ affects_stock: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Adjusts Store Stock Balance
        </label>
        <label className={CHECKBOX_LABEL_CLASS}>
          <input
            type="checkbox"
            checked={form.is_active === 1}
            onChange={(e) => onChange({ is_active: e.target.checked ? 1 : 0 })}
            className={CHECKBOX_CLASS}
          />
          Active
        </label>
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL_CLASS}>Description</label>
        <textarea
          rows={2}
          placeholder="When should store operators select this return type?"
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
}
