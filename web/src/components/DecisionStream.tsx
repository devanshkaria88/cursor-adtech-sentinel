import { Inbox } from "lucide-react";
import type { AttributionRow, Totals, TurnRecord } from "../types";
import { DecisionCard } from "./DecisionCard";

interface Props {
  turns: TurnRecord[];
  attributions: Record<string, AttributionRow>;
  totals: Totals;
}

export function DecisionStream({ turns, attributions, totals }: Props) {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between px-1 pb-3 shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--color-serve)] soft-pulse" />
          <h2 className="text-[13px] font-semibold text-[color:var(--color-fg)]">Decision stream</h2>
        </div>
        <div className="flex items-center gap-1.5 text-[11px]">
          <Stat label="serve" value={totals.served + totals.served_hold} color="var(--color-serve)" />
          <Stat label="block" value={totals.blocked} color="var(--color-block)" />
          <Stat label="quarantine" value={totals.quarantined} color="var(--color-quarantine)" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 space-y-3">
        {turns.length === 0 ? <Idle /> : turns.map((t) => <DecisionCard key={t.id} turn={t} attribution={attributions[t.id]} />)}
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className="chip" style={{ color, background: "var(--color-panel)", borderColor: "var(--color-line)" }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      <span className="tnum font-semibold">{value}</span>
      <span className="text-[color:var(--color-muted)] font-normal">{label}</span>
    </span>
  );
}

function Idle() {
  return (
    <div className="h-full grid place-items-center text-center">
      <div className="text-[color:var(--color-faint)]">
        <Inbox className="w-7 h-7 mx-auto mb-2.5" />
        <div className="text-sm text-[color:var(--color-muted)]">Awaiting traffic</div>
        <div className="text-xs mt-1">Each chat turn is screened for intent &amp; fraud before any ad can bill.</div>
      </div>
    </div>
  );
}
