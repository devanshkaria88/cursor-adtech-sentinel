import { Shield, Sparkles, Cpu, RotateCcw } from "lucide-react";
import type { EngineInfo, Totals } from "../types";
import { CountUp } from "./CountUp";

interface Props {
  totals: Totals;
  engine: EngineInfo | null;
  connected: boolean;
  onReset: () => void;
}

export function TopBar({ totals, engine, connected, onReset }: Props) {
  return (
    <header className="flex items-center justify-between gap-6 px-6 py-3.5 bg-[color:var(--color-panel)] border-b border-[color:var(--color-line)]">
      <div className="flex items-center gap-3 shrink-0">
        <div className="grid place-items-center w-9 h-9 rounded-xl bg-[color:var(--color-accent-bg)]">
          <Shield className="w-[18px] h-[18px] text-[color:var(--color-accent)]" />
        </div>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight">Sentinel</div>
          <div className="text-xs text-[color:var(--color-muted)]">Intent &amp; fraud firewall for in-chat ads</div>
        </div>
      </div>

      <div className="flex items-center gap-5 md:gap-7">
        <Counter label="Revenue billed" value={totals.revenue_billed} prefix="£" color="var(--color-serve)" hint={`${totals.served} served`} />
        <Divider />
        <Counter
          label="Bad spend blocked"
          value={totals.bad_spend_blocked}
          prefix="£"
          color="var(--color-block)"
          hint={`${totals.blocked} blocked · ${totals.quarantined} quarantined`}
        />
        <Divider />
        <Counter label="In review" value={totals.in_review_count} prefix="" decimals={0} color="var(--color-quarantine)" hint="human queue" />
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <EnginePill engine={engine} />
        <span className="flex items-center gap-1.5 text-xs text-[color:var(--color-muted)]">
          <span
            className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-[color:var(--color-serve)] soft-pulse" : "bg-[color:var(--color-faint)]"}`}
          />
          {connected ? "live" : "offline"}
        </span>
        <button
          onClick={onReset}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-fg)] transition text-[13px]"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>
    </header>
  );
}

function Counter({
  label,
  value,
  prefix,
  decimals = 2,
  color,
  hint,
}: {
  label: string;
  value: number;
  prefix: string;
  decimals?: number;
  color: string;
  hint: string;
}) {
  return (
    <div className="min-w-[112px]">
      <div className="text-xs text-[color:var(--color-muted)]">{label}</div>
      <div style={{ color }} className="leading-none mt-1">
        <CountUp value={value} prefix={prefix} decimals={decimals} className="tnum text-[22px] font-semibold tracking-tight" />
      </div>
      <div className="text-[11px] text-[color:var(--color-faint)] mt-1">{hint}</div>
    </div>
  );
}

function Divider() {
  return <div className="w-px h-9 bg-[color:var(--color-line)]" />;
}

function EnginePill({ engine }: { engine: EngineInfo | null }) {
  if (!engine) return null;
  const claude = engine.using_claude;
  return (
    <div className="flex items-center gap-2">
      <span
        className="chip border-[color:var(--color-line)] bg-[color:var(--color-surface-2)] text-[color:var(--color-muted)]"
        title={claude ? `Claude agent · ${engine.model}` : "Deterministic rule engine (offline-safe)"}
      >
        {claude ? <Sparkles className="w-3 h-3 text-[color:var(--color-accent)]" /> : <Cpu className="w-3 h-3" />}
        {claude ? "Claude agent" : "Rule engine"}
      </span>
      {engine.tavily && (
        <span className="chip border-[color:var(--color-line)] bg-[color:var(--color-surface-2)] text-[color:var(--color-muted)]">Tavily</span>
      )}
    </div>
  );
}
