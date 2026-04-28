// Storm MCP — stderr logger.
//
// All log output goes to stderr because stdout is reserved for the MCP
// JSON-RPC transport. STORM_MCP_LOG_LEVEL gates which lines are emitted.

const LEVELS = { silent: 0, error: 1, warn: 2, info: 3, debug: 4 };

function levelOk(want, configured) {
  return LEVELS[want] <= (LEVELS[configured] ?? LEVELS.info);
}

let CONFIGURED_LEVEL = "info";

export function setLogLevel(level) {
  CONFIGURED_LEVEL = level || "info";
}

function emit(want, msg) {
  if (!levelOk(want, CONFIGURED_LEVEL)) return;
  const ts = new Date().toISOString();
  process.stderr.write(`[storm-mcp ${ts} ${want}] ${msg}\n`);
}

export const log = (msg) => emit("info", msg);
export const debug = (msg) => emit("debug", msg);
export const warn = (msg) => emit("warn", msg);
export const error = (msg) => emit("error", msg);
