import { loadPropertyMapping } from "../lib/config.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("workflows");

/**
 * Example HubSpot Workflow trigger configuration.
 * When pp_composite_score crosses the threshold, enroll contact in a sequence.
 *
 * In HubSpot UI: Workflows → Contact-based → Trigger on property value
 * Property: pp_composite_score >= 75 → Enroll in sequence
 */
export function getWorkflowTriggerExamples() {
  const mapping = loadPropertyMapping();
  const config = mapping.workflows.composite_score_threshold;

  return {
    trigger: {
      type: "PROPERTY_VALUE",
      property: config.property,
      operator: "IS_GREATER_THAN_OR_EQUAL_TO",
      value: String(config.threshold),
    },
    action: {
      type: config.action,
      sequence_id: config.sequence_id || "<your-sequence-id>",
    },
    webhook_enrollment: {
      description: "Alternative: use a custom coded action to POST to PayPhone when threshold crossed",
      url: "https://api.payphone.cc/webhooks/hubspot/score-threshold",
      payload: {
        contact_id: "{{ contact.pp_contact_id }}",
        composite_score: "{{ contact.pp_composite_score }}",
      },
    },
  };
}

export function checkScoreThreshold(score: number): boolean {
  const config = loadPropertyMapping().workflows.composite_score_threshold;
  const crossed = score >= config.threshold;
  if (crossed) {
    log.info({ score, threshold: config.threshold }, "Composite score threshold crossed");
  }
  return crossed;
}
