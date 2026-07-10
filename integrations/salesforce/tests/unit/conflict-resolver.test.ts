import { describe, it, expect, beforeEach } from "vitest";
import { resolveConflict } from "../../src/sync/conflict-resolver.js";
import { loadFieldMapping } from "../../src/lib/config.js";
import type { PayPhoneContact } from "../../src/lib/types.js";

describe("conflict-resolver", () => {
  const mapping = loadFieldMapping();

  const baseContact: PayPhoneContact = {
    contact_id: "pp_123",
    email: "test@example.com",
    composite_score: 85,
    linked_chains: ["solana", "ethereum"],
    updated_at: "2026-01-15T10:00:00Z",
  };

  beforeEach(() => {});

  it("uses last-write-wins for score fields", () => {
    const sfRecord = {
      Composite_Score__c: 90,
      LastModifiedDate: "2026-01-15T12:00:00Z",
    };

    const { merged, conflicts } = resolveConflict(baseContact, sfRecord, mapping);
    expect(merged.composite_score).toBe(90);
    const scoreConflict = conflicts.find((c) => c.field === "composite_score");
    expect(scoreConflict).toBeDefined();
    expect(scoreConflict?.resolution).toBe("last_write_wins");
  });

  it("merges linked_chains with field-level merge", () => {
    const sfRecord = {
      Linked_Chains__c: "ethereum;avalanche",
      LastModifiedDate: "2026-01-10T10:00:00Z",
    };

    const { merged, conflicts } = resolveConflict(baseContact, sfRecord, mapping);
    expect(merged.linked_chains).toEqual(expect.arrayContaining(["solana", "ethereum", "avalanche"]));
    expect(conflicts.some((c) => c.field === "linked_chains")).toBe(true);
  });

  it("does not produce conflicts when values match", () => {
    const sfRecord = {
      Email: "test@example.com",
      Composite_Score__c: 85,
      LastModifiedDate: "2026-01-10T10:00:00Z",
    };

    const { conflicts } = resolveConflict(baseContact, sfRecord, mapping);
    const emailConflict = conflicts.find((c) => c.field === "email");
    expect(emailConflict).toBeUndefined();
  });
});
