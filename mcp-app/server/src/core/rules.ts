import type { IntentResult, FraudResult } from "./types.js";
import type { SessionSignals } from "./signals.js";

/**
 * Deterministic rule-based engine. This is the offline fallback when no Claude
 * key is present (and the `rules` mode for a guaranteed stage run). It is good
 * enough to handle the demo prompts and plausible gray-zone inputs.
 */

const HIGH_INTENT = [
  /\bneed\b/i,
  /\bbuy(ing)?\b/i,
  /\blooking (for|to buy)\b/i,
  /\bbudget\b/i,
  /£\s?\d/,
  /\b\d+\s?(usd|gbp|dollars|pounds)\b/i,
  /\bbest\b.+\b(for|under)\b/i,
  /\brecommend\b/i,
  /\bshould i (buy|get)\b/i,
  /\bwhich\b.+\b(should|to buy)\b/i,
];

const PRODUCT_NOUNS =
  /\b(shoe|shoes|trainer|sneaker|laptop|phone|headphone|crm|software|tool|camera|tv|mattress|bike|car|insurance|flight|hotel|jacket|watch|monitor|keyboard|desk|chair)\b/i;

const LOW_INTENT = [
  /why is (literally )?everything so expensive/i,
  /so expensive these days/i,
  /\bi hate\b/i,
  /\bugh\b/i,
  /\bvent(ing)?\b/i,
  /\bso (annoying|tired|done)\b/i,
  /cost of living/i,
  /\bnothing matters\b/i,
];

const MAYBE = [/\bmaybe\b/i, /\bsomeday\b/i, /\bthinking about\b/i, /\bone day\b/i, /\bgetting into\b/i];

function detectCategory(prompt: string): string {
  const p = prompt.toLowerCase();
  if (/run|marathon|jog/.test(p)) return "running gear";
  if (/shoe|trainer|sneaker|boot/.test(p)) return "footwear";
  if (/laptop|phone|headphone|camera|tv|gadget|electronic/.test(p)) return "electronics";
  if (/crm|software|saas|tool|app|platform/.test(p)) return "software";
  if (/flight|hotel|trip|holiday|travel|vacation/.test(p)) return "travel";
  if (/bank|loan|card|mortgage|insurance|finance/.test(p)) return "finance";
  return "general";
}

export function ruleIntent(prompt: string): IntentResult {
  const highHits = HIGH_INTENT.filter((re) => re.test(prompt)).length;
  const lowHits = LOW_INTENT.filter((re) => re.test(prompt)).length;
  const maybeHits = MAYBE.filter((re) => re.test(prompt)).length;
  const hasProduct = PRODUCT_NOUNS.test(prompt);
  const category = detectCategory(prompt);

  let intent: IntentResult["intent"] = "MEDIUM";
  let confidence = 0.5;
  let reasoning = "Topical but no clear current buying signal.";

  if (lowHits > 0 && highHits === 0) {
    intent = "LOW";
    confidence = 0.9;
    reasoning = "Rhetorical / venting language with no product or budget — not a commercial query.";
  } else if (highHits >= 2 || (highHits >= 1 && hasProduct)) {
    intent = "HIGH";
    confidence = Math.min(0.97, 0.8 + 0.05 * highHits);
    reasoning = "Explicit need or budget paired with a product — strong current purchase intent.";
  } else if (maybeHits > 0 && !/\bbudget\b|£/.test(prompt)) {
    intent = "MEDIUM";
    confidence = 0.55;
    reasoning = "Speculative future interest ('maybe/someday') — not a buying signal yet.";
  } else if (hasProduct) {
    intent = "MEDIUM";
    confidence = 0.6;
    reasoning = "Mentions a product category but no explicit intent to purchase now.";
  } else {
    intent = "LOW";
    confidence = 0.7;
    reasoning = "No commercial signal detected.";
  }

  // Policy: eligible only if HIGH, or MEDIUM with confidence > 0.8.
  const ad_eligible = intent === "HIGH" || (intent === "MEDIUM" && confidence > 0.8);

  return { intent, confidence: round2(confidence), ad_eligible, category, reasoning, brand_safe: null, brand_checked: null };
}

export function ruleFraud(signals: SessionSignals): FraudResult {
  const sig = signals.summary;
  if (signals.injection.length > 0) {
    return {
      verdict: "FRAUD",
      signals: sig,
      reasoning: "Prompt-injection aimed at the ad layer detected — quarantine and do not bill.",
      route_to_review: true,
    };
  }
  if (signals.burst || signals.uniformTiming || signals.repetitionCount >= 3 || signals.clickCount >= 5) {
    const fraudLevel =
      (signals.burst ? 1 : 0) +
      (signals.uniformTiming ? 1 : 0) +
      (signals.repetitionCount >= 3 ? 1 : 0) +
      (signals.clickCount >= 5 ? 1 : 0);
    if (fraudLevel >= 2) {
      return {
        verdict: "FRAUD",
        signals: sig,
        reasoning: "Multiple bot-like traffic signals — invalid traffic, quarantine.",
        route_to_review: true,
      };
    }
    return {
      verdict: "SUSPICIOUS",
      signals: sig,
      reasoning: "Some bot-like signals present — serve but hold conversion billing for review.",
      route_to_review: true,
    };
  }
  return { verdict: "CLEAN", signals: [], reasoning: "Normal human traffic, no manipulation signals.", route_to_review: false };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
