"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest, getStoredUser } from "@/lib/api";
import {
  enqueueOfflinePosReceipt,
  flushPosSyncQueue,
  getPendingPosReceipts,
  type QueuedPosReceiptPayload,
  type QueuedPosShiftPayload,
} from "@/lib/pwa";
import { useToast } from "@/providers/ToastProvider";
import type { UserProfile } from "@/types";
import type { ItemInfoRecord } from "@/modules/material-management/all-setup/types";
import type { StoreRecord } from "@/modules/material-management/store-setup/types";
import {
  DEFAULT_BRANCHES,
  INITIAL_CUSTOMERS,
  INITIAL_PRODUCTS,
  POS_PROMO_CODES,
  SEED_RECEIPTS,
} from "./catalog";
import type {
  CashDrawerEvent,
  DiscountMode,
  OrderChannel,
  PosBranch,
  PosCartItem,
  PosCategoryId,
  PosCustomer,
  PosFulfillmentInfo,
  PosHeldOrder,
  PosIconKey,
  PosProduct,
  PosReceipt,
  PosRefundEntry,
  PosShiftState,
  PosTenderEntry,
  PosVariant,
  ProductViewMode,
  ReceiptDeliveryMode,
  RefundRail,
} from "./types";
import { computeCartTotals, generateReceiptNumber, getLineNet, round2, uid } from "./utils";

const STORAGE_KEYS = {
  held: "novaerp_pos_held_v1",
  receipts: "novaerp_pos_receipts_v1",
  customers: "novaerp_pos_customers_v1",
  shift: "novaerp_pos_shift_v1",
  favorites: "novaerp_pos_favorites_v1",
  customProducts: "novaerp_pos_custom_products_v1",
};

