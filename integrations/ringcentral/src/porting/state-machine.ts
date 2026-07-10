import type { PortInRequest, PortStatus } from "../lib/types.js";
import { encryptSensitive, redactForLog } from "./encryption.js";
import { childLogger } from "../lib/logger.js";
import { demoMode } from "../lib/config.js";
import { tokenStore } from "../auth/oauth.js";
import crypto from "node:crypto";

const log = childLogger("porting");

const VALID_TRANSITIONS: Record<PortStatus, PortStatus[]> = {
  draft: ["loa_pending", "cancelled"],
  loa_pending: ["submitted", "cancelled"],
  submitted: ["pending", "rejected", "cancelled"],
  pending: ["foc_assigned", "rejected", "cancelled"],
  foc_assigned: ["completed", "rejected", "cancelled"],
  completed: [],
  rejected: ["draft"],
  cancelled: ["draft"],
};

const portOrders = new Map<string, PortInRequest>();

export function canTransition(from: PortStatus, to: PortStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionPort(port: PortInRequest, to: PortStatus, meta?: { foc_date?: string; rejection_reason?: string }): PortInRequest {
  if (!canTransition(port.status, to)) {
    throw new Error(`Invalid port transition: ${port.status} → ${to}`);
  }
  port.status = to;
  port.updated_at = new Date().toISOString();
  if (meta?.foc_date) port.foc_date = meta.foc_date;
  if (meta?.rejection_reason) port.rejection_reason = meta.rejection_reason;
  log.info({ port_id: port.id, status: to }, "Port status transition");
  return port;
}

export function createPortRequest(input: Omit<PortInRequest, "id" | "status" | "account_number_encrypted" | "created_at" | "updated_at"> & { account_number: string }): PortInRequest {
  const port: PortInRequest = {
    ...input,
    id: crypto.randomUUID(),
    account_number_encrypted: encryptSensitive(input.account_number),
    status: "draft",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  log.info({ port_id: port.id, account: redactForLog(input.account_number) }, "Port request created");
  portOrders.set(port.id, port);
  return port;
}

export function signLoa(portId: string): PortInRequest {
  const port = portOrders.get(portId);
  if (!port) throw new Error(`Port ${portId} not found`);
  port.loa_signed_at = new Date().toISOString();
  return transitionPort(port, "loa_pending");
}

export async function submitPortToRingCentral(portId: string): Promise<PortInRequest> {
  const port = portOrders.get(portId);
  if (!port) throw new Error(`Port ${portId} not found`);
  if (!port.loa_signed_at) throw new Error("LOA must be signed before submission");

  if (demoMode()) {
    port.ringcentral_order_id = `rc_demo_${portId}`;
    return transitionPort(port, "submitted");
  }

  const token = await tokenStore.getAccessToken();
  const server = process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com";

  const res = await fetch(`${server}/restapi/v1.0/account/~/phone-number/porting`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      phoneNumbers: port.phone_numbers,
      carrier: port.existing_carrier,
      billingTelephoneNumber: port.btn,
    }),
  });

  if (!res.ok) throw new Error(`RingCentral port submission failed: ${res.status}`);
  const data = (await res.json()) as { id: string };
  port.ringcentral_order_id = data.id;
  return transitionPort(port, "submitted");
}

export async function reconcilePortStatus(portId: string): Promise<PortInRequest> {
  const port = portOrders.get(portId);
  if (!port?.ringcentral_order_id) throw new Error(`Port ${portId} not submitted`);

  if (demoMode()) return port;

  const token = await tokenStore.getAccessToken();
  const server = process.env.RC_SERVER_URL ?? "https://platform.ringcentral.com";
  const res = await fetch(`${server}/restapi/v1.0/account/~/phone-number/porting/${port.ringcentral_order_id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) throw new Error(`Port status poll failed: ${res.status}`);
  const data = (await res.json()) as { status: string; focDate?: string; errors?: { message: string }[] };

  switch (data.status) {
    case "Pending":
      return transitionPort(port, "pending");
    case "FOC":
      return transitionPort(port, "foc_assigned", { foc_date: data.focDate });
    case "Completed":
      await triggerNumberScoring(port);
      return transitionPort(port, "completed");
    case "Rejected":
      return transitionPort(port, "rejected", { rejection_reason: data.errors?.[0]?.message ?? "Unknown rejection" });
    default:
      return port;
  }
}

async function triggerNumberScoring(port: PortInRequest) {
  log.info({ port_id: port.id, numbers: port.phone_numbers }, "Triggering number scoring for ported numbers");
  if (demoMode()) return;

  await fetch(`${process.env.PAYPHONE_API_URL}/api/scoring/number/rescore`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.PAYPHONE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ phone_numbers: port.phone_numbers, reason: "port_completed" }),
  });
}

export function cancelPort(portId: string): PortInRequest {
  const port = portOrders.get(portId);
  if (!port) throw new Error(`Port ${portId} not found`);
  return transitionPort(port, "cancelled");
}

export function getPort(portId: string): PortInRequest | undefined {
  return portOrders.get(portId);
}

export function getAllPorts(): PortInRequest[] {
  return [...portOrders.values()];
}

export function startReconciliationLoop(intervalMs = Number(process.env.PORTING_RECONCILE_INTERVAL_MS ?? 3_600_000)) {
  setInterval(async () => {
    for (const port of getAllPorts()) {
      if (["submitted", "pending", "foc_assigned"].includes(port.status)) {
        try {
          await reconcilePortStatus(port.id);
        } catch (err) {
          log.error({ port_id: port.id, err }, "Reconciliation failed");
        }
      }
    }
  }, intervalMs);
  log.info({ intervalMs }, "Port reconciliation loop started");
}
