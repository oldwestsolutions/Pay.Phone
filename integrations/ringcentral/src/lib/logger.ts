import pino from "pino";
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: "payphone-integration-ringcentral" },
  timestamp: pino.stdTimeFunctions.isoTime,
});
export const childLogger = (c: string) => logger.child({ component: c });
