import type { SalesforceTokens } from "../lib/types.js";
import { refreshAccessToken } from "./oauth.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("token-store");

export class TokenStore {
  private tokens: SalesforceTokens | null = null;

  constructor() {
    const refreshToken = process.env.SF_REFRESH_TOKEN;
    const instanceUrl = process.env.SF_INSTANCE_URL;
    if (refreshToken && instanceUrl) {
      this.tokens = {
        access_token: "",
        refresh_token: refreshToken,
        instance_url: instanceUrl,
        issued_at: 0,
        expires_in: 0,
      };
    }
  }

  setTokens(tokens: SalesforceTokens): void {
    this.tokens = tokens;
    log.info({ instance_url: tokens.instance_url }, "Tokens updated");
  }

  getTokens(): SalesforceTokens | null {
    return this.tokens;
  }

  async getValidAccessToken(): Promise<string> {
    if (!this.tokens) {
      throw new Error("No Salesforce tokens configured. Run OAuth flow first.");
    }

    const expiresAt = this.tokens.issued_at + this.tokens.expires_in * 1000;
    const needsRefresh = !this.tokens.access_token || Date.now() >= expiresAt - 60_000;

    if (needsRefresh) {
      const refreshed = await refreshAccessToken(this.tokens.refresh_token);
      this.tokens = { ...this.tokens, ...refreshed };
    }

    return this.tokens.access_token;
  }

  getInstanceUrl(): string {
    if (!this.tokens?.instance_url) {
      throw new Error("Salesforce instance URL not configured");
    }
    return this.tokens.instance_url;
  }
}

export const tokenStore = new TokenStore();
