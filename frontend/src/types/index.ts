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
  user?: Record<string, unknown>;
  message?: string;
  session_token?: string;
  masked_email?: string;
  expires_in_seconds?: number;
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

export interface DashboardSummary {
  company_name: string;
  company_no: number;
  kpis: {
    active_users: number;
    trusted_devices: number;
    verified_otps: number;
    role: string;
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

export type CommerceModuleKey = "inventory" | "sales" | "payments" | "ecommerce";
