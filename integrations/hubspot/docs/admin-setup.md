# HubSpot ↔ PayPhone.cc — Admin Setup

## Private App Token vs OAuth App

| Approach | Best for | Scopes needed |
|----------|----------|---------------|
| **Private App Token** | Single-account, internal use | Set in `HS_PRIVATE_APP_TOKEN` |
| **OAuth App** | Multi-tenant, marketplace | `crm.objects.contacts.read/write`, `crm.objects.deals.read/write`, `crm.schemas.contacts.write` |

See [HubSpot auth decision doc](https://developers.hubspot.com/docs/api/oauth/overview).

## Custom Properties

Create these contact properties in HubSpot (or via API):

- `pp_contact_id` (single-line text)
- `pp_number_confidence_score` (number)
- `pp_wallet_signal_score` (number)
- `pp_composite_score` (number)
- `pp_linked_chains` (multi-line text, semicolon-separated)

## Webhook Subscriptions

Register webhooks for inbound sync (no polling):

- `contact.propertyChange`
- `deal.propertyChange`

Point subscriptions to `POST /webhooks/hubspot`.

## Workflow Example

When `pp_composite_score >= 75`, enroll contact in a HubSpot sequence.
See `GET /api/workflows/examples` for trigger JSON.

## Rate Limits

- Batch outbound updates via `/crm/v3/objects/contacts/batch/*` (max 100 records/call)
- Inbound sync via native webhooks only
