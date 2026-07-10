import type { Request, Response } from "express";

export interface HealthStatus {
  ok: boolean;
  service: string;
  auth_configured: boolean;
  field_mapping_loaded: boolean;
  demo_mode: boolean;
  uptime_seconds: number;
}

const startedAt = Date.now();

export function buildHealthStatus(checks: {
  authConfigured: boolean;
  fieldMappingLoaded: boolean;
}): HealthStatus {
  return {
    ok: true,
    service: "payphone-integration-salesforce",
    auth_configured: checks.authConfigured,
    field_mapping_loaded: checks.fieldMappingLoaded,
    demo_mode: process.env.PAYPHONE_DEMO_MODE === "true",
    uptime_seconds: Math.floor((Date.now() - startedAt) / 1000),
  };
}

export function healthHandler(getChecks: () => { authConfigured: boolean; fieldMappingLoaded: boolean }) {
  return (_req: Request, res: Response) => {
    res.json(buildHealthStatus(getChecks()));
  };
}
