export type PosCategoryId =
  | "all"
  | "favorites"
  | "electronics"
  | "audio"
  | "accessories"
  | "lifestyle"
  | "beverages"
  | "erp";

export type OrderChannel = "walk-in" | "pickup" | "delivery";

export type PaymentMethod = "cash" | "card" | "wallet" | "credit";

export type DiscountMode = "percent" | "fixed";

export type ProductViewMode = "grid" | "list";

export type ReceiptDeliveryMode = "print" | "email" | "sms" | "none";

export type RefundRail = "original" | "cash" | "store-credit";

export interface PosVariant {
  id: string;
  label: string;
  priceDelta: number;
  skuSuffix: string;
}

export type PosIconKey =
  | "headphones"
  | "laptop"
  | "watch"
  | "smartphone"
  | "coffee"
  | "backpack"
  | "keyboard"
  | "speaker"
  | "bottle"
  | "glasses"
  | "cable"
  | "camera"
  | "tablet"
  | "box";

export interface PosProduct {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  subtitle: string;
  category: Exclude<PosCategoryId, "all" | "favorites">;
  price: number;
  mrp?: number;
  taxRate: number; // percentage e.g. 7.5
  stock: number;
  uom: string;
  featured?: boolean;
  favorite?: boolean;
  accentFrom: string;
  accentTo: string;
  iconKey: PosIconKey;
  variants?: PosVariant[];
  source: "curated" | "erp" | "custom";
}

export interface PosCartItem {
  lineId: string;
  productId: string;
  sku: string;
  barcode: string;
  name: string;
  variantLabel?: string;
  uom: string;
  unitPrice: number;
  originalPrice: number;
  qty: number;
  taxRate: number;
  discountMode: DiscountMode;
  discountValue: number;
  note?: string;
}

export interface PosCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  customerType?: "individual" | "corporate";
  companyName?: string;
  taxId?: string;
  address?: string;
  notes?: string;
  tier: "Walk-In" | "Silver" | "Gold" | "Platinum";
  points: number;
  storeCredit: number;
  totalSpent: number;
  visits: number;
}

export interface PosFulfillmentInfo {
  recipientName: string;
  phone: string;
  address: string;
  scheduledTime: string;
  deliveryFee: number;
  instructions: string;
}

export interface PosPromoCode {
  code: string;
  label: string;
  mode: DiscountMode;
  value: number;
  minSubtotal: number;
}

export interface PosTenderEntry {
  id: string;
  method: PaymentMethod;
  amount: number;
  reference?: string;
  cardBrand?: string;
  last4?: string;
  walletProvider?: string;
}

export interface PosHeldOrder {
  id: string;
  reference: string;
  tag?: string;
  heldAt: string;
  note: string;
  channel: OrderChannel;
  fulfillment?: PosFulfillmentInfo;
  customer: PosCustomer | null;
  items: PosCartItem[];
  orderDiscountMode: DiscountMode;
  orderDiscountValue: number;
  promoCode: string | null;
  taxExempt: boolean;
  total: number;
}

export interface PosRefundEntry {
  id: string;
  createdAt: string;
  reason: string;
  note?: string;
  rail: RefundRail;
  restockItems: boolean;
  amount: number;
  items: Array<{ lineId: string; name: string; qty: number; refundAmount: number }>;
}

export interface PosReceipt {
  id: string;
  receiptNo: string;
  createdAt: string;
  terminalId: string;
  branchName: string;
  cashierName: string;
  channel: OrderChannel;
  fulfillment?: PosFulfillmentInfo;
  customer: PosCustomer | null;
  items: PosCartItem[];
  subtotal: number;
  lineDiscountTotal: number;
  orderDiscountAmount: number;
  loyaltyDiscountAmount: number;
  deliveryFee?: number;
  taxTotal: number;
  tipAmount: number;
  grandTotal: number;
  tenders: PosTenderEntry[];
  totalPaid: number;
  changeDue: number;
  pointsEarned: number;
  pointsRedeemed: number;
  receiptDelivery?: ReceiptDeliveryMode;
  status: "COMPLETED" | "REFUNDED" | "PARTIAL_REFUND";
  refundedAmount?: number;
  refundedAt?: string;
  refundReason?: string;
  refundHistory?: PosRefundEntry[];
  note?: string;
}

export interface CashDrawerEvent {
  id: string;
  type: "OPENING" | "PAY_IN" | "PAY_OUT" | "DROP" | "CLOSING";
  amount: number;
  note: string;
  createdAt: string;
  by: string;
}

export interface PosShiftState {
  shiftId: string;
  terminalId: string;
  branchName: string;
  openedAt: string;
  openingFloat: number;
  status: "OPEN" | "CLOSED";
  closedAt?: string;
  countedCash?: number;
  cashVariance?: number;
  closingNote?: string;
  events: CashDrawerEvent[];
}

export interface PosBranch {
  id: string;
  code: string;
  name: string;
  location: string;
  source: "default" | "erp";
}

export interface CartTotals {
  itemCount: number;
  uniqueLines: number;
  grossSubtotal: number;
  lineDiscountTotal: number;
  subtotalAfterLineDiscounts: number;
  orderDiscountAmount: number;
  loyaltyDiscountAmount: number;
  deliveryFee: number;
  taxableAmount: number;
  taxTotal: number;
  grandTotal: number;
  totalSavings: number;
  estimatedPoints: number;
}
