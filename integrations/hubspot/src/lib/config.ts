import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import type { PayPhoneContact, PropertyMappingConfig } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function loadPropertyMapping(): PropertyMappingConfig {
  const configPath = path.resolve(__dirname, "../../config/property-mapping.yaml");
  return yaml.load(fs.readFileSync(configPath, "utf8")) as PropertyMappingConfig;
}

export function demoMode(): boolean {
  return process.env.PAYPHONE_DEMO_MODE === "true";
}

export function mapPayPhoneToHubSpot(contact: PayPhoneContact, mapping: Record<string, string>): Record<string, string> {
  const props: Record<string, string> = {};
  for (const [ppField, hsProp] of Object.entries(mapping)) {
    const value = contact[ppField as keyof PayPhoneContact];
    if (value === undefined) continue;
    props[hsProp] = Array.isArray(value) ? value.join(";") : String(value);
  }
  return props;
}

export function mapHubSpotToPayPhone(props: Record<string, string>, mapping: Record<string, string>): Partial<PayPhoneContact> {
  const contact: Partial<PayPhoneContact> = {};
  for (const [hsProp, ppField] of Object.entries(mapping)) {
    const value = props[hsProp];
    if (!value) continue;
    if (ppField === "linked_chains") {
      (contact as Record<string, unknown>)[ppField] = value.split(";").filter(Boolean);
    } else if (ppField.includes("score")) {
      (contact as Record<string, unknown>)[ppField] = Number(value);
    } else {
      (contact as Record<string, unknown>)[ppField] = value;
    }
  }
  return contact;
}
