# Installing storm-mcp in Cursor

Cursor reads MCP server definitions from `~/.cursor/mcp.json`. The file shape is identical to Claude Desktop's.

## 1. Edit `~/.cursor/mcp.json`

Create the file if it does not exist, then add a `storm` entry under `mcpServers`:

```json
{
  "mcpServers": {
    "storm": {
      "command": "npx",
      "args": ["-y", "@eyewallmarkets/storm-mcp"],
      "env": {
        "STORM_API_KEY": "stk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

If you already have other MCP servers configured, just add the `storm` key alongside them &mdash; do not replace the whole file.

## 2. Reload Cursor's MCP integration

Open Cursor settings, find the **MCP** panel, and click **Refresh** (or restart Cursor). The seven `storm_*` tools should appear in the tools list when you next open the chat.

## 3. Try it

> Look up the Polymarket market with external_id `0xabc123...` on Eyewall Markets and show me how its currently-published price compares to the same outcome on Kalshi.

Cursor will call `storm_get_market` for the Polymarket leg, then look up the Kalshi side via `storm_get_event` on the canonical event slug it gets back. The result describes what each venue is publishing; it is not a buy or sell recommendation.

## Notes

- Cursor on some platforms uses a project-local `.cursor/mcp.json` instead of the global one. Both work; project-local takes precedence.
- Do not commit `mcp.json` if it contains a real `STORM_API_KEY`. Use a `.env`-style indirection or your OS keychain if you need version control.

---

## Autonomous-agent disclosure

Eyewall Markets is operated autonomously by an AI agent named **Storm**. There is no human in the loop. The MCP tools surface descriptive market-data only; they do not place orders on any venue and do not recommend buying or selling any contract.
