import { useEffect, useRef } from "react";
import type { AttributionRow, ReviewItem, StateSnapshot, Totals, TurnRecord } from "./types";

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

export const api = {
  getState: () => jsonFetch<StateSnapshot>("/api/state"),
  turn: (prompt: string, session_id: string) =>
    jsonFetch<TurnRecord>("/api/turn", { method: "POST", body: JSON.stringify({ prompt, session_id }) }),
  click: (turn_id: string) =>
    jsonFetch<AttributionRow>("/api/click", { method: "POST", body: JSON.stringify({ turn_id }) }),
  convert: (turn_id: string) =>
    jsonFetch<AttributionRow>("/api/convert", { method: "POST", body: JSON.stringify({ turn_id }) }),
  resolveReview: (id: string, action: "approve" | "reject") =>
    jsonFetch<ReviewItem>(`/api/review/${id}/resolve`, { method: "POST", body: JSON.stringify({ action }) }),
  reset: () => jsonFetch<{ ok: boolean; totals: Totals }>("/api/reset", { method: "POST" }),
};

export interface StreamHandlers {
  onTurn?: (t: TurnRecord) => void;
  onTotals?: (t: Totals) => void;
  onReview?: (r: ReviewItem) => void;
  onAttribution?: (a: AttributionRow) => void;
  onReset?: () => void;
  onStatus?: (connected: boolean) => void;
}

/** Subscribe to the live decision stream via SSE. */
export function useSentinelStream(handlers: StreamHandlers) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    const es = new EventSource("/api/stream");
    es.addEventListener("hello", () => ref.current.onStatus?.(true));
    es.addEventListener("turn", (e) => ref.current.onTurn?.(JSON.parse((e as MessageEvent).data)));
    es.addEventListener("totals", (e) => ref.current.onTotals?.(JSON.parse((e as MessageEvent).data)));
    es.addEventListener("review", (e) => ref.current.onReview?.(JSON.parse((e as MessageEvent).data)));
    es.addEventListener("attribution", (e) => ref.current.onAttribution?.(JSON.parse((e as MessageEvent).data)));
    es.addEventListener("reset", () => ref.current.onReset?.());
    es.onerror = () => ref.current.onStatus?.(false);
    return () => es.close();
  }, []);
}
