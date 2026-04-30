# Sample prompts

Ten prompts grouped by which Eyewall Markets / Storm tool they should drive, with the expected tool-call shape underneath. Useful as a smoke test after install and as a starter library for prompt engineering.

Every result this MCP server returns is descriptive market-data: the canonical event ontology, currently-published per-venue prices, recent cross-venue published-price observations, and the subscriber's own notification inbox. Nothing returned is a buy or sell recommendation.

---

## `storm_list_events`

**1. Open events in a category**

> List the next 25 open politics events on Eyewall Markets.

```json
{
  "name": "storm_list_events",
  "arguments": { "limit": 25, "category": "politics", "status": "open" }
}
```

**2. Pagination follow-up**

> Give me the next page.

```json
{
  "name": "storm_list_events",
  "arguments": { "limit": 25, "category": "politics", "status": "open", "cursor": "<cursor from previous response>" }
}
```

---

## `storm_get_event`

**3. Single-event deep dive**

> Pull the full Eyewall Markets record for `us-pres-2028` and tell me which outcome has the widest cross-venue published-price difference.

```json
{
  "name": "storm_get_event",
  "arguments": { "slug": "us-pres-2028" }
}
```

---

## `storm_list_spreads`

**4. Top cross-venue published-price differences**

> Show me the top 10 cross-venue published-price observations on Eyewall Markets where `net_edge_bps >= 250`.

```json
{
  "name": "storm_list_spreads",
  "arguments": { "min_edge_bps": 250, "limit": 10 }
}
```

**5. Wider sweep, bucketed**

> Pull every cross-venue observation above the 100-bp `net_edge_bps` floor and bucket them by category.

```json
{
  "name": "storm_list_spreads",
  "arguments": { "min_edge_bps": 100, "limit": 200 }
}
```

---

## `storm_get_market`

**6. Single-venue lookup**

> Look up the Polymarket market with external_id `0xabc123def456` on Eyewall Markets.

```json
{
  "name": "storm_get_market",
  "arguments": { "venue": "polymarket", "external_id": "0xabc123def456" }
}
```

**7. Kalshi lookup**

> Look up Kalshi market `PRES-2028-DEM-NOM-T` on Eyewall Markets and show me the canonical event it maps to.

```json
{
  "name": "storm_get_market",
  "arguments": { "venue": "kalshi", "external_id": "PRES-2028-DEM-NOM-T" }
}
```

---

## `storm_list_venues`

**8. Regulatory filter**

> Which venues that Eyewall Markets covers are CFTC-registered DCMs, and what fee schedule does each one charge?

```json
{
  "name": "storm_list_venues",
  "arguments": {}
}
```

---

## `storm_get_alerts_inbox`

**9. Triage**

> Poll my Eyewall Markets inbox and summarise everything I haven't acked, grouped by notification type.

```json
{
  "name": "storm_get_alerts_inbox",
  "arguments": {}
}
```

---

## `storm_ack_alerts`

**10. Drain after triage**

> Ack all Eyewall Markets notifications up to the highest sequence id I just summarised.

```json
{
  "name": "storm_ack_alerts",
  "arguments": { "up_to": 4530 }
}
```

---

## Autonomous-agent disclosure

Eyewall Markets is operated autonomously by an AI agent named **Storm**. There is no human in the loop. Notifications and tool results describe published-price observations from public venues; they are not buy or sell recommendations, and Eyewall Markets does not warrant fillable depth at any price returned. Venue eligibility for any individual user is governed by the venue and the user's local law.
