import type {
  TurnRecord,
  ReviewItem,
  AttributionRow,
  ClickEvent,
  Totals,
  ChatMessage,
} from "./types.js";

export interface SessionState {
  id: string;
  created_at: number;
  prompts: { text: string; ts: number }[]; // user turns, used for fraud signals
  transcript: ChatMessage[]; // full user+assistant transcript, used for LLM context
  clicks: ClickEvent[];
}

/**
 * In-memory store. Acceptable for a demo: state resets on restart. No DB.
 */
class Store {
  turns: TurnRecord[] = [];
  reviews: ReviewItem[] = [];
  attributions = new Map<string, AttributionRow>();
  sessions = new Map<string, SessionState>();

  revenue_billed = 0;
  bad_spend_blocked = 0;

  getSession(id: string): SessionState {
    let s = this.sessions.get(id);
    if (!s) {
      s = { id, created_at: Date.now(), prompts: [], transcript: [], clicks: [] };
      this.sessions.set(id, s);
    }
    return s;
  }

  recordPrompt(sessionId: string, text: string, ts: number) {
    const s = this.getSession(sessionId);
    s.prompts.push({ text, ts });
  }

  recordMessage(sessionId: string, role: ChatMessage["role"], content: string) {
    const s = this.getSession(sessionId);
    s.transcript.push({ role, content });
  }

  recordClick(sessionId: string, turnId: string, ts: number) {
    const s = this.getSession(sessionId);
    s.clicks.push({ session_id: sessionId, turn_id: turnId, ts });
  }

  totals(): Totals {
    let served = 0;
    let served_hold = 0;
    let blocked = 0;
    let quarantined = 0;
    for (const t of this.turns) {
      if (t.decision === "SERVE") served++;
      else if (t.decision === "SERVE_HOLD") served_hold++;
      else if (t.decision === "BLOCK") blocked++;
      else if (t.decision === "QUARANTINE") quarantined++;
    }
    return {
      revenue_billed: round2(this.revenue_billed),
      bad_spend_blocked: round2(this.bad_spend_blocked),
      in_review_count: this.reviews.filter((r) => r.status === "PENDING").length,
      served,
      served_hold,
      blocked,
      quarantined,
      turns: this.turns.length,
    };
  }

  reset() {
    this.turns = [];
    this.reviews = [];
    this.attributions.clear();
    this.sessions.clear();
    this.revenue_billed = 0;
    this.bad_spend_blocked = 0;
  }
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const store = new Store();
