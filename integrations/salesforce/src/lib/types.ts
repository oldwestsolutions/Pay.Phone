export interface PayPhoneContact {
  contact_id: string;
  email?: string;
  phone?: string;
  first_name?: string;
  last_name?: string;
  number_confidence_score?: number;
  wallet_signal_score?: number;
  composite_score?: number;
  linked_chains?: string[];
  updated_at: string;
}

export interface PayPhoneCallEvent {
  call_id: string;
  contact_id: string;
  disposition: string;
  duration_seconds: number;
  recording_url?: string;
  completed_at: string;
}

export interface PayPhoneWebhookEvent {
  type: "call.completed" | "score.composite_updated" | "wallet.linked";
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface SyncContext {
  direction: "outbound" | "inbound";
  orgId?: string;
  demoMode: boolean;
}

export interface SyncResult<T = unknown> {
  ok: boolean;
  externalId?: string;
  action: "created" | "updated" | "skipped" | "conflict";
  data?: T;
  error?: string;
  conflict?: SyncConflict;
}

export interface SyncConflict {
  contact_id: string;
  field: string;
  payphone_value: unknown;
  external_value: unknown;
  resolution: "last_write_wins" | "field_level_merge" | "manual";
  resolved_value: unknown;
  timestamp: string;
}

export interface AuditEntry {
  id: string;
  contact_id: string;
  direction: "outbound" | "inbound";
  action: string;
  conflict?: SyncConflict;
  timestamp: string;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface FieldMappingConfig {
  external_id_field: string;
  contact: {
    payphone_to_salesforce: Record<string, string>;
    salesforce_to_payphone: Record<string, string>;
  };
  dedupe_keys: string[];
  activity: {
    call_disposition: {
      subject_template: string;
      status_field: string;
      description_field: string;
      call_type: string;
    };
  };
  conflict_resolution: {
    default_strategy: "last_write_wins" | "field_level_merge";
    last_write_wins_fields: string[];
    merge_fields: string[];
  };
}

export interface SalesforceTokens {
  access_token: string;
  refresh_token: string;
  instance_url: string;
  issued_at: number;
  expires_in: number;
}

export interface SalesforceRecord {
  Id?: string;
  attributes?: { type: string };
  [key: string]: unknown;
}
