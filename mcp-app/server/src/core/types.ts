// Shared domain types for Sentinel core. These are the contracts that the HTTP
// server, the MCP wrapper, and the demo UI all speak.

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type IntentLabel = "HIGH" | "MEDIUM" | "LOW";
export type FraudVerdict = "CLEAN" | "SUSPICIOUS" | "FRAUD";

/** Final per-turn decision after combining the two gates with the policy. */
export type Decision = "SERVE" | "SERVE_HOLD" | "BLOCK" | "QUARANTINE";

/** Which engine produced a turn's classification. */
export type Engine = "llm" | "rules" | "seed";

export interface IntentResult {
  intent: IntentLabel;
  confidence: number; // 0..1
  ad_eligible: boolean;
  category: string; // short label, e.g. "running gear"
  reasoning: string; // one auditable sentence
  brand_safe?: boolean | null; // Tavily grounding, null if not checked
  brand_checked?: string | null;
}

export interface FraudResult {
  verdict: FraudVerdict;
  signals: string[];
  reasoning: string;
  route_to_review: boolean;
}

export interface AdCandidate {
  id: string;
  brand: string;
  headline: string;
  category: string;
  cpc: number; // £ per click that would bill
}

export interface AttributionRow {
  turn_id: string;
  served_at: number | null;
  clicked_at: number | null;
  converted_at: number | null;
  revenue: number; // billed amount once converted/clicked
}

export interface TurnRecord {
  id: string;
  session_id: string;
  ts: number;
  prompt: string;
  intent: IntentResult;
  fraud: FraudResult;
  decision: Decision;
  ad: AdCandidate | null;
  cpc: number; // cpc that billed or would have billed
  billed: number; // actually billed (0 unless SERVE)
  blocked_spend: number; // protected (0 unless BLOCK/QUARANTINE)
  reasoning: string; // top-level decision rationale
  engine: Engine;
  latency_ms: number;
  assistant_reply: string; // the fake publisher assistant's chat reply
  review_id?: string | null;
}

export interface ReviewItem {
  id: string;
  turn_id: string;
  session_id: string;
  ts: number;
  prompt: string;
  reason: string;
  signals: string[];
  cpc: number; // amount at stake
  status: "PENDING" | "APPROVED" | "REJECTED";
  resolved_at: number | null;
  resolver: string | null;
}

export interface Totals {
  revenue_billed: number;
  bad_spend_blocked: number;
  in_review_count: number;
  served: number;
  served_hold: number;
  blocked: number;
  quarantined: number;
  turns: number;
}

export interface ClickEvent {
  session_id: string;
  turn_id: string;
  ts: number;
}
