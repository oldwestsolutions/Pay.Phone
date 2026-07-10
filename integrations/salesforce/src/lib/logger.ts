import pino from "pino";

const level = process.env.LOG_LEVEL ?? "info";

export const logger = pino({
  level,
  formatters: {
    level: (label) => ({ level: label }),
  },
  base: {
    service: "payphone-integration-salesforce",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function childLogger(component: string, extra?: Record<string, unknown>) {
  return logger.child({ component, ...extra });
}
