---
name: overmind
description: Optimize and trace LLM agents with Overmind (overmindlab.ai). Use when the user mentions Overmind, agent optimization, eval-driven prompt/tool/model tuning, or wants LLM tracing/telemetry (cost, latency, token usage). Covers the Python optimizer (via IDE slash-command skills) and the Python + JS/TS tracing SDKs, including the key caveat that the optimizer needs a Python agent while TypeScript stacks get tracing only.
---

# Overmind

Overmind (`overmindlab.ai`) has two distinct products. Pick the right one first:

| Product | What it does | Language | Use when |
|---|---|---|---|
| **Optimizer** | Autonomously edits prompts, tool defs, model choice, control-flow; keeps only changes that measurably improve eval scores | **Python agents only** | You have a Python agent with a clear input→output and a notion of "correct" |
| **Tracing SDK** | Instruments your LLM calls → spans (prompts, model, tokens, latency, errors) to the Overmind dashboard | **Python + JS/TS** | You want telemetry/observability, with or without optimization |

> **Critical caveat (read before promising a lift):** the optimizer runs a Python agent entrypoint — it cannot optimize a TypeScript core directly. A TS project gets **tracing only** (real telemetry, but not a before/after optimization diff) unless you port the function-under-test to a small Python module. Never fabricate an optimization "lift."

## Optimizer workflow (Python agents)

Requires Python 3.10+, an LLM provider key (OpenAI/Anthropic), and Cursor or Claude Code.

```bash
pip install overmind        # or: uv tool install overmind / pipx install overmind
cd your-agent-project/
overmind init               # the ONLY terminal step: writes .overmind/.env, sets keys + analyzer model,
                            # and installs the slash-command skills into .cursor/skills or .claude/skills
```

Then run these in the IDE chat panel, in order:

```
/overmind-register-agent path/to/your/agent.py
/overmind-generate-spec-and-dataset my-agent
/overmind-optimize-agent my-agent
```

Each skill reads the repo, asks only what it can't infer, and runs that step. Results push to `console.overmindlab.ai/agents`.

**Agent entrypoint contract** — a plain Python function: takes an input `dict`, returns a `dict`. Register it by module path:

```bash
overmind agent register lead-qualification agents.my_agent:run   # module agents.my_agent, function run
overmind agent validate lead-qualification --data tests/sample.json
overmind setup lead-qualification          # build policy + eval spec + dataset (--policy docs/x.md | --fast)
overmind optimize lead-qualification
```

Works with any Python agent framework (LangChain, LlamaIndex, CrewAI, AutoGen, Agno, OpenAI Agents SDK, plain Python). It optimizes: prompts/instructions, tool definitions, model selection, orchestration/control-flow, and policy/edge-case handling.

## Tracing SDK — JS/TS

Instruments OpenAI / Anthropic / Google Gemini clients with one `initTracing()` call (no call-site rewrites).

```bash
npm install @overmind-lab/trace-sdk @anthropic-ai/sdk   # swap in `openai` or `@google/genai` as needed
```

```ts
import * as Anthropic from "@anthropic-ai/sdk";
import { OvermindClient } from "@overmind-lab/trace-sdk";

const overmind = new OvermindClient({ apiKey: process.env.OVERMIND_API_KEY!, appName: "my-service" });
overmind.initTracing({
  enableBatching: false,                 // false = export immediately (dev); true = batch (prod)
  enabledProviders: { anthropic: Anthropic }, // keys: openai | anthropic | googleGenAI
});

// ...use the provider client normally; calls are auto-traced...

await overmind.shutdown();               // flush buffered spans before exit
```

- **Call `initTracing()` once at startup, before any LLM calls**, passing the provider **module namespace** (`import * as Anthropic`).
- For long-running servers, flush on exit: `process.on("SIGTERM", async () => { await overmind.shutdown(); process.exit(0); })`.
- Captures prompts/completions, model + params, token usage, latency, errors. Exports to `https://api.overmindlab.ai`.

Env vars: `OVERMIND_API_KEY` (required), `DEPLOYMENT_ENVIRONMENT` (e.g. `production`), `OVERMIND_TRACES_URL` (override ingest).

## Tracing SDK — Python

```bash
pip install overmind
```

```python
import overmind
overmind.init(service_name="my-service", environment="production")  # once at startup
```

Tracing is independent of optimization — use one, both, or neither.

## Applying this to Sentinel (this repo)

Sentinel's core is TypeScript (`src/core/llm.ts` calls Anthropic), so **tracing is the realistic integration**:

1. `npm install @overmind-lab/trace-sdk` and set `OVERMIND_API_KEY` in `.env`.
2. In the HTTP/MCP entrypoint, before any gate runs, instrument the Anthropic SDK:
   ```ts
   import * as Anthropic from "@anthropic-ai/sdk";
   import { OvermindClient } from "@overmind-lab/trace-sdk";
   const overmind = new OvermindClient({ apiKey: process.env.OVERMIND_API_KEY!, appName: "sentinel" });
   overmind.initTracing({ enabledProviders: { anthropic: Anthropic } });
   ```
   Then `src/core/llm.ts`'s `combinedGate` calls show up as traces (cost/latency/tokens) — useful to discuss with the Overmind judges as **eval/observability discipline**, not a lift.
3. **Only if there's genuine spare time:** port just the intent-scoring function to a tiny Python module (`run(input)->dict`), register + optimize it with the optimizer, and show the real eval diff. Otherwise, talk about the decision-policy and eval rigor — don't claim an optimization you didn't run.

## Links

- Getting started: https://docs.overmindlab.ai/guides/getting-started/
- How to use (skills walkthrough): https://docs.overmindlab.ai/guides/skills/
- Optimizer reference: https://docs.overmindlab.ai/guides/overmind_doc
- JS/TS SDK: https://docs.overmindlab.ai/guides/sdk-js/ · Python SDK: https://docs.overmindlab.ai/guides/sdk-python/
