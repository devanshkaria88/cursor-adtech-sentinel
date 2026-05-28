import { store, round2 } from "./store.js";
import { bus } from "./bus.js";
import type { ReviewItem, TurnRecord } from "./types.js";

let reviewCounter = 0;

/** Enqueue a turn into the human-in-the-loop review surface. */
export function enqueueReview(turn: TurnRecord, reason: string): ReviewItem {
  reviewCounter += 1;
  const item: ReviewItem = {
    id: `rev_${reviewCounter}`,
    turn_id: turn.id,
    session_id: turn.session_id,
    ts: Date.now(),
    prompt: turn.prompt,
    reason,
    signals: turn.fraud.signals,
    cpc: turn.cpc,
    status: "PENDING",
    resolved_at: null,
    resolver: null,
  };
  store.reviews.unshift(item);
  bus.emitEvent({ type: "review", payload: item });
  bus.emitEvent({ type: "totals", payload: store.totals() });
  return item;
}

export function listReviewQueue(): ReviewItem[] {
  return store.reviews;
}

/**
 * resolve_review — the human confirm/reject action.
 *  - approve: human says this was legit traffic → release the held billing (bill the cpc).
 *  - reject: human confirms fraud → stays blocked; the protected spend already counted.
 */
export function resolveReview(id: string, action: "approve" | "reject"): ReviewItem | null {
  const item = store.reviews.find((r) => r.id === id);
  if (!item || item.status !== "PENDING") return item ?? null;
  item.status = action === "approve" ? "APPROVED" : "REJECTED";
  item.resolved_at = Date.now();
  item.resolver = "human";

  if (action === "approve") {
    // Human cleared it: release the held revenue and remove from protected tally.
    store.revenue_billed = round2(store.revenue_billed + item.cpc);
    store.bad_spend_blocked = round2(Math.max(0, store.bad_spend_blocked - item.cpc));
    const attr = store.attributions.get(item.turn_id);
    if (attr) {
      attr.revenue = item.cpc;
      attr.converted_at = attr.converted_at ?? Date.now();
    } else {
      store.attributions.set(item.turn_id, {
        turn_id: item.turn_id,
        served_at: Date.now(),
        clicked_at: Date.now(),
        converted_at: Date.now(),
        revenue: item.cpc,
      });
    }
  }

  bus.emitEvent({ type: "review", payload: item });
  bus.emitEvent({ type: "totals", payload: store.totals() });
  return item;
}
