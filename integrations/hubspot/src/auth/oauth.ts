import { childLogger } from "../lib/logger.js";

const log = childLogger("auth");

const HS_AUTH_URL = "https://app.hubspot.com/oauth/authorize";
const HS_TOKEN_URL = "https://api.hubapi.com/oauth/v1/token";

export interface HubSpotTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export function isAuthConfigured(): boolean {
  return Boolean(process.env.HS_PRIVATE_APP_TOKEN || (process.env.HS_CLIENT_ID && process.env.HS_REFRESH_TOKEN));
}

export function buildAuthorizationUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.HS_CLIENT_ID ?? "",
    redirect_uri: process.env.HS_REDIRECT_URI ?? "http://localhost:4021/auth/callback",
    scope: [
      "crm.objects.contacts.read",
      "crm.objects.contacts.write",
      "crm.objects.deals.read",
      "crm.objects.deals.write",
      "crm.schemas.contacts.write",
    ].join(" "),
    state,
  });
  return `${HS_AUTH_URL}?${params}`;
}

export async function exchangeCodeForTokens(code: string): Promise<HubSpotTokens> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: process.env.HS_CLIENT_ID ?? "",
    client_secret: process.env.HS_CLIENT_SECRET ?? "",
    redirect_uri: process.env.HS_REDIRECT_URI ?? "",
    code,
  });

  const res = await fetch(HS_TOKEN_URL, { method: "POST", body });
  if (!res.ok) throw new Error(`HubSpot OAuth failed: ${res.status}`);
  return res.json() as Promise<HubSpotTokens>;
}

export async function refreshAccessToken(refreshToken: string): Promise<HubSpotTokens> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: process.env.HS_CLIENT_ID ?? "",
    client_secret: process.env.HS_CLIENT_SECRET ?? "",
    refresh_token: refreshToken,
  });
  const res = await fetch(HS_TOKEN_URL, { method: "POST", body });
  if (!res.ok) throw new Error(`HubSpot token refresh failed: ${res.status}`);
  return res.json() as Promise<HubSpotTokens>;
}

export class TokenStore {
  private accessToken = process.env.HS_PRIVATE_APP_TOKEN ?? "";
  private refreshToken = process.env.HS_REFRESH_TOKEN ?? "";
  private expiresAt = 0;

  setTokens(tokens: HubSpotTokens) {
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.expiresAt = Date.now() + tokens.expires_in * 1000;
    log.info("HubSpot tokens updated");
  }

  async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.expiresAt - 60_000) return this.accessToken;
    if (!this.refreshToken) {
      if (this.accessToken) return this.accessToken;
      throw new Error("No HubSpot credentials configured");
    }
    const tokens = await refreshAccessToken(this.refreshToken);
    this.setTokens(tokens);
    return this.accessToken;
  }
}

export const tokenStore = new TokenStore();
