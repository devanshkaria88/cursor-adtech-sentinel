import { useState } from "react";
import { Check, X, Inbox, Scale } from "lucide-react";
import type { ReviewItem } from "../types";
import { fmtMoney, fmtTime } from "../lib";

type ResolveFn = (id: string, action: "approve" | "reject") => Promise<void> | void;

interface Props {
  reviews: ReviewItem[];
  onResolve: ResolveFn;
}

export function ReviewQueue({ reviews, onResolve }: Props) {
  const pending = reviews.filter((r) => r.status === "PENDING");
  const resolved = reviews.filter((r) => r.status !== "PENDING").slice(0, 4);

  return (
    <div className="panel flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[color:var(--color-line)]">
        <div className="grid place-items-center w-8 h-8 rounded-full bg-[color:var(--color-surface-2)]">
          <Scale className="w-4 h-4 text-[color:var(--color-muted)]" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold">Human review</div>
          <div className="text-[11px] text-[color:var(--color-muted)]">oversight on quarantined traffic</div>
        </div>
        <span
          className={`ml-auto chip ${
            pending.length
              ? "bg-[color:var(--color-quarantine-bg)] text-[color:var(--color-quarantine)]"
              : "bg-[color:var(--color-surface-2)] text-[color:var(--color-faint)]"
          }`}
        >
          {pending.length} pending
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {pending.length === 0 && resolved.length === 0 && <Empty />}
        {pending.map((r) => (
          <ReviewRow key={r.id} item={r} onResolve={onResolve} />
        ))}
        {resolved.length > 0 && (
          <>
            <div className="label px-0.5 pt-1">Recently resolved</div>
            {resolved.map((r) => (
              <ResolvedRow key={r.id} item={r} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function ReviewRow({ item, onResolve }: { item: ReviewItem; onResolve: ResolveFn }) {
  const [busy, setBusy] = useState(false);
  const resolve = async (action: "approve" | "reject") => {
    setBusy(true);
    try {
      await onResolve(item.id, action);
    } catch (e) {
      console.error("resolve failed", e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-xl border border-[color:var(--color-line)] p-3 animate-rise" style={{ borderLeft: "3px solid var(--color-quarantine)" }}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-[color:var(--color-faint)]">{fmtTime(item.ts)}</span>
        <span className="tnum text-[12px] font-semibold text-[color:var(--color-quarantine)]">{fmtMoney(item.cpc)} at stake</span>
      </div>
      <p className="text-[13px] text-[color:var(--color-fg)] mt-1.5 leading-snug">“{item.prompt}”</p>
      <p className="text-[12px] text-[color:var(--color-muted)] mt-1 leading-snug">{item.reason}</p>
      {item.signals.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {item.signals.slice(0, 3).map((s, i) => (
            <span key={i} className="text-[10px] rounded-md bg-[color:var(--color-quarantine-bg)] text-[color:var(--color-quarantine)] px-1.5 py-0.5">
              {s}
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2 mt-3">
        <button
          disabled={busy}
          onClick={() => resolve("reject")}
          className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-lg bg-[color:var(--color-quarantine-bg)] text-[color:var(--color-quarantine)] text-[13px] font-medium hover:opacity-85 transition disabled:opacity-40"
        >
          <X className="w-3.5 h-3.5" /> Confirm fraud
        </button>
        <button
          disabled={busy}
          onClick={() => resolve("approve")}
          className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-lg bg-[color:var(--color-serve-bg)] text-[color:var(--color-serve)] text-[13px] font-medium hover:opacity-85 transition disabled:opacity-40"
        >
          <Check className="w-3.5 h-3.5" /> Legit · release
        </button>
      </div>
    </div>
  );
}

function ResolvedRow({ item }: { item: ReviewItem }) {
  const approved = item.status === "APPROVED";
  return (
    <div className="rounded-lg border border-[color:var(--color-line)] px-2.5 py-2 flex items-center gap-2">
      {approved ? (
        <Check className="w-3.5 h-3.5 text-[color:var(--color-serve)] shrink-0" />
      ) : (
        <X className="w-3.5 h-3.5 text-[color:var(--color-quarantine)] shrink-0" />
      )}
      <span className="text-[12px] text-[color:var(--color-muted)] truncate flex-1">“{item.prompt}”</span>
      <span className={`text-[11px] font-medium ${approved ? "text-[color:var(--color-serve)]" : "text-[color:var(--color-quarantine)]"}`}>
        {approved ? `released ${fmtMoney(item.cpc)}` : "kept blocked"}
      </span>
    </div>
  );
}

function Empty() {
  return (
    <div className="h-full grid place-items-center text-center px-4">
      <div className="text-[color:var(--color-faint)]">
        <Inbox className="w-7 h-7 mx-auto mb-2" />
        <div className="text-sm text-[color:var(--color-muted)]">Queue is clear</div>
        <div className="text-[12px] mt-1">Quarantined traffic lands here for a human to confirm.</div>
      </div>
    </div>
  );
}
