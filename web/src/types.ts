export type IntentLabel = "HIGH" | "MEDIUM" | "LOW";
export type FraudVerdict = "CLEAN" | "SUSPICIOUS" | "FRAUD";
export type Decision = "SERVE" | "SERVE_HOLD" | "BLOCK" | "QUARANTINE";
export type Engine = "llm" | "rules" | "seed";

export interface IntentResult {
  intent: IntentLabel;
  confidence: number;
  ad_eligible: boolean;
  category: string;
  reasoning: string;
  brand_safe?: boolean | null;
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
  cpc: number;
}

export interface AttributionRow {
  turn_id: string;
  served_at: number | null;
  clicked_at: number | null;
  converted_at: number | null;
  revenue: number;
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
  cpc: number;
  billed: number;
  blocked_spend: number;
  reasoning: string;
  engine: Engine;
  latency_ms: number;
  assistant_reply: string;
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
  cpc: number;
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

export interface EngineInfo {
  engine: "llm" | "rules";
  model: string | null;
  mode: string;
  tavily: boolean;
  using_claude: boolean;
}

export interface DemoScript {
  key: string;
  label: string;
  prompt: string;
  live?: boolean;
}

export interface StateSnapshot {
  totals: Totals;
  turns: TurnRecord[];
  reviews: ReviewItem[];
  attributions: Record<string, AttributionRow>;
  demo_scripts: DemoScript[];
  engine: EngineInfo;
}