const EMPTY_FULFILLMENT: PosFulfillmentInfo = {
  recipientName: "",
  phone: "",
  address: "",
  scheduledTime: "ASAP (30–45 mins)",
  deliveryFee: 0,
  instructions: "",
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function createInitialShift(branch: PosBranch, cashierName: string, openingFloat = 500): PosShiftState {
  const openedAt = new Date().toISOString();
  return {
    shiftId: `SHF-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(
      Math.floor(1 + Math.random() * 98)
    ).padStart(2, "0")}`,
    terminalId: branch.code,
    branchName: branch.name,
    openedAt,
    openingFloat: round2(openingFloat),
    status: "OPEN",
    events: [
      {
        id: uid("evt-open"),
        type: "OPENING",
        amount: round2(openingFloat),
        note: "Opening register float verified",
        createdAt: openedAt,
        by: cashierName,
      },
    ],
  };
}

export function usePosTerminal() {
  const { toast } = useToast();

  // Cashier & Branch
  const [cashierName, setCashierName] = useState("Administrator");
  const [branches, setBranches] = useState<PosBranch[]>(DEFAULT_BRANCHES);
  const [activeBranchId, setActiveBranchId] = useState<string>(DEFAULT_BRANCHES[0].id);

  // Catalog & Filters
  const [products, setProducts] = useState<PosProduct[]>(INITIAL_PRODUCTS);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    INITIAL_PRODUCTS.filter((p) => p.favorite).map((p) => p.id)
  );
  const [activeCategory, setActiveCategory] = useState<PosCategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ProductViewMode>("grid");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "name">("featured");
  const [erpSyncing, setErpSyncing] = useState(false);
  const [erpItemCount, setErpItemCount] = useState(0);
  const [lastScannedId, setLastScannedId] = useState<string | null>(null);

  // Offline-First PWA & IndexedDB Sync Queue state
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [cloudSyncing, setCloudSyncing] = useState<boolean>(false);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);

  // Cart & Order Controls
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [channel, setChannelState] = useState<OrderChannel>("walk-in");
  const [fulfillment, setFulfillment] = useState<PosFulfillmentInfo>(EMPTY_FULFILLMENT);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [orderDiscountMode, setOrderDiscountMode] = useState<DiscountMode>("percent");
  const [orderDiscountValue, setOrderDiscountValue] = useState<number>(0);
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [redeemPoints, setRedeemPoints] = useState<number>(0);
  const [taxExempt, setTaxExempt] = useState<boolean>(false);
  const [orderNote, setOrderNote] = useState<string>("");

  // Persisted Registers / History / CRM
  const [customers, setCustomers] = useState<PosCustomer[]>(INITIAL_CUSTOMERS);
  const [heldOrders, setHeldOrders] = useState<PosHeldOrder[]>([]);
  const [receipts, setReceipts] = useState<PosReceipt[]>(SEED_RECEIPTS);
  const [shift, setShift] = useState<PosShiftState>(() =>
    createInitialShift(DEFAULT_BRANCHES[0], "Administrator")
  );
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage + active user once on client
  useEffect(() => {
    const user = getStoredUser<UserProfile>();
    const name = user?.full_name || "Administrator";
    setCashierName(name);

    const savedHeld = readJson<PosHeldOrder[]>(STORAGE_KEYS.held, []);
    const savedReceipts = readJson<PosReceipt[]>(STORAGE_KEYS.receipts, SEED_RECEIPTS);
    const savedCustomers = readJson<PosCustomer[]>(STORAGE_KEYS.customers, INITIAL_CUSTOMERS);
    const savedShift = readJson<PosShiftState | null>(STORAGE_KEYS.shift, null);
    const savedFavorites = readJson<string[] | null>(STORAGE_KEYS.favorites, null);
    const savedCustomProducts = readJson<PosProduct[]>(STORAGE_KEYS.customProducts, []);

    setHeldOrders(savedHeld);
    setReceipts(savedReceipts);
    setCustomers(savedCustomers);
    if (savedCustomProducts.length > 0) {
      setProducts([...savedCustomProducts, ...INITIAL_PRODUCTS]);
    }
    if (savedShift) {
      setShift(savedShift);
    } else {
      setShift(createInitialShift(DEFAULT_BRANCHES[0], name));
    }
    if (savedFavorites) {
      setFavoriteIds(savedFavorites);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeJson(STORAGE_KEYS.held, heldOrders);
  }, [heldOrders, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeJson(STORAGE_KEYS.receipts, receipts);
  }, [receipts, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeJson(STORAGE_KEYS.customers, customers);
  }, [customers, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeJson(STORAGE_KEYS.shift, shift);
  }, [shift, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeJson(STORAGE_KEYS.favorites, favoriteIds);
  }, [favoriteIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const customOnly = products.filter((p) => p.source === "custom");
    writeJson(STORAGE_KEYS.customProducts, customOnly);
  }, [products, hydrated]);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeBranchId) ?? branches[0],
    [branches, activeBranchId]
  );

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const setChannel = useCallback(
    (next: OrderChannel) => {
      setChannelState(next);
      setFulfillment((prev) => ({
        ...prev,
        recipientName: prev.recipientName || selectedCustomer?.name || "",
        phone: prev.phone || selectedCustomer?.phone || "",
        address: prev.address || selectedCustomer?.address || "",
        deliveryFee: next === "delivery" ? (prev.deliveryFee > 0 ? prev.deliveryFee : 8) : 0,
      }));
    },
    [selectedCustomer]
  );

  // Read-only sync from existing ERP endpoints (zero DB objects created)
  const syncFromErpCatalog = useCallback(
    async (silent = false) => {
      setErpSyncing(true);
      try {
        const [erpItems, erpStores] = await Promise.all([
          apiRequest<ItemInfoRecord[]>("/material-management/items", {}, true, 8000).catch(() => []),
          apiRequest<StoreRecord[]>("/material-management/stores", {}, true, 8000).catch(() => []),
        ]);

        const mappedItems: PosProduct[] = (erpItems || [])
          .filter((item) => item.is_active === 1 && (item.item_name || item.ud_item_no))
          .slice(0, 40)
          .map((item, idx) => {
            const unitPrice = Number(item.mrp || item.price || 15 + (idx % 12) * 5);
            const mrpVal = item.mrp && item.price && item.mrp > item.price ? Number(item.mrp) : undefined;
            const cleanSku = item.ud_item_no || `MM-${item.item_no}`;
            return {
              id: `erp-item-${item.item_no}`,
              sku: cleanSku,
              barcode: `290000${String(item.item_no).padStart(7, "0")}`,
              name: item.item_name || cleanSku,
              subtitle: [item.group_name, item.type_name].filter(Boolean).join(" · ") || "ERP Material Master",
              category: "erp",
              price: round2(unitPrice),
              mrp: mrpVal ? round2(mrpVal) : undefined,
              taxRate: 7.5,
              stock: Math.max(12, Number(item.reorder_level || 24)),
              uom: item.uom_code || "PCS",
              accentFrom: "from-emerald-500",
              accentTo: "to-indigo-500",
              iconKey: "box",
              source: "erp",
            };
          });

        if (mappedItems.length > 0) {
          setProducts((prev) => {
            const nonErp = prev.filter((p) => p.source !== "erp");
            return [...nonErp, ...mappedItems];
          });
          setErpItemCount(mappedItems.length);
        }

        const mappedBranches: PosBranch[] = (erpStores || [])
          .filter((s) => s.is_active === 1 && s.dept_name)
          .slice(0, 8)
          .map((store) => ({
            id: `erp-store-${store.dept_no}`,
            code: store.ud_dept_no || `STR-${store.dept_no}`,
            name: store.dept_name,
            location: store.dept_location || "ERP Registered Store",
            source: "erp",
          }));

        if (mappedBranches.length > 0) {
          setBranches([...DEFAULT_BRANCHES, ...mappedBranches]);
        }

        if (!silent) {
          if (mappedItems.length > 0 || mappedBranches.length > 0) {
            toast({
              title: "Live ERP Master synced (Read-Only)",
              description: `Loaded ${mappedItems.length} item(s) and ${mappedBranches.length} store(s) from Material Management.`,
              variant: "success",
            });
          } else {
            toast({
              title: "Curated POS Catalog Active",
              description: "No extra active ERP master items found — ready with curated retail catalog.",
              variant: "info",
            });
          }
        }
      } finally {
        setErpSyncing(false);
      }
    },
    [toast]
  );

  // Filtered & sorted catalog
  const categoryCounts = useMemo(() => {
    const counts: Record<PosCategoryId, number> = {
      all: products.length,
      favorites: products.filter((p) => favoriteIds.includes(p.id)).length,
      electronics: 0,
      audio: 0,
      accessories: 0,
      lifestyle: 0,
      beverages: 0,
      erp: 0,
    };
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products, favoriteIds]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeCategory === "favorites" && !favoriteIds.includes(p.id)) return false;
      if (activeCategory !== "all" && activeCategory !== "favorites" && p.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    else {
      sorted.sort((a, b) => {
        const aFav = favoriteIds.includes(a.id) ? 1 : 0;
        const bFav = favoriteIds.includes(b.id) ? 1 : 0;
        if (bFav !== aFav) return bFav - aFav;
        return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
      });
    }
    return sorted;
  }, [products, favoriteIds, activeCategory, searchQuery, sortBy]);

  const totals = useMemo(
    () =>
      computeCartTotals({
        items: cart,
        orderDiscountMode,
        orderDiscountValue,
        redeemPoints,
        deliveryFee: channel === "delivery" ? fulfillment.deliveryFee : 0,
        taxExempt,
      }),
    [cart, orderDiscountMode, orderDiscountValue, redeemPoints, channel, fulfillment.deliveryFee, taxExempt]
  );

  // Cart mutations
  const addToCart = useCallback(
    (product: PosProduct, variant?: PosVariant, qty = 1) => {
      if (product.stock <= 0) {
        toast({
          title: "Out of stock",
          description: `${product.name} currently has 0 stock available.`,
          variant: "error",
        });
        return;
      }

      const sku = variant ? `${product.sku}-${variant.skuSuffix}` : product.sku;
      const unitPrice = round2(Math.max(0.01, product.price + (variant?.priceDelta ?? 0)));
      const originalPrice = round2(
        Math.max(unitPrice, (product.mrp ?? product.price) + (variant?.priceDelta ?? 0))
      );
      const lineKey = variant ? `${product.id}::${variant.id}` : product.id;

      setCart((prev) => {
        const existing = prev.find((line) => line.lineId === lineKey);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.qty + qty);
          return prev.map((line) =>
            line.lineId === lineKey ? { ...line, qty: nextQty } : line
          );
        }
        return [
          {
            lineId: lineKey,
            productId: product.id,
            sku,
            barcode: product.barcode,
            name: product.name,
            variantLabel: variant?.label,
            uom: product.uom,
            unitPrice,
            originalPrice,
            qty: Math.min(product.stock, qty),
            taxRate: product.taxRate,
            discountMode: "percent",
            discountValue: 0,
          },
          ...prev,
        ];
      });

      setLastScannedId(product.id);
      setTimeout(() => setLastScannedId((cur) => (cur === product.id ? null : cur)), 650);
    },
    [toast]
  );

  const addCustomItem = useCallback(
    (payload: {
      name: string;
      sku?: string;
      price: number;
      qty: number;
      taxRate: number;
      discountValue?: number;
      discountMode?: DiscountMode;
      uom?: string;
      note?: string;
    }) => {
      const cleanName = payload.name.trim() || "Custom Sale Item";
      const lineId = uid("custom");
      setCart((prev) => [
        {
          lineId,
          productId: lineId,
          sku: payload.sku?.trim() || `CUSTOM-${Math.floor(100 + Math.random() * 900)}`,
          barcode: "0000000000000",
          name: cleanName,
          uom: payload.uom?.trim() || "PCS",
          unitPrice: round2(payload.price),
          originalPrice: round2(payload.price),
          qty: Math.max(1, payload.qty),
          taxRate: payload.taxRate,
          discountMode: payload.discountMode ?? "percent",
          discountValue: payload.discountValue ?? 0,
          note: payload.note?.trim() || undefined,
        },
        ...prev,
      ]);
      toast({
        title: "Custom item added",
        description: `${cleanName} added to current ticket.`,
        variant: "success",
      });
    },
    [toast]
  );

  const addCatalogProduct = useCallback(
    (payload: {
      name: string;
      subtitle: string;
      sku: string;
      barcode: string;
      category: Exclude<PosCategoryId, "all" | "favorites">;
      price: number;
      mrp?: number;
      taxRate: number;
      stock: number;
      uom: string;
      iconKey: PosIconKey;
      accentFrom: string;
      accentTo: string;
      addToTicket?: boolean;
    }) => {
      const created: PosProduct = {
        id: uid("prd-usr"),
        sku: payload.sku.trim().toUpperCase(),
        barcode: payload.barcode.trim(),
        name: payload.name.trim(),
        subtitle: payload.subtitle.trim() || "POS Session Catalog Item",
        category: payload.category,
        price: round2(payload.price),
        mrp: payload.mrp && payload.mrp > payload.price ? round2(payload.mrp) : undefined,
        taxRate: payload.taxRate,
        stock: Math.max(0, Math.floor(payload.stock)),
        uom: payload.uom.trim().toUpperCase() || "PCS",
        accentFrom: payload.accentFrom,
        accentTo: payload.accentTo,
        iconKey: payload.iconKey,
        source: "custom",
      };
      setProducts((prev) => [created, ...prev]);
      if (payload.addToTicket && created.stock > 0) {
        addToCart(created, undefined, 1);
      }
      toast({
        title: "Product added to POS catalog",
        description: `${created.name} (${created.sku}) saved in local session.`,
        variant: "success",
      });
      return created;
    },
    [addToCart, toast]
  );

  const updateCartItemQty = useCallback(
    (lineId: string, nextQty: number) => {
      if (nextQty <= 0) {
        setCart((prev) => prev.filter((item) => item.lineId !== lineId));
        return;
      }
      setCart((prev) =>
        prev.map((item) => {
          if (item.lineId !== lineId) return item;
          const catalogItem = products.find((p) => p.id === item.productId);
          const capped = catalogItem ? Math.min(catalogItem.stock, nextQty) : nextQty;
          return { ...item, qty: Math.max(1, capped) };
        })
      );
    },
    [products]
  );

  const updateCartItemDetails = useCallback(
    (
      lineId: string,
      patch: Partial<
        Pick<PosCartItem, "unitPrice" | "taxRate" | "discountMode" | "discountValue" | "note">
      >
    ) => {
      setCart((prev) =>
        prev.map((item) => (item.lineId === lineId ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const removeCartItem = useCallback((lineId: string) => {
    setCart((prev) => prev.filter((item) => item.lineId !== lineId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setSelectedCustomerId(null);
    setOrderDiscountValue(0);
    setOrderDiscountMode("percent");
    setAppliedPromoCode(null);
    setRedeemPoints(0);
    setTaxExempt(false);
    setOrderNote("");
    setChannelState("walk-in");
    setFulfillment(EMPTY_FULFILLMENT);
  }, []);

  const toggleFavorite = useCallback((productId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  // Barcode / Quick SKU scanner handler
  const handleScanOrSubmitSearch = useCallback(
    (rawInput?: string): boolean => {
      const code = (rawInput ?? searchQuery).trim().toLowerCase();
      if (!code) return false;

      const exact = products.find(
        (p) => p.barcode.toLowerCase() === code || p.sku.toLowerCase() === code
      );
      if (exact) {
        addToCart(exact, exact.variants?.[0], 1);
        setSearchQuery("");
        toast({
          title: "Barcode scanned",
          description: `${exact.name} (${exact.sku}) added to ticket.`,
          variant: "success",
        });
        return true;
      }
      return false;
    },
    [addToCart, products, searchQuery, toast]
  );

  const simulateRandomScan = useCallback(() => {
    const inStock = products.filter((p) => p.stock > 0);
    if (inStock.length === 0) return;
    const pick = inStock[Math.floor(Math.random() * inStock.length)];
    addToCart(pick, pick.variants?.[0], 1);
    toast({
      title: `Scanned ${pick.barcode}`,
      description: `${pick.name} · +1 ${pick.uom}`,
      variant: "info",
    });
  }, [addToCart, products, toast]);

  // Promo codes
  const applyPromoCode = useCallback(
    (rawCode: string): boolean => {
      const normalized = rawCode.trim().toUpperCase();
      if (!normalized) return false;
      const found = POS_PROMO_CODES.find((p) => p.code === normalized);
      if (!found) {
        toast({
          title: "Invalid promo code",
          description: "Try NOVA10, VIP20, SAVE15, or WELCOME5.",
          variant: "error",
        });
        return false;
      }
      if (totals.subtotalAfterLineDiscounts < found.minSubtotal) {
        toast({
          title: "Minimum spend not reached",
          description: `${found.code} requires at least $${found.minSubtotal.toFixed(2)} subtotal.`,
          variant: "error",
        });
        return false;
      }
      setOrderDiscountMode(found.mode);
      setOrderDiscountValue(found.value);
      setAppliedPromoCode(found.code);
      toast({
        title: `Promo ${found.code} applied`,
        description: found.label,
        variant: "success",
      });
      return true;
    },
    [toast, totals.subtotalAfterLineDiscounts]
  );

  const removePromoCode = useCallback(() => {
    setAppliedPromoCode(null);
    setOrderDiscountValue(0);
  }, []);

  // Hold / Park & Recall Carts
  const holdCurrentCart = useCallback(
    (opts?: { reference?: string; tag?: string; note?: string }) => {
      if (cart.length === 0) {
        toast({
          title: "Cart is empty",
          description: "Add at least one item before holding a ticket.",
          variant: "info",
        });
        return;
      }
      const nextIndex = heldOrders.length + 1;
      const held: PosHeldOrder = {
        id: uid("hold"),
        reference: opts?.reference?.trim() || `HOLD-${String(100 + nextIndex)}`,
        tag: opts?.tag?.trim() || undefined,
        heldAt: new Date().toISOString(),
        note:
          opts?.note?.trim() ||
          orderNote.trim() ||
          selectedCustomer?.name ||
          "Parked Counter Ticket",
        channel,
        fulfillment: channel !== "walk-in" ? fulfillment : undefined,
        customer: selectedCustomer,
        items: cart,
        orderDiscountMode,
        orderDiscountValue,
        promoCode: appliedPromoCode,
        taxExempt,
        total: totals.grandTotal,
      };
      setHeldOrders((prev) => [held, ...prev]);
      clearCart();
      toast({
        title: `Ticket ${held.reference} parked`,
        description: `${held.items.length} line(s) saved. Ready for next customer.`,
        variant: "success",
      });
    },
    [
      appliedPromoCode,
      cart,
      channel,
      clearCart,
      fulfillment,
      heldOrders.length,
      orderDiscountMode,
      orderDiscountValue,
      orderNote,
      selectedCustomer,
      taxExempt,
      toast,
      totals.grandTotal,
    ]
  );

  const recallHeldOrder = useCallback(
    (heldId: string) => {
      const target = heldOrders.find((h) => h.id === heldId);
      if (!target) return;

      if (cart.length > 0) {
        const autoHeld: PosHeldOrder = {
          id: uid("hold"),
          reference: `HOLD-${String(100 + heldOrders.length + 1)}`,
          tag: "Auto-Parked",
          heldAt: new Date().toISOString(),
          note: selectedCustomer?.name || "Auto-parked on switch",
          channel,
          fulfillment: channel !== "walk-in" ? fulfillment : undefined,
          customer: selectedCustomer,
          items: cart,
          orderDiscountMode,
          orderDiscountValue,
          promoCode: appliedPromoCode,
          taxExempt,
          total: totals.grandTotal,
        };
        setHeldOrders((prev) => [autoHeld, ...prev.filter((h) => h.id !== heldId)]);
      } else {
        setHeldOrders((prev) => prev.filter((h) => h.id !== heldId));
      }

      setCart(target.items);
      setChannelState(target.channel);
      setFulfillment(target.fulfillment ?? EMPTY_FULFILLMENT);
      setSelectedCustomerId(target.customer?.id ?? null);
      setOrderDiscountMode(target.orderDiscountMode);
      setOrderDiscountValue(target.orderDiscountValue);
      setAppliedPromoCode(target.promoCode);
      setTaxExempt(target.taxExempt);
      setOrderNote(target.note);
      setRedeemPoints(0);

      toast({
        title: `Recalled ${target.reference}`,
        description: "Ticket restored to active register.",
        variant: "info",
      });
    },
    [
      appliedPromoCode,
      cart,
      channel,
      fulfillment,
      heldOrders,
      orderDiscountMode,
      orderDiscountValue,
      selectedCustomer,
      taxExempt,
      toast,
      totals.grandTotal,
    ]
  );

  const discardHeldOrder = useCallback(
    (heldId: string) => {
      setHeldOrders((prev) => prev.filter((h) => h.id !== heldId));
      toast({ title: "Held ticket removed", variant: "info" });
    },
    [toast]
  );

  // Customer CRM: Create & Edit
  const createCustomer = useCallback(
    (payload: {
      name: string;
      phone: string;
      email: string;
      customerType?: "individual" | "corporate";
      companyName?: string;
      taxId?: string;
      address?: string;
      notes?: string;
      tier?: PosCustomer["tier"];
      storeCredit?: number;
    }) => {
      const created: PosCustomer = {
        id: uid("cust"),
        name: payload.name.trim(),
        phone: payload.phone.trim() || "—",
        email: payload.email.trim() || "—",
        customerType: payload.customerType ?? "individual",
        companyName: payload.companyName?.trim() || undefined,
        taxId: payload.taxId?.trim() || undefined,
        address: payload.address?.trim() || undefined,
        notes: payload.notes?.trim() || undefined,
        tier: payload.tier ?? "Silver",
        points: 100,
        storeCredit: round2(Math.max(0, payload.storeCredit ?? 0)),
        totalSpent: 0,
        visits: 0,
      };
      setCustomers((prev) => [created, ...prev]);
      setSelectedCustomerId(created.id);
      toast({
        title: "Customer profile created",
        description: `${created.name} enrolled with 100 welcome loyalty pts.`,
        variant: "success",
      });
      return created;
    },
    [toast]
  );

  const updateCustomer = useCallback(
    (
      customerId: string,
      patch: Partial<
        Pick<
          PosCustomer,
          | "name"
          | "phone"
          | "email"
          | "customerType"
          | "companyName"
          | "taxId"
          | "address"
          | "notes"
          | "tier"
          | "storeCredit"
        >
      >
    ) => {
      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? { ...c, ...patch } : c))
      );
      toast({
        title: "Customer profile updated",
        description: patch.name ? `Saved changes for ${patch.name}.` : "Customer details saved.",
        variant: "success",
      });
    },
    [toast]
  );

  // Complete Sale Checkout
  const completeSale = useCallback(
    (params: {
      tenders: PosTenderEntry[];
      tipAmount: number;
      receiptDelivery?: ReceiptDeliveryMode;
    }): PosReceipt => {
      const tipAmount = round2(Math.max(0, params.tipAmount));
      const grandTotalWithTip = round2(totals.grandTotal + tipAmount);
      const totalPaid = round2(params.tenders.reduce((sum, t) => sum + t.amount, 0));
      const changeDue = round2(Math.max(0, totalPaid - grandTotalWithTip));

      const receipt: PosReceipt = {
        id: uid("rcp"),
        receiptNo: generateReceiptNumber(receipts.length),
        createdAt: new Date().toISOString(),
        terminalId: activeBranch.code,
        branchName: activeBranch.name,
        cashierName,
        channel,
        fulfillment: channel !== "walk-in" ? fulfillment : undefined,
        customer: selectedCustomer,
        items: cart,
        subtotal: totals.grossSubtotal,
        lineDiscountTotal: totals.lineDiscountTotal,
        orderDiscountAmount: totals.orderDiscountAmount,
        loyaltyDiscountAmount: totals.loyaltyDiscountAmount,
        deliveryFee: totals.deliveryFee,
        taxTotal: totals.taxTotal,
        tipAmount,
        grandTotal: grandTotalWithTip,
        tenders: params.tenders,
        totalPaid,
        changeDue,
        pointsEarned: selectedCustomer ? totals.estimatedPoints : 0,
        pointsRedeemed: selectedCustomer ? redeemPoints : 0,
        receiptDelivery: params.receiptDelivery ?? "print",
        status: "COMPLETED",
        note: orderNote.trim() || undefined,
      };

      setProducts((prev) =>
        prev.map((prod) => {
          const soldQty = cart
            .filter((line) => line.productId === prod.id)
            .reduce((sum, line) => sum + line.qty, 0);
          if (soldQty <= 0) return prod;
          return { ...prod, stock: Math.max(0, prod.stock - soldQty) };
        })
      );

      if (selectedCustomer) {
        const creditUsed = params.tenders
          .filter((t) => t.method === "credit")
          .reduce((sum, t) => sum + t.amount, 0);
        setCustomers((prev) =>
          prev.map((c) => {
            if (c.id !== selectedCustomer.id) return c;
            const nextPoints = Math.max(0, c.points - redeemPoints + totals.estimatedPoints);
            const nextSpent = round2(c.totalSpent + grandTotalWithTip);
            const nextTier =
              nextSpent >= 4000 ? "Platinum" : nextSpent >= 1500 ? "Gold" : "Silver";
            return {
              ...c,
              points: nextPoints,
              storeCredit: round2(Math.max(0, c.storeCredit - creditUsed)),
              totalSpent: nextSpent,
              visits: c.visits + 1,
              tier: nextTier,
            };
          })
        );
      }

      setReceipts((prev) => [receipt, ...prev]);
      clearCart();

      // Enqueue into IndexedDB offline-first queue & sync to PostgreSQL immediately if online
      const currentlyOffline = typeof navigator !== "undefined" && !navigator.onLine;
      const queuedPayload: QueuedPosReceiptPayload = {
        id: receipt.id,
        receiptNumber: receipt.receiptNo,
        shiftId: shift.shiftId,
        branchId: activeBranch.id,
        branchName: activeBranch.name,
        cashierName,
        customerName: selectedCustomer?.name ?? "Walk-in Customer",
        channel: channel.toUpperCase(),
        subtotal: receipt.subtotal,
        discountTotal: round2((receipt.lineDiscountTotal ?? 0) + (receipt.orderDiscountAmount ?? 0) + (receipt.loyaltyDiscountAmount ?? 0)),
        taxTotal: receipt.taxTotal,
        deliveryFee: receipt.deliveryFee ?? 0,
        grandTotal: receipt.grandTotal,
        paidTotal: receipt.totalPaid,
        changeDue: receipt.changeDue,
        status: receipt.status,
        syncedFromOffline: currentlyOffline,
        items: receipt.items,
        tenders: receipt.tenders,
        refunds: receipt.refundHistory ?? [],
        fulfillment: receipt.fulfillment,
        issuedAt: receipt.createdAt,
      };
      enqueueOfflinePosReceipt(queuedPayload)
        .then((count) => {
          setPendingSyncCount(count);
          if (!currentlyOffline) {
            setCloudSyncing(true);
            flushPosSyncQueue({
              shiftId: shift.shiftId,
              terminalId: shift.terminalId,
              branchName: shift.branchName,
              cashierName,
              openingFloat: shift.openingFloat,
              closingCounted: shift.countedCash,
              status: shift.status,
              openedAt: shift.openedAt,
              closedAt: shift.closedAt,
              events: shift.events,
            })
              .then((res) => {
                setPendingSyncCount(res.remainingCount);
                if (res.syncedAt) setLastCloudSyncAt(res.syncedAt);
              })
              .catch(() => {
                // Keep safely queued in IndexedDB for automatic retry
              })
              .finally(() => setCloudSyncing(false));
          }
        })
        .catch(() => {});

      toast({
        title: currentlyOffline
          ? `Offline Sale ${receipt.receiptNo} queued`
          : `Sale ${receipt.receiptNo} completed`,
        description: `Collected $${receipt.grandTotal.toFixed(2)}${
          changeDue > 0 ? ` · Change due $${changeDue.toFixed(2)}` : ""
        }${currentlyOffline ? " · Saved to IndexedDB offline queue" : ""}`,
        variant: "success",
      });

      return receipt;
    },
    [
      activeBranch,
      cart,
      cashierName,
      channel,
      clearCart,
      fulfillment,
      orderNote,
      receipts.length,
      redeemPoints,
      selectedCustomer,
      shift,
      toast,
      totals,
    ]
  );

  // Advanced Full / Partial Refund Processor
  const processRefund = useCallback(
    (params: {
      receiptId: string;
      lineQuantities: Record<string, number>;
      reason: string;
      note?: string;
      rail: RefundRail;
      restockItems: boolean;
    }) => {
      const target = receipts.find((r) => r.id === params.receiptId);
      if (!target || target.status === "REFUNDED") return;

      const refundedItems: PosRefundEntry["items"] = [];
      let refundSubtotal = 0;

      for (const item of target.items) {
        const qty = Math.min(item.qty, Math.max(0, params.lineQuantities[item.lineId] || 0));
        if (qty <= 0) continue;
        const unitNet = item.qty > 0 ? getLineNet(item) / item.qty : item.unitPrice;
        const taxMultiplier = target.subtotal > 0 ? 1 + target.taxTotal / target.subtotal : 1;
        const lineRefund = round2(unitNet * qty * taxMultiplier);
        refundSubtotal = round2(refundSubtotal + lineRefund);
        refundedItems.push({
          lineId: item.lineId,
          name: item.name,
          qty,
          refundAmount: lineRefund,
        });
      }

      if (refundedItems.length === 0) return;

      const alreadyRefunded = target.refundedAmount ?? 0;
      const maxRemaining = round2(Math.max(0, target.grandTotal - alreadyRefunded));
      const actualRefund = round2(Math.min(maxRemaining, refundSubtotal));
      const newRefundedTotal = round2(alreadyRefunded + actualRefund);
      const isFull = newRefundedTotal >= round2(target.grandTotal - 0.05);

      const entry: PosRefundEntry = {
        id: uid("rfd"),
        createdAt: new Date().toISOString(),
        reason: params.reason,
        note: params.note?.trim() || undefined,
        rail: params.rail,
        restockItems: params.restockItems,
        amount: actualRefund,
        items: refundedItems,
      };

      setReceipts((prev) =>
        prev.map((r) =>
          r.id === target.id
            ? {
                ...r,
                status: isFull ? "REFUNDED" : "PARTIAL_REFUND",
                refundedAmount: newRefundedTotal,
                refundedAt: entry.createdAt,
                refundReason: params.reason,
                refundHistory: [entry, ...(r.refundHistory ?? [])],
              }
            : r
        )
      );

      // Optional restock
      if (params.restockItems) {
        setProducts((prev) =>
          prev.map((prod) => {
            const restockQty = target.items
              .filter((line) => line.productId === prod.id)
              .reduce((sum, line) => sum + Math.max(0, params.lineQuantities[line.lineId] || 0), 0);
            if (restockQty <= 0) return prod;
            return { ...prod, stock: prod.stock + restockQty };
          })
        );
      }

      // Optional Store Credit issuance
      if (params.rail === "store-credit" && target.customer) {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === target.customer?.id
              ? { ...c, storeCredit: round2(c.storeCredit + actualRefund) }
              : c
          )
        );
      }

      toast({
        title: `${isFull ? "Full" : "Partial"} Refund Processed (${target.receiptNo})`,
        description: `$${actualRefund.toFixed(2)} via ${params.rail.replace("-", " ")}${
          params.restockItems ? " · Stock restored" : ""
        }`,
        variant: "success",
      });
    },
    [receipts, toast]
  );

  // Cash Drawer / Shift operations
  const recordCashDrawerEvent = useCallback(
    (type: CashDrawerEvent["type"], amount: number, note: string) => {
      if (amount <= 0) return;
      const evt: CashDrawerEvent = {
        id: uid("drawer"),
        type,
        amount: round2(amount),
        note: note.trim() || (type === "PAY_IN" ? "Cash added to drawer" : "Safe drop / pay out"),
        createdAt: new Date().toISOString(),
        by: cashierName,
      };
      setShift((prev) => ({ ...prev, events: [evt, ...prev.events] }));
      toast({
        title: type === "PAY_IN" ? "Cash Pay-In recorded" : "Cash Pay-Out / Drop recorded",
        description: `$${evt.amount.toFixed(2)} · ${evt.note}`,
        variant: "success",
      });
    },
    [cashierName, toast]
  );

  const closeShiftWithCount = useCallback(
    (countedCash: number, expectedCash: number, closingNote: string) => {
      const variance = round2(countedCash - expectedCash);
      const closedAt = new Date().toISOString();
      setShift((prev) => ({
        ...prev,
        status: "CLOSED",
        closedAt,
        countedCash: round2(countedCash),
        cashVariance: variance,
        closingNote: closingNote.trim() || undefined,
        events: [
          {
            id: uid("evt-close"),
            type: "CLOSING",
            amount: round2(countedCash),
            note: `Z-Report closed · Variance ${variance >= 0 ? "+" : ""}$${variance.toFixed(2)}`,
            createdAt: closedAt,
            by: cashierName,
          },
          ...prev.events,
        ],
      }));
      toast({
        title: "Register Shift Closed (Z-Report)",
        description: `Counted $${countedCash.toFixed(2)} · Variance ${
          variance === 0 ? "Balanced" : `${variance > 0 ? "+" : ""}$${variance.toFixed(2)}`
        }`,
        variant: variance === 0 ? "success" : "info",
      });
    },
    [cashierName, toast]
  );

  const openNewShift = useCallback(
    (openingFloat = 500) => {
      const next = createInitialShift(activeBranch, cashierName, openingFloat);
      setShift(next);
      toast({
        title: "New POS Shift Opened",
        description: `${next.shiftId} opened with $${next.openingFloat.toFixed(2)} float.`,
        variant: "success",
      });
    },
    [activeBranch, cashierName, toast]
  );

  // Live Shift KPIs
  const shiftMetrics = useMemo(() => {
    let grossSales = 0;
    let refundTotal = 0;
    let cashSales = 0;
    let cardSales = 0;
    let walletSales = 0;
    let creditSales = 0;
    let completedCount = 0;
    let refundCount = 0;

    for (const r of receipts) {
      const rfd = r.refundedAmount ?? (r.status === "REFUNDED" ? r.grandTotal : 0);
      if (rfd > 0) {
        refundTotal += rfd;
        refundCount += 1;
      }
      if (r.status === "REFUNDED") {
        continue;
      }
      completedCount += 1;
      grossSales += Math.max(0, r.grandTotal - rfd);

      let changeRemaining = r.changeDue;
      for (const t of r.tenders) {
        if (t.method === "cash") {
          const netCash = Math.max(0, t.amount - changeRemaining);
          changeRemaining = Math.max(0, changeRemaining - t.amount);
          cashSales += netCash;
        } else if (t.method === "card") {
          cardSales += t.amount;
        } else if (t.method === "wallet") {
          walletSales += t.amount;
        } else {
          creditSales += t.amount;
        }
      }
    }

    const payIns = shift.events
      .filter((e) => e.type === "PAY_IN")
      .reduce((s, e) => s + e.amount, 0);
    const payOuts = shift.events
      .filter((e) => e.type === "PAY_OUT" || e.type === "DROP")
      .reduce((s, e) => s + e.amount, 0);

    const expectedDrawerCash = round2(shift.openingFloat + cashSales + payIns - payOuts);

    return {
      grossSales: round2(grossSales),
      refundTotal: round2(refundTotal),
      cashSales: round2(cashSales),
      cardSales: round2(cardSales),
      walletSales: round2(walletSales),
      creditSales: round2(creditSales),
      completedCount,
      refundCount,
      payIns: round2(payIns),
      payOuts: round2(payOuts),
      expectedDrawerCash,
      avgTicket: completedCount > 0 ? round2(grossSales / completedCount) : 0,
    };
  }, [receipts, shift.events, shift.openingFloat]);

  const syncOfflineQueueNow = useCallback(
    async (silent = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        if (!silent) {
          toast({
            title: "Offline mode active",
            description: "Sales remain safely queued in IndexedDB and will sync automatically once online.",
            variant: "info",
          });
        }
        return;
      }
      setCloudSyncing(true);
      try {
        const shiftPayload: QueuedPosShiftPayload = {
          shiftId: shift.shiftId,
          terminalId: shift.terminalId,
          branchName: shift.branchName,
          cashierName,
          openingFloat: shift.openingFloat,
          closingCounted: shift.countedCash,
          status: shift.status,
          openedAt: shift.openedAt,
          closedAt: shift.closedAt,
          events: shift.events,
        };
        const res = await flushPosSyncQueue(shiftPayload);
        setPendingSyncCount(res.remainingCount);
        if (res.syncedAt) setLastCloudSyncAt(res.syncedAt);
        if (!silent) {
          toast({
            title: res.syncedCount > 0 ? `Synced ${res.syncedCount} POS receipt(s)` : "POS Cloud Ledger Up-to-Date",
            description: "Offline queue & register shift synchronized with PostgreSQL.",
            variant: "success",
          });
        }
      } catch {
        if (!silent) {
          toast({
            title: "Sync paused",
            description: "Could not reach backend right now. Offline queue remains safe in IndexedDB.",
            variant: "error",
          });
        }
      } finally {
        setCloudSyncing(false);
      }
    },
    [cashierName, shift, toast]
  );

  // Monitor browser online/offline transitions & auto-flush IndexedDB queue on reconnect
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    getPendingPosReceipts()
      .then((items) => setPendingSyncCount(items.length))
      .catch(() => {});

    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineQueueNow(true);
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncOfflineQueueNow]);

  return {
    // Offline-First PWA Cloud Sync
    isOnline,
    pendingSyncCount,
    cloudSyncing,
    lastCloudSyncAt,
    syncOfflineQueueNow,

    // Context
    cashierName,
    branches,
    activeBranch,
    setActiveBranchId,

    // Catalog
    products,
    filteredProducts,
    favoriteIds,
    categoryCounts,
    activeCategory,
    setActiveCategory,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    erpSyncing,
    erpItemCount,
    syncFromErpCatalog,
    lastScannedId,

    // Cart
    cart,
    totals,
    channel,
    setChannel,
    fulfillment,
    setFulfillment,
    selectedCustomer,
    selectedCustomerId,
    setSelectedCustomerId,
    orderDiscountMode,
    setOrderDiscountMode,
    orderDiscountValue,
    setOrderDiscountValue,
    appliedPromoCode,
    redeemPoints,
    setRedeemPoints,
    taxExempt,
    setTaxExempt,
    orderNote,
    setOrderNote,

    // Actions
    addToCart,
    addCustomItem,
    addCatalogProduct,
    updateCartItemQty,
    updateCartItemDetails,
    removeCartItem,
    clearCart,
    toggleFavorite,
    handleScanOrSubmitSearch,
    simulateRandomScan,
    applyPromoCode,
    removePromoCode,

    // Held / CRM / Receipts / Shift
    customers,
    createCustomer,
    updateCustomer,
    heldOrders,
    holdCurrentCart,
    recallHeldOrder,
    discardHeldOrder,
    receipts,
    completeSale,
    processRefund,
    shift,
    shiftMetrics,
    recordCashDrawerEvent,
    closeShiftWithCount,
    openNewShift,
  };
}

export type PosTerminalState = ReturnType<typeof usePosTerminal>;
