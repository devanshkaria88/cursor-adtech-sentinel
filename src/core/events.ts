import { store, round2 } from "./store.js";
import { bus } from "./bus.js";
import type { Decision, TurnRecord, AttributionRow, Totals } from "./types.js";

/**
 * record_ad_event — the billing + attribution write. No LLM, plain code.
 *  - SERVE: append billing row, increment revenue_billed by cpc, open attribution.
 *  - SERVE_HOLD: open attribution, but DON'T bill conversion yet (held for review).
 *  - BLOCK / QUARANTINE: increment bad_spend_blocked by the cpc that WOULD have billed.
 */
export function recordAdEvent(turn: {
  turn_id: string;
  decision: Decision;
  cpc: number;
}): Totals {
  const { turn_id, decision, cpc } = turn;
  if (decision === "SERVE") {
    store.revenue_billed = round2(store.revenue_billed + cpc);
    store.attributions.set(turn_id, {
      turn_id,
      served_at: Date.now(),
      clicked_at: null,
      converted_at: null,
      revenue: cpc,
    });
  } else if (decision === "SERVE_HOLD") {
    // Served impression, but conversion billing is held pending review.
    store.attributions.set(turn_id, {
      turn_id,
      served_at: Date.now(),
      clicked_at: null,
      converted_at: null,
      revenue: 0,
    });
  } else {
    // BLOCK or QUARANTINE: money protected.
    store.bad_spend_blocked = round2(store.bad_spend_blocked + cpc);
  }

  const totals = store.totals();
  bus.emitEvent({ type: "totals", payload: totals });
  return totals;
}

/** Simulate the click + conversion that follows a served ad, for the attribution timeline. */
export function recordClick(turnId: string): AttributionRow | null {
  const row = store.attributions.get(turnId);
  if (!row) return null;
  row.clicked_at = Date.now();
  const turn = store.turns.find((t) => t.id === turnId);
  if (turn) store.recordClick(turn.session_id, turnId, row.clicked_at);
  bus.emitEvent({ type: "attribution", payload: row });
  return row;
}

export function recordConversion(turnId: string): AttributionRow | null {
  const row = store.attributions.get(turnId);
  if (!row) return null;
  row.converted_at = Date.now();
  bus.emitEvent({ type: "attribution", payload: row });
  bus.emitEvent({ type: "totals", payload: store.totals() });
  return row;
}

export function getAttribution(turnId: string): AttributionRow | null {
  return store.attributions.get(turnId) ?? null;
}
