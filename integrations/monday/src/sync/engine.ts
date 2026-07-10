import type { PayPhoneContact } from "../lib/types.js";
import { buildColumnValues, demoMode, loadBoardMapping } from "../lib/config.js";
import { createMondayClient } from "../graphql/client.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("sync-engine");

export class SyncEngine {
  private client = createMondayClient();
  private mapping = loadBoardMapping();

  getOrgConfig(orgKey = "default") {
    const config = this.mapping.organizations[orgKey];
    if (!config) throw new Error(`No board mapping for org: ${orgKey}`);
    return config;
  }

  async syncContactToBoard(contact: PayPhoneContact, orgKey = "default") {
    const org = this.getOrgConfig(orgKey);
    const itemName = [contact.first_name, contact.last_name].filter(Boolean).join(" ") || contact.contact_id;
    const columnValues = buildColumnValues(contact, org.columns);

    if (demoMode()) {
      return { ok: true, action: "created" as const, itemId: `demo_${contact.contact_id}`, columnValues };
    }

    const result = await this.client.createItem(org.board_id, org.group_id, itemName, columnValues);
    log.info({ contact_id: contact.contact_id, board_id: org.board_id }, "Item created");
    return { ok: true, action: "created" as const, data: result };
  }

  async updateItemColumns(itemId: string, contact: PayPhoneContact, orgKey = "default") {
    const org = this.getOrgConfig(orgKey);
    const columnValues = buildColumnValues(contact, org.columns);

    if (demoMode()) {
      return { ok: true, action: "updated" as const, itemId, columnValues };
    }

    for (const [columnId, value] of Object.entries(columnValues)) {
      await this.client.changeColumnValue(org.board_id, itemId, columnId, value);
    }
    return { ok: true, action: "updated" as const, itemId };
  }

  async handleDialQueueTrigger(itemId: string, statusLabel: string, orgKey = "default") {
    const org = this.getOrgConfig(orgKey);
    if (statusLabel !== org.dial_queue.ready_status_label) {
      return { ok: true, action: "skipped" as const };
    }

    log.info({ itemId, status: statusLabel }, "Pushing to PayPhone dial queue");
    const payphoneUrl = `${process.env.PAYPHONE_API_URL}/api/dial-queue/enqueue`;
    if (demoMode()) {
      return { ok: true, action: "enqueued" as const, itemId };
    }

    const res = await fetch(payphoneUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PAYPHONE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ monday_item_id: itemId, source: "monday" }),
    });

    if (!res.ok) throw new Error(`PayPhone dial queue enqueue failed: ${res.status}`);
    return { ok: true, action: "enqueued" as const, itemId };
  }
}

export const syncEngine = new SyncEngine();
