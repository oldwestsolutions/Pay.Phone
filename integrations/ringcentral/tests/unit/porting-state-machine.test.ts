import { describe, it, expect, beforeEach } from "vitest";
import {
  canTransition,
  createPortRequest,
  signLoa,
  submitPortToRingCentral,
  cancelPort,
  transitionPort,
  getPort,
} from "../../src/porting/state-machine.js";

describe("porting state machine", () => {
  beforeEach(() => {
    process.env.PAYPHONE_DEMO_MODE = "true";
    process.env.PORTING_ENCRYPTION_KEY = "test-key-for-unit-tests";
  });

  const baseInput = {
    org_id: "org_1",
    phone_numbers: ["+15551234567"],
    existing_carrier: "Verizon",
    account_number: "1234567890",
    btn: "+15559876543",
    authorized_signer_name: "Jane Doe",
    authorized_signer_email: "jane@example.com",
    service_address: { street: "1 Main", city: "Austin", state: "TX", zip: "78701", country: "US" },
  };

  it("allows valid transitions through happy path", async () => {
    const port = createPortRequest(baseInput);
    expect(port.status).toBe("draft");

    signLoa(port.id);
    expect(getPort(port.id)?.status).toBe("loa_pending");

    await submitPortToRingCentral(port.id);
    expect(getPort(port.id)?.status).toBe("submitted");
  });

  it("rejects invalid transitions", () => {
    const port = createPortRequest(baseInput);
    expect(() => transitionPort(port, "completed")).toThrow("Invalid port transition");
  });

  it("handles cancellation from submitted", async () => {
    const port = createPortRequest(baseInput);
    signLoa(port.id);
    await submitPortToRingCentral(port.id);
    cancelPort(port.id);
    expect(getPort(port.id)?.status).toBe("cancelled");
  });

  it("allows restart from rejected", () => {
    const port = createPortRequest(baseInput);
    transitionPort(port, "loa_pending");
    transitionPort(port, "submitted");
    transitionPort(port, "rejected", { rejection_reason: "BTN mismatch" });
    expect(canTransition("rejected", "draft")).toBe(true);
  });

  it("blocks submission without LOA", async () => {
    const port = createPortRequest(baseInput);
    await expect(submitPortToRingCentral(port.id)).rejects.toThrow("LOA must be signed");
  });

  it("encrypts account number at rest", () => {
    const port = createPortRequest(baseInput);
    expect(port.account_number_encrypted).not.toContain("1234567890");
    expect(port.account_number_encrypted).toContain(":");
  });
});

describe("transition matrix", () => {
  it("covers all rejection and cancellation paths", () => {
    expect(canTransition("submitted", "rejected")).toBe(true);
    expect(canTransition("pending", "cancelled")).toBe(true);
    expect(canTransition("foc_assigned", "completed")).toBe(true);
    expect(canTransition("completed", "cancelled")).toBe(false);
  });
});
