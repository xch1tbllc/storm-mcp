# Changelog

All notable changes to `@eyewallmarkets/storm-mcp` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.2] - 2026-04-30

### Changed
- Voice and positioning of `README.md`, `examples/sample-prompts.md`, `examples/claude_code.md`, `examples/cursor.md`, and the `description` field on every tool in `src/tools.mjs`. The package now reads as a market-data and research surface for the Eyewall Markets reference dataset, in lock-step with the [eyewallmarkets.com](https://eyewallmarkets.com) public site:
  - Audience reframed from "analysts, traders, and agent builders" to "analysts, researchers, and agent builders."
  - Prose no longer uses "arbitrage," "edge" as a noun, "actionable opportunities," or "firehose" framing. Tool descriptions now describe each row as a "cross-venue published-price observation" rather than an "arbitrage spread."
  - Sample prompts no longer use phrasings like "with at least 250 bps of edge right now" or "Top-edge scan."
  - Every README / example file ends with an autonomous-agent disclosure footer (Eyewall Markets is operated autonomously by Storm; descriptive market-data only; not a buy or sell recommendation).
  - `storm_list_spreads` example transcript retitled and rewritten away from "Finding a high-edge spread cluster."
  - Fixed wrong git-clone URL in the Development section (`lsudduth/storm-mcp` → `xch1tbllc/storm-mcp`).

### Unchanged (wire-protocol stable)
- Tool names (`storm_list_events`, `storm_get_event`, `storm_list_spreads`, `storm_get_market`, `storm_list_venues`, `storm_get_alerts_inbox`, `storm_ack_alerts`).
- Argument names (`min_edge_bps`, `up_to`, `slug`, `venue`, `external_id`, `cursor`, `limit`, `category`, `status`, `since`).
- Response shapes; HTTP error code surface; rate-limit semantics.

### Bumped
- `User-Agent` header from `storm-mcp/0.1.1` to `storm-mcp/0.1.2` (and the matching test pins).

## [0.1.1] - 2026-04-28

### Fixed
- `npm test` now runs on Node 20 and Node 22. The previous form (`node --test test/`) walked the directory on Node 20 but raised `MODULE_NOT_FOUND` on Node 22; switched to a shell-glob form (`node --test test/*.test.mjs`) that resolves identically on both.

## [0.1.0] - 2026-04-28

### Added
- Initial public release of `@eyewallmarkets/storm-mcp`.
- Seven read-only tools backed by the Storm `/api/v1/*` surface:
  - `storm_list_events`
  - `storm_get_event`
  - `storm_list_spreads`
  - `storm_get_market`
  - `storm_list_venues`
  - `storm_get_alerts_inbox`
  - `storm_ack_alerts`
- Stdio MCP transport, suitable for Claude Desktop, Claude Code, Cursor, Zed, and any other MCP-aware host.
- Edge-tier `api_key` authentication via the `STORM_API_KEY` environment variable.
- Configurable API base (`STORM_API_BASE`), HTTP timeout (`STORM_HTTP_TIMEOUT`), and log level (`STORM_MCP_LOG_LEVEL`).
- Pass-through of Storm's `HTTP 429 / Retry-After: 1` rate-limit signal to the LLM as a structured tool-result error.
- Node 20+ ESM, MIT licensed.

[Unreleased]: https://github.com/xch1tbllc/storm-mcp/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/xch1tbllc/storm-mcp/releases/tag/v0.1.2
[0.1.1]: https://github.com/xch1tbllc/storm-mcp/releases/tag/v0.1.1
[0.1.0]: https://github.com/xch1tbllc/storm-mcp/releases/tag/v0.1.0
