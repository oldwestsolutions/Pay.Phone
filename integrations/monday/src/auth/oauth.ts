export function isAuthConfigured(): boolean {
  return Boolean(process.env.MONDAY_API_TOKEN || process.env.MONDAY_CLIENT_ID);
}

export function buildOAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.MONDAY_CLIENT_ID ?? "",
    redirect_uri: process.env.MONDAY_REDIRECT_URI ?? "http://localhost:4022/auth/callback",
    state,
  });
  return `https://auth.monday.com/oauth2/authorize?${params}`;
}

export async function exchangeCode(code: string): Promise<{ access_token: string }> {
  const res = await fetch("https://auth.monday.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.MONDAY_CLIENT_ID,
      client_secret: process.env.MONDAY_CLIENT_SECRET,
      redirect_uri: process.env.MONDAY_REDIRECT_URI,
      code,
    }),
  });
  if (!res.ok) throw new Error(`monday OAuth failed: ${res.status}`);
  return res.json() as Promise<{ access_token: string }>;
}
