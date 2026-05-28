---
name: alpic-mcp-apps
description: Build, deploy, and distribute MCP servers and ChatGPT/MCP apps on Alpic (alpic.ai). Use when the user mentions Alpic, deploying an MCP server, hosting a ChatGPT app, going from repo to a live MCP endpoint, alpic.json build config, the Alpic CLI, or the Skybridge framework. Covers the dashboard one-click flow, the alpic CLI, transport auto-detection, build configuration, public endpoints, and distribution (playground, custom domains, MCP registry).
---

# Building & deploying on Alpic

Alpic (`alpic.ai`) is a serverless cloud purpose-built for MCP. A **gateway** handles transport + auth and proxies to the MCP server built from your connected git repo. Your repo just needs to **expose an MCP server endpoint** over `stdio`, `sse`, or **Streamable HTTP**.

## Two ways to build

1. **Skybridge** — Alpic's TypeScript framework for ChatGPT/MCP **apps** (tools + UI widgets), fullstack and type-safe. Scaffold with `npm create skybridge@latest`. (For the broader app-building lifecycle — widgets, UX, SPEC.md — also see the `mcp-app-builder` skill if present.)
2. **Bring your own MCP server** — any server using the official MCP SDK (TypeScript or Python). This is the simplest path for a tools-only server.

## Deploy — three paths

**A. Dashboard one-click (recommended first time)**
1. `app.alpic.ai` → Sign in with GitHub → authorize the Alpic GitHub app on your org.
2. New Project → pick the repo → Import.
3. Choose the branch to sync (Alpic redeploys on every push), set env vars, confirm build commands.
4. Deploy → you get a live `https://<name>-<id>.alpic.live` endpoint.

**B. Alpic CLI**
```bash
alpic login                 # browser OAuth, or set ALPIC_API_KEY
alpic deploy                # packages + deploys current dir, prints the server URL
# CI / non-interactive:
alpic deploy --non-interactive --project-name sentinel --runtime node24 --env-file .env
# monorepo subdir (new projects only):
alpic deploy --project-name my-app --root-dir ./packages/my-mcp-server
```
Runtimes: `node24`, `node22`, `python3.14`, `python3.13`. For CI prefer `--project-id` over `--project-name` (names can change). Other useful commands: `alpic link`, `alpic logs`, `alpic deployment list|logs`, `alpic env-variable add`, `alpic publish`, `alpic audit`, `alpic whoami`.

**C. Deploy button** (distribute a template repo — clones to the user's GitHub):
```md
[![Deploy on Alpic](https://assets.alpic.ai/button.svg)](https://app.alpic.ai/new/clone?repositoryUrl=https://github.com/you/your-repo)
```

## Transport auto-detection (important gotcha)

Alpic infers the transport by scanning source, first match wins, in this priority:
1. `xmcp.config.ts` → `http:`→streamablehttp, `stdio:`→stdio (highest priority).
2. TS imports from `@modelcontextprotocol/sdk/server/`: `stdio`→stdio, `sse`→sse, `streamableHttp`→streamablehttp.
3. Python `mcp.run(...)` / `mcp.http_app()` with `transport="stdio|sse|streamable-http|http"`.
4. Python `mcp.run()` with no transport → defaults to stdio.

> **Gotcha:** if your entrypoint imports **multiple** server transports (e.g. both `stdio` and `streamableHttp`), detection may pick the wrong one. Make the deployed entrypoint import **only the transport you actually serve**, or override the transport in Project Settings. If detection fails entirely the build errors with **"No MCP transport found"** — fix by importing from the correct SDK path / adding an explicit `transport=` / adding `xmcp.config.ts`.

## Build config — `alpic.json`

Most repos work with zero config (Alpic auto-detects framework + commands). Override via `alpic.json` at the repo root (highest precedence, then Project Settings, then auto-detect):

```json
{
  "$schema": "https://assets.alpic.ai/alpic.json",
  "installCommand": "npm ci",
  "buildCommand": "npm run build",
  "buildOutputDir": "dist",
  "startCommand": "npm run --silent start"
}
```

**Python:** Alpic uses `uv` and expects a `pyproject.toml` (default start `uv run main.py`). For a `requirements.txt` project, set `"installCommand": "uv venv && uv pip install -r requirements.txt"`.

## Public endpoints & env

A deployed server exposes:
- `/` — main endpoint (SSE **and** Streamable HTTP).
- `/mcp` — Streamable HTTP only (compat for some clients).
- `/try` — the AI-powered Playground to test in-browser.

System env vars (auto-set, read-only): `ALPIC_HOST` (your `*.alpic.live` host), `ALPIC_CUSTOM_DOMAINS`. Set your own secrets (API keys, etc.) as environment variables in project settings or via `alpic env-variable add` / `--env-file`. Have your server bind to the port Alpic provides (`process.env.PORT`).

## Distribution & monitoring

Playground (`/try`), custom domains, **publish to the official MCP Registry** (`alpic publish`), **Beacon** audit (spec compliance + client compatibility, `alpic audit`), and Analytics/User Insights (clients, sessions, tool calls, user intent).

## Applying this to Sentinel (this repo)

Sentinel's MCP server is a Node Streamable-HTTP server (`src/mcp/server.ts`, started via `node dist/mcp/server.js`). To deploy:

1. Add `alpic.json` at the repo root:
   ```json
   {
     "$schema": "https://assets.alpic.ai/alpic.json",
     "installCommand": "npm install",
     "buildCommand": "npm run build:server",
     "buildOutputDir": "dist",
     "startCommand": "node dist/mcp/server.js"
   }
   ```
2. Transport: our entrypoint imports `streamableHttp` (good) **and** `stdio` (for local use). To avoid mis-detection on Alpic, confirm the transport is **Streamable HTTP** in Project Settings, or split a HTTP-only deploy entrypoint. The server already binds `process.env.PORT`.
3. Set `ANTHROPIC_API_KEY` (optional) as an env var; leave `MCP_PORT` unset so Alpic's `PORT` is used.
4. Deploy via dashboard (connect GitHub → import) or `alpic deploy`. Live endpoint → `https://<name>.alpic.live/mcp`. Add a Deploy button to the README for the repo→endpoint story.

## Links

- Docs index (discover every page): https://docs.alpic.ai/llms.txt
- Quickstart: https://docs.alpic.ai/quickstart · Builds: https://docs.alpic.ai/build-deploy/builds
- Endpoints: https://docs.alpic.ai/build-deploy/endpoints · CLI: https://docs.alpic.ai/cli/overview
