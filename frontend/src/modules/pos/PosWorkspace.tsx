"use client";

import React, { useEffect, useRef, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { usePosTerminal } from "./hooks/usePosTerminal";
import { PosTopStrip } from "./components/PosTopStrip";
import { ProductCatalogPane } from "./components/ProductCatalogPane";
import { CartCheckoutPane } from "./components/CartCheckoutPane";
import { PaymentModal } from "./components/PaymentModal";
import { ReceiptModal } from "./components/ReceiptModal";
import {
  HeldOrdersModal,
  OrderHistoryModal,
  VariantPickerModal,
} from "./components/PosDrawers";
import { CustomerFormModal } from "./components/forms/CustomerFormModal";
import { ItemEntryFormModal } from "./components/forms/ItemEntryFormModal";
import { HoldTicketFormModal } from "./components/forms/HoldTicketFormModal";
import { FulfillmentFormModal } from "./components/forms/FulfillmentFormModal";
import { RefundFormModal } from "./components/forms/RefundFormModal";
import { ShiftReconcileModal } from "./components/forms/ShiftReconcileModal";
import type { PosProduct, PosReceipt } from "./types";
import { formatMoney } from "./utils";

export default function PosWorkspace() {
  const pos = usePosTerminal();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [isFocusMode, setIsFocusMode] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [variantProduct, setVariantProduct] = useState<PosProduct | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<PosReceipt | null>(null);
  const [refundTarget, setRefundTarget] = useState<PosReceipt | null>(null);
  const [holdFormOpen, setHoldFormOpen] = useState(false);
  const [heldOpen, setHeldOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [fulfillmentOpen, setFulfillmentOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shiftOpen, setShiftOpen] = useState(false);
  const [itemEntryOpen, setItemEntryOpen] = useState(false);

  // Cashier productivity keyboard shortcuts (F2, F4, F8, F9, F10)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (e.key === "F4") {
        if (pos.cart.length > 0) {
          e.preventDefault();
          setHoldFormOpen(true);
        }
        return;
      }
      if (e.key === "F8") {
        e.preventDefault();
        setHeldOpen(true);
        return;
      }
      if (e.key === "F9" || ((e.ctrlKey || e.metaKey) && e.key === "Enter")) {
        if (pos.cart.length > 0 && pos.shift.status === "OPEN") {
          e.preventDefault();
          setPaymentOpen(true);
        }
        return;
      }
      if (e.key === "F10") {
        e.preventDefault();
        setShiftOpen(true);
        return;
      }
      if (e.key === "Escape") {
        setVariantProduct(null);
        setPaymentOpen(false);
        setActiveReceipt(null);
        setRefundTarget(null);
        setHoldFormOpen(false);
        setHeldOpen(false);
        setCustomerOpen(false);
        setFulfillmentOpen(false);
        setHistoryOpen(false);
        setShiftOpen(false);
        setItemEntryOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pos.cart.length, pos.shift.status]);

  const handleSelectProduct = (product: PosProduct) => {
    if (product.variants && product.variants.length > 0) {
      setVariantProduct(product);
      return;
    }
    pos.addToCart(product);
  };

  return (
    <div
      className={
        isFocusMode
          ? "fixed inset-0 z-40 bg-[#f4f7fc] dark:bg-[#040d0a] workspace-ambient p-2.5 sm:p-3.5 flex flex-col gap-2.5 overflow-hidden"
          : "flex-1 flex flex-col gap-2.5 w-full lg:h-[calc(100vh-88px)] min-h-[640px]"
      }
    >
      {/* Top POS Command Strip */}
      <PosTopStrip
        pos={pos}
        isFocusMode={isFocusMode}
        onToggleFocusMode={() => setIsFocusMode((p) => !p)}
        onOpenHeld={() => setHeldOpen(true)}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenShift={() => setShiftOpen(true)}
        onOpenCustomItem={() => setItemEntryOpen(true)}
      />

      {/* Main Split-Pane POS Stage */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3">
        {/* Left 7/8 cols: Barcode Search + Category Tabs + Product Grid */}
        <div className="lg:col-span-7 xl:col-span-8 min-h-0 flex flex-col">
          <ProductCatalogPane
            pos={pos}
            searchInputRef={searchInputRef}
            onSelectProduct={handleSelectProduct}
          />
        </div>

        {/* Right 5/4 cols: Live Ticket, Customer CRM, Discounts & Checkout */}
        <div className="hidden lg:flex lg:col-span-5 xl:col-span-4 min-h-0 flex-col">
          <CartCheckoutPane
            pos={pos}
            onOpenCustomerModal={() => setCustomerOpen(true)}
            onOpenFulfillmentModal={() => setFulfillmentOpen(true)}
            onOpenHoldModal={() => setHoldFormOpen(true)}
            onOpenPaymentModal={() => setPaymentOpen(true)}
          />
        </div>
      </div>

      {/* Mobile Floating Cart Bar */}
      <div className="lg:hidden sticky bottom-2 z-30">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="w-full h-12 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white px-4 flex items-center justify-between shadow-luminous dark:shadow-luminous-emerald"
        >
          <span className="inline-flex items-center gap-2 text-xs font-bold">
            <ShoppingBag className="h-4 w-4" />
            View Ticket ({pos.totals.itemCount} items)
          </span>
          <span className="text-sm font-extrabold tabular-nums">
            {formatMoney(pos.totals.grandTotal)}
          </span>
        </button>
      </div>

      {/* Mobile Full Cart Sheet */}
      {mobileCartOpen && (
        <div
          onClick={() => setMobileCartOpen(false)}
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[86vh] rounded-t-3xl overflow-hidden flex flex-col bg-[#f4f7fc] dark:bg-[#040d0a] p-2.5"
          >
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-xs font-bold text-slate-600 dark:text-emerald-200">
                Active Counter Ticket
              </span>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="text-xs font-semibold text-indigo-600 dark:text-emerald-300"
              >
                Close
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <CartCheckoutPane
                pos={pos}
                onOpenCustomerModal={() => setCustomerOpen(true)}
                onOpenFulfillmentModal={() => setFulfillmentOpen(true)}
                onOpenHoldModal={() => {
                  setMobileCartOpen(false);
                  setHoldFormOpen(true);
                }}
                onOpenPaymentModal={() => {
                  setMobileCartOpen(false);
                  setPaymentOpen(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Advanced POS Form Modals */}
      <VariantPickerModal
        product={variantProduct}
        onClose={() => setVariantProduct(null)}
        onConfirm={(prod, variant, qty) => pos.addToCart(prod, variant, qty)}
      />

      <PaymentModal
        open={paymentOpen}
        baseTotal={pos.totals.grandTotal}
        customer={pos.selectedCustomer}
        onClose={() => setPaymentOpen(false)}
        onComplete={(payload) => {
          const receipt = pos.completeSale(payload);
          setPaymentOpen(false);
          if (payload.receiptDelivery !== "none") {
            setActiveReceipt(receipt);
          }
          return receipt;
        }}
      />

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />

      <HoldTicketFormModal
        open={holdFormOpen}
        pos={pos}
        onClose={() => setHoldFormOpen(false)}
      />

      <HeldOrdersModal open={heldOpen} pos={pos} onClose={() => setHeldOpen(false)} />

      <CustomerFormModal open={customerOpen} pos={pos} onClose={() => setCustomerOpen(false)} />

      <FulfillmentFormModal
        open={fulfillmentOpen}
        channel={pos.channel}
        initialValue={pos.fulfillment}
        onClose={() => setFulfillmentOpen(false)}
        onSave={pos.setFulfillment}
      />

      <OrderHistoryModal
        open={historyOpen}
        pos={pos}
        onClose={() => setHistoryOpen(false)}
        onInspectReceipt={(receipt) => setActiveReceipt(receipt)}
        onRequestRefund={(receipt) => setRefundTarget(receipt)}
      />

      <RefundFormModal
        receipt={refundTarget}
        onClose={() => setRefundTarget(null)}
        onConfirm={pos.processRefund}
      />

      <ShiftReconcileModal open={shiftOpen} pos={pos} onClose={() => setShiftOpen(false)} />

      <ItemEntryFormModal
        open={itemEntryOpen}
        onClose={() => setItemEntryOpen(false)}
        onAddCustomLine={pos.addCustomItem}
        onAddCatalogProduct={pos.addCatalogProduct}
      />
    </div>
  );
}
