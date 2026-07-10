# pay_phone/integrations/salesforce

Bidirectional sync between PayPhone.cc contacts, calls, and crypto-backed scores and Salesforce Lead, Contact, and Activity objects.

## Purpose

- Push PayPhone contacts and score updates to Salesforce (idempotent via External ID)
- Pull Salesforce Contact/Lead changes via Platform Events (polling fallback ≥ 5 min)
- Log call dispositions as Salesforce Task/Activity records
- Audit every sync conflict — never silently overwrite

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

Default port: `4020`

## Auth

OAuth2 web-server flow for Salesforce Connected App.

1. Configure `SF_CLIENT_ID`, `SF_CLIENT_SECRET`, `SF_REDIRECT_URI`
2. Visit `/auth/login` to authorize
3. Store `SF_REFRESH_TOKEN` and `SF_INSTANCE_URL` in your deployment vault

Required scopes: `api`, `refresh_token`, `offline_access`

## Config

- `.env` — credentials and sync behavior
- `config/field-mapping.yaml` — PayPhone ↔ Salesforce field mapping and conflict resolution rules

Run `npm run cli:setup` to create custom fields in the target org.

## Webhook Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/webhooks/payphone` | PayPhone.cc outbound events |
| POST | `/webhooks/salesforce/platform-event` | Salesforce inbound CDC/Platform Events |
| POST | `/api/sync/contact` | Manual outbound contact sync |

## Rate Limit Notes

- Minimum poll interval: 5 minutes (configurable via `SF_POLL_INTERVAL_MS`)
- Prefer Platform Events / CDC over polling
- All writes are idempotent via `PayPhone_Contact_Id__c` External ID

## Testing

```bash
npm test                  # unit tests
npm run test:integration  # mocked API integration tests
PAYPHONE_DEMO_MODE=true npm run test:smoke
```

## Rollback Procedure

1. Disable Connected App and revoke integration user tokens
2. Stop the service
3. Review audit log for partial syncs
4. Re-deploy only after verifying field mappings

See [docs/admin-setup.md](docs/admin-setup.md) for full admin guide.
