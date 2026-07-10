import type { SmsRequest } from "../lib/types.js";
import { requireCompliance } from "../compliance/service.js";
import { tokenStore } from "../auth/oauth.js";
import { demoMode } from "../lib/config.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("sms");

export class SmsService {
  async send(request: SmsRequest) {
    await requireCompliance({
      contact_id: request.contact_id,
      phone_number: request.to_number,
      action: "sms",
    });

    if (demoMode()) {
      log.info({ to: request.to_number }, "Demo SMS sent");
      return { ok: true, message_id: `demo_sms_${Date.now()}` };
    }

    const token = await tokenStore.getAccessToken();
    const server = process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com";

    const res = await fetch(`${server}/restapi/v1.0/account/~/extension/~/sms`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: { phoneNumber: request.from_number },
        to: [{ phoneNumber: request.to_number }],
        text: request.text,
      }),
    });

    if (!res.ok) throw new Error(`RingCentral SMS failed: ${res.status}`);
    const data = (await res.json()) as { id: number };
    return { ok: true, message_id: String(data.id) };
  }
}

export const smsService = new SmsService();
