import type { PayPhoneContact, SyncContext, SyncResult } from "./types.js";
import { createAdapter, demoMode, loadFieldMapping, mapPayPhoneToSalesforce } from "./config.js";
import type { SalesforceClient } from "../sync/salesforce-client.js";

export function createContactSyncAdapter(client: SalesforceClient) {
  const mapping = loadFieldMapping();

  return createAdapter("salesforce-contact", {
    supports(entityType: string) {
      return entityType === "contact" || entityType === "lead";
    },

    async validate(contact: PayPhoneContact) {
      if (!contact.contact_id) return { valid: false, error: "contact_id is required" };
      const hasDedupeKey = mapping.dedupe_keys.some((key) => {
        const value = contact[key as keyof PayPhoneContact];
        return value !== undefined && value !== "";
      });
      if (!hasDedupeKey) {
        return { valid: false, error: "At least one dedupe key (email or phone) is required" };
      }
      return { valid: true };
    },

    async estimate(contacts: PayPhoneContact[]) {
      const batchSize = 200;
      return {
        batchSize,
        apiCalls: Math.ceil(contacts.length / batchSize) * 2,
      };
    },

    async execute(contact: PayPhoneContact, ctx: SyncContext): Promise<SyncResult> {
      const validation = await this.validate(contact);
      if (!validation.valid) {
        return { ok: false, action: "skipped", error: validation.error };
      }

      if (ctx.demoMode || demoMode()) {
        return {
          ok: true,
          action: "created",
          externalId: `sf_demo_${contact.contact_id}`,
          data: mapPayPhoneToSalesforce(contact, mapping.contact.payphone_to_salesforce),
        };
      }

      const record = mapPayPhoneToSalesforce(contact, mapping.contact.payphone_to_salesforce);
      record[mapping.external_id_field] = contact.contact_id;

      const existing = await client.findByExternalId(contact.contact_id);
      if (existing?.Id) {
        const updated = await client.upsertContact(existing.Id, record);
        return { ok: true, action: "updated", externalId: updated.Id, data: updated };
      }

      const duplicate = await client.findByDedupeKeys({
        email: contact.email,
        phone: contact.phone,
      });
      if (duplicate?.Id) {
        const updated = await client.upsertContact(duplicate.Id, record);
        return { ok: true, action: "updated", externalId: updated.Id, data: updated };
      }

      const created = await client.createContact(record);
      return { ok: true, action: "created", externalId: created.Id, data: created };
    },
  });
}
