import { describe, it, expect, beforeEach, vi } from "vitest";
import { checkCompliance } from "../../src/compliance/service.js";

describe("compliance service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.PAYPHONE_DEMO_MODE = "false";
    process.env.PAYPHONE_COMPLIANCE_URL = "https://api.payphone.cc/api/compliance/check";
    process.env.PAYPHONE_API_KEY = "test-key";
  });

  it("blocks when compliance service is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    const result = await checkCompliance({ contact_id: "pp_1", phone_number: "+15551234567", action: "call" });
    expect(result.allowed).toBe(false);
  });

  it("allows when compliance service approves", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ allowed: true }) }));
    const result = await checkCompliance({ contact_id: "pp_1", phone_number: "+15551234567", action: "sms" });
    expect(result.allowed).toBe(true);
  });

  it("blocks DNC matches", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ allowed: false, reason: "DNC list match", dnc_blocked: true }),
    }));
    const result = await checkCompliance({ contact_id: "pp_1", phone_number: "+15551234567", action: "call" });
    expect(result.allowed).toBe(false);
    expect(result.dnc_blocked).toBe(true);
  });
});
