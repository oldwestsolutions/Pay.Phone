# pay_phone/integrations/ringcentral

Telephony backend for PayPhone.cc: calling, SMS, recording retrieval, and number porting.

## Purpose

- WebRTC/click-to-dial bridge for browser dialer
- SMS send/receive tied to Contact records
- Number port-in workflow with LOA, encryption, and status tracking
- Compliance checks before every outbound action

## Setup

```bash
cp .env.example .env && npm install && npm run dev
```

Port: `4023`

## Auth

JWT (server-to-server) or Authorization Code (user-linked). See [docs/admin-setup.md](docs/admin-setup.md).

## Config

`config/webhook-config.yaml` — webhook subscriptions and porting notification settings.

## Webhook Endpoints

| Path | Events |
|------|--------|
| `POST /webhooks/ringcentral` | Call sessions, SMS, porting status |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/calling/click-to-dial` | Initiate call (compliance-gated) |
| POST | `/api/sms/send` | Send SMS (compliance-gated) |
| POST | `/api/porting/request` | Create port-in request |
| POST | `/api/porting/:id/sign-loa` | Record LOA signature |
| POST | `/api/porting/:id/submit` | Submit to RingCentral |
| GET | `/api/porting/:id` | Check port status |

## Rate Limit Notes

RingCentral API rate limits apply per app. Reconciliation poll defaults to 1 hour.

## Testing

```bash
npm test && npm run test:integration
```

## Rollback Procedure

1. Cancel active port orders via `/api/porting/:id/cancel`
2. Revoke RingCentral app tokens
3. Stop service and verify no in-flight calls

See [docs/porting-runbook.md](docs/porting-runbook.md) for porting details.
