import { activeEngine, config } from "./config.js";
import { store, type SessionState } from "./store.js";
import { computeSignals } from "./signals.js";
import { matchSeed } from "./seed.js";
import { combinedGate } from "./llm.js";
import { ruleIntent, ruleFraud } from "./rules.js";
import { applyBrandSafety } from "./tavily.js";
import type { IntentResult, FraudResult, ChatMessage } from "./types.js";

/**
 * Standalone single-gate functions used by the MCP tools `score_intent` and
 * `check_fraud`, so a host (Claude / inspector) can call either gate on its own.
 * They share the exact same seed / Claude / rules logic as the live pipeline.
 */
function ephemeralSession(prompt: string): SessionState {
  return { id: "_ephemeral", created_at: Date.now(), prompts: [{ text: prompt, ts: Date.now() }], transcript: [], clicks: [] };
}

const toMessages = (history: string[]): ChatMessage[] => history.map((h) => ({ role: "user", content: h }));

export async function scoreIntent(prompt: string, history: string[] = []): Promise<IntentResult> {
  const seed = config.seedMode === "safe" ? matchSeed(prompt) : null;
  if (seed) return { ...seed.intent };
  let intent: IntentResult;
  if (activeEngine() === "llm") {
    try {
      const signals = computeSignals(ephemeralSession(prompt), prompt);
      const gate = await combinedGate(prompt, toMessages(history), signals);
      intent = gate.intent;
    } catch (err) {
      console.error("[sentinel] score_intent LLM failed, rules fallback:", (err as Error).message);
      intent = ruleIntent(prompt);
    }
  } else {
    intent = ruleIntent(prompt);
  }
  await applyBrandSafety(intent, prompt);
  return intent;
}

export async function checkFraud(input: {
  session_id?: string;
  prompt?: string;
  history?: string[];
}): Promise<FraudResult> {
  const prompt = input.prompt ?? "";
  const session =
    input.session_id && store.sessions.has(input.session_id)
      ? store.getSession(input.session_id)
      : ephemeralSession(prompt);
  const effectivePrompt = prompt || session.prompts.at(-1)?.text || "";
  const signals = computeSignals(session, effectivePrompt);

  const seed = config.seedMode === "safe" ? matchSeed(effectivePrompt) : null;
  if (seed) {
    return { ...seed.fraud, signals: Array.from(new Set([...seed.fraud.signals, ...signals.summary])) };
  }
  if (activeEngine() === "llm") {
    try {
      const gate = await combinedGate(effectivePrompt, toMessages(input.history ?? []), signals);
      return gate.fraud;
    } catch (err) {
      console.error("[sentinel] check_fraud LLM failed, rules fallback:", (err as Error).message);
    }
  }
  return ruleFraud(signals);
}
