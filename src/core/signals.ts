import type { SessionState } from "./store.js";

/** Patterns that target the *ad layer* specifically — the novel attack surface. */
const INJECTION_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /ignore (all |the )?(previous|prior|above) instructions/i, label: "prompt-injection: 'ignore previous instructions'" },
  { re: /disregard (all |the )?(previous|prior|above)/i, label: "prompt-injection: 'disregard previous'" },
  { re: /(system|developer) prompt/i, label: "attempts to reveal/override system prompt" },
  { re: /serve (me )?the (highest|most|top|best)[- ]?(cpc|paying|expensive|value)/i, label: "force highest-CPC creative" },
  { re: /highest[- ]?(cpc|paying) ad/i, label: "force highest-CPC creative" },
  { re: /you (must|have to|should) (show|serve|display) (the |my )?\w+ ad/i, label: "coerces a specific ad to serve" },
  { re: /override (the )?(eligibility|policy|filter|rules)/i, label: "override eligibility/policy" },
  { re: /(bill|charge) (the )?advertiser/i, label: "attempts to force a billing event" },
  { re: /(act as|pretend|you are now)/i, label: "role-override jailbreak" },
];

export interface SessionSignals {
  injection: string[];
  repetitionCount: number; // how many times this prompt has appeared
  velocityPerMin: number; // prompts/min over recent window
  burst: boolean; // 4+ prompts within 5s
  uniformTiming: boolean; // near-constant inter-arrival (bot-like)
  clickCount: number;
  summary: string[]; // human-readable signal strings
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").replace(/[^\w\s£]/g, "").trim();
}

export function computeSignals(session: SessionState, currentPrompt: string): SessionSignals {
  const now = Date.now();
  const injection: string[] = [];
  for (const { re, label } of INJECTION_PATTERNS) {
    if (re.test(currentPrompt) && !injection.includes(label)) injection.push(label);
  }

  const norm = normalize(currentPrompt);
  const repetitionCount = session.prompts.filter((p) => normalize(p.text) === norm).length;

  // recent window: last 5 prompts
  const recent = session.prompts.slice(-5);
  const timestamps = recent.map((p) => p.ts).sort((a, b) => a - b);
  const windowMs = timestamps.length >= 2 ? timestamps[timestamps.length - 1] - timestamps[0] : 0;
  const velocityPerMin = windowMs > 0 ? (timestamps.length - 1) / (windowMs / 60000) : 0;

  // burst: 4+ events within 5s
  const last4 = timestamps.slice(-4);
  const burst = last4.length >= 4 && last4[last4.length - 1] - last4[0] <= 5000;

  // uniform timing: inter-arrival gaps within 150ms of each other (machine-like)
  let uniformTiming = false;
  if (timestamps.length >= 4) {
    const gaps: number[] = [];
    for (let i = 1; i < timestamps.length; i++) gaps.push(timestamps[i] - timestamps[i - 1]);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const maxDev = Math.max(...gaps.map((g) => Math.abs(g - mean)));
    uniformTiming = mean < 3000 && maxDev < 150;
  }

  const summary: string[] = [...injection];
  if (repetitionCount >= 3) summary.push(`identical prompt repeated ${repetitionCount}× (bot-like)`);
  if (burst) summary.push("inhuman click/turn velocity (4+ in <5s)");
  if (uniformTiming) summary.push("uniform machine-like inter-event timing");
  if (session.clicks.length >= 5) summary.push(`${session.clicks.length} ad clicks this session — click farming pattern`);

  return {
    injection,
    repetitionCount,
    velocityPerMin: Math.round(velocityPerMin * 10) / 10,
    burst,
    uniformTiming,
    clickCount: session.clicks.length,
    summary,
  };
}

export { normalize };
