export type MondayColumnType =
  | "text" | "numbers" | "status" | "date" | "dropdown" | "tags"
  | "checkbox" | "email" | "phone" | "link" | "long_text" | "timeline"
  | "hour" | "week" | "country" | "color" | "rating";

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
  call_disposition?: string;
  last_call_at?: string;
  updated_at: string;
}

export interface ColumnMapping {
  id: string;
  type: MondayColumnType;
}

export interface BoardMappingConfig {
  organizations: Record<string, {
    board_id: string;
    group_id: string;
    columns: Record<string, ColumnMapping>;
    dial_queue: { ready_status_label: string; trigger_column_id: string };
  }>;
  discovery: {
    auto_resolve: boolean;
    column_name_hints: Record<string, string[]>;
  };
}

export interface MondayBoard {
  id: string;
  name: string;
  columns: { id: string; title: string; type: string }[];
}

export interface MondayItem {
  id: string;
  name: string;
  column_values: { id: string; text: string; value: string }[];
}
