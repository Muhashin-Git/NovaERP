import type { CartTotals, DiscountMode, PosCartItem } from "./types";

export function formatMoney(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getLineGross(item: PosCartItem): number {
  return round2(item.unitPrice * item.qty);
}

export function getLineDiscount(item: PosCartItem): number {
  const gross = getLineGross(item);
  if (item.discountValue <= 0) return 0;
  if (item.discountMode === "percent") {
    return round2(Math.min(gross, gross * (Math.min(item.discountValue, 100) / 100)));
  }
  return round2(Math.min(gross, item.discountValue));
}

export function getLineNet(item: PosCartItem): number {
  return round2(Math.max(0, getLineGross(item) - getLineDiscount(item)));
}

export function computeCartTotals(params: {
  items: PosCartItem[];
  orderDiscountMode: DiscountMode;
  orderDiscountValue: number;
  redeemPoints: number; // 100 points = $1.00
  deliveryFee?: number;
  taxExempt: boolean;
}): CartTotals {
  const { items, orderDiscountMode, orderDiscountValue, redeemPoints, taxExempt } = params;
  const deliveryFee = round2(Math.max(0, params.deliveryFee ?? 0));

  const itemCount = items.reduce((sum, item) => sum + item.qty, 0);
  const uniqueLines = items.length;

  let grossSubtotal = 0;
  let lineDiscountTotal = 0;

  for (const item of items) {
    grossSubtotal += getLineGross(item);
    lineDiscountTotal += getLineDiscount(item);
  }

  grossSubtotal = round2(grossSubtotal);
  lineDiscountTotal = round2(lineDiscountTotal);
  const subtotalAfterLineDiscounts = round2(Math.max(0, grossSubtotal - lineDiscountTotal));

  let orderDiscountAmount = 0;
  if (orderDiscountValue > 0 && subtotalAfterLineDiscounts > 0) {
    if (orderDiscountMode === "percent") {
      orderDiscountAmount = round2(
        Math.min(
          subtotalAfterLineDiscounts,
          subtotalAfterLineDiscounts * (Math.min(orderDiscountValue, 100) / 100)
        )
      );
    } else {
      orderDiscountAmount = round2(Math.min(subtotalAfterLineDiscounts, orderDiscountValue));
    }
  }

  const afterOrderDiscount = round2(Math.max(0, subtotalAfterLineDiscounts - orderDiscountAmount));
  const maxLoyaltyDollars = round2(redeemPoints / 100);
  const loyaltyDiscountAmount = round2(Math.min(afterOrderDiscount, maxLoyaltyDollars));

  const taxableAmount = round2(Math.max(0, afterOrderDiscount - loyaltyDiscountAmount));

  let taxTotal = 0;
  if (!taxExempt && subtotalAfterLineDiscounts > 0 && taxableAmount > 0) {
    const discountRatio = taxableAmount / subtotalAfterLineDiscounts;
    for (const item of items) {
      const lineNet = getLineNet(item);
      const effectiveLineTaxable = lineNet * discountRatio;
      taxTotal += effectiveLineTaxable * (item.taxRate / 100);
    }
    taxTotal = round2(taxTotal);
  }

  const grandTotal = round2(taxableAmount + taxTotal + (items.length > 0 ? deliveryFee : 0));

  const mrpSavings = items.reduce((sum, item) => {
    const diff = Math.max(0, item.originalPrice - item.unitPrice);
    return sum + diff * item.qty;
  }, 0);

  const totalSavings = round2(
    mrpSavings + lineDiscountTotal + orderDiscountAmount + loyaltyDiscountAmount
  );

  const estimatedPoints = Math.floor(taxableAmount);

  return {
    itemCount,
    uniqueLines,
    grossSubtotal,
    lineDiscountTotal,
    subtotalAfterLineDiscounts,
    orderDiscountAmount,
    loyaltyDiscountAmount,
    deliveryFee: items.length > 0 ? deliveryFee : 0,
    taxableAmount,
    taxTotal,
    grandTotal,
    totalSavings,
    estimatedPoints,
  };
}

export function generateReceiptNumber(sequence: number): string {
  const year = new Date().getFullYear();
  return `POS-${year}-${String(419 + sequence).padStart(4, "0")}`;
}

export function generateEan13Barcode(): string {
  const body = `890${Math.floor(100000000 + Math.random() * 899999999)}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(body[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${body}${checkDigit}`;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
