// Storm MCP — tools.mjs contract tests.
//
// No network. Uses a hand-rolled fake client (object literal exposing
// the seven async methods) to assert tool routing, arg-name
// translation (snake_case -> camelCase), and the
// success/ApiError/Internal-error/unknown-tool branches.

import { test } from 'node:test';
import assert from 'node:assert/strict';

// Lazy-load the modules so this file can be loaded even before
// src/tools.mjs lands during isolated development.
let _tools;
async function loadTools() {
  if (!_tools) _tools = await import('../src/tools.mjs');
  return _tools;
}
let _api;
async function loadApi() {
  if (!_api) _api = await import('../src/api-client.mjs');
  return _api;
}

// ---------------------------------------------------------------------
// Fake client builder. Each method returns whatever was registered for
// that method and records the args it was called with. Helpers for
// throwing errors are provided.
// ---------------------------------------------------------------------

function makeFakeClient(overrides = {}) {
  const calls = [];
  const record = (method) => async (...args) => {
    calls.push({ method, args });
    const handler = overrides[method];
    if (typeof handler === 'function') return handler(...args);
    if (handler !== undefined) return handler;
    return {}; // default: empty response
  };
  return {
    calls,
    listEvents: record('listEvents'),
    getEvent: record('getEvent'),
    listSpreads: record('listSpreads'),
    getMarket: record('getMarket'),
    listVenues: record('listVenues'),
    getAlertsInbox: record('getAlertsInbox'),
    ackAlerts: record('ackAlerts'),
  };
}

const EXPECTED_TOOLS = [
  'storm_list_events',
  'storm_get_event',
  'storm_list_spreads',
  'storm_get_market',
  'storm_list_venues',
  'storm_get_alerts_inbox',
  'storm_ack_alerts',
];

// ---------------------------------------------------------------------
// TOOL_DEFINITIONS shape
// ---------------------------------------------------------------------

test('TOOL_DEFINITIONS contains exactly the 7 named tools', async () => {
  const { TOOL_DEFINITIONS } = await loadTools();
  assert.ok(Array.isArray(TOOL_DEFINITIONS), 'must be an array');
  assert.equal(TOOL_DEFINITIONS.length, 7, 'exactly 7 tools');
  const names = TOOL_DEFINITIONS.map((t) => t.name).sort();
  assert.deepEqual(names, [...EXPECTED_TOOLS].sort());
});

test('Every tool has name, description, inputSchema', async () => {
  const { TOOL_DEFINITIONS } = await loadTools();
  for (const t of TOOL_DEFINITIONS) {
    assert.equal(typeof t.name, 'string', `${t.name}: name`);
    assert.ok(t.name.length > 0);
    assert.equal(typeof t.description, 'string', `${t.name}: description`);
    assert.ok(t.description.length > 0, `${t.name}: description non-empty`);
    assert.ok(t.inputSchema && typeof t.inputSchema === 'object', `${t.name}: inputSchema`);
  }
});

test('Every inputSchema declares type:"object" and additionalProperties:false', async () => {
  const { TOOL_DEFINITIONS } = await loadTools();
  for (const t of TOOL_DEFINITIONS) {
    assert.equal(t.inputSchema.type, 'object', `${t.name}: type=object`);
    assert.equal(
      t.inputSchema.additionalProperties,
      false,
      `${t.name}: additionalProperties=false`,
    );
  }
});

// ---------------------------------------------------------------------
// Validation: required args
// ---------------------------------------------------------------------

test('storm_get_event with no slug → isError, message mentions slug missing', async () => {
  const { callTool } = await loadTools();
  const client = makeFakeClient();
  const res = await callTool('storm_get_event', {}, { client });
  assert.equal(res.isError, true);
  assert.equal(res.content[0].type, 'text');
  assert.match(res.content[0].text, /slug/i, 'error mentions slug');
  assert.equal(client.calls.length, 0, 'fake client never called');
});

test('storm_get_market with venue but no external_id → isError', async () => {
  const { callTool } = await loadTools();
  const client = makeFakeClient();
  const res = await callTool('storm_get_market', { venue: 'kalshi' }, { client });
  assert.equal(res.isError, true);
  assert.equal(res.content[0].type, 'text');
  // Should mention either external_id or the missing field.
  assert.match(res.content[0].text, /external_id/i);
  assert.equal(client.calls.length, 0);
});

test('storm_ack_alerts with no up_to → isError', async () => {
  const { callTool } = await loadTools();
  const client = makeFakeClient();
  const res = await callTool('storm_ack_alerts', {}, { client });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /up_to/i);
  assert.equal(client.calls.length, 0);
});

// ---------------------------------------------------------------------
// Successful path: routing + JSON serialization
// ---------------------------------------------------------------------

test('storm_list_events: passes { limit:5 } through and stringifies the response', async () => {
  const { callTool } = await loadTools();
  const payload = { events: [{ slug: 'x' }], next_cursor: null };
  const client = makeFakeClient({ listEvents: payload });
  const res = await callTool('storm_list_events', { limit: 5 }, { client });

  // Fake client must have received exactly { limit: 5 }
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, 'listEvents');
  assert.deepEqual(client.calls[0].args, [{ limit: 5 }]);

  // Result is success, content is JSON-stringified payload.
  assert.notEqual(res.isError, true);
  assert.equal(res.content[0].type, 'text');
  const parsed = JSON.parse(res.content[0].text);
  assert.deepEqual(parsed, payload);
});

