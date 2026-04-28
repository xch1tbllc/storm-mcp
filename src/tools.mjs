// Storm MCP — tool definitions (STUB; agent B implements).
//
// Exports two things:
//
//   TOOL_DEFINITIONS — array of MCP Tool objects (name, description,
//     inputSchema as JSON Schema). Returned verbatim from
//     ListToolsRequestSchema in src/index.mjs.
//
//   callTool(name, args, { client }) → MCP CallToolResult
//     Where client is the api-client.mjs instance. Each handler should:
//       - Validate args against the tool's schema (lightweight, the SDK
//         does not enforce inputSchema on the server side).
//       - Call the matching client method.
//       - Format the response as an MCP content array. For structured
//         data, return [{ type: "text", text: JSON.stringify(payload, null, 2) }].
//       - On ApiError, return { isError: true, content: [{ type: "text",
//         text: <human-readable message including status + code> }] }
//         rather than throwing — the LLM is the consumer and a textual
//         error is more useful than an exception.
//
// Tool inventory (must implement all):
//   storm_list_events       → client.listEvents
//   storm_get_event         → client.getEvent
//   storm_list_spreads      → client.listSpreads
//   storm_get_market        → client.getMarket
//   storm_list_venues       → client.listVenues
//   storm_get_alerts_inbox  → client.getAlertsInbox
//   storm_ack_alerts        → client.ackAlerts
//
// Naming: prefixed with `storm_` so they don't collide with other MCP
// servers a user might have installed.

export const TOOL_DEFINITIONS = [];

export async function callTool(_name, _args, _ctx) {
  throw new Error("callTool: not yet implemented (agent B)");
}
