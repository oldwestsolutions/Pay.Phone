import type { PayPhoneCallEvent, PayPhoneContact } from "../lib/types.js";
import { createContactSyncAdapter } from "../lib/adapter.js";
import { demoMode, loadFieldMapping } from "../lib/config.js";
import { createSalesforceClient } from "./salesforce-client.js";
import { resolveConflict } from "./conflict-resolver.js";
import { logSyncAction, logSyncConflict } from "./audit.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("sync-engine");

export class SyncEngine {
  private client = createSalesforceClient();
  private contactAdapter = createContactSyncAdapter(this.client);
  private mapping = loadFieldMapping();
  private minPollIntervalMs = Number(process.env.SF_POLL_INTERVAL_MS ?? 300_000);

  getMinPollInterval(): number {
    return this.minPollIntervalMs;
  }

  async syncContactToSalesforce(contact: PayPhoneContact) {
    log.info({ contact_id: contact.contact_id }, "Outbound sync started");
    const result = await this.contactAdapter.execute(contact, {
      direction: "outbound",
      demoMode: demoMode(),
    });

    if (result.ok) {
      logSyncAction(contact.contact_id, "outbound", result.action);
    }

    return result;
  }

  async syncSalesforceToPayPhone(salesforceRecord: Record<string, unknown>, payphoneContact: PayPhoneContact) {
    const { merged, conflicts } = resolveConflict(payphoneContact, salesforceRecord, this.mapping);

    for (const conflict of conflicts) {
      logSyncConflict(conflict, "inbound", "field_merge");
    }

    logSyncAction(payphoneContact.contact_id, "inbound", "merged", conflicts[0]);

    return { merged, conflicts };
  }

  async logCallAsActivity(call: PayPhoneCallEvent) {
    const activityConfig = this.mapping.activity.call_disposition;
    const subject = activityConfig.subject_template.replace("{disposition}", call.disposition);

    const task = {
      Subject: subject,
      Description: `Duration: ${call.duration_seconds}s${call.recording_url ? `\nRecording: ${call.recording_url}` : ""}`,
      Status: "Completed",
      WhoId: undefined as string | undefined,
      TaskSubtype: "Call",
      CallType: activityConfig.call_type,
    };

    if (demoMode()) {
      log.info({ call_id: call.call_id }, "Demo mode — activity logged locally");
      return { ok: true, data: task };
    }

    const contact = await this.client.findByExternalId(call.contact_id);
    if (contact?.Id) {
      task.WhoId = contact.Id as string;
    }

    const created = await this.client.createTask(task);
    logSyncAction(call.contact_id, "outbound", "call_activity_logged");
    return { ok: true, data: created };
  }
}

export const syncEngine = new SyncEngine();
