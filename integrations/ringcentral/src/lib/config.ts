export function demoMode(): boolean {
  return process.env.PAYPHONE_DEMO_MODE === "true";
}

export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.RC_JWT_ASSERTION ||
      process.env.RC_ACCESS_TOKEN ||
      (process.env.RC_CLIENT_ID && process.env.RC_CLIENT_SECRET)
  );
}
