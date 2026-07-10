import type { AuditEntry, SyncConflict } from "../lib/types.js";
import { childLogger } from "../lib/logger.js";
import crypto from "node:crypto";

const log = childLogger("audit");

const auditLog: AuditEntry[] = [];

export function logSyncConflict(conflict: SyncConflict, direction: "outbound" | "inbound", action: string): AuditEntry {
  const entry: AuditEntry = {
    id: crypto.randomUUID(),
    contact_id: conflict.contact_id,
    direction,
    action,
    conflict,
    timestamp: new Date().toISOString(),
  };
  auditLog.push(entry);
  log.warn(
    {
      contact_id: conflict.contact_id,
      field: conflict.field,
      resolution: conflict.resolution,
      payphone_value: conflict.payphone_value,
      external_value: conflict.external_value,
    },
    "Sync conflict resolved"
  );
  return entry;
}

export function logSyncAction(
  contactId: string,
  direction: "outbound" | "inbound",
  action: string,
  conflict?: SyncConflict
): AuditEntry {
  const entry: AuditEntry = {
    id: crypto.randomUUID(),
    contact_id: contactId,
    direction,
    action,
    conflict,
    timestamp: new Date().toISOString(),
  };
  auditLog.push(entry);
  log.info({ contact_id: contactId, direction, action }, "Sync action logged");
  return entry;
}

export function getAuditLog(contactId?: string): AuditEntry[] {
  if (!contactId) return [...auditLog];
  return auditLog.filter((e) => e.contact_id === contactId);
}

export function clearAuditLog(): void {
  auditLog.length = 0;
}
