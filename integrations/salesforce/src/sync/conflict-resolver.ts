import type { FieldMappingConfig, PayPhoneContact, SyncConflict } from "../lib/types.js";
import { mapSalesforceToPayPhone } from "../lib/config.js";

export type ConflictStrategy = "last_write_wins" | "field_level_merge";

export function resolveConflict(
  payphoneContact: PayPhoneContact,
  salesforceRecord: Record<string, unknown>,
  mapping: FieldMappingConfig,
  strategy?: ConflictStrategy
): { merged: Partial<PayPhoneContact>; conflicts: SyncConflict[] } {
  const effectiveStrategy = strategy ?? mapping.conflict_resolution.default_strategy;
  const ppMapped = mapSalesforceToPayPhone(salesforceRecord, mapping.contact.salesforce_to_payphone);
  const conflicts: SyncConflict[] = [];
  const merged: Partial<PayPhoneContact> = { contact_id: payphoneContact.contact_id };

  const allFields = new Set([
    ...mapping.conflict_resolution.last_write_wins_fields,
    ...mapping.conflict_resolution.merge_fields,
    "email",
    "phone",
    "first_name",
    "last_name",
  ]);

  for (const field of allFields) {
    const ppValue = payphoneContact[field as keyof PayPhoneContact];
    const sfValue = ppMapped[field as keyof PayPhoneContact];

    if (ppValue === undefined && sfValue === undefined) continue;
    if (JSON.stringify(ppValue) === JSON.stringify(sfValue)) {
      (merged as Record<string, unknown>)[field] = ppValue ?? sfValue;
      continue;
    }

    const fieldStrategy = mapping.conflict_resolution.last_write_wins_fields.includes(field)
      ? "last_write_wins"
      : effectiveStrategy;

    let resolvedValue: unknown;
    let resolution: SyncConflict["resolution"];

    if (fieldStrategy === "last_write_wins") {
      const ppTime = new Date(payphoneContact.updated_at).getTime();
      const sfTime = salesforceRecord.LastModifiedDate
        ? new Date(salesforceRecord.LastModifiedDate as string).getTime()
        : 0;
      resolvedValue = ppTime >= sfTime ? ppValue : sfValue;
      resolution = "last_write_wins";
    } else if (field === "linked_chains") {
      const ppChains = Array.isArray(ppValue) ? ppValue : [];
      const sfChains = Array.isArray(sfValue) ? sfValue : [];
      resolvedValue = [...new Set([...ppChains, ...sfChains])];
      resolution = "field_level_merge";
    } else {
      resolvedValue = ppValue ?? sfValue;
      resolution = "field_level_merge";
    }

    (merged as Record<string, unknown>)[field] = resolvedValue;
    conflicts.push({
      contact_id: payphoneContact.contact_id,
      field,
      payphone_value: ppValue,
      external_value: sfValue,
      resolution,
      resolved_value: resolvedValue,
      timestamp: new Date().toISOString(),
    });
  }

  return { merged, conflicts };
}
