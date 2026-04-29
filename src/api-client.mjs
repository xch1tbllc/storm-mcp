// Storm MCP — API client.
//
// Wraps the Storm REST surface (/api/v1/*) shipped by Eyewall Markets.
// All endpoints require Authorization: Bearer <STORM_API_KEY> and are
// gated on Edge-tier subscription. The server-side rate limit is
// 10 req/sec per key (token bucket); this client surfaces 429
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
// Errors are raised as ApiError instances:
//   class ApiError extends Error
//     - status:   HTTP status code (or 0 for transport failures)
//     - code:     short string ('missing_credentials', 'rate_limited',
//                  'edge_tier_required', 'not_found', 'transport', ...)
//     - retryAfterMs: number|null  — populated from Retry-After on 429
//     - body:     parsed JSON body when available, else null
//
// Tests in test/api-client.test.mjs pin this contract.

const DEFAULT_API_BASE = "https://eyewallmarkets.com/api/v1";
const DEFAULT_TIMEOUT_MS = 15000;
const USER_AGENT = "storm-mcp/0.1.1";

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

function trimTrailingSlash(s) {
  return typeof s === "string" && s.endsWith("/") ? s.slice(0, -1) : s;
}

function isJsonContentType(ct) {
  if (!ct) return false;
  return ct.toLowerCase().includes("application/json");
}

function parseRetryAfterMs(headerValue) {
  if (headerValue == null) return null;
  const raw = String(headerValue).trim();
  if (raw === "") return null;
  // Numeric seconds form (per Storm server, always "1" on 429).
  const asNum = Number(raw);
  if (Number.isFinite(asNum)) {
    return Math.max(0, Math.round(asNum * 1000));
  }
  // HTTP-date form fallback.
  const asDate = Date.parse(raw);
  if (Number.isFinite(asDate)) {
    return Math.max(0, asDate - Date.now());
  }
  return null;
}

function codeForStatus(status, body) {
  const serverErr = body && typeof body === "object" && typeof body.error === "string"
    ? body.error
    : null;

  if (status === 401) {
    // Server returns "missing_credentials" or "invalid_credentials".
    return serverErr || "invalid_credentials";
  }
  if (status === 403) {
    // Server returns "edge_tier_required" / "no_active_subscription" / "account_suspended".
    return serverErr || "forbidden";
  }
  if (status === 404) {
    return "not_found";
  }
  if (status === 429) {
    return "rate_limited";
  }
  if (status >= 500 && status < 600) {
    return "server_error";
  }
  return serverErr || "http_error";
}

export function createApiClient({ apiKey, apiBase, timeoutMs } = {}) {
  const base = trimTrailingSlash(apiBase || DEFAULT_API_BASE);
  const timeout = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS;
  const hasKey = typeof apiKey === "string" && apiKey.length > 0;

  function buildUrl(path, query) {
    const url = new URL(base + path);
    if (query) {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) {
        if (v === undefined || v === null) continue;
        if (typeof v === "number" && !Number.isFinite(v)) continue;
        params.append(k, String(v));
      }
      const qs = params.toString();
      if (qs) url.search = qs;
    }
    return url;
  }

  async function request(method, path, { query, body } = {}) {
    if (!hasKey) {
      throw new ApiError("STORM_API_KEY is not set", {
        status: 0,
        code: "missing_credentials",
      });
    }

    const url = buildUrl(path, query);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    const headers = {
      "Authorization": `Bearer ${apiKey}`,
      "Accept": "application/json",
      "User-Agent": USER_AGENT,
    };
    const init = { method, headers, signal: controller.signal };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = typeof body === "string" ? body : JSON.stringify(body);
    }

    let res;
    try {
      res = await fetch(url, init);
    } catch (err) {
      const isAbort = err && (err.name === "AbortError" || err.code === "ABORT_ERR");
      if (isAbort) {
        throw new ApiError("request timeout", { status: 0, code: "transport" });
      }
      throw new ApiError(err && err.message ? err.message : "network error", {
        status: 0,
        code: "transport",
      });
    } finally {
      clearTimeout(timer);
    }

    const contentType = res.headers.get("content-type");
    let parsedBody = null;
    if (isJsonContentType(contentType)) {
      try {
        parsedBody = await res.json();
      } catch (_err) {
        parsedBody = null;
      }
    }

    if (!res.ok) {
      const code = codeForStatus(res.status, parsedBody);
      const retryAfterMs = res.status === 429
        ? parseRetryAfterMs(res.headers.get("retry-after"))
        : null;
      const message =
        (parsedBody && typeof parsedBody === "object" && typeof parsedBody.error === "string"
          ? parsedBody.error
          : null) || `HTTP ${res.status}`;
      throw new ApiError(message, {
        status: res.status,
        code,
        retryAfterMs,
        body: parsedBody,
      });
    }

    if (!isJsonContentType(contentType)) {
      throw new ApiError("non-JSON response body", {
        status: res.status,
        code: "transport",
        body: null,
      });
    }

    return parsedBody;
  }

  return {
    listEvents({ limit, cursor, category, status } = {}) {
      return request("GET", "/events", {
        query: { limit, cursor, category, status },
      });
    },

    getEvent(slug) {
      return request("GET", `/events/${encodeURIComponent(slug)}`);
    },

    listSpreads({ minEdgeBps, limit, cursor } = {}) {
      return request("GET", "/spreads", {
        query: { min_edge_bps: minEdgeBps, limit, cursor },
      });
    },

    getMarket(venueSlug, externalId) {
      const v = encodeURIComponent(venueSlug);
      const e = encodeURIComponent(externalId);
      return request("GET", `/markets/${v}/${e}`);
    },

    listVenues() {
      return request("GET", "/venues");
    },

    getAlertsInbox({ since } = {}) {
      return request("GET", "/alerts/inbox", { query: { since } });
    },

    ackAlerts({ upTo } = {}) {
      return request("POST", "/alerts/ack", { query: { up_to: upTo } });
    },
  };
}
