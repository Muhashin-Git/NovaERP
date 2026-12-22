"use client";

import React, { useEffect, useState } from "react";
import { PauseCircle, Tag } from "lucide-react";
import type { PosTerminalState } from "../../hooks/usePosTerminal";
import { formatMoney } from "../../utils";
import { ModalShell } from "./ModalShell";

const HOLD_TAGS = [
  "Waiting for Card",
  "Browsing More",
  "Phone Reservation",
  "Manager Approval",
  "VIP Hold",
];

export function HoldTicketFormModal({
  open,
  pos,
  onClose,
}: {
  open: boolean;
  pos: PosTerminalState;
  onClose: () => void;
}) {
  const [reference, setReference] = useState("");
  const [selectedTag, setSelectedTag] = useState("Browsing More");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setReference(`HOLD-${String(101 + pos.heldOrders.length)}`);
      setSelectedTag("Browsing More");
      setNote(pos.orderNote || pos.selectedCustomer?.name || "");
    }
  }, [open, pos.heldOrders.length, pos.orderNote, pos.selectedCustomer?.name]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    pos.holdCurrentCart({
      reference,
      tag: selectedTag,
      note: note.trim() || selectedTag,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Park / Hold Current Ticket"
      subtitle="Save this order with a recognizable counter tag and immediately serve the next customer"
      icon={<PauseCircle className="h-4 w-4" />}
      badge={`${pos.totals.itemCount} items`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Ticket Snapshot */}
        <div className="rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-400/25 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="text-xs text-amber-900 dark:text-amber-200">
            <div className="font-bold">
              {pos.selectedCustomer ? pos.selectedCustomer.name : "Walk-In Customer"}
            </div>
            <div className="text-[11px] opacity-80">
              {pos.totals.uniqueLines} line(s) · {pos.channel.toUpperCase()}
            </div>
          </div>
          <div className="text-lg font-extrabold tabular-nums text-amber-950 dark:text-amber-100">
            {formatMoney(pos.totals.grandTotal)}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
            Ticket Reference / Counter Tag
          </label>
          <input
            required
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase())}
            className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 font-mono text-xs font-bold text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1.5">
            Quick Hold Reason
          </label>
          <div className="flex flex-wrap gap-1.5">
            {HOLD_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                  selectedTag === tag
                    ? "border-amber-400 bg-amber-500 text-white"
                    : "border-slate-200/85 dark:border-emerald-300/[0.12] text-slate-600 dark:text-emerald-200/70 hover:border-amber-300"
                }`}
              >
                <Tag className="h-3 w-3" />
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
            Cashier Note (Optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Customer grabbing charger from Aisle 3..."
            className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
          />
        </div>

        <button
          type="submit"
          className="w-full h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition flex items-center justify-center gap-1.5"
        >
          <PauseCircle className="h-4 w-4" />
          Park Ticket &amp; Clear Register
        </button>
      </form>
    </ModalShell>
  );
}
