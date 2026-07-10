import type { Request, Response } from "express";
import type { PayPhoneCallEvent, PayPhoneContact, PayPhoneWebhookEvent } from "../lib/types.js";
import { syncEngine } from "../sync/engine.js";
import { childLogger } from "../lib/logger.js";
import crypto from "node:crypto";

const log = childLogger("webhooks");

function verifyPayPhoneSignature(req: Request): boolean {
  const secret = process.env.PAYPHONE_WEBHOOK_SECRET;
  if (!secret || process.env.PAYPHONE_DEMO_MODE === "true") return true;

  const signature = req.headers["x-payphone-signature"] as string;
  if (!signature) return false;

  const payload = JSON.stringify(req.body);
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export async function handlePayPhoneWebhook(req: Request, res: Response) {
  if (!verifyPayPhoneSignature(req)) {
    log.warn("Invalid webhook signature");
    return res.status(401).json({ ok: false, error: "Invalid signature" });
  }

  const event = req.body as PayPhoneWebhookEvent;
  log.info({ type: event.type }, "PayPhone webhook received");

  try {
    switch (event.type) {
      case "call.completed": {
        const call = event.payload as unknown as PayPhoneCallEvent;
        const result = await syncEngine.logCallAsActivity(call);
        return res.json({ ok: true, data: result });
      }
      case "score.composite_updated": {
        const contact = event.payload as unknown as PayPhoneContact;
        const result = await syncEngine.syncContactToSalesforce(contact);
        return res.json({ ok: true, data: result });
      }
      case "wallet.linked": {
        const contact = event.payload as unknown as PayPhoneContact;
        const result = await syncEngine.syncContactToSalesforce(contact);
        return res.json({ ok: true, data: result });
      }
      default:
        return res.status(400).json({ ok: false, error: `Unknown event type: ${event.type}` });
    }
  } catch (err) {
    log.error({ err, type: event.type }, "Webhook handler failed");
    return res.status(500).json({ ok: false, error: "Internal error" });
  }
}

export async function handleSalesforcePlatformEvent(req: Request, res: Response) {
  const record = req.body as Record<string, unknown>;
  log.info({ record_id: record.Id }, "Salesforce platform event received");

  const payphoneContact: PayPhoneContact = {
    contact_id: (record.PayPhone_Contact_Id__c as string) ?? (record.Id as string),
    updated_at: new Date().toISOString(),
  };

  const result = await syncEngine.syncSalesforceToPayPhone(record, payphoneContact);
  return res.json({ ok: true, data: result });
}
