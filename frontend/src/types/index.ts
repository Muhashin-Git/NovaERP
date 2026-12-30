export interface UserProfile {
  user_no: number;
  full_name: string;
  email: string;
  role: string;
  avatar_url?: string | null;
  company_no: number;
  last_login_at?: string | null;
}

export interface AuthResponse {
  status: "AUTHENTICATED" | "OTP_REQUIRED";
  trusted_device?: boolean;
  access_token?: string;
  refresh_token?: string;
  must_change_password?: boolean;
  password_expired?: boolean;
  user?: Record<string, unknown>;
  message?: string;
  session_token?: string;
  masked_email?: string;
  expires_in_seconds?: number;
  mfa_methods?: string[];
  preferred_method?: "EMAIL_OTP" | "TOTP" | "RECOVERY_CODE";
}

export interface TrustedDevice {
  device_no: number;
  device_fingerprint: string;
  device_name: string;
  browser?: string;
  os?: string;
  ip_address?: string;
  trusted_at?: string;
  last_login_at?: string;
}

export interface SecurityEvent {
  otp_no: number;
  purpose: string;
  device_name: string;
  ip_address: string;
  status: string;
  created_at?: string;
}

export interface DashboardPosReceipt {
  pos_receipt_no: number;
  receipt_number: string;
  customer_name: string;
  branch_name: string;
  channel: string;
  grand_total: number;
  status: string;
  synced_from_offline: boolean;
  issued_at?: string | null;
}

export interface DashboardInvoiceMatch {
  match_no: number;
  invoice_number: string;
  supplier_name: string;
  extracted_total: number;
  variance_amount: number;
  currency_code: string;
  match_status: string;
  approval_status: string;
  created_at?: string | null;
}

export interface DashboardSyncTxn {
  sync_txn_no: number;
  category: string;
  provider: string;
  external_ref: string;
  customer_or_party: string;
  channel_label: string;
  amount: number;
  currency_code: string;
  status: string;
  created_at?: string | null;
}

export interface DashboardSummary {
  company_name: string;
  company_no: number;
  kpis: {
    active_users: number;
    online_users?: number;
    trusted_devices: number;
    verified_otps: number;
    open_security_alerts?: number;
    role: string;
  };
  enterprise?: {
    catalog_items: number;
    stores_count: number;
    pos_receipts_count: number;
    pos_revenue: number;
    approved_suppliers: number;
    open_rfqs: number;
    active_pos: number;
    pending_invoice_matches: number;
    total_connectors: number;
    connected_connectors: number;
    synced_commerce_volume: number;
  };
  recent_devices: Array<{
    device_no: number;
    device_name: string;
    browser?: string;
    os?: string;
    ip_address?: string;
    last_login_at?: string;
  }>;
  recent_security_events: SecurityEvent[];
  recent_pos_receipts?: DashboardPosReceipt[];
  recent_invoice_matches?: DashboardInvoiceMatch[];
  recent_synced_transactions?: DashboardSyncTxn[];
}

export interface WorkspaceStats {
  devices: number;
  verified: number;
  events: number;
  activeUsers: number;
  companyName: string;
  latestEventDevice?: string;
  latestEventStatus?: string;
}

export type CommerceModuleKey = "sales" | "payments" | "ecommerce";

export type ShowcasePillarKey = "commerce" | "intelligence" | "security";
