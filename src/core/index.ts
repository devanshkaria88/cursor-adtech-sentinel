// Public surface of the Sentinel core. The HTTP server, the MCP wrapper, and
// any test harness all import from here — one set of functions, two transports.
export * from "./types.js";
export { config, activeEngine, hasTavily } from "./config.js";
export { bus } from "./bus.js";
export type { SentinelEvent } from "./bus.js";
export { store } from "./store.js";
export { processTurn } from "./pipeline.js";
export { scoreIntent, checkFraud } from "./gates.js";
export { recordAdEvent } from "./events.js";
export { recordClick, recordConversion, getAttribution } from "./events.js";
export { listReviewQueue, resolveReview } from "./review.js";
export { SEEDS, GRAY_ZONE_PROMPT, DEMO_SCRIPTS } from "./seed.js";
