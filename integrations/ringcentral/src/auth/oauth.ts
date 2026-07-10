import { childLogger } from "../lib/logger.js";
import { demoMode } from "../lib/config.js";

const log = childLogger("auth");

export interface RingCentralTokens {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}

export async function loginWithJwt(): Promise<RingCentralTokens> {
  if (demoMode()) return { access_token: "demo", expires_in: 3600, token_type: "bearer" };

  const server = process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com";
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: process.env.RC_JWT_ASSERTION ?? "",
  });

  const res = await fetch(`${server}/restapi/oauth/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${process.env.RC_CLIENT_ID}:${process.env.RC_CLIENT_SECRET}`).toString("base64")}`,
    },
    body,
  });

  if (!res.ok) throw new Error(`RingCentral JWT login failed: ${res.status}`);
  return res.json() as Promise<RingCentralTokens>;
}

export function buildAuthorizationUrl(state: string): string {
  const server = process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com";
  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env.RC_CLIENT_ID ?? "",
    redirect_uri: process.env.RC_REDIRECT_URI ?? "",
    state,
  });
  return `${server}/restapi/oauth/authorize?${params}`;
}

export async function exchangeCodeForTokens(code: string): Promise<RingCentralTokens> {
  const server = process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com";
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: process.env.RC_REDIRECT_URI ?? "",
  });

  const res = await fetch(`${server}/restapi/oauth/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${process.env.RC_CLIENT_ID}:${process.env.RC_CLIENT_SECRET}`).toString("base64")}`,
    },
    body,
  });

  if (!res.ok) throw new Error(`RingCentral OAuth failed: ${res.status}`);
  return res.json() as Promise<RingCentralTokens>;
}

export class TokenStore {
  private tokens: RingCentralTokens | null = null;

  async getAccessToken(): Promise<string> {
    if (this.tokens?.access_token && Date.now() < (this.tokens as RingCentralTokens & { expires_at?: number }).expires_at! - 60_000) {
      return this.tokens.access_token;
    }
    if (process.env.RC_ACCESS_TOKEN) return process.env.RC_ACCESS_TOKEN;
    this.tokens = await loginWithJwt();
    (this.tokens as RingCentralTokens & { expires_at: number }).expires_at = Date.now() + this.tokens.expires_in * 1000;
    log.info("RingCentral access token obtained");
    return this.tokens.access_token;
  }

  setTokens(tokens: RingCentralTokens) {
    this.tokens = tokens;
  }
}

export const tokenStore = new TokenStore();
