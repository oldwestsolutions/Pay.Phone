import type { Request, Response } from "express";
import { syncEngine } from "../sync/engine.js";
import { childLogger } from "../lib/logger.js";
import type { PayPhoneContact } from "../lib/types.js";

const log = childLogger("webhooks");

export async function handleMondayWebhook(req: Request, res: Response) {
  const event = req.body as { type: string; pulseId?: number; columnId?: string; value?: { label?: { text: string } } };
  log.info({ type: event.type, pulseId: event.pulseId }, "monday webhook");

  if (event.type === "update_column_value" && event.value?.label?.text) {
    const result = await syncEngine.handleDialQueueTrigger(String(event.pulseId), event.value.label.text);
    return res.json({ ok: true, data: result });
  }

  return res.json({ ok: true, data: { action: "ignored" } });
}

export async function handlePayPhoneWebhook(req: Request, res: Response) {
  const event = req.body as { type: string; payload: PayPhoneContact & { monday_item_id?: string } };

  if (event.type === "score.composite_updated" || event.type === "call.completed") {
    if (event.payload.monday_item_id) {
      return res.json({ ok: true, data: await syncEngine.updateItemColumns(event.payload.monday_item_id, event.payload) });
    }
    return res.json({ ok: true, data: await syncEngine.syncContactToBoard(event.payload) });
  }

  return res.status(400).json({ ok: false, error: "Unknown event" });
}
