import type { ComplianceCheckResult } from "../lib/types.js";
import { demoMode } from "../lib/config.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("compliance");

export interface ComplianceCheckInput {
  contact_id: string;
  phone_number: string;
  action: "call" | "sms";
  org_id?: string;
}

/**
 * Every outbound call and SMS MUST pass through PayPhone.cc Compliance Service.
 * No local bypass flag — compliance.required is always enforced.
 */
export async function checkCompliance(input: ComplianceCheckInput): Promise<ComplianceCheckResult> {
  if (demoMode()) {
    log.debug({ input }, "Demo mode compliance check — allowed");
    return { allowed: true };
  }

  const url = process.env.PAYPHONE_COMPLIANCE_URL ?? `${process.env.PAYPHONE_API_URL}/api/compliance/check`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.PAYPHONE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    log.error({ status: res.status, contact_id: input.contact_id }, "Compliance service unreachable — blocking action");
    return { allowed: false, reason: "Compliance service unavailable — action blocked" };
  }

  const result = (await res.json()) as ComplianceCheckResult;
  if (!result.allowed) {
    log.warn({ contact_id: input.contact_id, reason: result.reason }, "Compliance check blocked action");
  }
  return result;
}

export async function requireCompliance(input: ComplianceCheckInput): Promise<void> {
  const result = await checkCompliance(input);
  if (!result.allowed) {
    throw new Error(result.reason ?? "Compliance check failed");
  }
}
