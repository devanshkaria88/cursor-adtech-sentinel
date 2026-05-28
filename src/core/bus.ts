import { EventEmitter } from "node:events";

/**
 * Tiny pub/sub used to push live decision events to the dashboard over SSE.
 * Decoupled from the store so the MCP wrapper can stay headless.
 */
export type SentinelEvent =
  | { type: "turn"; payload: unknown }
  | { type: "totals"; payload: unknown }
  | { type: "review"; payload: unknown }
  | { type: "attribution"; payload: unknown }
  | { type: "reset"; payload: unknown };

class Bus extends EventEmitter {
  emitEvent(evt: SentinelEvent) {
    this.emit("event", evt);
  }
}

export const bus = new Bus();
bus.setMaxListeners(100);
