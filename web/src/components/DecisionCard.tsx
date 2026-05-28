import { useState } from "react";
import { ArrowRight, BadgeCheck, ShieldX } from "lucide-react";
import type { AttributionRow, TurnRecord } from "../types";
import { decisionMeta, intentMeta, fraudMeta, fmtMoney, fmtTime } from "../lib";
import { Attribution } from "./Attribution";
import { api } from "../api";

interface Props {
  turn: TurnRecord;
  attribution: AttributionRow | undefined;
}

export function DecisionCard({ turn, attribution }: Props) {
  const dm = decisionMeta(turn.decision);
  const im = intentMeta(turn.intent.intent);
  const fm = fraudMeta(turn.fraud.verdict);
  const [simulating, setSimulating] = useState(false);
  const served = turn.decision === "SERVE" || turn.decision === "SERVE_HOLD";

  const simulate = async () => {
    setSimulating(true);
    try {
      await api.click(turn.id);
      await new Promise((r) => setTimeout(r, 700));
      await api.convert(turn.id);
    } catch (e) {
      console.error("attribution sim failed", e);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="panel p-4 animate-rise" style={{ borderLeft: `3px solid ${dm.dot}` }}>
      <div className="flex items-center justify-between gap-3">
        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full ${dm.bg}`}>
          <dm.Icon className={`w-3.5 h-3.5 ${dm.fg}`} />
          <span className={`text-[13px] font-semibold ${dm.fg}`}>{dm.label}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[color:var(--color-faint)]">
          <span>{fmtTime(turn.ts)}</span>
          <span>·</span>
          <span>{turn.latency_ms}ms</span>
          <span>·</span>
          <span>{turn.engine === "llm" ? "claude" : turn.engine}</span>
        </div>
      </div>

      <p className="mt-3 text-sm text-[color:var(--color-fg)]">
        <span className="text-[color:var(--color-faint)]">“</span>
        {turn.prompt}
        <span className="text-[color:var(--color-faint)]">”</span>
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Gate title="Intent" meta={im}>
          <ConfidenceBar value={turn.intent.confidence} color={im.dot} />
          <div className="flex items-center justify-between text-[11px] text-[color:var(--color-muted)] mt-1.5">
            <span>{turn.intent.category}</span>
            <span className={turn.intent.ad_eligible ? "text-[color:var(--color-serve)]" : "text-[color:var(--color-faint)]"}>
              {turn.intent.ad_eligible ? "eligible" : "not eligible"}
            </span>
          </div>
        </Gate>

        <Gate title="Fraud" meta={fm}>
          {turn.fraud.signals.length > 0 ? (
            <div className="flex flex-wrap gap-1 mt-0.5">
              {turn.fraud.signals.slice(0, 4).map((s, i) => (
                <span key={i} className="text-[10px] leading-snug rounded-md bg-[color:var(--color-quarantine-bg)] text-[color:var(--color-quarantine)] px-1.5 py-0.5">
                  {s}
                </span>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-[color:var(--color-muted)] mt-1">No manipulation signals.</div>
          )}
        </Gate>
      </div>

      <div className="mt-3 rounded-xl bg-[color:var(--color-surface-2)] px-3 py-2.5" style={{ borderLeft: `2px solid ${dm.dot}` }}>
        <p className="text-[13px] leading-relaxed text-[color:var(--color-fg)]/90">{turn.reasoning}</p>
      </div>

      {turn.intent.brand_checked && (
        <div className="mt-2.5 text-[12px] flex items-center gap-1.5">
          {turn.intent.brand_safe ? (
            <BadgeCheck className="w-3.5 h-3.5 text-[color:var(--color-serve)]" />
          ) : (
            <ShieldX className="w-3.5 h-3.5 text-[color:var(--color-quarantine)]" />
          )}
          <span className="text-[color:var(--color-muted)]">
            Tavily · {turn.intent.brand_checked}:{" "}
            <span className={turn.intent.brand_safe ? "text-[color:var(--color-serve)]" : "text-[color:var(--color-quarantine)]"}>
              {turn.intent.brand_safe ? "verified" : "failed"}
            </span>
          </span>
        </div>
      )}

      {served && turn.ad ? (
        <div className="mt-3">
          <div className="rounded-xl border border-[color:var(--color-serve)]/25 bg-[color:var(--color-serve-bg)] p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="label text-[color:var(--color-serve)]">{turn.decision === "SERVE_HOLD" ? "ad served · billing held" : "ad served"}</div>
              <div className="text-sm font-semibold truncate mt-0.5">{turn.ad.brand}</div>
              <div className="text-[12px] text-[color:var(--color-muted)] truncate">{turn.ad.headline}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="tnum text-lg font-semibold text-[color:var(--color-serve)]">{fmtMoney(turn.cpc)}</div>
              <div className="text-[11px] text-[color:var(--color-faint)]">{turn.decision === "SERVE" ? "billed" : "on hold"}</div>
            </div>
          </div>
          <Attribution row={attribution} cpc={turn.cpc} onSimulate={simulate} simulating={simulating} />
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between rounded-xl bg-[color:var(--color-block-bg)] px-3 py-2.5">
          <span className="text-[12px] text-[color:var(--color-muted)]">No ad served — advertiser spend protected</span>
          <span className="tnum text-sm font-semibold text-[color:var(--color-block)]">+{fmtMoney(turn.cpc)}</span>
        </div>
      )}

      {turn.review_id && (
        <div className="mt-2.5 flex items-center gap-1.5 text-[12px] text-[color:var(--color-quarantine)]">
          <ArrowRight className="w-3.5 h-3.5" />
          escalated to human review ({turn.review_id})
        </div>
      )}
    </div>
  );
}

function Gate({ title, meta, children }: { title: string; meta: { fg: string; bg: string; border: string; label: string }; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-2.5">
      <div className="flex items-center justify-between mb-1.5">
        <span className="label">{title}</span>
        <span className={`chip ${meta.bg} ${meta.fg} ${meta.border}`}>{meta.label}</span>
      </div>
      {children}
    </div>
  );
}

function ConfidenceBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="mt-1">
      <div className="flex items-center justify-between text-[11px] text-[color:var(--color-muted)] mb-1">
        <span>confidence</span>
        <span className="tnum">{(value * 100).toFixed(0)}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-[color:var(--color-surface-2)] overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.round(value * 100)}%`, background: color }} />
      </div>
    </div>
  );
}
