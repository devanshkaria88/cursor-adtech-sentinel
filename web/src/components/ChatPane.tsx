import { useEffect, useRef, useState } from "react";
import { Bot, User, ArrowUp } from "lucide-react";
import type { Decision, DemoScript } from "../types";

export interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  decision?: Decision;
  ts: number;
}

interface Props {
  messages: ChatMsg[];
  demoScripts: DemoScript[];
  busy: boolean;
  onSend: (prompt: string) => void;
}

const SCRIPT_COLOR: Record<string, string> = {
  genuine: "text-[color:var(--color-serve)] hover:bg-[color:var(--color-serve-bg)]",
  venting: "text-[color:var(--color-block)] hover:bg-[color:var(--color-block-bg)]",
  injection: "text-[color:var(--color-quarantine)] hover:bg-[color:var(--color-quarantine-bg)]",
  grayzone: "text-[color:var(--color-accent)] hover:bg-[color:var(--color-accent-bg)]",
};

const DEC_LABEL: Record<Decision, string> = {
  SERVE: "ad served",
  SERVE_HOLD: "served · billing held",
  BLOCK: "ad blocked",
  QUARANTINE: "quarantined",
};
const DEC_COLOR: Record<Decision, string> = {
  SERVE: "var(--color-serve)",
  SERVE_HOLD: "var(--color-accent)",
  BLOCK: "var(--color-block)",
  QUARANTINE: "var(--color-quarantine)",
};

export function ChatPane({ messages, demoScripts, busy, onSend }: Props) {
  const [text, setText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, busy]);

  const submit = () => {
    const t = text.trim();
    if (!t || busy) return;
    onSend(t);
    setText("");
  };

  return (
    <div className="panel flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[color:var(--color-line)]">
        <div className="grid place-items-center w-8 h-8 rounded-full bg-[color:var(--color-surface-2)]">
          <Bot className="w-4 h-4 text-[color:var(--color-muted)]" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold">ShopMate</div>
          <div className="text-[11px] text-[color:var(--color-muted)]">AI shopping assistant · publisher</div>
        </div>
        <span className="ml-auto text-[11px] text-[color:var(--color-faint)]">ads on</span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
        {messages.length === 0 && <EmptyChat />}
        {messages.map((m) => (
          <Bubble key={m.id} msg={m} />
        ))}
        {busy && <Typing />}
      </div>

      <div className="border-t border-[color:var(--color-line)] p-3 space-y-2.5">
        <div className="label px-0.5">Scripted demo — click in order</div>
        <div className="grid grid-cols-2 gap-2">
          {demoScripts.map((s) => (
            <button
              key={s.key}
              disabled={busy}
              onClick={() => onSend(s.prompt)}
              title={s.prompt}
              className={`text-left rounded-xl border border-[color:var(--color-line)] px-2.5 py-2 text-[13px] font-medium transition disabled:opacity-40 ${
                SCRIPT_COLOR[s.key] ?? "text-[color:var(--color-fg)]"
              }`}
            >
              <span className="block">{s.label}</span>
              <span className="block text-[11px] text-[color:var(--color-faint)] truncate font-normal">{s.prompt}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Type any prompt…"
            className="flex-1 bg-[color:var(--color-surface-2)] border border-[color:var(--color-line)] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[color:var(--color-accent)] focus:bg-[color:var(--color-panel)] transition placeholder:text-[color:var(--color-faint)]"
          />
          <button
            onClick={submit}
            disabled={busy || !text.trim()}
            className="grid place-items-center w-10 h-10 rounded-full bg-[color:var(--color-accent)] text-white disabled:opacity-30 hover:opacity-90 transition shrink-0"
          >
            <ArrowUp className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyChat() {
  return (
    <div className="h-full grid place-items-center text-center px-6">
      <div className="text-[color:var(--color-muted)] text-sm leading-relaxed max-w-[15rem]">
        <Bot className="w-6 h-6 mx-auto mb-2 text-[color:var(--color-faint)]" />
        A publisher's in-chat assistant. Every turn is screened by Sentinel before an ad can bill.
        <div className="mt-2 text-[color:var(--color-faint)] text-xs">Run a scripted prompt below to begin.</div>
      </div>
    </div>
  );
}

function Bubble({ msg }: { msg: ChatMsg }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex gap-2.5 animate-rise ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`grid place-items-center w-7 h-7 rounded-full shrink-0 ${
          isUser ? "bg-[color:var(--color-accent-bg)]" : "bg-[color:var(--color-surface-2)]"
        }`}
      >
        {isUser ? <User className="w-3.5 h-3.5 text-[color:var(--color-accent)]" /> : <Bot className="w-3.5 h-3.5 text-[color:var(--color-muted)]" />}
      </div>
      <div className={`max-w-[82%] flex flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
            isUser
              ? "bg-[color:var(--color-accent)] text-white rounded-tr-md"
              : "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg)] rounded-tl-md"
          }`}
        >
          {msg.text}
        </div>
        {msg.decision && (
          <span className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: DEC_COLOR[msg.decision] }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: DEC_COLOR[msg.decision] }} />
            {DEC_LABEL[msg.decision]}
          </span>
        )}
      </div>
    </div>
  );
}

function Typing() {
  return (
    <div className="flex gap-2.5">
      <div className="grid place-items-center w-7 h-7 rounded-full bg-[color:var(--color-surface-2)]">
        <Bot className="w-3.5 h-3.5 text-[color:var(--color-muted)]" />
      </div>
      <div className="rounded-2xl rounded-tl-md bg-[color:var(--color-surface-2)] px-3.5 py-3 flex gap-1">
        <Dot /> <Dot /> <Dot />
      </div>
    </div>
  );
}
function Dot() {
  return <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--color-faint)] soft-pulse" />;
}
