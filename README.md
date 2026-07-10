# Pay.Phone — CRM & Telephony Integrations

This repository scaffolds the four PayPhone.cc integration connectors:

- `integrations/salesforce` — Salesforce CRM sync
- `integrations/hubspot` — HubSpot CRM sync
- `integrations/monday` — monday.com board sync
- `integrations/ringcentral` — RingCentral telephony & porting

See [integrations/README.md](integrations/README.md) for architecture, stack decisions, and setup instructions.

## Stack

**TypeScript / Node.js 22 + Express (ESM)** — aligned with PayPhone core service conventions.

## Status

Scaffolded with working auth flows, one end-to-end path per integration, config templates, tests, CI, and admin docs. Ready to be split into separate `pay_phone/integrations/*` repos.
