import type { Request, Response } from "express";
import type { HubSpotWebhookEvent } from "../lib/types.js";
import { mapHubSpotToPayPhone, loadPropertyMapping } from "../lib/config.js";
import { createHubSpotClient } from "../sync/hubspot-client.js";
import { childLogger } from "../lib/logger.js";
import crypto from "node:crypto";

const log = childLogger("webhooks");

function verifyHubSpotSignature(req: Request): boolean {
  const secret = process.env.HS_APP_SECRET;
  if (!secret || process.env.PAYPHONE_DEMO_MODE === "true") return true;

  const signature = req.headers["x-hubspot-signature-v3"] as string;
  const timestamp = req.headers["x-hubspot-request-timestamp"] as string;
  if (!signature || !timestamp) return false;

  const source = `${req.method}${req.protocol}://${req.get("host")}${req.originalUrl}${JSON.stringify(req.body)}${timestamp}`;
  const hash = crypto.createHmac("sha256", secret).update(source).digest("base64");
  return hash === signature;
}

export async function handleHubSpotWebhook(req: Request, res: Response) {
  if (!verifyHubSpotSignature(req)) {
    return res.status(401).json({ ok: false, error: "Invalid signature" });
  }

  const events = (Array.isArray(req.body) ? req.body : [req.body]) as HubSpotWebhookEvent[];
  const mapping = loadPropertyMapping();
  const client = createHubSpotClient();
  const results = [];

  for (const event of events) {
    log.info({ type: event.subscriptionType, objectId: event.objectId }, "HubSpot webhook");

    if (event.subscriptionType === "contact.propertyChange") {
      const contact = await client.getContact(String(event.objectId));
      const payphoneFields = mapHubSpotToPayPhone(contact.properties, mapping.contact.hubspot_to_payphone);
      results.push({ objectId: event.objectId, mapped: payphoneFields });
    }
  }

  return res.json({ ok: true, data: results });
}

export async function handlePayPhoneWebhook(req: Request, res: Response) {
  const event = req.body as { type: string; payload: unknown };
  const { syncEngine } = await import("../sync/engine.js");

  switch (event.type) {
    case "call.completed":
      return res.json({ ok: true, data: await syncEngine.logCallEngagement(event.payload as Parameters<typeof syncEngine.logCallEngagement>[0]) });
    case "score.composite_updated":
      return res.json({ ok: true, data: await syncEngine.syncContact(event.payload as import("../lib/types.js").PayPhoneContact) });
    default:
      return res.status(400).json({ ok: false, error: "Unknown event" });
  }
}
