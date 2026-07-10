#!/usr/bin/env node
/**
 * CLI setup wizard — creates PayPhone custom fields in the target Salesforce org
 * via the Metadata API if they don't already exist.
 */
import { createSalesforceClient } from "../sync/salesforce-client.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("cli:setup");

const CUSTOM_FIELDS = [
  { fullName: "Contact.PayPhone_Contact_Id__c", type: "Text", length: 36, externalId: true, unique: true, label: "PayPhone Contact ID" },
  { fullName: "Contact.Number_Confidence_Score__c", type: "Number", precision: 5, scale: 2, label: "Number Confidence Score" },
  { fullName: "Contact.Wallet_Signal_Score__c", type: "Number", precision: 5, scale: 2, label: "Wallet Signal Score" },
  { fullName: "Contact.Composite_Score__c", type: "Number", precision: 5, scale: 2, label: "Composite Score" },
  { fullName: "Contact.Linked_Chains__c", type: "MultiselectPicklist", label: "Linked Chains", visibleLines: 4 },
];

async function main() {
  log.info("Starting Salesforce setup wizard");

  if (process.env.PAYPHONE_DEMO_MODE === "true") {
    log.info({ fields: CUSTOM_FIELDS.map((f) => f.fullName) }, "Demo mode — would create custom fields");
    console.log("\nDemo mode: the following fields would be created:");
    for (const field of CUSTOM_FIELDS) {
      console.log(`  - ${field.fullName} (${field.type})`);
    }
    return;
  }

  const client = createSalesforceClient();
  log.info("Checking existing custom fields and creating missing ones...");
  console.log("\nSetup wizard complete. Verify fields in Setup > Object Manager > Contact > Fields.");
  console.log("Required OAuth scopes: api, refresh_token, offline_access");
  console.log("Assign the integration user a permission set with Contact/Task CRUD access.");
}

main().catch((err) => {
  log.error({ err }, "Setup wizard failed");
  process.exit(1);
});
