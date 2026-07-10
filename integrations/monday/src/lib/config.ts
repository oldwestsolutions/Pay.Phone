import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import type { BoardMappingConfig, MondayColumnType, PayPhoneContact } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function loadBoardMapping(): BoardMappingConfig {
  return yaml.load(fs.readFileSync(path.resolve(__dirname, "../../config/board-mapping.yaml"), "utf8")) as BoardMappingConfig;
}

export function demoMode() {
  return process.env.PAYPHONE_DEMO_MODE === "true";
}

export function coerceColumnValue(type: MondayColumnType, value: unknown): string {
  if (value === undefined || value === null) return "{}";

  switch (type) {
    case "text":
    case "long_text":
    case "email":
    case "phone":
      return JSON.stringify(String(value));
    case "numbers":
      return JSON.stringify(String(Number(value)));
    case "date":
      return JSON.stringify({ date: String(value).split("T")[0] });
    case "status":
      return JSON.stringify({ label: String(value) });
    case "dropdown":
    case "tags":
      return JSON.stringify({
        labels: Array.isArray(value) ? value : [String(value)],
      });
    case "checkbox":
      return JSON.stringify({ checked: Boolean(value) });
    case "link":
      return JSON.stringify({ url: String(value), text: String(value) });
    default:
      return JSON.stringify(String(value));
  }
}

export function buildColumnValues(contact: PayPhoneContact, columns: BoardMappingConfig["organizations"][string]["columns"]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [ppField, col] of Object.entries(columns)) {
    const raw = contact[ppField as keyof PayPhoneContact];
    if (raw === undefined) continue;
    values[col.id] = coerceColumnValue(col.type, raw);
  }
  return values;
}
