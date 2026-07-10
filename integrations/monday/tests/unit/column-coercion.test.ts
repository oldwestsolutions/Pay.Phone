import { describe, it, expect } from "vitest";
import { coerceColumnValue } from "../../src/lib/config.js";

describe("column type coercion", () => {
  it("coerces numbers", () => {
    expect(coerceColumnValue("numbers", 85.5)).toBe('"85.5"');
  });

  it("coerces date", () => {
    const val = JSON.parse(coerceColumnValue("date", "2026-01-15T10:00:00Z"));
    expect(val.date).toBe("2026-01-15");
  });

  it("coerces status", () => {
    const val = JSON.parse(coerceColumnValue("status", "Ready to Call"));
    expect(val.label).toBe("Ready to Call");
  });

  it("coerces dropdown/tags", () => {
    const val = JSON.parse(coerceColumnValue("dropdown", ["solana", "ethereum"]));
    expect(val.labels).toEqual(["solana", "ethereum"]);
  });

  it("coerces checkbox", () => {
    const val = JSON.parse(coerceColumnValue("checkbox", true));
    expect(val.checked).toBe(true);
  });
});

describe("GraphQL mutation payload", () => {
  it("builds valid column value JSON", () => {
    const payload = coerceColumnValue("text", "pp_123");
    expect(JSON.parse(payload)).toBe("pp_123");
  });
});
