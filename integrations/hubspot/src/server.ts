import "dotenv/config";
import express from "express";
import cors from "cors";
import crypto from "node:crypto";
import { logger } from "./lib/logger.js";
import { isAuthConfigured, buildAuthorizationUrl, exchangeCodeForTokens, tokenStore } from "./auth/oauth.js";
import { loadPropertyMapping } from "./lib/config.js";
import { syncEngine } from "./sync/engine.js";
import { handleHubSpotWebhook, handlePayPhoneWebhook } from "./webhooks/hubspot.js";
import { getWorkflowTriggerExamples } from "./workflows/triggers.js";
import type { PayPhoneContact } from "./lib/types.js";

const PORT = Number(process.env.PORT ?? 4021);
export const app = express();

app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    logger.info({ method: req.method, url: req.url, status: res.statusCode, duration_ms: Date.now() - start });
  });
  next();
});

let mappingLoaded = false;
try { loadPropertyMapping(); mappingLoaded = true; } catch { mappingLoaded = false; }

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "payphone-integration-hubspot",
    auth_configured: isAuthConfigured(),
    property_mapping_loaded: mappingLoaded,
    demo_mode: process.env.PAYPHONE_DEMO_MODE === "true",
  });
});

app.get("/auth/login", (_req, res) => res.redirect(buildAuthorizationUrl(crypto.randomUUID())));

app.get("/auth/callback", async (req, res) => {
  const code = req.query.code as string;
  if (!code) return res.status(400).json({ ok: false, error: "Missing code" });
  const tokens = await exchangeCodeForTokens(code);
  tokenStore.setTokens(tokens);
  res.json({ ok: true });
});

app.post("/api/sync/contact", async (req, res) => {
  res.json({ ok: true, data: await syncEngine.syncContact(req.body as PayPhoneContact) });
});

app.post("/api/sync/contacts/batch", async (req, res) => {
  res.json({ ok: true, data: await syncEngine.syncContactsBatch(req.body as PayPhoneContact[]) });
});

app.get("/api/workflows/examples", (_req, res) => {
  res.json({ ok: true, data: getWorkflowTriggerExamples() });
});

app.post("/webhooks/hubspot", handleHubSpotWebhook);
app.post("/webhooks/payphone", handlePayPhoneWebhook);

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => logger.info({ port: PORT }, "HubSpot integration started"));
}
