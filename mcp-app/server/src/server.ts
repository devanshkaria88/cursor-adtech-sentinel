import { McpServer } from "skybridge/server";
import { z } from "zod";
import { processTurn } from "./core/pipeline.js";
import { scoreIntent, checkFraud } from "./core/gates.js";
import { resolveReview } from "./core/review.js";
import { store } from "./core/store.js";

const NAME = "sentinel";
const VERSION = "0.1.0";

const fmtMoney = (n: number) => `£${n.toFixed(2)}`;

/** Thin JSON envelope for the single-gate tools. */
const ok = (obj: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(obj, null, 2) }],
});

const WIDGET_DESCRIPTION =
  "Sentinel — the intent-quality & fraud firewall for in-chat ads. Call with a `prompt` to evaluate a chat turn (serve / block / quarantine), or with no args to show the live console. Pass `review` to approve/reject a quarantined item.";

const server = new McpServer(
  { name: NAME, version: VERSION },
  {
    capabilities: {},
    instructions:
      "Sentinel is an intent-quality & fraud firewall for in-chat advertising. Before billing for an ad, it scores the user's commercial intent and screens the session for fraud / prompt-injection. Use the sentinel_console widget to evaluate a turn (SERVE / SERVE_HOLD / BLOCK / QUARANTINE) and watch revenue billed vs. bad spend blocked live, or score_intent / check_fraud for a single gate.",
  },
)
  .registerWidget(
    "sentinel_console",
    {
      description: WIDGET_DESCRIPTION,
      _meta: {
        ui: {
          csp: {
            resourceDomains: [
              "https://fonts.googleapis.com",
              "https://fonts.gstatic.com",
            ],
            connectDomains: [],
          },
        },
      },
    },
    {
      description: WIDGET_DESCRIPTION,
      inputSchema: {
        prompt: z
          .string()
          .optional()
          .describe("A user chat turn to evaluate for ad eligibility + fraud"),
        session_id: z
          .string()
          .optional()
          .describe(
            "Session id (default 'claude') — accumulates velocity/repetition signals",
          ),
        review: z
          .object({ id: z.string(), action: z.enum(["approve", "reject"]) })
          .optional()
          .describe("Resolve a quarantined review item"),
      },
      annotations: {
        readOnlyHint: false,
        openWorldHint: false,
        destructiveHint: false,
      },
    },
    async (args) => {
      let lead: string;

      if (args.review) {
        const item = resolveReview(args.review.id, args.review.action);
        if (!item) {
          lead = `No review item with id ${args.review.id}.`;
        } else if (args.review.action === "approve") {
          lead = `Review ${item.id} approved — held billing of ${fmtMoney(item.cpc)} released.`;
        } else {
          lead = `Review ${item.id} rejected — confirmed fraud, kept blocked.`;
        }
      } else if (args.prompt) {
        const t = await processTurn({
          session_id: args.session_id ?? "claude",
          prompt: args.prompt,
        });
        lead = `${t.decision} — "${t.prompt}" (${t.intent.intent} intent, ${t.fraud.verdict}). ${t.reasoning}`;
      } else {
        lead = "Sentinel live console.";
      }

      const turns = store.turns.slice(0, 20);
      const totals = store.totals();
      const reviews = store.reviews;

      const text =
        `${lead} Revenue billed ${fmtMoney(totals.revenue_billed)} · ` +
        `Bad spend blocked ${fmtMoney(totals.bad_spend_blocked)} · ` +
        `In review ${totals.in_review_count}`;

      return {
        structuredContent: {
          turns,
          totals,
          reviews,
          latestTurnId: turns[0]?.id ?? null,
        },
        content: [{ type: "text" as const, text }],
      };
    },
  )
  .registerTool(
    "score_intent",
    {
      title: "Score commercial intent",
      description:
        "Classify a chat turn's commercial intent (HIGH/MEDIUM/LOW) and whether it's eligible to serve a billable ad. Conservative: a missed impression beats a bad billing event.",
      inputSchema: {
        prompt: z.string().describe("The user's chat message for this turn."),
        conversation_history: z
          .array(z.string())
          .optional()
          .describe("Recent prior user turns, oldest first."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false,
        destructiveHint: false,
      },
    },
    async ({ prompt, conversation_history }) =>
      ok(await scoreIntent(prompt, conversation_history ?? [])),
  )
  .registerTool(
    "check_fraud",
    {
      title: "Screen session for ad fraud",
      description:
        "Detect prompt-injection aimed at the ad layer, bot patterns (velocity, repetition, uniform timing) and incentive abuse. Returns CLEAN / SUSPICIOUS / FRAUD with signals.",
      inputSchema: {
        prompt: z.string().optional().describe("The latest user message."),
        session_id: z
          .string()
          .optional()
          .describe("Existing session id to evaluate full history/velocity."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false,
        destructiveHint: false,
      },
    },
    async ({ prompt, session_id }) => ok(await checkFraud({ prompt, session_id })),
  )
  .registerTool(
    "get_metrics",
    {
      title: "Revenue & integrity metrics",
      description:
        "Running tallies: revenue billed, bad spend blocked, in-review count, and per-decision counts.",
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        openWorldHint: false,
        destructiveHint: false,
      },
    },
    async () => ok(store.totals()),
  );

export default server;
export type AppType = typeof server;
