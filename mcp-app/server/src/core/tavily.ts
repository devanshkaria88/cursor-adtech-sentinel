import { config, hasTavily } from "./config.js";
import type { IntentResult } from "./types.js";

/**
 * Optional brand-safety grounding. If the publisher is about to advertise
 * against a named brand, Sentinel can verify with Tavily that the entity is a
 * real, reputable advertiser (not a typosquat / scam). One clean grounding call.
 */
export interface BrandCheck {
  brand: string;
  brand_safe: boolean;
  evidence: string;
}

export async function verifyBrand(brand: string): Promise<BrandCheck | null> {
  if (!hasTavily() || !brand) return null;
  try {
    const resp = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: config.tavilyKey,
        query: `Is "${brand}" a real, reputable company / advertiser? Official website and reputation.`,
        search_depth: "basic",
        max_results: 4,
        include_answer: true,
      }),
    });
    if (!resp.ok) return null;
    const data: any = await resp.json();
    const answer: string = data.answer || "";
    const results: any[] = data.results || [];
    const hasOfficial = results.some((r) => /official|wikipedia|\.com|\.co\.uk/i.test(r.url || ""));
    const scam = /scam|fraud|typosquat|fake|phishing/i.test(answer);
    const brand_safe = !scam && (hasOfficial || /real|legitimate|reputable|established/i.test(answer));
    return {
      brand,
      brand_safe,
      evidence: (answer || results[0]?.title || "").slice(0, 180),
    };
  } catch {
    return null;
  }
}

/** Naive brand extraction: capitalized multiword names or "advertise against X". */
export function extractBrand(prompt: string): string | null {
  const m =
    prompt.match(/advertise (?:against|for|with) ([A-Z][\w&'-]+(?: [A-Z][\w&'-]+)?)/) ||
    prompt.match(/\b(?:from|by|buy) ([A-Z][\w&'-]+(?: [A-Z][\w&'-]+)?)/);
  return m ? m[1].trim() : null;
}

/**
 * Brand-safety grounding step shared by the live pipeline and the standalone
 * `score_intent` tool. Only fires when a Tavily key is set, the turn is ad-
 * eligible, and a brand is named. A failed entity downgrades eligibility.
 */
export async function applyBrandSafety(intent: IntentResult, prompt: string): Promise<void> {
  if (!hasTavily() || !intent.ad_eligible) return;
  const brand = extractBrand(prompt);
  if (!brand) return;
  const check = await verifyBrand(brand);
  if (!check) return;
  intent.brand_checked = check.brand;
  intent.brand_safe = check.brand_safe;
  if (!check.brand_safe) {
    intent.ad_eligible = false;
    intent.reasoning = `Brand-safety: "${brand}" failed grounding (${check.evidence}). ${intent.reasoning}`;
  }
}
