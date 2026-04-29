#!/usr/bin/env node
// Storm MCP server bootstrap.
//
// - Stdio transport only (the standard MCP shape; works with Claude
//   Desktop, Claude Code, Cursor, Zed, and any other stdio MCP host).
// - Loads config from env, instantiates the API client, registers the
//   tools defined in ./tools.mjs.
// - All log output → stderr; stdout is owned by the MCP JSON-RPC
//   transport and any stray write would corrupt the protocol.

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import { loadConfig } from "./config.mjs";
import { setLogLevel, log, warn, error as logError } from "./log.mjs";
import { createApiClient } from "./api-client.mjs";
import { TOOL_DEFINITIONS, callTool } from "./tools.mjs";

const PKG_NAME = "@eyewallmarkets/storm-mcp";
const PKG_VERSION = "0.1.1";

async function main() {
  const cfg = loadConfig();
  setLogLevel(cfg.logLevel);

  if (!cfg.apiKey) {
    warn(
      "STORM_API_KEY is unset. The server will start, but every tool call will fail with 'missing_credentials'. Set STORM_API_KEY to your Edge-tier api_key from https://eyewallmarkets.com/account.",
    );
  }
  log(`base=${cfg.apiBase} timeout=${cfg.timeoutMs}ms tools=${TOOL_DEFINITIONS.length}`);

  const client = createApiClient({
    apiKey: cfg.apiKey,
    apiBase: cfg.apiBase,
    timeoutMs: cfg.timeoutMs,
  });

  const server = new Server(
    { name: "storm-mcp", version: PKG_VERSION },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOL_DEFINITIONS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args } = req.params || {};
    return callTool(name, args || {}, { client });
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  log(`${PKG_NAME}@${PKG_VERSION} ready on stdio`);

  const shutdown = (signal) => {
    log(`received ${signal}, shutting down`);
    Promise.resolve(server.close?.())
      .catch((err) => logError(`server.close failed: ${err?.message || err}`))
      .finally(() => process.exit(0));
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  logError(`fatal: ${err?.stack || err}`);
  process.exit(1);
});
