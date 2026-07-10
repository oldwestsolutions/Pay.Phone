# Porting Runbook — Detailed Steps

## Pre-submission Checklist

- [ ] Recent bill copy uploaded (within 30 days)
- [ ] LOA signed by authorized account holder
- [ ] BTN verified against carrier records
- [ ] All numbers listed match bill
- [ ] No pending carrier disconnect orders

## Status Transitions

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> loa_pending: sign LOA
    loa_pending --> submitted: submit to RC
    submitted --> pending: carrier ack
    pending --> foc_assigned: FOC date set
    foc_assigned --> completed: port live
    submitted --> rejected: validation fail
    pending --> rejected: carrier reject
    foc_assigned --> rejected: port fail
    draft --> cancelled: admin cancel
    loa_pending --> cancelled
    submitted --> cancelled
    pending --> cancelled
    foc_assigned --> cancelled
    rejected --> draft: resubmit
    cancelled --> draft: restart
    completed --> [*]
```

## FOC Date Monitoring

FOC (Firm Order Commitment) date changes are monitored via:
1. RingCentral porting webhooks (primary)
2. Hourly reconciliation poll (safety net)

Admin notifications fire on each stage transition per `config/webhook-config.yaml`.

## Post-completion

On `completed`:
- Numbers activate on RingCentral
- PayPhone Number Confidence Score rescoring triggered
- Org admin notified

## Rollback on Rejection

1. Review `rejection_reason` on port record
2. Correct data and transition `rejected → draft`
3. Re-sign LOA if signer info changed
4. Resubmit
