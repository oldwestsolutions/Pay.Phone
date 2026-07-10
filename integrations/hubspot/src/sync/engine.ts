import type { PayPhoneCallEvent, PayPhoneContact } from "../lib/types.js";
import { loadPropertyMapping, mapPayPhoneToHubSpot } from "../lib/config.js";
import { createHubSpotClient, syncContactsBatch } from "./hubspot-client.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("sync-engine");

export class SyncEngine {
  private client = createHubSpotClient();
  private mapping = loadPropertyMapping();

  async syncContact(contact: PayPhoneContact) {
    const properties = mapPayPhoneToHubSpot(contact, this.mapping.contact.payphone_to_hubspot);
    const existing = await this.client.searchByDedupeKeys(contact.email, contact.phone);

    if (existing?.id) {
      const updated = await this.client.updateContact(existing.id, properties);
      return { ok: true, action: "updated" as const, externalId: updated.id };
    }

    const created = await this.client.createContact(properties);
    return { ok: true, action: "created" as const, externalId: created.id };
  }

  async syncContactsBatch(contacts: PayPhoneContact[]) {
    log.info({ count: contacts.length }, "Batch outbound sync");
    const result = await syncContactsBatch(contacts, (c) =>
      mapPayPhoneToHubSpot(c, this.mapping.contact.payphone_to_hubspot)
    );
    return { ok: true, action: "batched" as const, data: result };
  }

  async logCallEngagement(call: PayPhoneCallEvent) {
    const engagementConfig = this.mapping.engagement.call;
    const engagement = {
      engagement: { type: engagementConfig.type, timestamp: Date.now() },
      associations: { contactIds: call.hubspot_contact_id ? [Number(call.hubspot_contact_id)] : [] },
      metadata: {
        [engagementConfig.disposition_property]: call.disposition,
        [engagementConfig.recording_url_property]: call.recording_url ?? "",
        body: `PayPhone call ${call.call_id} — ${call.duration_seconds}s`,
      },
    };
    const result = await this.client.createEngagement(engagement);
    return { ok: true, data: result };
  }
}

export const syncEngine = new SyncEngine();
