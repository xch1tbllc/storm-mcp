// Storm MCP — end-to-end stdio bootstrap test.
//
// Spawns `node src/index.mjs` with a test http server on the other
// end, connects with the @modelcontextprotocol/sdk client over stdio,
// asserts list-tools returns 7 tools, and round-trips a
// storm_list_events call.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SERVER_ENTRY = path.join(REPO_ROOT, 'src/index.mjs');

let server;
let baseUrl;
let requests;
let nextHandler;

before(async () => {
  await new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const entry = {
          method: req.method,
          url: req.url,
          headers: req.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        };
        requests.push(entry);
        if (typeof nextHandler === 'function') {
          nextHandler(req, res, entry);
        } else {
          res.statusCode = 200;
          res.setHeader('content-type', 'application/json');
          res.end('{}');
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

async function spawnClient() {
  requests = [];
  nextHandler = null;
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER_ENTRY],
    env: {
      ...process.env,
      STORM_API_KEY: 'stk_test',
      STORM_API_BASE: baseUrl,
      STORM_TIMEOUT_MS: '2000',
      STORM_LOG_LEVEL: 'error',
    },
    stderr: 'pipe',
  });
  const client = new Client(
    { name: 'storm-mcp-test', version: '0.0.0' },
    { capabilities: {} },
  );
  await client.connect(transport);
  return { client, transport };
}

test('bootstrap: connect + list_tools returns 7 tools', async () => {
  const { client, transport } = await spawnClient();
  try {
    const out = await client.listTools();
    assert.ok(Array.isArray(out.tools), 'tools array');
    assert.equal(out.tools.length, 7, 'exactly 7 tools registered');
    const names = out.tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      'storm_ack_alerts',
      'storm_get_alerts_inbox',
      'storm_get_event',
      'storm_get_market',
      'storm_list_events',
      'storm_list_spreads',
      'storm_list_venues',
    ]);
  } finally {
    await client.close().catch(() => {});
    await transport.close().catch(() => {});
  }
});

test('bootstrap: storm_list_events round-trip hits the test server and returns its body', async () => {
  const { client, transport } = await spawnClient();
  try {
    nextHandler = (_req, res) => {
      res.statusCode = 200;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ events: [{ slug: 'spawned' }], next_cursor: null }));
    };
    const result = await client.callTool({
      name: 'storm_list_events',
      arguments: { limit: 1 },
    });
    assert.notEqual(result.isError, true, 'tool call succeeded');
    assert.equal(requests.length, 1, 'server received exactly one request');
    assert.match(requests[0].url, /\/api\/v1\/events/);
    assert.equal(requests[0].headers['authorization'], 'Bearer stk_test');
    const text = result.content[0].text;
    const parsed = JSON.parse(text);
    assert.deepEqual(parsed, { events: [{ slug: 'spawned' }], next_cursor: null });
  } finally {
    await client.close().catch(() => {});
    await transport.close().catch(() => {});
  }
});

test('bootstrap: tool listing exposes inputSchema with type:"object"', async () => {
  const { client, transport } = await spawnClient();
  try {
    const out = await client.listTools();
    for (const t of out.tools) {
      assert.equal(t.inputSchema?.type, 'object', `${t.name} inputSchema.type`);
    }
  } finally {
    await client.close().catch(() => {});
    await transport.close().catch(() => {});
  }
});

test('bootstrap: ApiError from server (404) propagates as isError CallToolResult', async () => {
  const { client, transport } = await spawnClient();
  try {
    nextHandler = (_req, res) => {
      res.statusCode = 404;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'event_not_found' }));
    };
    const result = await client.callTool({
      name: 'storm_get_event',
      arguments: { slug: 'never-existed' },
    });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Storm API error \(HTTP 404/);
  } finally {
    await client.close().catch(() => {});
    await transport.close().catch(() => {});
  }
});
