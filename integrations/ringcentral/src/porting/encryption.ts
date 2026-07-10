import crypto from "node:crypto";
import { childLogger } from "../lib/logger.js";

const log = childLogger("encryption");

const ALGORITHM = "aes-256-gcm";

function getKey(): Buffer {
  const key = process.env.PORTING_ENCRYPTION_KEY;
  if (!key) {
    if (process.env.PAYPHONE_DEMO_MODE === "true") {
      return crypto.createHash("sha256").update("demo-key").digest();
    }
    throw new Error("PORTING_ENCRYPTION_KEY is required for porting module");
  }
  return crypto.createHash("sha256").update(key).digest();
}

export function encryptSensitive(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSensitive(ciphertext: string): string {
  const [ivB64, tagB64, dataB64] = ciphertext.split(":");
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}

export function redactForLog(value: string): string {
  if (value.length <= 4) return "****";
  return `${"*".repeat(value.length - 4)}${value.slice(-4)}`;
}

log.info("Porting encryption module initialized (access scoped to porting module only)");
