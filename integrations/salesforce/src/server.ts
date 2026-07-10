import "dotenv/config";
import express from "express";
import cors from "cors";
import { logger } from "./lib/logger.js";
import { healthHandler } from "./lib/health.js";
import { isAuthConfigured, buildAuthorizationUrl, exchangeCodeForTokens } from "./auth/oauth.js";
import { tokenStore } from "./auth/token-store.js";
import { loadFieldMapping } from "./lib/config.js";
import { syncEngine } from "./sync/engine.js";
import { handlePayPhoneWebhook, handleSalesforcePlatformEvent } from "./webhooks/payphone.js";
import type { PayPhoneContact } from "./lib/types.js";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT ?? 4020);
const app = express();

app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    logger.info({ method: req.method, url: req.url, status: res.statusCode, duration_ms: Date.now() - start });
  });
  next();
});

let fieldMappingLoaded = false;
try {
  loadFieldMapping();
  fieldMappingLoaded = true;
} catch {
  fieldMappingLoaded = false;
}

app.get("/health", healthHandler(() => ({
  authConfigured: isAuthConfigured(),
  fieldMappingLoaded,
})));

app.get("/auth/login", (_req, res) => {
  const state = crypto.randomUUID();
  res.redirect(buildAuthorizationUrl(state));
});

app.get("/auth/callback", async (req, res) => {
  const code = req.query.code as string;
  if (!code) {
    return res.status(400).json({ ok: false, error: "Missing authorization code" });
  }
  try {
    const tokens = await exchangeCodeForTokens(code);
    tokenStore.setTokens(tokens);
    res.json({ ok: true, data: { instance_url: tokens.instance_url } });
  } catch (err) {
    res.status(500).json({ ok: false, error: (err as Error).message });
  }
});

app.post("/api/sync/contact", async (req, res) => {
  const contact = req.body as PayPhoneContact;
  const result = await syncEngine.syncContactToSalesforce(contact);
  res.json({ ok: result.ok, data: result });
});

app.post("/webhooks/payphone", handlePayPhoneWebhook);
app.post("/webhooks/salesforce/platform-event", handleSalesforcePlatformEvent);

export { app };

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    logger.info({ port: PORT, min_poll_ms: syncEngine.getMinPollInterval() }, "Salesforce integration started");
  });
}
