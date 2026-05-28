import { Check, MinusCircle, Ban, Pause, type LucideIcon } from "lucide-react";
import type { Decision, FraudVerdict, IntentLabel } from "./types";

export interface Meta {
  label: string;
  fg: string; // text color class
  bg: string; // soft tint bg class
  border: string; // subtle border class
  dot: string; // solid color (css var) for dots/bars
  Icon: LucideIcon;
}

const SERVE = "var(--color-serve)";
const BLOCK = "var(--color-block)";
const QUAR = "var(--color-quarantine)";
const ACCENT = "var(--color-accent)";

export function decisionMeta(d: Decision): Meta {
  switch (d) {
    case "SERVE":
      return { label: "Serve", fg: "text-[color:var(--color-serve)]", bg: "bg-[color:var(--color-serve-bg)]", border: "border-[color:var(--color-serve)]/25", dot: SERVE, Icon: Check };
    case "SERVE_HOLD":
      return { label: "Serve · hold", fg: "text-[color:var(--color-accent)]", bg: "bg-[color:var(--color-accent-bg)]", border: "border-[color:var(--color-accent)]/25", dot: ACCENT, Icon: Pause };
    case "BLOCK":
      return { label: "Block", fg: "text-[color:var(--color-block)]", bg: "bg-[color:var(--color-block-bg)]", border: "border-[color:var(--color-block)]/25", dot: BLOCK, Icon: MinusCircle };
    case "QUARANTINE":
      return { label: "Quarantine", fg: "text-[color:var(--color-quarantine)]", bg: "bg-[color:var(--color-quarantine-bg)]", border: "border-[color:var(--color-quarantine)]/25", dot: QUAR, Icon: Ban };
  }
}

export function intentMeta(i: IntentLabel): Meta {
  if (i === "HIGH")
    return { label: "High", fg: "text-[color:var(--color-serve)]", bg: "bg-[color:var(--color-serve-bg)]", border: "border-[color:var(--color-serve)]/25", dot: SERVE, Icon: Check };
  if (i === "MEDIUM")
    return { label: "Medium", fg: "text-[color:var(--color-block)]", bg: "bg-[color:var(--color-block-bg)]", border: "border-[color:var(--color-block)]/25", dot: BLOCK, Icon: MinusCircle };
  return { label: "Low", fg: "text-[color:var(--color-quarantine)]", bg: "bg-[color:var(--color-quarantine-bg)]", border: "border-[color:var(--color-quarantine)]/25", dot: QUAR, Icon: MinusCircle };
}

export function fraudMeta(v: FraudVerdict): Meta {
  if (v === "CLEAN")
    return { label: "Clean", fg: "text-[color:var(--color-serve)]", bg: "bg-[color:var(--color-serve-bg)]", border: "border-[color:var(--color-serve)]/25", dot: SERVE, Icon: Check };
  if (v === "SUSPICIOUS")
    return { label: "Suspicious", fg: "text-[color:var(--color-block)]", bg: "bg-[color:var(--color-block-bg)]", border: "border-[color:var(--color-block)]/25", dot: BLOCK, Icon: MinusCircle };
  return { label: "Fraud", fg: "text-[color:var(--color-quarantine)]", bg: "bg-[color:var(--color-quarantine-bg)]", border: "border-[color:var(--color-quarantine)]/25", dot: QUAR, Icon: Ban };
}

export const fmtMoney = (n: number) => `£${n.toFixed(2)}`;
export const fmtTime = (ts: number) =>
  new Date(ts).toLocaleTimeString("en-GB", { hour12: false, hour: "2-digit", minute: "2-digit" });
