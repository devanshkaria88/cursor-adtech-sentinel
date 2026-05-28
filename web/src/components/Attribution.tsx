import { MessageSquare, MousePointerClick, BadgeCheck, Megaphone, Check } from "lucide-react";
import type { AttributionRow } from "../types";
import { fmtMoney } from "../lib";

interface Props {
  row: AttributionRow | undefined;
  cpc: number;
  onSimulate: () => void;
  simulating: boolean;
}

/** chat → served → click → conversion stepper for a billed event. */
export function Attribution({ row, cpc, onSimulate, simulating }: Props) {
  const steps = [
    { key: "chat", label: "chat", Icon: MessageSquare, done: true },
    { key: "served", label: "served", Icon: Megaphone, done: !!row?.served_at },
    { key: "click", label: "click", Icon: MousePointerClick, done: !!row?.clicked_at },
    { key: "conv", label: "conversion", Icon: BadgeCheck, done: !!row?.converted_at },
  ];
  const converted = !!row?.converted_at;

  return (
    <div className="mt-3 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-surface-2)] p-3">
      <div className="flex items-center justify-between mb-2.5">
        <span className="label">Attribution</span>
        {!converted ? (
          <button
            onClick={onSimulate}
            disabled={simulating}
            className="text-[11px] font-medium text-[color:var(--color-accent)] hover:underline disabled:opacity-40"
          >
            {simulating ? "tracking…" : "simulate click → conversion"}
          </button>
        ) : (
          <span className="text-[11px] font-medium text-[color:var(--color-serve)] flex items-center gap-1">
            <Check className="w-3 h-3" /> converted · {fmtMoney(row?.revenue ?? cpc)}
          </span>
        )}
      </div>
      <div className="flex items-center">
        {steps.map((s, i) => (
          <div key={s.key} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`grid place-items-center w-7 h-7 rounded-full transition ${
                  s.done
                    ? "bg-[color:var(--color-serve)] text-white"
                    : "bg-[color:var(--color-panel)] border border-[color:var(--color-line-strong)] text-[color:var(--color-faint)]"
                }`}
              >
                <s.Icon className="w-3.5 h-3.5" />
              </div>
              <span className={`text-[10px] ${s.done ? "text-[color:var(--color-fg)]" : "text-[color:var(--color-faint)]"}`}>{s.label}</span>
            </div>
            {i < steps.length - 1 && (
              <div className={`h-0.5 flex-1 mx-1.5 -mt-4 rounded ${steps[i + 1].done ? "bg-[color:var(--color-serve)]" : "bg-[color:var(--color-line-strong)]"}`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
