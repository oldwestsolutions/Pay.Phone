import "dotenv/config";
import express from "express";
import cors from "cors";
import crypto from "node:crypto";
import { logger } from "./lib/logger.js";
import { isAuthConfigured } from "./lib/config.js";
import { callingService } from "./calling/service.js";
import { smsService } from "./sms/service.js";
import {
  createPortRequest,
  signLoa,
  submitPortToRingCentral,
  cancelPort,
  getPort,
  startReconciliationLoop,
} from "./porting/state-machine.js";
import { buildAuthorizationUrl, exchangeCodeForTokens, tokenStore } from "./auth/oauth.js";
import { handleRingCentralWebhook } from "./webhooks/emitter.js";
import type { ClickToDialRequest, SmsRequest } from "./lib/types.js";

const PORT = Number(process.env.PORT ?? 4023);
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

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "payphone-integration-ringcentral",
    auth_configured: isAuthConfigured(),
    compliance_enforced: true,
    demo_mode: process.env.PAYPHONE_DEMO_MODE === "true",
  });
});

app.get("/auth/login", (_req, res) => res.redirect(buildAuthorizationUrl(crypto.randomUUID())));

app.get("/auth/callback", async (req, res) => {
  const tokens = await exchangeCodeForTokens(req.query.code as string);
  tokenStore.setTokens(tokens);
  res.json({ ok: true });
});

app.get("/api/calling/webrtc-config", (_req, res) => {
  res.json({ ok: true, data: callingService.getWebRtcConfig() });
});

app.post("/api/calling/click-to-dial", async (req, res) => {
  try {
    const session = await callingService.clickToDial(req.body as ClickToDialRequest);
    res.json({ ok: true, data: session });
  } catch (err) {
    res.status(403).json({ ok: false, error: (err as Error).message });
  }
});

app.post("/api/sms/send", async (req, res) => {
  try {
    const result = await smsService.send(req.body as SmsRequest);
    res.json({ ok: true, data: result });
  } catch (err) {
    res.status(403).json({ ok: false, error: (err as Error).message });
  }
});

app.post("/api/porting/request", (req, res) => {
  const port = createPortRequest(req.body);
  res.json({ ok: true, data: { id: port.id, status: port.status } });
});

app.post("/api/porting/:id/sign-loa", (req, res) => {
  try {
    const port = signLoa(req.params.id);
    res.json({ ok: true, data: port });
  } catch (err) {
    res.status(400).json({ ok: false, error: (err as Error).message });
  }
});

app.post("/api/porting/:id/submit", async (req, res) => {
  try {
    const port = await submitPortToRingCentral(req.params.id);
    res.json({ ok: true, data: port });
  } catch (err) {
    res.status(400).json({ ok: false, error: (err as Error).message });
  }
});

app.post("/api/porting/:id/cancel", (req, res) => {
  try {
    const port = cancelPort(req.params.id);
    res.json({ ok: true, data: port });
  } catch (err) {
    res.status(400).json({ ok: false, error: (err as Error).message });
  }
});

app.get("/api/porting/:id", (req, res) => {
  const port = getPort(req.params.id);
  if (!port) return res.status(404).json({ ok: false, error: "Not found" });
  const { account_number_encrypted: _, ...safe } = port;
  res.json({ ok: true, data: safe });
});

app.post("/webhooks/ringcentral", async (req, res) => {
  const result = await handleRingCentralWebhook(req.body);
  res.json(result);
});

if (process.env.NODE_ENV !== "test") {
  startReconciliationLoop();
  app.listen(PORT, () => logger.info({ port: PORT }, "RingCentral integration started"));
}
