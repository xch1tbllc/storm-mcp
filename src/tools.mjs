// Storm MCP — tool definitions + dispatcher.
//
// Exposes the Storm prediction-market API (Eyewall Markets) as MCP tools.
// Tool names are prefixed `storm_` so they don't collide with other MCP
// servers a user might have installed.
//
// All schemas are JSON Schema Draft-07-compatible objects with
// additionalProperties:false on every object. The MCP SDK does not enforce
// inputSchema server-side, so callTool() also performs lightweight runtime
// checks for required-field presence and the handful of types that matter
// (string vs number vs integer). Errors thrown by the API client surface as
// MCP isError results — the LLM is the consumer and a textual error is
// strictly more useful than a raw exception.

import { ApiError } from "./api-client.mjs";

// ---------------------------------------------------------------------------
// Tool definitions
// ---------------------------------------------------------------------------

export const TOOL_DEFINITIONS = [
  {
    name: "storm_list_events",
    description:
      "List prediction-market events (questions/topics) tracked by Eyewall Markets / Storm across all integrated venues (Kalshi, Polymarket, etc.). Use this to discover what events exist before drilling into a specific event with storm_get_event. Supports filtering by category (e.g. 'politics', 'economics') and status (e.g. 'open', 'resolved'), and is cursor-paginated.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          description: "Page size (1-100). Default server-side is typically 25.",
        },
        cursor: {
          type: "string",
          description: "Opaque pagination cursor returned in next_cursor from a previous call.",
        },
        category: {
          type: "string",
          description: "Filter to a single category slug, e.g. 'politics'.",
        },
        status: {
          type: "string",
          description: "Filter by event status, e.g. 'open' or 'resolved'.",
        },
      },
    },
  },
  {
    name: "storm_get_event",
    description:
      "Fetch a single prediction-market event by its Storm slug, including the full set of cross-venue markets attached to that event. Use after storm_list_events when you need the canonical question text, resolution criteria, and per-venue market handles. Sourced from Eyewall Markets / Storm.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["slug"],
      properties: {
        slug: {
          type: "string",
          minLength: 1,
          description: "Storm event slug, e.g. 'will-fed-cut-rates-by-2026-q3'.",
        },
      },
    },
  },
  {
    name: "storm_list_spreads",
    description:
      "List currently-open cross-venue arbitrage spreads — pairs of markets on different venues whose prices imply a risk-free edge. Returns only spreads where the edge net of fees exceeds the configured floor, ordered by net_edge_bps DESC. Sourced from Eyewall Markets / Storm; this is the firehose of actionable opportunities.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        min_edge_bps: {
          type: "integer",
          minimum: 0,
          description:
            "Minimum net edge in basis points (1 bp = 0.01%). E.g. 50 returns only >=0.5% net edges. Defaults to the server-side floor.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          description: "Page size (1-100).",
        },
        cursor: {
          type: "string",
          description: "Opaque pagination cursor returned in next_cursor from a previous call.",
        },
      },
    },
  },
  {
    name: "storm_get_market",
    description:
      "Fetch the canonical Storm view of a single market on a specific venue, including current bid/ask, volume, and the event it's joined to. Use when you have a venue + the venue's native market id (e.g. a Kalshi ticker or Polymarket condition id) and want Storm's normalized representation. Sourced from Eyewall Markets / Storm.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["venue", "external_id"],
      properties: {
        venue: {
          type: "string",
          minLength: 1,
          description: "Venue slug, e.g. 'kalshi' or 'polymarket'. See storm_list_venues.",
        },
        external_id: {
          type: "string",
          minLength: 1,
          description: "The venue's native market identifier (Kalshi ticker, Polymarket condition id, etc.).",
        },
      },
    },
  },
  {
    name: "storm_list_venues",
    description:
      "List all prediction-market venues integrated by Eyewall Markets / Storm, with their slugs, display names, and current ingestion status. Call this first when you need the venue slug to pass to storm_get_market.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: "storm_get_alerts_inbox",
    description:
      "Poll the user's api-channel alert inbox for spread/event alerts they haven't ack'd yet. Sourced from Eyewall Markets / Storm. Pass the `next_since` returned by the previous call as `since` to get only new alerts. After processing, call storm_ack_alerts to clear them.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        since: {
          type: "integer",
          minimum: 0,
          description: "Only return alerts with sequence id strictly greater than this. Defaults to 0 (full inbox).",
        },
      },
    },
  },
  {
    name: "storm_ack_alerts",
    description:
      "Acknowledge alerts up to and including a given sequence id, removing them from the api-channel inbox. Call this after the LLM/agent has processed alerts returned by storm_get_alerts_inbox; otherwise the same alerts will keep being returned. Sourced from Eyewall Markets / Storm.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["up_to"],
      properties: {
        up_to: {
          type: "integer",
          minimum: 0,
          description: "Ack all alerts with sequence id <= up_to. Use the highest id seen in storm_get_alerts_inbox.",
        },
      },
    },
  },
];

