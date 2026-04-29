# Changelog

All notable changes to `@eyewallmarkets/storm-mcp` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/xch1tbllc/storm-mcp/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/xch1tbllc/storm-mcp/releases/tag/v0.1.1
[0.1.0]: https://github.com/xch1tbllc/storm-mcp/releases/tag/v0.1.0