test('storm_list_spreads: min_edge_bps becomes minEdgeBps on the client call', async () => {
  const { callTool } = await loadTools();
  const client = makeFakeClient({ listSpreads: { spreads: [], next_cursor: null } });
  await callTool('storm_list_spreads', { min_edge_bps: 75, limit: 10 }, { client });
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, 'listSpreads');
  assert.equal(client.calls[0].args.length, 1);
  const arg = client.calls[0].args[0];
  assert.equal(arg.minEdgeBps, 75, 'snake_case translated to camelCase');
  assert.equal(arg.limit, 10);
  // Don't pass through the snake_case key as well.
  assert.equal(arg.min_edge_bps, undefined);
});

test('storm_ack_alerts: up_to becomes upTo on the client call', async () => {
  const { callTool } = await loadTools();
  const client = makeFakeClient({ ackAlerts: { acked_through: 42 } });
  await callTool('storm_ack_alerts', { up_to: 42 }, { client });
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, 'ackAlerts');
  const arg = client.calls[0].args[0];
  assert.equal(arg.upTo, 42);
  assert.equal(arg.up_to, undefined);
});

test('storm_get_market: routes venue + external_id positionally', async () => {
  const { callTool } = await loadTools();
  const market = { external_id: 'BTC-1', venue: 'kalshi' };
  const client = makeFakeClient({ getMarket: market });
  const res = await callTool(
    'storm_get_market',
    { venue: 'kalshi', external_id: 'BTC-1' },
    { client },
  );
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, 'getMarket');
  assert.deepEqual(client.calls[0].args, ['kalshi', 'BTC-1']);
  assert.notEqual(res.isError, true);
  const parsed = JSON.parse(res.content[0].text);
  assert.deepEqual(parsed, market);
});

test('storm_list_venues: takes no args, calls listVenues', async () => {
  const { callTool } = await loadTools();
  const client = makeFakeClient({ listVenues: { venues: [{ slug: 'kalshi' }] } });
  const res = await callTool('storm_list_venues', {}, { client });
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, 'listVenues');
  assert.notEqual(res.isError, true);
  const parsed = JSON.parse(res.content[0].text);
  assert.deepEqual(parsed.venues, [{ slug: 'kalshi' }]);
});

test('storm_get_alerts_inbox: passes { since } through to client', async () => {
  const { callTool } = await loadTools();
  const inbox = { items: [], count: 0, next_since: null };
  const client = makeFakeClient({ getAlertsInbox: inbox });
  // The contract leaves `since` type up to the implementation; the
  // declared inputSchema is integer, so we use a number here.
  await callTool('storm_get_alerts_inbox', { since: 7 }, { client });
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, 'getAlertsInbox');
  assert.deepEqual(client.calls[0].args, [{ since: 7 }]);
});

// ---------------------------------------------------------------------
// Error branches
// ---------------------------------------------------------------------

test('ApiError thrown by client → isError result with text matching the documented format', async () => {
  const { callTool } = await loadTools();
  const { ApiError } = await loadApi();
  const client = makeFakeClient({
    listVenues: () => { throw new ApiError('Edge tier required', { status: 403, code: 'edge_tier_required' }); },
  });
  const res = await callTool('storm_list_venues', {}, { client });
  assert.equal(res.isError, true);
  assert.equal(res.content[0].type, 'text');
  assert.match(
    res.content[0].text,
    /Storm API error \(HTTP \d+, \w+\)/,
    'matches "Storm API error (HTTP <s>, <c>)..." format',
  );
  // Status code and code-string must be present.
  assert.match(res.content[0].text, /403/);
  assert.match(res.content[0].text, /edge_tier_required/);
});

test('ApiError with retryAfterMs → text mentions "Retry after"', async () => {
  const { callTool } = await loadTools();
  const { ApiError } = await loadApi();
  const client = makeFakeClient({
    listEvents: () => {
      throw new ApiError('Slow down', { status: 429, code: 'rate_limited', retryAfterMs: 1000 });
    },
  });
  const res = await callTool('storm_list_events', {}, { client });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /retry after/i, 'mentions retry after');
});

test('Generic Error thrown by client → "Internal error: ..."', async () => {
  const { callTool } = await loadTools();
  const client = makeFakeClient({
    listVenues: () => { throw new Error('boom'); },
  });
  const res = await callTool('storm_list_venues', {}, { client });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /^Internal error:/i);
  assert.match(res.content[0].text, /boom/);
});

test('Unknown tool name → "unknown tool: <name>"', async () => {
  const { callTool } = await loadTools();
  const client = makeFakeClient();
  const res = await callTool('storm_does_not_exist', {}, { client });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /unknown tool: storm_does_not_exist/);
  assert.equal(client.calls.length, 0);
});
