# pay_phone/integrations/monday

Sync PayPhone.cc leads, call queues, and scores into monday.com boards.

## Purpose

- Push contacts/scores to configurable board items
- Update columns on call/score events via GraphQL mutations
- Enqueue dial-ready items back to PayPhone when status = "Ready to Call"

## Setup

```bash
cp .env.example .env && npm install && npm run dev
```

Port: `4022`

## Auth

OAuth2 app or static API token. See [docs/admin-setup.md](docs/admin-setup.md).

## Config

`config/board-mapping.yaml` — per-organization board/column IDs (resolved via discovery API).

## Webhook Endpoints

| Path | Direction |
|------|-----------|
| `POST /webhooks/monday` | monday → PayPhone dial queue |
| `POST /webhooks/payphone` | PayPhone → monday column updates |

## Rate Limit Notes

Complexity-point budget tracker enforces monday.com limits. Check `/health`.

## Testing

```bash
npm test
```

## Rollback Procedure

1. Disable monday automations and webhooks
2. Revoke API token
3. Stop service
