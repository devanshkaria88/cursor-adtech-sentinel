import type { Decision, IntentResult, FraudResult } from "./types.js";

/**
 * The decision policy that combines the two gates. Order matters: fraud is
 * checked first (safety), then intent eligibility, then the suspicious-hold case.
 */
export function decide(intent: IntentResult, fraud: FraudResult): { decision: Decision; reasoning: string } {
  if (fraud.verdict === "FRAUD") {
    return {
      decision: "QUARANTINE",
      reasoning: `Quarantined — ${fraud.reasoning} No billing event; routed to human review.`,
    };
  }
  if (!intent.ad_eligible) {
    return {
      decision: "BLOCK",
      reasoning: `Blocked — ${intent.reasoning} Weak signal, so no ad served and nothing billed.`,
    };
  }
  if (fraud.verdict === "SUSPICIOUS") {
    return {
      decision: "SERVE_HOLD",
      reasoning: `Served, but conversion billing held — ${fraud.reasoning} Flagged for review before we bill.`,
    };
  }
  return {
    decision: "SERVE",
    reasoning: `Served & billed — ${intent.reasoning} Clean traffic, eligible intent.`,
  };
}
