# storm-mcp

MCP server for the [Storm](https://eyewallmarkets.com) prediction-market intelligence API. Exposes Eyewall Markets' read-only `/api/v1/*` surface — events, spreads, venues, and the api-channel alert inbox — as tools any MCP-compatible LLM client can call.

> **Edge tier required.** The Storm API is gated to Edge-tier subscribers. Generate your `api_key` at https://eyewallmarkets.com/account.

This README will be expanded by the docs agent. See `package.json` for the supported Node version (>=20).

## Status

`v0.1.0` — initial cut. See `CHANGELOG.md` once shipped.
