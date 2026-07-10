import type { HubSpotContact, HubSpotEngagement, PayPhoneContact } from "../lib/types.js";
import { tokenStore } from "../auth/oauth.js";
import { demoMode } from "../lib/config.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("hubspot-client");
const BASE = "https://api.hubapi.com";

export class HubSpotClient {
  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (demoMode()) {
      log.debug({ method, path }, "Demo mode — skipping HubSpot API");
      return {} as T;
    }

    const token = await tokenStore.getAccessToken();
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text();
      log.error({ method, path, status: res.status, body: text }, "HubSpot API error");
      throw new Error(`HubSpot ${method} ${path} failed: ${res.status}`);
    }

    if (res.status === 204) return {} as T;
    return res.json() as Promise<T>;
  }

  async searchByDedupeKeys(email?: string, phone?: string): Promise<HubSpotContact | null> {
    const filters: { propertyName: string; operator: string; value: string }[] = [];
    if (email) filters.push({ propertyName: "email", operator: "EQ", value: email });
    if (phone) filters.push({ propertyName: "phone", operator: "EQ", value: phone });
    if (filters.length === 0) return null;

    const result = await this.request<{ results: HubSpotContact[] }>("POST", "/crm/v3/objects/contacts/search", {
      filterGroups: [{ filters }],
      limit: 1,
    });
    return result.results?.[0] ?? null;
  }

  async createContact(properties: Record<string, string>): Promise<HubSpotContact> {
    return this.request<HubSpotContact>("POST", "/crm/v3/objects/contacts", { properties });
  }

  async updateContact(id: string, properties: Record<string, string>): Promise<HubSpotContact> {
    return this.request<HubSpotContact>("PATCH", `/crm/v3/objects/contacts/${id}`, { properties });
  }

  async batchUpdate(inputs: { id: string; properties: Record<string, string> }[]): Promise<{ results: HubSpotContact[] }> {
    return this.request("POST", "/crm/v3/objects/contacts/batch/update", { inputs });
  }

  async batchCreate(inputs: { properties: Record<string, string> }[]): Promise<{ results: HubSpotContact[] }> {
    return this.request("POST", "/crm/v3/objects/contacts/batch/create", { inputs });
  }

  async createEngagement(engagement: HubSpotEngagement): Promise<unknown> {
    return this.request("POST", "/engagements/v1/engagements", engagement);
  }

  async getContact(id: string): Promise<HubSpotContact> {
    return this.request<HubSpotContact>("GET", `/crm/v3/objects/contacts/${id}?properties=email,phone,firstname,lastname,pp_composite_score,pp_linked_chains`);
  }
}

export function createHubSpotClient(): HubSpotClient {
  return new HubSpotClient();
}

export async function syncContactsBatch(contacts: PayPhoneContact[], mapFn: (c: PayPhoneContact) => Record<string, string>): Promise<{ created: number; updated: number }> {
  const client = createHubSpotClient();
  const batchSize = Number(process.env.HS_BATCH_SIZE ?? 100);
  let created = 0;
  let updated = 0;

  for (let i = 0; i < contacts.length; i += batchSize) {
    const chunk = contacts.slice(i, i + batchSize);
    const toCreate: { properties: Record<string, string> }[] = [];
    const toUpdate: { id: string; properties: Record<string, string> }[] = [];

    for (const contact of chunk) {
      const properties = mapFn(contact);
      const existing = await client.searchByDedupeKeys(contact.email, contact.phone);
      if (existing?.id) {
        toUpdate.push({ id: existing.id, properties });
      } else {
        toCreate.push({ properties });
      }
    }

    if (toCreate.length > 0) {
      await client.batchCreate(toCreate);
      created += toCreate.length;
    }
    if (toUpdate.length > 0) {
      await client.batchUpdate(toUpdate);
      updated += toUpdate.length;
    }
  }

  return { created, updated };
}
