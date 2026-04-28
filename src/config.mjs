// Storm MCP — runtime config.
//
// Exposed env vars (documented in README):
//   STORM_API_KEY        Required. Edge-tier api_key from /account.
//                        Format: stk_<48 hex chars> (52 chars total).
//   STORM_API_BASE       Optional. Default https://eyewallmarkets.com/api/v1
//                        Override for staging or self-hosted.
//   STORM_HTTP_TIMEOUT   Optional. Per-request timeout in ms. Default 15000.
//   STORM_MCP_LOG_LEVEL  Optional. silent | error | warn | info | debug.
//                        Default 'info'. Logs to stderr — stdout is owned by
//                        the MCP JSON-RPC transport.

const DEFAULT_BASE = "https://eyewallmarkets.com/api/v1";
const DEFAULT_TIMEOUT_MS = 15_000;

export function loadConfig(env = process.env) {
  const apiKey = (env.STORM_API_KEY || "").trim() || null;
  const apiBase = (env.STORM_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
  const timeoutMs = Number(env.STORM_HTTP_TIMEOUT || DEFAULT_TIMEOUT_MS);
  const logLevel = (env.STORM_MCP_LOG_LEVEL || "info").toLowerCase();
  return { apiKey, apiBase, timeoutMs, logLevel };
}

export const _defaults = { DEFAULT_BASE, DEFAULT_TIMEOUT_MS };
