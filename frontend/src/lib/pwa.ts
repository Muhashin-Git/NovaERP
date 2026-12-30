"use client";

import { apiRequest } from "@/lib/api";

const DB_NAME = "novaerp_offline_db_v1";
const DB_VERSION = 1;
const STORE_RECEIPTS = "pos_sync_queue";
const LS_FALLBACK_KEY = "novaerp_pos_offline_queue_v1";

export interface QueuedPosReceiptPayload {
  id: string;
  receiptNumber: string;
  shiftId?: string;
  branchId?: string;
  branchName?: string;
  cashierName?: string;
  customerName?: string;
  channel: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  deliveryFee: number;
  grandTotal: number;
  paidTotal: number;
  changeDue: number;
  status: string;
  syncedFromOffline: boolean;
  items: unknown[];
  tenders: unknown[];
  refunds: unknown[];
  fulfillment?: unknown;
  issuedAt: string;
}

export interface QueuedPosShiftPayload {
  shiftId: string;
  terminalId: string;
  branchName: string;
  cashierName: string;
  openingFloat: number;
  closingCounted?: number;
  status: string;
  openedAt: string;
  closedAt?: string;
  events: unknown[];
}

export interface ServiceWorkerRegistrationOptions {
  onRegistered?: (registration: ServiceWorkerRegistration) => void;
  onUpdateAvailable?: (registration: ServiceWorkerRegistration) => void;
}

export function isStandaloneDisplayMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    nav.standalone === true
  );
}

export function isIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isSafari;
}

export function clearSwPageCache(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    navigator.serviceWorker.controller?.postMessage({ type: "CLEAR_PAGE_CACHE" });
  } catch {
    // Non-fatal
  }
}

export function registerNovaServiceWorker(
  options: ServiceWorkerRegistrationOptions = {}
): () => void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return () => {};
  }

  // Never keep a PWA Service Worker active in Next.js dev mode (prevents stale RSC/chunk interception)
  if (process.env.NODE_ENV !== "production") {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ("caches" in window) {
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith("novaerp-pwa-"))
              .map((k) => caches.delete(k))
          )
        )
        .catch(() => {});
    }
    return () => {};
  }

  let disposed = false;
  let lastUpdateCheck = Date.now();
  let activeRegistration: ServiceWorkerRegistration | null = null;

  const watchRegistration = (registration: ServiceWorkerRegistration) => {
    if (disposed) return;
    activeRegistration = registration;
    options.onRegistered?.(registration);

    if (registration.waiting && navigator.serviceWorker.controller) {
      options.onUpdateAvailable?.(registration);
    }

    registration.addEventListener("updatefound", () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener("statechange", () => {
        if (
          !disposed &&
          installing.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          options.onUpdateAvailable?.(registration);
        }
      });
    });
  };

  const register = () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(watchRegistration)
      .catch(() => {
        // Non-fatal in non-HTTPS environments
      });
  };

  const onVisibilityChange = () => {
    if (
      document.visibilityState === "visible" &&
      activeRegistration &&
      Date.now() - lastUpdateCheck > 30 * 60 * 1000
    ) {
      lastUpdateCheck = Date.now();
      activeRegistration.update().catch(() => {});
    }
  };

  if (document.readyState === "complete") {
    register();
  } else {
    window.addEventListener("load", register, { once: true });
  }
  document.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    disposed = true;
    window.removeEventListener("load", register);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_RECEIPTS)) {
          db.createObjectStore(STORE_RECEIPTS, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLsQueue(): QueuedPosReceiptPayload[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as QueuedPosReceiptPayload[]) : [];
  } catch {
    return [];
  }
}

function writeLsQueue(items: QueuedPosReceiptPayload[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export async function enqueueOfflinePosReceipt(item: QueuedPosReceiptPayload): Promise<number> {
  const db = await openOfflineDb();
  if (!db) {
    const curr = readLsQueue().filter((x) => x.id !== item.id);
    curr.push(item);
    writeLsQueue(curr);
    return curr.length;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_RECEIPTS, "readwrite");
    tx.objectStore(STORE_RECEIPTS).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  const all = await getPendingPosReceipts();
  return all.length;
}

export async function getPendingPosReceipts(): Promise<QueuedPosReceiptPayload[]> {
  const db = await openOfflineDb();
  if (!db) return readLsQueue();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_RECEIPTS, "readonly");
      const req = tx.objectStore(STORE_RECEIPTS).getAll();
      req.onsuccess = () => resolve((req.result as QueuedPosReceiptPayload[]) || []);
      req.onerror = () => resolve(readLsQueue());
    } catch {
      resolve(readLsQueue());
    }
  });
}

async function removeSyncedPosReceipts(ids: string[]): Promise<number> {
  if (ids.length === 0) {
    return (await getPendingPosReceipts()).length;
  }
  const idSet = new Set(ids);
  const db = await openOfflineDb();
  if (!db) {
    const next = readLsQueue().filter((x) => !idSet.has(x.id));
    writeLsQueue(next);
    return next.length;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_RECEIPTS, "readwrite");
    const store = tx.objectStore(STORE_RECEIPTS);
    for (const id of ids) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  return (await getPendingPosReceipts()).length;
}

export async function flushPosSyncQueue(
  activeShift?: QueuedPosShiftPayload
): Promise<{
  syncedCount: number;
  remainingCount: number;
  syncedAt: string | null;
}> {
  const pending = await getPendingPosReceipts();
  if (pending.length === 0 && !activeShift) {
    return { syncedCount: 0, remainingCount: 0, syncedAt: null };
  }
  const res = await apiRequest<{
    status: string;
    synced_at: string;
    synced_receipt_ids: string[];
    updated_receipt_ids: string[];
  }>("/pos/sync", {
    method: "POST",
    body: JSON.stringify({
      receipts: pending,
      shifts: activeShift ? [activeShift] : [],
    }),
  });

  const handledIds = [...(res.synced_receipt_ids || []), ...(res.updated_receipt_ids || [])];
  const remaining = await removeSyncedPosReceipts(handledIds);
  return {
    syncedCount: handledIds.length,
    remainingCount: remaining,
    syncedAt: res.synced_at || new Date().toISOString(),
  };
}
