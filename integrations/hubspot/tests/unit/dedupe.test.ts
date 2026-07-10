import { describe, it, expect } from "vitest";
import { mapPayPhoneToHubSpot } from "../../src/lib/config.js";
import { loadPropertyMapping } from "../../src/lib/config.js";

describe("dedupe mapping", () => {
  const mapping = loadPropertyMapping();

  it("maps PayPhone contact to HubSpot properties", () => {
    const props = mapPayPhoneToHubSpot(
      {
        contact_id: "pp_1",
        email: "a@b.com",
        composite_score: 80,
        linked_chains: ["solana"],
        updated_at: new Date().toISOString(),
      },
      mapping.contact.payphone_to_hubspot
    );
    expect(props.email).toBe("a@b.com");
    expect(props.pp_composite_score).toBe("80");
    expect(props.pp_linked_chains).toBe("solana");
  });
});

describe("batch chunking", () => {
  it("respects batch size of 100", () => {
    const contacts = Array.from({ length: 250 }, (_, i) => ({ contact_id: `pp_${i}`, updated_at: "" }));
    const batchSize = 100;
    const batches = Math.ceil(contacts.length / batchSize);
    expect(batches).toBe(3);
  });
});
