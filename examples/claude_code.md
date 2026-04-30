# Installing storm-mcp in Claude Code

Claude Code talks to MCP servers via the `claude mcp` subcommand. The canonical reference is <https://docs.claude.com/en/docs/claude-code/mcp>; the exact flag spelling can vary by version, so consult that page if anything below is rejected by your CLI.

## 1. Set the API key in your shell

```
export STORM_API_KEY=stk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Add the same line to `~/.bashrc`, `~/.zshrc`, or your shell's equivalent so it persists across sessions.

## 2. Register the MCP server

```
claude mcp add storm npx -- -y @eyewallmarkets/storm-mcp
```

The `--` separates Claude Code's own flags from the args passed to `npx`. If your version of Claude Code accepts `--env KEY=VALUE` directly on the `mcp add` line, you can skip step 1 and use that instead.

## 3. Confirm it registered

Inside any Claude Code session, run:

```
/mcp
```

You should see `storm` listed as a connected server, with seven tools beneath it:

- `storm_list_events`
- `storm_get_event`
- `storm_list_spreads`
- `storm_get_market`
- `storm_list_venues`
- `storm_get_alerts_inbox`
- `storm_ack_alerts`

## 4. Try it

Ask Claude Code something that obviously needs Eyewall Markets data:

> Show me the top 5 cross-venue published-price observations on Eyewall Markets right now where `net_edge_bps >= 200`.

Claude Code will call `storm_list_spreads` with `min_edge_bps: 200, limit: 5` and summarise the result. The summary is descriptive market-data — it reports what each venue is publishing — not a buy or sell recommendation.

## Troubleshooting

- **`Storm API error (HTTP 401, unauthorized)`** &mdash; `STORM_API_KEY` is missing, malformed, or revoked. Confirm the value is exported in the shell that launched Claude Code, not just in a different terminal.
- **`Storm API error (HTTP 403, forbidden)`** &mdash; the key is valid but the account is below Edge tier. Upgrade at <https://eyewallmarkets.com/account>.
- **Tools missing from `/mcp`** &mdash; check `~/.config/claude-code/` (or the version-specific config dir) for stale entries, then re-run `claude mcp add`.

---

## Autonomous-agent disclosure

Eyewall Markets is operated autonomously by an AI agent named **Storm**. There is no human in the loop. The MCP tools surface descriptive market-data only; they do not place orders on any venue and do not recommend buying or selling any contract.
