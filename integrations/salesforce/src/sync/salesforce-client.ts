import type { SalesforceRecord } from "../lib/types.js";
import { tokenStore } from "../auth/token-store.js";
import { demoMode } from "../lib/config.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("salesforce-client");

export interface SalesforceClientOptions {
  apiVersion?: string;
  externalIdField?: string;
}

export class SalesforceClient {
  private apiVersion: string;
  private externalIdField: string;

  constructor(options: SalesforceClientOptions = {}) {
    this.apiVersion = options.apiVersion ?? process.env.SF_API_VERSION ?? "62.0";
    this.externalIdField = options.externalIdField ?? process.env.SF_EXTERNAL_ID_FIELD ?? "PayPhone_Contact_Id__c";
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (demoMode()) {
      log.debug({ method, path }, "Demo mode — skipping Salesforce API call");
      return {} as T;
    }

    const accessToken = await tokenStore.getValidAccessToken();
    const instanceUrl = tokenStore.getInstanceUrl();
    const url = `${instanceUrl}/services/data/v${this.apiVersion}${path}`;

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text();
      log.error({ method, path, status: res.status, body: text }, "Salesforce API error");
      throw new Error(`Salesforce API ${method} ${path} failed: ${res.status}`);
    }

    if (res.status === 204) return {} as T;
    return (await res.json()) as T;
  }

  async findByExternalId(contactId: string): Promise<SalesforceRecord | null> {
    const soql = `SELECT Id, Email, Phone, FirstName, LastName FROM Contact WHERE ${this.externalIdField} = '${contactId.replace(/'/g, "\\'")}' LIMIT 1`;
    const result = await this.request<{ records: SalesforceRecord[] }>("GET", `/query?q=${encodeURIComponent(soql)}`);
    return result.records?.[0] ?? null;
  }

  async findByDedupeKeys(keys: { email?: string; phone?: string }): Promise<SalesforceRecord | null> {
    const conditions: string[] = [];
    if (keys.email) conditions.push(`Email = '${keys.email.replace(/'/g, "\\'")}'`);
    if (keys.phone) conditions.push(`Phone = '${keys.phone.replace(/'/g, "\\'")}'`);
    if (conditions.length === 0) return null;

    const soql = `SELECT Id, Email, Phone FROM Contact WHERE (${conditions.join(" OR ")}) LIMIT 1`;
    const result = await this.request<{ records: SalesforceRecord[] }>("GET", `/query?q=${encodeURIComponent(soql)}`);
    return result.records?.[0] ?? null;
  }

  async createContact(record: Record<string, unknown>): Promise<SalesforceRecord> {
    return this.request<SalesforceRecord>("POST", "/sobjects/Contact", record);
  }

  async upsertContact(id: string, record: Record<string, unknown>): Promise<SalesforceRecord> {
    await this.request("PATCH", `/sobjects/Contact/${id}`, record);
    return { Id: id, ...record };
  }

  async createTask(task: Record<string, unknown>): Promise<SalesforceRecord> {
    return this.request<SalesforceRecord>("POST", "/sobjects/Task", task);
  }

  async upsertByExternalId(record: Record<string, unknown>): Promise<SalesforceRecord> {
    const externalId = record[this.externalIdField] as string;
    return this.request<SalesforceRecord>(
      "PATCH",
      `/sobjects/Contact/${this.externalIdField}/${externalId}`,
      record
    );
  }
}

export function createSalesforceClient(options?: SalesforceClientOptions): SalesforceClient {
  return new SalesforceClient(options);
}
