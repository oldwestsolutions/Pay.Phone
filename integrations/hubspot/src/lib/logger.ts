import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  formatters: { level: (label) => ({ level: label }) },
  base: { service: "payphone-integration-hubspot" },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function childLogger(component: string) {
  return logger.child({ component });
}
