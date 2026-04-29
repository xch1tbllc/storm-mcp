// Storm MCP — api-client.mjs contract tests.
//
// Spins up a local node:http server on 127.0.0.1:0 (random port) to
// stand in for https://eyewallmarkets.com/api/v1/*. Asserts the
// CONTRACT documented in src/api-client.mjs is honored: auth header,
// query-param shaping, snake_case translation, retry-after parsing,
// and the seven public methods routing to the right path + verb.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// Lazy import so this file can be loaded even when src/api-client.mjs
// is mid-edit. Cached on first call.
let _mod;
async function loadModule() {
  if (!_mod) _mod = await import('../src/api-client.mjs');
  return _mod;
}

// ---------------------------------------------------------------------
// Test http server
// ---------------------------------------------------------------------

let server;
let baseUrl; // e.g. http://127.0.0.1:34567/api/v1
let requests; // request log
// Per-test handler. Each test sets `nextHandler = (req, res, body) => {...}`.
let nextHandler;

before(async () => {
  await new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      // Buffer the body so handlers can inspect POST payloads if any.
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        const entry = {
          method: req.method,
          url: req.url,
          headers: req.headers,
          body,
        };
        requests.push(entry);
        if (typeof nextHandler === 'function') {
          try {
            nextHandler(req, res, body, entry);
          } catch (err) {
            try {
              res.statusCode = 500;
              res.end(String(err?.message || err));
            } catch (_) { /* socket may be gone */ }
          }
        } else {
          res.statusCode = 599;
          res.end('no handler set');
        }
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api/v1`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  requests = [];
  nextHandler = null;
});

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------

function jsonOk(res, payload, { status = 200 } = {}) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(payload));
}

function jsonErr(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  res.end(JSON.stringify(payload));
}

function makeClient({ apiKey = 'stk_test', timeoutMs = 1500 } = {}) {
  // Defer requiring createApiClient until the test runs so mod-load
  // failures don't poison the whole file.
  return loadModule().then(({ createApiClient }) =>
    createApiClient({ apiKey, apiBase: baseUrl, timeoutMs }),
  );
}

// ---------------------------------------------------------------------
// 1. Construction with no apiKey
// ---------------------------------------------------------------------

test('createApiClient without apiKey: every method throws missing_credentials without hitting the network', async () => {
  const { createApiClient, ApiError } = await loadModule();
  const client = createApiClient({ apiKey: null, apiBase: baseUrl, timeoutMs: 1500 });

  // Set a handler that would record any request — none should arrive.
  nextHandler = (_req, res) => jsonOk(res, { events: [], next_cursor: null });

  const calls = [
    () => client.listEvents({}),
    () => client.getEvent('foo'),
    () => client.listSpreads({}),
    () => client.getMarket('kalshi', 'BTC-1'),
    () => client.listVenues(),
    () => client.getAlertsInbox({}),
    () => client.ackAlerts({ upTo: 1 }),
  ];
  for (const fn of calls) {
    await assert.rejects(fn, (err) => {
      assert.ok(err instanceof ApiError, 'should be ApiError');
      assert.equal(err.status, 0);
      assert.equal(err.code, 'missing_credentials');
      return true;
    });
  }
  assert.equal(requests.length, 0, 'no network requests when apiKey is missing');

  // Empty-string key behaves the same.
  const client2 = createApiClient({ apiKey: '', apiBase: baseUrl, timeoutMs: 1500 });
  await assert.rejects(() => client2.listVenues(), { code: 'missing_credentials' });
  assert.equal(requests.length, 0);
});

// ---------------------------------------------------------------------
// 2. Authorization + User-Agent headers
// ---------------------------------------------------------------------

test('listEvents passes Authorization: Bearer <key> and User-Agent: storm-mcp/0.1.0', async () => {
  const client = await makeClient({ apiKey: 'stk_abc123' });
  nextHandler = (_req, res) => jsonOk(res, { events: [{ slug: 'a' }], next_cursor: null });
  const out = await client.listEvents({});
  assert.deepEqual(out, { events: [{ slug: 'a' }], next_cursor: null });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].headers['authorization'], 'Bearer stk_abc123');
  assert.equal(requests[0].headers['user-agent'], 'storm-mcp/0.1.0');
});

// ---------------------------------------------------------------------
// 3. Query-param building (only included when defined)
// ---------------------------------------------------------------------

test('listEvents query-string: includes only defined params', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonOk(res, { events: [], next_cursor: null });

  await client.listEvents({ limit: 10, category: 'politics' });
  const url = new URL('http://x' + requests[0].url);
  assert.equal(url.searchParams.get('limit'), '10');
  assert.equal(url.searchParams.get('category'), 'politics');
  assert.equal(url.searchParams.get('cursor'), null);
  assert.equal(url.searchParams.get('status'), null);
});

test('listEvents query-string: passes all four params when set', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonOk(res, { events: [], next_cursor: null });

  await client.listEvents({ limit: 5, cursor: 'cur1', category: 'sports', status: 'open' });
  const url = new URL('http://x' + requests[0].url);
  assert.equal(url.searchParams.get('limit'), '5');
  assert.equal(url.searchParams.get('cursor'), 'cur1');
  assert.equal(url.searchParams.get('category'), 'sports');
  assert.equal(url.searchParams.get('status'), 'open');
});

// ---------------------------------------------------------------------
// 4. URL-encoding for getEvent slug
// ---------------------------------------------------------------------

test('getEvent encodes slug with special characters', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonOk(res, { slug: 'will/it-rain' });
  await client.getEvent('will/it-rain?wat');
  // slug should be encoded — `/` -> %2F, `?` -> %3F
  assert.match(requests[0].url, /\/events\/will%2Fit-rain%3Fwat/);
});

// ---------------------------------------------------------------------
// 5. Error mapping
// ---------------------------------------------------------------------

test('401 invalid_credentials → ApiError status 401, code "invalid_credentials"', async () => {
  const client = await makeClient();
  const { ApiError } = await loadModule();
  nextHandler = (_req, res) => jsonErr(res, 401, { error: 'invalid_credentials' });

  await assert.rejects(() => client.listVenues(), (err) => {
    assert.ok(err instanceof ApiError);
    assert.equal(err.status, 401);
    assert.equal(err.code, 'invalid_credentials');
    return true;
  });
});

test('403 edge_tier_required → code "edge_tier_required"', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonErr(res, 403, { error: 'edge_tier_required' });
  await assert.rejects(() => client.listVenues(), (err) => {
    assert.equal(err.status, 403);
    assert.equal(err.code, 'edge_tier_required');
    return true;
  });
});

test('404 → code "not_found"', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonErr(res, 404, { error: 'event_not_found' });
  await assert.rejects(() => client.getEvent('nope'), (err) => {
    assert.equal(err.status, 404);
    assert.equal(err.code, 'not_found');
    return true;
  });
});

test('429 with Retry-After: 1 → code "rate_limited", retryAfterMs === 1000', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) =>
    jsonErr(res, 429, { error: 'rate_limited' }, { 'retry-after': '1' });
  await assert.rejects(() => client.listVenues(), (err) => {
    assert.equal(err.status, 429);
    assert.equal(err.code, 'rate_limited');
    assert.equal(err.retryAfterMs, 1000);
    return true;
  });
});

test('500 → code "server_error"', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonErr(res, 500, { error: 'oops' });
  await assert.rejects(() => client.listVenues(), (err) => {
    assert.equal(err.status, 500);
    assert.equal(err.code, 'server_error');
    return true;
  });
});

// ---------------------------------------------------------------------
// 6. Network timeout
// ---------------------------------------------------------------------

test('network timeout: server hangs longer than timeoutMs → code "transport", status 0', async () => {
  const client = await makeClient({ timeoutMs: 100 });
  const { ApiError } = await loadModule();
  // Hold the response open longer than timeoutMs. Don't write headers.
  nextHandler = (_req, _res) => { /* hang */ };
  await assert.rejects(() => client.listVenues(), (err) => {
    assert.ok(err instanceof ApiError);
    assert.equal(err.status, 0);
    assert.equal(err.code, 'transport');
    return true;
  });
});

// ---------------------------------------------------------------------
// 7. Non-JSON 2xx body
// ---------------------------------------------------------------------

test('non-JSON 2xx body (text/plain) → throws transport error', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain');
    res.end('hello');
  };
  await assert.rejects(() => client.listVenues(), (err) => {
    assert.equal(err.code, 'transport');
    return true;
  });
});

// ---------------------------------------------------------------------
// 8. All 7 methods route to the right path + method
// ---------------------------------------------------------------------

test('all 7 client methods produce requests at the documented path + method', async () => {
  const client = await makeClient();
  // Respond with any minimally-shaped JSON; we're asserting the request,
  // not the parsed body.
  nextHandler = (_req, res) => jsonOk(res, {});

  await client.listEvents({});
  await client.getEvent('my-slug');
  await client.listSpreads({});
  await client.getMarket('kalshi', 'EXT-1');
  await client.listVenues();
  await client.getAlertsInbox({});
  await client.ackAlerts({ upTo: 99 });

  assert.equal(requests.length, 7);

  const seq = requests.map((r) => `${r.method} ${r.url.split('?')[0]}`);
  assert.deepEqual(seq, [
    'GET /api/v1/events',
    'GET /api/v1/events/my-slug',
    'GET /api/v1/spreads',
    'GET /api/v1/markets/kalshi/EXT-1',
    'GET /api/v1/venues',
    'GET /api/v1/alerts/inbox',
    'POST /api/v1/alerts/ack',
  ]);
});

// ---------------------------------------------------------------------
// 9. listSpreads minEdgeBps → min_edge_bps
// ---------------------------------------------------------------------

test('listSpreads: minEdgeBps becomes min_edge_bps query param', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonOk(res, { spreads: [], next_cursor: null });
  await client.listSpreads({ minEdgeBps: 50, limit: 20 });
  const url = new URL('http://x' + requests[0].url);
  assert.equal(url.searchParams.get('min_edge_bps'), '50');
  assert.equal(url.searchParams.get('limit'), '20');
  assert.equal(url.searchParams.get('minEdgeBps'), null, 'camelCase form must NOT leak through');
});

// ---------------------------------------------------------------------
// 10. ackAlerts is POST and translates upTo → up_to
// ---------------------------------------------------------------------

test('ackAlerts is a POST (not GET) and upTo becomes up_to query', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonOk(res, { acked_through: 42 });
  const out = await client.ackAlerts({ upTo: 42 });
  assert.deepEqual(out, { acked_through: 42 });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'POST');
  const url = new URL('http://x' + requests[0].url);
  assert.equal(url.pathname, '/api/v1/alerts/ack');
  assert.equal(url.searchParams.get('up_to'), '42');
  assert.equal(url.searchParams.get('upTo'), null);
});

// ---------------------------------------------------------------------
// 11. User-Agent header
// ---------------------------------------------------------------------

test('User-Agent header is exactly storm-mcp/0.1.0 on every method', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) => jsonOk(res, {});
  await client.listEvents({});
  await client.listVenues();
  await client.ackAlerts({ upTo: 1 });
  for (const r of requests) {
    assert.equal(r.headers['user-agent'], 'storm-mcp/0.1.0');
  }
});

// ---------------------------------------------------------------------
// 12. ApiError shape (sanity)
// ---------------------------------------------------------------------

test('ApiError carries .body when JSON error body is present', async () => {
  const client = await makeClient();
  nextHandler = (_req, res) =>
    jsonErr(res, 403, { error: 'no_active_subscription', detail: 'expired' });
  await assert.rejects(() => client.listVenues(), (err) => {
    assert.equal(err.code, 'no_active_subscription');
    assert.deepEqual(err.body, { error: 'no_active_subscription', detail: 'expired' });
    return true;
  });
});

// ---------------------------------------------------------------------
// 13. listEvents returns parsed JSON verbatim
// ---------------------------------------------------------------------

test('listEvents returns the parsed JSON response object', async () => {
  const client = await makeClient();
  const payload = {
    events: [{ slug: 'a', title: 'A' }, { slug: 'b', title: 'B' }],
    next_cursor: 'eyJ0Ijoxfa==',
  };
  nextHandler = (_req, res) => jsonOk(res, payload);
  const out = await client.listEvents({ limit: 2 });
  assert.deepEqual(out, payload);
});
