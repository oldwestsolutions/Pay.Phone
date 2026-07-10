import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import type { FieldMappingConfig, PayPhoneContact, SyncContext, SyncResult } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function loadFieldMapping(): FieldMappingConfig {
  const configPath = path.resolve(__dirname, "../../config/field-mapping.yaml");
  const raw = fs.readFileSync(configPath, "utf8");
  return yaml.load(raw) as FieldMappingConfig;
}

export function demoMode(): boolean {
  return process.env.PAYPHONE_DEMO_MODE === "true";
}

export interface SyncAdapter<TExternal = unknown> {
  name: string;
  supports(entityType: string): boolean;
  validate(contact: PayPhoneContact): Promise<{ valid: boolean; error?: string }>;
  estimate(contacts: PayPhoneContact[]): Promise<{ batchSize: number; apiCalls: number }>;
  execute(contact: PayPhoneContact, ctx: SyncContext): Promise<SyncResult<TExternal>>;
}

export function createAdapter<TExternal>(
  name: string,
  impl: Omit<SyncAdapter<TExternal>, "name">
): SyncAdapter<TExternal> {
  return { name, ...impl };
}

export function mapPayPhoneToSalesforce(
  contact: PayPhoneContact,
  mapping: Record<string, string>
): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  for (const [ppField, sfField] of Object.entries(mapping)) {
    const value = contact[ppField as keyof PayPhoneContact];
    if (value === undefined) continue;
    if (ppField === "linked_chains" && Array.isArray(value)) {
      record[sfField] = value.join(";");
    } else {
      record[sfField] = value;
    }
  }
  return record;
}

export function mapSalesforceToPayPhone(
  record: Record<string, unknown>,
  mapping: Record<string, string>
): Partial<PayPhoneContact> {
  const contact: Partial<PayPhoneContact> = {};
  for (const [sfField, ppField] of Object.entries(mapping)) {
    const value = record[sfField];
    if (value === undefined || value === null) continue;
    if (ppField === "linked_chains" && typeof value === "string") {
      (contact as Record<string, unknown>)[ppField] = value.split(";").filter(Boolean);
    } else {
      (contact as Record<string, unknown>)[ppField] = value;
    }
  }
  return contact;
}
