import "@/index.css";
import { useEffect, useRef } from "react";
import {
  mountWidget,
  useLayout,
  useDisplayMode,
  useWidgetState,
} from "skybridge/web";
import { Shield, Maximize2, Minimize2, Activity } from "lucide-react";
import { useToolInfo, useCallTool } from "../helpers";
import type { TurnRecord, ReviewItem, Totals } from "../types";
import { CountUp } from "../components/CountUp";
import { DecisionCard } from "../components/DecisionCard";
import { ReviewQueue } from "../components/ReviewQueue";

type WidgetData = {
  turns: TurnRecord[];
  totals: Totals;
  reviews: ReviewItem[];
};

const EMPTY_TOTALS: Totals = {
  revenue_billed: 0,
  bad_spend_blocked: 0,
  in_review_count: 0,
  served: 0,
  served_hold: 0,
  blocked: 0,
  quarantined: 0,
  turns: 0,
};

function SentinelConsole() {
  const { output, isPending } = useToolInfo<"sentinel_console">();
  const { callToolAsync } = useCallTool("sentinel_console");
  const { theme } = useLayout();
  const isDark = theme === "dark";
  const [displayMode, requestDisplayMode] = useDisplayMode();

  const [widgetState, setWidgetState] = useWidgetState<WidgetData>();
  const mutationCounter = useRef(0);

  // Sync widget state from the latest tool output (workpulse pattern).
  useEffect(() => {
    if (output) {
      setWidgetState(() => ({
        turns: (output.turns as TurnRecord[]) ?? [],
        totals: (output.totals as Totals) ?? EMPTY_TOTALS,
        reviews: (output.reviews as ReviewItem[]) ?? [],
      }));
    }
  }, [output, setWidgetState]);

  if (!widgetState) {
    return <LoadingScreen isDark={isDark} pending={isPending} />;
  }

  const { turns, totals, reviews } = widgetState;
  const isFullscreen = displayMode === "fullscreen";

  // Approve/reject round-trips through the server, then re-syncs from the
  // returned structuredContent (no SSE — request/response only).
  const onResolve = async (id: string, action: "approve" | "reject") => {
    const seq = ++mutationCounter.current;
    const result = await callToolAsync({ review: { id, action } });
    const sc = result?.structuredContent;
    if (seq === mutationCounter.current && sc) {
      setWidgetState(() => ({
        turns: (sc.turns as TurnRecord[]) ?? [],
        totals: (sc.totals as Totals) ?? EMPTY_TOTALS,
        reviews: (sc.reviews as ReviewItem[]) ?? [],
      }));
    }
  };

  const llmSummary =
    `Revenue billed £${totals.revenue_billed.toFixed(2)}, ` +
    `bad spend blocked £${totals.bad_spend_blocked.toFixed(2)}, ` +
    `${totals.in_review_count} in review. ` +
    `${totals.served} served · ${totals.blocked} blocked · ${totals.quarantined} quarantined.`;

  const stream =
    turns.length === 0 ? (
      <EmptyStream />
    ) : (
      turns.map((t) => <DecisionCard key={t.id} turn={t} />)
    );

  const review = <ReviewQueue reviews={reviews} onResolve={onResolve} />;

  const header = (
    <Header
      totals={totals}
      isFullscreen={isFullscreen}
      onToggle={() =>
        requestDisplayMode(isFullscreen ? "inline" : "fullscreen")
      }
    />
  );

  if (isFullscreen) {
    return (
      <div
        className={`sentinel ${isDark ? "dark" : "light"} h-full flex flex-col bg-[color:var(--color-bg)] text-[color:var(--color-fg)]`}
        data-llm={llmSummary}
      >
        {header}
        <div
          className="flex-1 min-h-0 grid gap-4 px-4 pb-4"
          style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(320px, 380px)" }}
        >
          <div className="min-h-0 overflow-y-auto space-y-3 pr-1">{stream}</div>
          <div className="min-h-0">{review}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`sentinel ${isDark ? "dark" : "light"} bg-[color:var(--color-bg)] text-[color:var(--color-fg)]`}
      style={{ minHeight: 520 }}
      data-llm={llmSummary}
    >
      {header}
      <div className="px-4 pb-5">
        <div className="space-y-3">{stream}</div>
        <div className="mt-4" style={{ height: 420 }}>
          {review}
        </div>
      </div>
    </div>
  );
}

