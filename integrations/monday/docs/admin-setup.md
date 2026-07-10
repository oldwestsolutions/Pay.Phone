# monday.com ↔ PayPhone.cc — Admin Setup

## Auth Options

1. **API Token** (recommended for private boards): Settings → Admin → API → Generate token → `MONDAY_API_TOKEN`
2. **OAuth2 App**: For multi-tenant deployments

## Board Discovery

monday.com boards have user-defined schemas. Run discovery at setup:

```bash
npm run cli:discover -- <board_id>
# or GET /api/discover/:boardId
```

This resolves column IDs by name hints in `config/board-mapping.yaml`.

## Recommended Board Structure

| Column | Type | Purpose |
|--------|------|---------|
| Contact ID | Text | PayPhone contact_id |
| Composite Score | Numbers | pp_composite_score |
| Linked Chains | Dropdown/Tags | Blockchain networks |
| Disposition | Status | Call outcome |
| Last Call | Date | last_call_at |

## Automations

Create a monday.com Automation: "When status changes to Ready to Call → send webhook to PayPhone"
Webhook URL: `POST /webhooks/monday`

## Rate Limiting

monday.com uses complexity-point budgeting. Monitor via `GET /health` → `complexity.remaining`.
