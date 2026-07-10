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

export interface HubSpotContact {
  id?: string;
  properties: Record<string, string>;
}

export interface HubSpotEngagement {
  engagement: { type: string; timestamp: number };
  associations: { contactIds: number[] };
  metadata: Record<string, string>;
}

export interface HubSpotWebhookEvent {
  subscriptionType: string;
  objectId: number;
  propertyName?: string;
  propertyValue?: string;
  occurredAt: number;
}

export interface PayPhoneCallEvent {
  call_id: string;
  contact_id: string;
  disposition: string;
  duration_seconds: number;
  recording_url?: string;
  hubspot_contact_id?: string;
}

export interface SyncResult {
  ok: boolean;
  externalId?: string;
  action: "created" | "updated" | "skipped" | "batched";
  error?: string;
}

export interface PropertyMappingConfig {
  contact: {
    payphone_to_hubspot: Record<string, string>;
    hubspot_to_payphone: Record<string, string>;
  };
  dedupe_keys: string[];
  engagement: { call: { type: string; disposition_property: string; recording_url_property: string } };
  webhook_subscriptions: string[];
  workflows: { composite_score_threshold: { property: string; threshold: number; action: string; sequence_id: string } };
}