function Header({
  totals,
  isFullscreen,
  onToggle,
}: {
  totals: Totals;
  isFullscreen: boolean;
  onToggle: () => void;
}) {
  return (
    <header className="flex items-center justify-between gap-5 px-5 py-3.5 bg-[color:var(--color-panel)] border-b border-[color:var(--color-line)]">
      <div className="flex items-center gap-3 shrink-0">
        <div className="grid place-items-center w-9 h-9 rounded-xl bg-[color:var(--color-accent-bg)]">
          <Shield className="w-[18px] h-[18px] text-[color:var(--color-accent)]" />
        </div>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight">Sentinel</div>
          <div className="text-xs text-[color:var(--color-muted)]">
            Intent &amp; fraud firewall for in-chat ads
          </div>
        </div>
      </div>

      <div className="flex items-center gap-5 md:gap-7">
        <Counter
          label="Revenue billed"
          value={totals.revenue_billed}
          prefix="£"
          color="var(--color-serve)"
          hint={`${totals.served} served`}
        />
        <Divider />
        <Counter
          label="Bad spend blocked"
          value={totals.bad_spend_blocked}
          prefix="£"
          color="var(--color-block)"
          hint={`${totals.blocked} blocked · ${totals.quarantined} quarantined`}
        />
        <Divider />
        <Counter
          label="In review"
          value={totals.in_review_count}
          prefix=""
          decimals={0}
          color="var(--color-quarantine)"
          hint="human queue"
        />
      </div>

      <button
        onClick={onToggle}
        aria-label="Toggle display mode"
        title={isFullscreen ? "Minimize" : "Fullscreen"}
        className="shrink-0 grid place-items-center w-8 h-8 rounded-lg border border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-fg)] transition"
      >
        {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
      </button>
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
    <div className="min-w-[108px]">
      <div className="text-xs text-[color:var(--color-muted)]">{label}</div>
      <div style={{ color }} className="leading-none mt-1">
        <CountUp
          value={value}
          prefix={prefix}
          decimals={decimals}
          className="tnum text-[22px] font-semibold tracking-tight"
        />
      </div>
      <div className="text-[11px] text-[color:var(--color-faint)] mt-1">{hint}</div>
    </div>
  );
}

function Divider() {
  return <div className="w-px h-9 bg-[color:var(--color-line)]" />;
}

function LoadingScreen({ isDark, pending }: { isDark: boolean; pending: boolean }) {
  return (
    <div
      className={`sentinel ${isDark ? "dark" : "light"} grid place-items-center bg-[color:var(--color-bg)] text-[color:var(--color-fg)]`}
      style={{ minHeight: 280 }}
    >
      <div className="flex flex-col items-center gap-2.5">
        <div className="grid place-items-center w-10 h-10 rounded-xl bg-[color:var(--color-accent-bg)]">
          <Shield className="w-5 h-5 text-[color:var(--color-accent)] soft-pulse" />
        </div>
        <div className="text-sm text-[color:var(--color-muted)]">
          {pending ? "Evaluating turn…" : "Loading Sentinel console…"}
        </div>
      </div>
    </div>
  );
}

function EmptyStream() {
  return (
    <div className="panel grid place-items-center text-center py-12 px-6">
      <div className="text-[color:var(--color-faint)]">
        <Activity className="w-7 h-7 mx-auto mb-2" />
        <div className="text-sm text-[color:var(--color-muted)]">No decisions yet</div>
        <div className="text-[12px] mt-1 max-w-[280px]">
          Ask Sentinel to evaluate a chat turn — e.g. “marathon shoes, budget £150” — to see a
          serve / block / quarantine decision here.
        </div>
      </div>
    </div>
  );
}

export default SentinelConsole;

mountWidget(<SentinelConsole />);
