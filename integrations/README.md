# PayPhone.cc Integrations

Production-grade connector repositories for PayPhone.cc CRM/dialer integrations, living alongside the `pay_phone/adapters` blockchain group.

## Stack Decision

**TypeScript / Node.js 22 (ESM) + Express** — matches PayPhone core service shims (`services/*-shim/server.mjs`), gateway, and payment-layer adapter pattern.

Each integration follows the same architecture as chain adapters:
- One normalized interface per concern (sync, auth, webhooks)
- One implementation per external system
- Independently deployable and versioned (not a monorepo)

## Repositories

| Repo | Port | Purpose |
|------|------|---------|
| [salesforce](./salesforce/) | 4020 | Bidirectional CRM sync with Salesforce |
| [hubspot](./hubspot/) | 4021 | Bidirectional CRM sync with HubSpot |
| [monday](./monday/) | 4022 | Board-based sales ops sync with monday.com |
| [ringcentral](./ringcentral/) | 4023 | Telephony, SMS, and number porting |

## Shared Conventions

- `GET /health` — structured JSON health check
- Pino structured JSON logging
- `{ ok, data?, error? }` API response shape
- `.env.example` only — secrets via deployment vault
- CI: typecheck + unit tests + mocked integration tests
- Cross-system data flows through PayPhone.cc core API / Event Bus only

## Quick Start

```bash
cd integrations/salesforce   # or hubspot, monday, ringcentral
cp .env.example .env
npm install
npm run dev
```

## Architecture

```
PayPhone.cc Core API / Event Bus
        │
        ├── integrations/salesforce  ←→  Salesforce
        ├── integrations/hubspot     ←→  HubSpot
        ├── integrations/monday      ←→  monday.com
        └── integrations/ringcentral ←→  RingCentral
```

Integrations never write to each other's databases or share state directly.

## Key Design Decisions

1. **monday.com** — Board/column mapping is per-customer, resolved at setup via discovery API (`npm run cli:discover`), not hardcoded.
2. **HubSpot** — Inbound sync via native webhooks; outbound via batch endpoints (≤100 records).
3. **Salesforce** — Platform Events preferred over polling (min 5 min); idempotent writes via External ID; conflict audit log.
4. **RingCentral** — Compliance service gate on every call/SMS; porting PII encrypted at rest; webhook + reconciliation poll for FOC dates.

## Publishing to GitLab/GitHub

Each directory under `integrations/` is intended to be pushed as its own repo under `pay_phone/integrations/<name>`.

```bash
# Example: publish salesforce repo
cd integrations/salesforce
git init
git remote add origin git@gitlab.com:pay_phone/integrations/salesforce.git
git add . && git commit -m "Scaffold PayPhone Salesforce integration"
git push -u origin main
```
