import type { SalesforceTokens } from "../lib/types.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("auth");

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  loginUrl: string;
}

export function getOAuthConfig(): OAuthConfig {
  return {
    clientId: process.env.SF_CLIENT_ID ?? "",
    clientSecret: process.env.SF_CLIENT_SECRET ?? "",
    redirectUri: process.env.SF_REDIRECT_URI ?? "http://localhost:4020/auth/callback",
    loginUrl: process.env.SF_LOGIN_URL ?? "https://login.salesforce.com",
  };
}

export function isAuthConfigured(): boolean {
  const config = getOAuthConfig();
  return Boolean(
    config.clientId &&
      config.clientSecret &&
      (process.env.SF_REFRESH_TOKEN || process.env.SF_INSTANCE_URL)
  );
}

export function buildAuthorizationUrl(state: string): string {
  const config = getOAuthConfig();
  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: "api refresh_token offline_access",
    state,
  });
  return `${config.loginUrl}/services/oauth2/authorize?${params}`;
}

export async function exchangeCodeForTokens(code: string): Promise<SalesforceTokens> {
  const config = getOAuthConfig();
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
  });

  const res = await fetch(`${config.loginUrl}/services/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    const text = await res.text();
    log.error({ status: res.status, body: text }, "OAuth token exchange failed");
    throw new Error(`Salesforce OAuth exchange failed: ${res.status}`);
  }

  const data = (await res.json()) as SalesforceTokens & { issued_at: string };
  return {
    ...data,
    issued_at: Number(data.issued_at),
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<SalesforceTokens> {
  const config = getOAuthConfig();
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: config.clientId,
    client_secret: config.clientSecret,
  });

  const res = await fetch(`${config.loginUrl}/services/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    throw new Error(`Salesforce token refresh failed: ${res.status}`);
  }

  const data = (await res.json()) as SalesforceTokens & { issued_at: string };
  return {
    ...data,
    refresh_token: refreshToken,
    issued_at: Number(data.issued_at),
  };
}