// ---------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------

export async function callTool(name, args, ctx) {
  const safeArgs = args && typeof args === "object" && !Array.isArray(args) ? args : {};
  const client = ctx && ctx.client;

  try {
    switch (name) {
      case "storm_list_events": {
        const params = {};
        const limit = optInt(safeArgs, "limit", { min: 1, max: 100 });
        if (limit !== undefined) params.limit = limit;
        const cursor = optStr(safeArgs, "cursor");
        if (cursor !== undefined) params.cursor = cursor;
        const category = optStr(safeArgs, "category");
        if (category !== undefined) params.category = category;
        const status = optStr(safeArgs, "status");
        if (status !== undefined) params.status = status;
        return ok(await client.listEvents(params));
      }

      case "storm_get_event": {
        const slug = reqStr(safeArgs, "slug");
        return ok(await client.getEvent(slug));
      }

      case "storm_list_spreads": {
        const params = {};
        const minEdgeBps = optInt(safeArgs, "min_edge_bps", { min: 0 });
        if (minEdgeBps !== undefined) params.minEdgeBps = minEdgeBps;
        const limit = optInt(safeArgs, "limit", { min: 1, max: 100 });
        if (limit !== undefined) params.limit = limit;
        const cursor = optStr(safeArgs, "cursor");
        if (cursor !== undefined) params.cursor = cursor;
        return ok(await client.listSpreads(params));
      }

      case "storm_get_market": {
        const venue = reqStr(safeArgs, "venue");
        const externalId = reqStr(safeArgs, "external_id");
        return ok(await client.getMarket(venue, externalId));
      }

      case "storm_list_venues": {
        return ok(await client.listVenues());
      }

      case "storm_get_alerts_inbox": {
        const params = {};
        const since = optInt(safeArgs, "since", { min: 0 });
        if (since !== undefined) params.since = since;
        return ok(await client.getAlertsInbox(params));
      }

      case "storm_ack_alerts": {
        const upTo = reqInt(safeArgs, "up_to", { min: 0 });
        return ok(await client.ackAlerts({ upTo }));
      }

      default:
        return errText(`unknown tool: ${name}`);
    }
  } catch (err) {
    if (err instanceof ValidationError) {
      return errText(err.message);
    }
    if (err instanceof ApiError) {
      const retry = err.retryAfterMs ? ` Retry after ${err.retryAfterMs} ms.` : "";
      return errText(
        `Storm API error (HTTP ${err.status}, ${err.code}): ${err.message}${retry}`,
      );
    }
    const msg = err && err.message ? err.message : String(err);
    return errText(`Internal error: ${msg}`);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok(payload) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
  };
}

function errText(text) {
  return {
    isError: true,
    content: [{ type: "text", text }],
  };
}

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

function reqStr(obj, key) {
  const v = obj[key];
  if (v === undefined || v === null) {
    throw new ValidationError(`missing required argument: '${key}' (string)`);
  }
  if (typeof v !== "string") {
    throw new ValidationError(`argument '${key}' must be a string, got ${typeof v}`);
  }
  if (v.length === 0) {
    throw new ValidationError(`argument '${key}' must be a non-empty string`);
  }
  return v;
}

function optStr(obj, key) {
  const v = obj[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string") {
    throw new ValidationError(`argument '${key}' must be a string, got ${typeof v}`);
  }
  return v;
}

function reqInt(obj, key, { min, max } = {}) {
  const v = obj[key];
  if (v === undefined || v === null) {
    throw new ValidationError(`missing required argument: '${key}' (integer)`);
  }
  return checkInt(key, v, min, max);
}

function optInt(obj, key, { min, max } = {}) {
  const v = obj[key];
  if (v === undefined || v === null) return undefined;
  return checkInt(key, v, min, max);
}

function checkInt(key, v, min, max) {
  if (typeof v !== "number" || !Number.isFinite(v) || !Number.isInteger(v)) {
    throw new ValidationError(`argument '${key}' must be an integer, got ${describe(v)}`);
  }
  if (min !== undefined && v < min) {
    throw new ValidationError(`argument '${key}' must be >= ${min}, got ${v}`);
  }
  if (max !== undefined && v > max) {
    throw new ValidationError(`argument '${key}' must be <= ${max}, got ${v}`);
  }
  return v;
}

function describe(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}
