import { useCallback, useEffect, useState } from "react";
import { api, useSentinelStream } from "./api";
import type {
  AttributionRow,
  DemoScript,
  EngineInfo,
  ReviewItem,
  Totals,
  TurnRecord,
} from "./types";
import { TopBar } from "./components/TopBar";
import { ChatPane, type ChatMsg } from "./components/ChatPane";
import { DecisionStream } from "./components/DecisionStream";
import { ReviewQueue } from "./components/ReviewQueue";

const EMPTY_TOTALS: Totals = {
  revenue_billed: 0,
  bad_spend_blocked: 0,
  in_review_count: 0,
  served: 0,
  served_hold: 0,
  blocked: 0,
  quarantined: 0,
  turns: 0,
};

export default function App() {
  const [totals, setTotals] = useState<Totals>(EMPTY_TOTALS);
  const [turns, setTurns] = useState<TurnRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [attributions, setAttributions] = useState<Record<string, AttributionRow>>({});
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [engine, setEngine] = useState<EngineInfo | null>(null);
  const [demoScripts, setDemoScripts] = useState<DemoScript[]>([]);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  // One continuous conversation so the chat + gates stay context-aware.
  const [sessionId, setSessionId] = useState(() => "chat-" + Math.random().toString(36).slice(2));

  const loadState = useCallback(async () => {
    const s = await api.getState();
    setTotals(s.totals);
    setTurns(s.turns);
    setReviews(s.reviews);
    setAttributions(s.attributions ?? {});
    setEngine(s.engine);
    setDemoScripts(s.demo_scripts);
  }, []);

  useEffect(() => {
    loadState().catch((e) => console.error("state load failed", e));
  }, [loadState]);

  const pushTurn = useCallback((t: TurnRecord) => {
    setTurns((prev) =>
      prev.some((x) => x.id === t.id) ? prev.map((x) => (x.id === t.id ? t : x)) : [t, ...prev].slice(0, 80)
    );
  }, []);

  const upsertReview = useCallback((item: ReviewItem) => {
    setReviews((prev) => {
      const i = prev.findIndex((r) => r.id === item.id);
      if (i >= 0) {
        const copy = [...prev];
        copy[i] = item;
        return copy;
      }
      return [item, ...prev];
    });
  }, []);

  useSentinelStream({
    onStatus: setConnected,
    onTurn: pushTurn,
    onTotals: setTotals,
    onReview: upsertReview,
    onAttribution: (a) => setAttributions((prev) => ({ ...prev, [a.turn_id]: a })),
    onReset: () => loadState(),
  });

  const onSend = useCallback(
    async (prompt: string) => {
      setBusy(true);
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: "user", text: prompt, ts: Date.now() }]);
      try {
        const rec = await api.turn(prompt, sessionId);
        setMessages((m) => [
          ...m,
          { id: crypto.randomUUID(), role: "assistant", text: rec.assistant_reply, decision: rec.decision, ts: Date.now() },
        ]);
        pushTurn(rec); // stream also delivers it; dedup keeps one
      } catch (e) {
        setMessages((m) => [
          ...m,
          { id: crypto.randomUUID(), role: "assistant", text: "⚠️ Sentinel core unreachable.", ts: Date.now() },
        ]);
        console.error(e);
      } finally {
        setBusy(false);
      }
    },
    [pushTurn, sessionId]
  );

  const onReset = useCallback(async () => {
    try {
      await api.reset();
      setMessages([]);
      setSessionId("chat-" + Math.random().toString(36).slice(2)); // fresh conversation memory
      await loadState();
    } catch (e) {
      console.error("reset failed", e);
    }
  }, [loadState]);

  return (
    <div className="h-full flex flex-col">
      <TopBar totals={totals} engine={engine} connected={connected} onReset={onReset} />
      <main
        className="flex-1 grid gap-5 p-5 overflow-hidden"
        style={{ gridTemplateColumns: "minmax(330px, 380px) minmax(0, 1fr) minmax(316px, 364px)" }}
      >
        <ChatPane messages={messages} demoScripts={demoScripts} busy={busy} onSend={onSend} />
        <section className="flex flex-col overflow-hidden">
          <DecisionStream turns={turns} attributions={attributions} totals={totals} />
        </section>
        <ReviewQueue reviews={reviews} />
      </main>
    </div>
  );
}
