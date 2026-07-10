# pay_phone/integrations/hubspot

Bidirectional sync between PayPhone.cc and HubSpot Contacts, Deals, and Engagements.

## Purpose

- Push contacts and scores to HubSpot (batch updates, dedupe by email + phone)
- Pull changes via HubSpot native webhook subscriptions
- Log calls as HubSpot Engagements (type: CALL)

## Setup

```bash
cp .env.example .env && npm install && npm run dev
```

Port: `4021`

## Auth

OAuth2 app flow or private app token. See [docs/admin-setup.md](docs/admin-setup.md).

## Config

`config/property-mapping.yaml` — property mapping and workflow thresholds.

## Webhook Endpoints

| Path | Direction |
|------|-----------|
| `POST /webhooks/hubspot` | HubSpot → PayPhone |
| `POST /webhooks/payphone` | PayPhone → HubSpot |

## Rate Limit Notes

- Batch endpoints only for outbound (≤ 100 records/call)
- Inbound via webhooks, never polling

## Testing

```bash
npm test && npm run test:integration
```

## Rollback Procedure

1. Delete webhook subscriptions in HubSpot
2. Revoke OAuth tokens / rotate private app token
3. Stop service and verify no pending batch jobs
