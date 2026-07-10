export type PortStatus =
  | "draft"
  | "loa_pending"
  | "submitted"
  | "pending"
  | "foc_assigned"
  | "completed"
  | "rejected"
  | "cancelled";

export interface PortInRequest {
  id: string;
  org_id: string;
  phone_numbers: string[];
  existing_carrier: string;
  account_number_encrypted: string;
  btn: string;
  authorized_signer_name: string;
  authorized_signer_email: string;
  service_address: {
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  loa_signed_at?: string;
  status: PortStatus;
  foc_date?: string;
  rejection_reason?: string;
  ringcentral_order_id?: string;
  created_at: string;
  updated_at: string;
}

export interface ClickToDialRequest {
  contact_id: string;
  phone_number: string;
  extension_id?: string;
}

export interface CallSession {
  session_id: string;
  status: "started" | "ringing" | "connected" | "disconnected";
  recording_url?: string;
}

export interface ComplianceCheckResult {
  allowed: boolean;
  reason?: string;
  quiet_hours_blocked?: boolean;
  dnc_blocked?: boolean;
}

export interface SmsRequest {
  contact_id: string;
  from_number: string;
  to_number: string;
  text: string;
}
