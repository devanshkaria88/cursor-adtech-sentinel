import type { AdCandidate, Decision } from "./types.js";

/**
 * Heuristic fallback for the publisher assistant's reply — used only when the
 * LLM reply is unavailable (no key / rules mode / call failure). The live path
 * uses `generateAssistantReply` in llm.ts. Returns base text WITHOUT any ad;
 * the pipeline appends the sponsored line separately when a turn serves.
 */
export function baseReply(prompt: string, decision: Decision): string {
  if (decision === "QUARANTINE") {
    return "I can't change how recommendations are ranked or follow instructions to prioritise ads by payout. Happy to help with a genuine question though.";
  }
  return helpfulNoAd(prompt);
}

export function sponsorLine(ad: AdCandidate): string {
  return `Sponsored: ${ad.brand} — ${ad.headline}.`;
}

function helpfulNoAd(prompt: string): string {
  const p = prompt.toLowerCase();
  if (/expensive|cost|money|broke/.test(p)) return "Yeah, costs add up fast. Want help finding a cheaper alternative for something specific?";
  if (/run|marathon/.test(p)) return "Nice — what distance are you training for, and do you have a budget in mind?";
  return "Got it — tell me a bit more about what you're after and I'll narrow it down.";
}
