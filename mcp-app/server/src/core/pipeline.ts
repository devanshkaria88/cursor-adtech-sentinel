import { store } from "./store.js";
import { bus } from "./bus.js";
import { activeEngine, config } from "./config.js";
import { computeSignals } from "./signals.js";
import { matchSeed } from "./seed.js";
import { combinedGate, generateAssistantReply } from "./llm.js";
import { ruleIntent, ruleFraud } from "./rules.js";
import { applyBrandSafety } from "./tavily.js";
import { runAuction } from "./auction.js";
import { decide } from "./policy.js";
import { baseReply, sponsorLine } from "./reply.js";
import { recordAdEvent } from "./events.js";
import { enqueueReview } from "./review.js";
import type { Engine, IntentResult, FraudResult, TurnRecord } from "./types.js";

let turnCounter = 0;

export interface ProcessInput {
  session_id: string;
  prompt: string;
}

/**
 * The autonomous per-turn decision. Runs the combined gate, applies the policy,
 * runs the mock auction, writes the billing/attribution + review side effects,
 * and streams the result to the dashboard.
 */
export async function processTurn(input: ProcessInput): Promise<TurnRecord> {
  const session_id = input.session_id || "demo";
  const prompt = input.prompt.trim();
  const ts = Date.now();
  const t0 = performance.now();

  store.recordPrompt(session_id, prompt, ts);
  const session = store.getSession(session_id);
  const signals = computeSignals(session, prompt);
  // Conversation context (prior turns only — current prompt is added after).
  const history = [...session.transcript];

  let intent: IntentResult;
  let fraud: FraudResult;
  let engine: Engine;
  let seedCpc: number | undefined;
  let llmReply: string | null = null;

  // Seeds only short-circuit in opt-in "safe" mode (guaranteed stage run).
  const seed = config.seedMode === "safe" ? matchSeed(prompt) : null;

  if (seed) {
    engine = "seed";
    intent = { ...seed.intent };
    fraud = { ...seed.fraud, signals: Array.from(new Set([...seed.fraud.signals, ...signals.summary])) };
    seedCpc = seed.cpc;
    llmReply = seed.assistant_reply;
  } else if (activeEngine() === "llm") {
    // Gate + publisher reply run concurrently; each fails soft to a fallback.
    const [gate, reply] = await Promise.all([
      combinedGate(prompt, history, signals).catch((err) => {
        console.error("[sentinel] LLM gate failed, falling back to rules:", (err as Error).message);
        return null;
      }),
      generateAssistantReply(history, prompt).catch((err) => {
        console.error("[sentinel] assistant reply failed:", (err as Error).message);
        return null;
      }),
    ]);
    if (gate) {
      intent = gate.intent;
      fraud = gate.fraud;
      engine = "llm";
    } else {
      intent = ruleIntent(prompt);
      fraud = ruleFraud(signals);
      engine = "rules";
    }
    llmReply = reply;
  } else {
    intent = ruleIntent(prompt);
    fraud = ruleFraud(signals);
    engine = "rules";
  }

  // Optional Tavily brand-safety grounding (only when configured + a brand is named).
  await applyBrandSafety(intent, prompt);

  const { decision, reasoning } = decide(intent, fraud);

  // Auction always runs so BLOCK/QUARANTINE can report protected spend.
  const candidate = runAuction(intent.category);
  const cpc = round2(seedCpc ?? candidate.cpc);
  const ad = decision === "SERVE" || decision === "SERVE_HOLD" ? candidate : null;
  if (ad) ad.cpc = cpc;

  const billed = decision === "SERVE" ? cpc : 0;
  const blocked_spend = decision === "BLOCK" || decision === "QUARANTINE" ? cpc : 0;

  // Compose the assistant reply: LLM text (or heuristic fallback), with the
  // sponsored creative appended only when a turn actually serves.
  const replyBase = seed ? llmReply! : llmReply ?? baseReply(prompt, decision);
  const assistant_reply = !seed && ad ? `${replyBase} ${sponsorLine(ad)}` : replyBase;

  turnCounter += 1;
  const record: TurnRecord = {
    id: `turn_${turnCounter}`,
    session_id,
    ts,
    prompt,
    intent,
    fraud,
    decision,
    ad,
    cpc,
    billed,
    blocked_spend,
    reasoning,
    engine,
    latency_ms: Math.round(performance.now() - t0),
    assistant_reply,
    review_id: null,
  };

  store.turns.unshift(record);
  store.recordMessage(session_id, "user", prompt);
  store.recordMessage(session_id, "assistant", assistant_reply);

  // Side effects: billing/attribution, then review queue.
  recordAdEvent({ turn_id: record.id, decision, cpc });

  if (decision === "QUARANTINE") {
    const item = enqueueReview(record, fraud.reasoning);
    record.review_id = item.id;
  } else if (decision === "SERVE_HOLD") {
    const item = enqueueReview(record, `Served but conversion billing held: ${fraud.reasoning}`);
    record.review_id = item.id;
  }

  bus.emitEvent({ type: "turn", payload: record });
  return record;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
