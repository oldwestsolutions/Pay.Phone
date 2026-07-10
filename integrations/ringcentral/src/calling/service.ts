import type { CallSession, ClickToDialRequest } from "../lib/types.js";
import { requireCompliance } from "../compliance/service.js";
import { tokenStore } from "../auth/oauth.js";
import { demoMode } from "../lib/config.js";
import { childLogger } from "../lib/logger.js";
import { emitPayPhoneEvent } from "../webhooks/emitter.js";

const log = childLogger("calling");

export class CallingService {
  async clickToDial(request: ClickToDialRequest): Promise<CallSession> {
    await requireCompliance({
      contact_id: request.contact_id,
      phone_number: request.phone_number,
      action: "call",
    });

    if (demoMode()) {
      const session: CallSession = { session_id: `demo_${Date.now()}`, status: "started" };
      await emitPayPhoneEvent("call.started", { ...request, session_id: session.session_id });
      return session;
    }

    const token = await tokenStore.getAccessToken();
    const server = process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com";

    const res = await fetch(`${server}/restapi/v1.0/account/~/extension/~/ring-out`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: { phoneNumber: process.env.RC_FROM_NUMBER },
        to: { phoneNumber: request.phone_number },
      }),
    });

    if (!res.ok) throw new Error(`RingCentral ring-out failed: ${res.status}`);
    const data = (await res.json()) as { id: string; status: { callStatus: string } };

    const session: CallSession = {
      session_id: data.id,
      status: "started",
    };

    await emitPayPhoneEvent("call.started", { contact_id: request.contact_id, session_id: session.session_id });
    log.info({ session_id: session.session_id, contact_id: request.contact_id }, "Call initiated");
    return session;
  }

  async getRecordingUrl(sessionId: string): Promise<string | undefined> {
    if (demoMode()) return `https://recordings.demo.payphone.cc/${sessionId}`;

    const token = await tokenStore.getAccessToken();
    const server = process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com";
    const res = await fetch(`${server}/restapi/v1.0/account/~/recording/${sessionId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) return undefined;
    const data = (await res.json()) as { contentUri?: string };
    return data.contentUri;
  }

  getWebRtcConfig() {
    return {
      sdk: "ringcentral-embeddable",
      clientId: process.env.RC_CLIENT_ID,
      server: process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com",
      note: "Browser dialer loads RingCentral Embeddable SDK; this endpoint provides init config only",
    };
  }
}

export const callingService = new CallingService();
