import dotenv from "dotenv";

dotenv.config();

export type EngineMode = "auto" | "rules" | "llm";

const rawEngine = (process.env.SENTINEL_ENGINE ?? "auto").toLowerCase();

export const config = {
  port: Number(process.env.PORT ?? 8787),
  anthropicKey: process.env.ANTHROPIC_API_KEY?.trim() || "",
  model: process.env.SENTINEL_MODEL?.trim() || "claude-sonnet-4-6",
  tavilyKey: process.env.TAVILY_API_KEY?.trim() || "",
  engineMode: (["auto", "rules", "llm"].includes(rawEngine) ? rawEngine : "auto") as EngineMode,
  // How many conversation turns the chat + gates remember.
  historyTurns: Math.max(1, Number(process.env.SENTINEL_HISTORY_TURNS ?? 20)),
  // "live" (default) = scripted demo prompts are answered by the real engine.
  // "safe" = force the deterministic seed verdicts for a guaranteed stage run.
  seedMode: ((process.env.SENTINEL_SEED_MODE ?? "live").toLowerCase() === "safe" ? "safe" : "live") as "live" | "safe",
};

/** Resolve which engine actually runs given current config. */
export function activeEngine(): "llm" | "rules" {
  if (config.engineMode === "rules") return "rules";
  if (config.engineMode === "llm") return "llm";
  return config.anthropicKey ? "llm" : "rules";
}

export const hasTavily = () => Boolean(config.tavilyKey);
