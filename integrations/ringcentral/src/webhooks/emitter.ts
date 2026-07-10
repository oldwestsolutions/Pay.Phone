import { childLogger } from "../lib/logger.js";
import { demoMode } from "../lib/config.js";
import { callingService } from "../calling/service.js";

const log = childLogger("webhooks");

export async function emitPayPhoneEvent(type: string, payload: Record<string, unknown>) {
  if (demoMode()) {
    log.debug({ type, payload }, "Demo mode — PayPhone event emitted locally");
    return;
  }

  await fetch(`${process.env.PAYPHONE_API_URL}/api/events`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.PAYPHONE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ type, payload, timestamp: new Date().toISOString() }),
  });
}

export async function handleRingCentralWebhook(body: { event: string; body: Record<string, unknown> }) {
  log.info({ event: body.event }, "RingCentral webhook");

  if (body.event?.includes("telephony.sessions")) {
    const sessionId = body.body?.sessionId as string;
    const status = body.body?.status as string;

    if (status === "Disconnected") {
      const recordingUrl = sessionId ? await callingService.getRecordingUrl(sessionId) : undefined;
      await emitPayPhoneEvent("call.completed", {
        session_id: sessionId,
        recording_url: recordingUrl,
        status: "disconnected",
      });
    } else if (status === "Setup" || status === "Proceeding") {
      await emitPayPhoneEvent("call.started", { session_id: sessionId, status });
    }
  }

  if (body.event?.includes("porting")) {
    const orderId = body.body?.orderId as string;
    const { reconcilePortStatus, getAllPorts } = await import("../porting/state-machine.js");
    const port = getAllPorts().find((p) => p.ringcentral_order_id === orderId);
    if (port) await reconcilePortStatus(port.id);
  }

  return { ok: true };
}
