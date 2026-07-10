# PayPhone.cc ↔ Salesforce Integration — Admin Setup Guide

## Prerequisites

- Salesforce org (sandbox recommended for initial setup)
- PayPhone.cc organization with API access
- Integration user with API access enabled

## 1. Create a Salesforce Connected App

1. Go to **Setup → App Manager → New Connected App**
2. Enable OAuth Settings
3. Callback URL: `https://<your-integration-host>/auth/callback`
4. Selected OAuth Scopes:
   - `Access and manage your data (api)`
   - `Perform requests at any time (refresh_token, offline_access)`
5. Save and note the **Consumer Key** (Client ID) and **Consumer Secret**

## 2. Create Permission Set

Create a permission set for the integration user with:

- Contact: Create, Read, Edit
- Lead: Create, Read, Edit
- Task: Create, Read, Edit
- Custom field access on all PayPhone fields

Assign the permission set to your integration user.

## 3. Run the Setup Wizard

```bash
cp .env.example .env
# Fill in SF_CLIENT_ID, SF_CLIENT_SECRET, SF_REDIRECT_URI

npm run cli:setup
```

This creates custom fields if missing:

| Field API Name | Type | Purpose |
|----------------|------|---------|
| `PayPhone_Contact_Id__c` | Text (External ID) | Idempotent upsert key |
| `Number_Confidence_Score__c` | Number | Phone number confidence |
| `Wallet_Signal_Score__c` | Number | Wallet signal score |
| `Composite_Score__c` | Number | Combined score |
| `Linked_Chains__c` | Multi-Select Picklist | Linked blockchain networks |

## 4. OAuth Authorization

1. Start the service: `npm run dev`
2. Visit `GET /auth/login` to begin the OAuth web-server flow
3. Store the returned refresh token in your deployment vault as `SF_REFRESH_TOKEN`

## 5. Configure Inbound Sync

**Preferred:** Subscribe to Salesforce Platform Events or Change Data Capture for Contact/Lead changes.

**Fallback:** Polling is supported but enforced at a minimum of 5 minutes (`SF_POLL_INTERVAL_MS=300000`) to respect API rate limits.

## 6. Webhook Endpoints

| Endpoint | Direction | Events |
|----------|-----------|--------|
| `POST /webhooks/payphone` | PayPhone → Salesforce | `call.completed`, `score.composite_updated`, `wallet.linked` |
| `POST /webhooks/salesforce/platform-event` | Salesforce → PayPhone | Contact/Lead CDC events |

## 7. Conflict Resolution

All sync conflicts are logged to the audit table — never silently overwritten.

- Score fields: last-write-wins (by timestamp)
- `linked_chains`: field-level merge (union of both sides)

Configure strategy in `config/field-mapping.yaml`.

## 8. Rollback Procedure

1. Disable the Connected App in Salesforce
2. Revoke the integration user's refresh token
3. Stop the integration service
4. Review audit log for any partial syncs: `GET /api/audit?contact_id=<id>`
5. Re-enable only after verifying field mappings and credentials
