# RingCentral ↔ PayPhone.cc — Admin Setup

## App Creation

1. Go to [RingCentral Developer Console](https://developers.ringcentral.com/)
2. Create app with permissions:
   - `ReadCallLog`
   - `RingOut`
   - `SMS`
   - `ReadAccounts`
   - `ReadPresence`
3. Enable JWT (server-to-server) and/or Authorization Code (user-linked) flows

## Webhook Subscriptions

Subscribe to:
- Telephony session events (`started`, `ended`)
- Message store (SMS inbound)
- Porting order status changes

Delivery URL: `POST /webhooks/ringcentral`

**Safety net:** Periodic reconciliation poll runs every hour (`PORTING_RECONCILE_INTERVAL_MS`) in addition to webhooks.

## Compliance

Every outbound call and SMS calls PayPhone.cc Compliance Service first. There is **no bypass flag**.

## Number Porting Runbook

### Step 1: Intake
`POST /api/porting/request` with:
- Phone numbers to port
- Existing carrier, account number, BTN
- Authorized signer info
- Service address

### Step 2: LOA
Generate LOA document and collect e-signature.
`POST /api/porting/:id/sign-loa`

### Step 3: Submit
`POST /api/porting/:id/submit`

### Step 4: Monitor
Status flow: `submitted → pending → foc_assigned → completed`
Poll via reconciliation loop + webhooks.

### Required Documents
- Recent carrier bill copy
- Signed LOA
- BTN (Billing Telephone Number)

### Known Rejection Reasons

| Reason | Surface to Admin |
|--------|------------------|
| BTN mismatch | `rejection_reason` on port record |
| Account number invalid | `rejection_reason` |
| Carrier lock / freeze | `rejection_reason` |
| Address mismatch | `rejection_reason` |

### On Completion
Number scoring is automatically re-triggered so ported numbers get fresh Number Confidence Scores.

### Cancellation
`POST /api/porting/:id/cancel` — allowed from any non-terminal state except `completed`.

## PII Handling

Account numbers are encrypted at rest (`PORTING_ENCRYPTION_KEY`). Never logged in plaintext.
