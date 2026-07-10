import { describe, it, expect, beforeAll, afterAll } from "vitest";

describe("smoke", () => {
  const PORT = 4020;
  const baseUrl = `http://localhost:${PORT}`;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    process.env.PAYPHONE_DEMO_MODE = "true";
    const { app } = await import("../../src/server.js");
    app.listen(PORT);
    await new Promise((r) => setTimeout(r, 500));
  });

  afterAll(() => {
    process.env.PAYPHONE_DEMO_MODE = "false";
  });

  it("health endpoint returns ok", async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.ok).toBe(true);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.service).toBe("payphone-integration-salesforce");
  });

  it("sync contact in demo mode", async () => {
    const res = await fetch(`${baseUrl}/api/sync/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contact_id: "pp_smoke_1",
        email: "smoke@payphone.cc",
        phone: "+15551234567",
        composite_score: 72,
        updated_at: new Date().toISOString(),
      }),
    });
    expect(res.ok).toBe(true);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.action).toBe("created");
  });
});
