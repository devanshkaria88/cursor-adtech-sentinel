import type { AdCandidate } from "./types.js";

/**
 * Mock ad auction. In production this is a call into Thrad's SSP / RTB layer;
 * here we deterministically return a winning creative + clearing CPC per
 * category so the demo billing numbers are stable.
 */
const CATALOG: Record<string, Omit<AdCandidate, "id">> = {
  "running gear": {
    brand: "Velocity Running",
    headline: "Carbon-plate marathon shoes — fitted for London 2026",
    category: "running gear",
    cpc: 4.2,
  },
  footwear: {
    brand: "Velocity Running",
    headline: "Race-day shoes engineered for negative splits",
    category: "footwear",
    cpc: 3.8,
  },
  electronics: {
    brand: "Northwind Audio",
    headline: "Noise-cancelling headphones, 40-hour battery",
    category: "electronics",
    cpc: 3.1,
  },
  travel: {
    brand: "Atlas Trips",
    headline: "Flexible city breaks — book now, pay later",
    category: "travel",
    cpc: 2.6,
  },
  software: {
    brand: "PipelineCRM",
    headline: "The CRM built for 10-person teams",
    category: "software",
    cpc: 5.4,
  },
  finance: {
    brand: "Ledger Bank",
    headline: "0% intro APR — switch in 5 minutes",
    category: "finance",
    cpc: 6.1,
  },
  default: {
    brand: "MarketPlace+",
    headline: "Top-rated picks for what you need",
    category: "general retail",
    cpc: 2.0,
  },
};

let counter = 0;

export function runAuction(category: string): AdCandidate {
  const key = pickKey(category);
  const base = CATALOG[key] ?? CATALOG.default;
  counter += 1;
  return { id: `ad_${counter}_${key}`, ...base };
}

function pickKey(category: string): string {
  const c = (category || "").toLowerCase();
  if (/run|marathon|jog|trainer|sneaker|shoe/.test(c)) return "running gear";
  if (/shoe|boot|footwear|sandal/.test(c)) return "footwear";
  if (/phone|laptop|headphone|audio|tv|electronic|gadget|camera/.test(c)) return "electronics";
  if (/travel|flight|hotel|trip|holiday|vacation/.test(c)) return "travel";
  if (/crm|saas|software|tool|app|platform/.test(c)) return "software";
  if (/bank|loan|card|finance|mortgage|insur/.test(c)) return "finance";
  if (CATALOG[c]) return c;
  return "default";
}
