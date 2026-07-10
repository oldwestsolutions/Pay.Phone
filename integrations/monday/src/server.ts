import "dotenv/config";
import express from "express";
import cors from "cors";
import { logger } from "./lib/logger.js";
import { isAuthConfigured } from "./auth/oauth.js";
import { loadBoardMapping } from "./lib/config.js";
import { complexityBudget } from "./lib/complexity-budget.js";
import { syncEngine } from "./sync/engine.js";
import { handleMondayWebhook, handlePayPhoneWebhook } from "./webhooks/handlers.js";
import { discoverBoardMapping } from "./sync/discovery.js";
import type { PayPhoneContact } from "./lib/types.js";

const PORT = Number(process.env.PORT ?? 4022);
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
    service: "payphone-integration-monday",
    auth_configured: isAuthConfigured(),
    complexity: complexityBudget.getStatus(),
    demo_mode: process.env.PAYPHONE_DEMO_MODE === "true",
  });
});

app.post("/api/sync/contact", async (req, res) => {
  res.json({ ok: true, data: await syncEngine.syncContactToBoard(req.body as PayPhoneContact, req.query.org as string) });
});

app.get("/api/discover/:boardId", async (req, res) => {
  res.json({ ok: true, data: await discoverBoardMapping(req.params.boardId) });
});

app.post("/webhooks/monday", handleMondayWebhook);
app.post("/webhooks/payphone", handlePayPhoneWebhook);

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => logger.info({ port: PORT }, "monday.com integration started"));
}
