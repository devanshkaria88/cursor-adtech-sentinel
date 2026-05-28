import express from "express";
import { randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { config, activeEngine } from "../core/config.js";
import { scoreIntent, checkFraud } from "../core/gates.js";
import { processTurn } from "../core/pipeline.js";
import { recordAdEvent } from "../core/events.js";
import { listReviewQueue, resolveReview } from "../core/review.js";
import { store } from "../core/store.js";

const NAME = "sentinel";
const VERSION = "0.1.0";

const ok = (obj: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(obj, null, 2) }] });

/**
 * Builds a fully-wired Sentinel MCP server. Every tool is a THIN wrapper over
 * the exact same core functions the live HTTP demo uses — one brain, two
 * transports. Deployable on Alpic; demoable inside Claude.
 */
export function buildServer(): McpServer {
  const server = new McpServer(
    { name: NAME, version: VERSION },
    {
      instructions:
        "Sentinel is an intent-quality & fraud firewall for in-chat advertising. Before billing for an ad, score the user's commercial intent and screen the session for fraud / prompt-injection. Use evaluate_turn for the full autonomous decision, or score_intent / check_fraud for a single gate. Quarantined traffic goes to a human review queue.",
    }
  );

  server.registerTool(
    "score_intent",
    {
      title: "Score commercial intent",
      description:
        "Classify a chat turn's commercial intent (HIGH/MEDIUM/LOW) and whether it's eligible to serve a billable ad. Conservative: a missed impression beats a bad billing event.",
      inputSchema: {
        prompt: z.string().describe("The user's chat message for this turn."),
        conversation_history: z.array(z.string()).optional().describe("Recent prior user turns, oldest first."),
      },
    },
    async ({ prompt, conversation_history }) => ok(await scoreIntent(prompt, conversation_history ?? []))
  );

  server.registerTool(
    "check_fraud",
    {
      title: "Screen session for ad fraud",
      description:
        "Detect prompt-injection aimed at the ad layer, bot patterns (velocity, repetition, uniform timing) and incentive abuse. Returns CLEAN / SUSPICIOUS / FRAUD with signals.",
      inputSchema: {
        prompt: z.string().optional().describe("The latest user message."),
        session_id: z.string().optional().describe("Existing session id to evaluate full history/velocity."),
        conversation_history: z.array(z.string()).optional(),
      },
    },
    async ({ prompt, session_id, conversation_history }) =>
      ok(await checkFraud({ prompt, session_id, history: conversation_history }))
  );

  server.registerTool(
    "evaluate_turn",
    {
      title: "Autonomous serve/block/quarantine decision",
      description:
        "Run both gates + the decision policy + mock auction for one chat turn. Returns the full decision (SERVE / SERVE_HOLD / BLOCK / QUARANTINE), the ad + CPC, billing impact, reasoning, and any review escalation. This is Sentinel's core autonomy.",
      inputSchema: {
        prompt: z.string().describe("The user's chat message."),
        session_id: z.string().optional().describe("Session id to accumulate velocity/repetition signals."),
      },
    },
    async ({ prompt, session_id }) => {
      const t = await processTurn({ prompt, session_id: session_id ?? "mcp" });
      return ok({
        turn_id: t.id,
        decision: t.decision,
        intent: t.intent,
        fraud: t.fraud,
        ad: t.ad,
        cpc: t.cpc,
        billed: t.billed,
        bad_spend_blocked: t.blocked_spend,
        reasoning: t.reasoning,
        engine: t.engine,
        review_id: t.review_id,
        totals: store.totals(),
      });
    }
  );

  server.registerTool(
    "record_ad_event",
    {
      title: "Write billing + attribution",
      description:
        "Record a billing event for a decided turn. SERVE bills the CPC and opens attribution; BLOCK/QUARANTINE tallies the protected spend. Returns running revenue + protected-spend totals.",
      inputSchema: {
        turn_id: z.string(),
        decision: z.enum(["SERVE", "SERVE_HOLD", "BLOCK", "QUARANTINE"]),
        cpc: z.number().describe("The CPC that bills (SERVE) or would have billed (BLOCK/QUARANTINE)."),
      },
    },
    async ({ turn_id, decision, cpc }) => ok(recordAdEvent({ turn_id, decision, cpc }))
  );

  server.registerTool(
    "list_review_queue",
    {
      title: "List human review queue",
      description: "Return the human-in-the-loop review queue — quarantined / held traffic awaiting a human decision.",
      inputSchema: {},
    },
    async () => ok(listReviewQueue())
  );

  server.registerTool(
    "resolve_review",
    {
      title: "Resolve a review item (human oversight)",
      description:
        "Human decision on a quarantined item. 'approve' = legit traffic, release the held billing. 'reject' = confirmed fraud, keep it blocked.",
      inputSchema: {
        id: z.string().describe("Review item id, e.g. rev_1"),
        action: z.enum(["approve", "reject"]),
      },
    },
    async ({ id, action }) => {
      const item = resolveReview(id, action);
      if (!item) return { content: [{ type: "text" as const, text: `No review item with id ${id}` }], isError: true };
      return ok(item);
    }
  );

  server.registerTool(
    "get_metrics",
    {
      title: "Revenue & integrity metrics",
      description: "Running tallies: revenue billed, bad spend blocked, in-review count, and per-decision counts.",
      inputSchema: {},
    },
    async () => ok(store.totals())
  );

  return server;
}

export const MCP_TOOL_NAMES = [
  "score_intent",
  "check_fraud",
  "evaluate_turn",
  "record_ad_event",
  "list_review_queue",
  "resolve_review",
  "get_metrics",
];

/**
 * Mount the Streamable-HTTP MCP endpoint onto an existing Express app. Used so
 * the live dashboard server can expose the MCP product on the SAME process —
 * meaning a tool call from Claude shares the store and shows up live on the UI.
 * Stateless: a fresh server + transport per request.
 */
export function mountMcp(app: express.Express, path = "/mcp") {
  app.post(path, async (req, res) => {
    const server = buildServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => {
      transport.close();
      server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error("[sentinel-mcp] request error:", err);
      if (!res.headersSent) {
        res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
      }
    }
  });

  app.get(path, (_req, res) =>
    res.status(405).json({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Method Not Allowed (stateless server: use POST)" },
      id: randomUUID(),
    })
  );
}

async function startStdio() {
  const server = buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[sentinel-mcp] stdio transport ready · engine=${activeEngine()}`);
}

async function startStandaloneHttp(port: number) {
  const app = express();
  app.use(express.json());
  app.get("/health", (_req, res) =>
    res.json({ ok: true, name: NAME, version: VERSION, engine: activeEngine(), tools: MCP_TOOL_NAMES })
  );
  mountMcp(app);
  app.listen(port, () => {
    console.log(`\n  ▣ SENTINEL MCP (Streamable HTTP) on http://localhost:${port}/mcp`);
    console.log(`     engine: ${activeEngine()}  ·  tools: ${MCP_TOOL_NAMES.join(", ")}`);
    console.log(`     health: http://localhost:${port}/health\n`);
  });
}

/** Only run a transport when this file is the process entry point. */
function isEntry(): boolean {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isEntry()) {
  const useStdio = process.argv.includes("--stdio") || process.env.MCP_TRANSPORT === "stdio";
  // Alpic (and most PaaS) inject PORT. Locally we default to 8788 so it can run
  // alongside the dashboard on 8787.
  const mcpPort = Number(process.env.MCP_PORT ?? process.env.PORT ?? 8788);
  (useStdio ? startStdio() : startStandaloneHttp(mcpPort)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
