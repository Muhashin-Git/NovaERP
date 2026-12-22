"use client";

import React, { useEffect, useState } from "react";
import { Check, Clock, MapPin, Phone, ShoppingBag, Truck, User } from "lucide-react";
import type { OrderChannel, PosFulfillmentInfo } from "../../types";
import { formatMoney } from "../../utils";
import { ModalShell } from "./ModalShell";

const TIME_SLOTS = [
  "ASAP (30–45 mins)",
  "Today · 2:00 PM – 4:00 PM",
  "Today · 6:00 PM – 8:00 PM",
  "Tomorrow · Morning",
];

const DELIVERY_FEE_PRESETS = [0, 5, 8, 15];

export function FulfillmentFormModal({
  open,
  channel,
  initialValue,
  onClose,
  onSave,
}: {
  open: boolean;
  channel: OrderChannel;
  initialValue: PosFulfillmentInfo;
  onClose: () => void;
  onSave: (info: PosFulfillmentInfo) => void;
}) {
  const [draft, setDraft] = useState<PosFulfillmentInfo>(initialValue);

  useEffect(() => {
    if (open) {
      setDraft(initialValue);
    }
  }, [open, initialValue]);

  const isDelivery = channel === "delivery";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      deliveryFee: isDelivery ? Math.max(0, Number(draft.deliveryFee) || 0) : 0,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={isDelivery ? "Delivery Dispatch Details" : "Counter Pickup Details"}
      subtitle={
        isDelivery
          ? "Configure recipient, drop-off address, courier time window & delivery fee"
          : "Record pickup contact, expected arrival window & packaging instructions"
      }
      icon={isDelivery ? <Truck className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
      badge={isDelivery ? "Courier Dispatch" : "Click & Collect"}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
              Recipient Name
            </label>
            <div className="relative">
              <User className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={draft.recipientName}
                onChange={(e) => setDraft((d) => ({ ...d, recipientName: e.target.value }))}
                placeholder="Customer or Receiver"
                className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] pl-8 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
              Contact Phone
            </label>
            <div className="relative">
              <Phone className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                placeholder="+880 17XX-XXXXXX"
                className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] pl-8 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          {isDelivery && (
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                Delivery Address
              </label>
              <div className="relative">
                <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={draft.address}
                  onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
                  placeholder="House, Road, Floor, Landmark..."
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] pl-8 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1.5">
              Scheduled Window
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, scheduledTime: slot }))}
                  className={`h-8 rounded-lg border px-2.5 text-[11px] font-semibold flex items-center gap-1.5 truncate transition ${
                    draft.scheduledTime === slot
                      ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-200"
                      : "border-slate-200/85 dark:border-emerald-300/[0.12] text-slate-600 dark:text-emerald-200/70"
                  }`}
                >
                  <Clock className="h-3 w-3 shrink-0" />
                  <span className="truncate">{slot}</span>
                </button>
              ))}
            </div>
          </div>

          {isDelivery && (
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75">
                  Delivery Fee (Added to Ticket Total)
                </label>
                <span className="text-xs font-bold tabular-nums text-indigo-600 dark:text-emerald-300">
                  {draft.deliveryFee === 0 ? "Free" : formatMoney(draft.deliveryFee)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {DELIVERY_FEE_PRESETS.map((fee) => (
                  <button
                    key={fee}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, deliveryFee: fee }))}
                    className={`flex-1 h-8 rounded-lg border text-xs font-bold tabular-nums transition ${
                      draft.deliveryFee === fee
                        ? "border-indigo-500 dark:border-emerald-400 bg-indigo-600 dark:bg-emerald-500 text-white"
                        : "border-slate-200/85 dark:border-emerald-300/[0.12] text-slate-600 dark:text-emerald-200/70"
                    }`}
                  >
                    {fee === 0 ? "Free" : formatMoney(fee)}
                  </button>
                ))}
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={draft.deliveryFee}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      deliveryFee: Math.max(0, parseFloat(e.target.value) || 0),
                    }))
                  }
                  className="w-20 h-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-2 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
              Handling / Rider Instructions
            </label>
            <input
              type="text"
              value={draft.instructions}
              onChange={(e) => setDraft((d) => ({ ...d, instructions: e.target.value }))}
              placeholder="e.g. Call on arrival, handle electronics with care..."
              className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold shadow-luminous dark:shadow-luminous-emerald flex items-center justify-center gap-1.5 hover:opacity-95 transition"
        >
          <Check className="h-4 w-4" />
          Save {isDelivery ? "Delivery" : "Pickup"} Details
        </button>
      </form>
    </ModalShell>
  );
}
