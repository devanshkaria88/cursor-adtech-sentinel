import express from "express";
import cors from "cors";
import { config, activeEngine } from "../core/config.js";
import { bus, type SentinelEvent } from "../core/bus.js";
import { store } from "../core/store.js";
import { processTurn } from "../core/pipeline.js";
import { recordClick, recordConversion, getAttribution } from "../core/events.js";
import { listReviewQueue, resolveReview } from "../core/review.js";
import { DEMO_SCRIPTS } from "../core/seed.js";
import { mountMcp, MCP_TOOL_NAMES } from "../mcp/server.js";

const app = express();
app.use(cors());
app.use(express.json());

// Expose the MCP product on the SAME process as the dashboard so tool calls
// (e.g. from Claude) share the in-memory store and stream onto the UI live.
mountMcp(app, "/mcp");

function engineInfo() {
  const engine = activeEngine();
  return {
    engine,
    model: engine === "llm" ? config.model : null,
    mode: config.engineMode,
    tavily: Boolean(config.tavilyKey),
    using_claude: engine === "llm",
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, ...engineInfo() });
});

/** Full snapshot for initial dashboard render. */
app.get("/api/state", (_req, res) => {
  res.json({
    totals: store.totals(),
    turns: store.turns.slice(0, 50),
    reviews: listReviewQueue(),
    attributions: Object.fromEntries(store.attributions),
    demo_scripts: DEMO_SCRIPTS,
    engine: engineInfo(),
  });
});

/** The core decision endpoint: one chat turn in, one decision out. */
app.post("/api/turn", async (req, res) => {
  try {
    const { prompt, session_id } = req.body ?? {};
    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ error: "prompt (string) required" });
    }
    const record = await processTurn({ session_id: session_id || "demo", prompt });
    res.json(record);
  } catch (err) {
    console.error("[sentinel] /api/turn error:", err);
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post("/api/click", (req, res) => {
  const { turn_id } = req.body ?? {};
  const row = recordClick(turn_id);
  if (!row) return res.status(404).json({ error: "no served ad for that turn" });
  res.json(row);
});

app.post("/api/convert", (req, res) => {
  const { turn_id } = req.body ?? {};
  const row = recordConversion(turn_id);
  if (!row) return res.status(404).json({ error: "no served ad for that turn" });
  res.json(row);
});

app.get("/api/attribution/:turnId", (req, res) => {
  const row = getAttribution(req.params.turnId);
  if (!row) return res.status(404).json({ error: "not found" });
  res.json(row);
});

app.get("/api/review", (_req, res) => {
  res.json(listReviewQueue());
});

app.post("/api/review/:id/resolve", (req, res) => {
  const { action } = req.body ?? {};
  if (action !== "approve" && action !== "reject") {
    return res.status(400).json({ error: "action must be 'approve' or 'reject'" });
  }
  const item = resolveReview(req.params.id, action);
  if (!item) return res.status(404).json({ error: "review item not found" });
  res.json(item);
});

app.post("/api/reset", (_req, res) => {
  store.reset();
  bus.emitEvent({ type: "reset", payload: { ts: Date.now() } });
  res.json({ ok: true, totals: store.totals() });
});

/** Server-Sent Events stream — the live decision feed for the dashboard. */
app.get("/api/stream", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write(`event: hello\ndata: ${JSON.stringify({ ts: Date.now(), ...engineInfo() })}\n\n`);

  const onEvent = (evt: SentinelEvent) => {
    res.write(`event: ${evt.type}\ndata: ${JSON.stringify(evt.payload)}\n\n`);
  };
  bus.on("event", onEvent);

  const keepAlive = setInterval(() => res.write(`: ping\n\n`), 15000);

  req.on("close", () => {
    clearInterval(keepAlive);
    bus.off("event", onEvent);
  });
});

app.listen(config.port, () => {
  const info = engineInfo();
  console.log(`\n  ▣ SENTINEL core listening on http://localhost:${config.port}`);
  console.log(`     engine: ${info.engine}${info.model ? ` (${info.model})` : ""}  ·  tavily: ${info.tavily ? "on" : "off"}`);
  console.log(`     stream:  http://localhost:${config.port}/api/stream`);
  console.log(`     mcp:     http://localhost:${config.port}/mcp  (${MCP_TOOL_NAMES.length} tools, shares live store)\n`);
});
