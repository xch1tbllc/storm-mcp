// Storm MCP — API client (STUB; agent A implements).
//
// Wraps the Storm REST surface (/api/v1/*) shipped by Eyewall Markets.
// All endpoints require Authorization: Bearer <STORM_API_KEY> and are
// gated on Edge-tier subscription. The server-side rate limit is
// 10 req/sec per key (token bucket); this client should surface 429
// responses directly so the agent (LLM) can choose to back off.
//
// Exported interface (CONTRACT — do not change without coordinating):
//
//   createApiClient({ apiKey, apiBase, timeoutMs }) → client
//
//   client.listEvents({ limit?, cursor?, category?, status? })
//     → { events: [...], next_cursor: string|null }
//
//   client.getEvent(slug)
//     → event object (404 → throws ApiError with status 404)
//
//   client.listSpreads({ minEdgeBps?, limit?, cursor? })
//     → { spreads: [...], next_cursor: string|null }
//
//   client.getMarket(venueSlug, externalId)
//     → market object
//
//   client.listVenues()
//     → { venues: [...] }
//
//   client.getAlertsInbox({ since? })
//     → { items: [...], count: number, next_since: string|null }
//
//   client.ackAlerts({ upTo })
//     → { acked_through: number }
//
// Errors should be raised as ApiError instances:
//   class ApiError extends Error
//     - status:   HTTP status code (or 0 for transport failures)
//     - code:     short string ('missing_credentials', 'rate_limited',
//                  'edge_tier_required', 'not_found', 'transport', ...)
//     - retryAfterMs: number|null  — populated from Retry-After on 429
//     - body:     parsed JSON body when available, else null
//
// Tests in test/api-client.test.mjs pin this contract.

export class ApiError extends Error {
  constructor(message, { status = 0, code = "unknown", retryAfterMs = null, body = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfterMs = retryAfterMs;
    this.body = body;
  }
}

export function createApiClient(_opts) {
  throw new Error("createApiClient: not yet implemented (agent A)");
}
