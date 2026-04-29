# Sample prompts

Ten prompts grouped by which Storm tool they should drive, with the expected tool-call shape underneath. Useful as a smoke test after install and as a starter library for prompt engineering.

---

## `storm_list_events`

**1. Open events in a category**

> List the next 25 open politics events on Storm.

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

> Pull the full Storm record for `us-pres-2028` and tell me which outcome has the widest cross-venue spread.

```json
{
  "name": "storm_get_event",
  "arguments": { "slug": "us-pres-2028" }
}
```

---

## `storm_list_spreads`

**4. Top-edge scan**

> Show me Storm's top 10 cross-venue spreads with at least 250 bps of edge right now.

```json
{
  "name": "storm_list_spreads",
  "arguments": { "min_edge_bps": 250, "limit": 10 }
}
```

**5. Wider sweep**

> Pull every Storm spread above the 100-bps floor and bucket them by category.

```json
{
  "name": "storm_list_spreads",
  "arguments": { "min_edge_bps": 100, "limit": 200 }
}
```

---

## `storm_get_market`

**6. Single-venue lookup**

> Look up the Polymarket market with external_id `0xabc123def456` on Storm.

```json
{
  "name": "storm_get_market",
  "arguments": { "venue": "polymarket", "external_id": "0xabc123def456" }
}
```

**7. Kalshi lookup**

> Look up Kalshi market `PRES-2028-DEM-NOM-T` on Storm and show me the canonical event it maps to.

```json
{
  "name": "storm_get_market",
  "arguments": { "venue": "kalshi", "external_id": "PRES-2028-DEM-NOM-T" }
}
```

---

## `storm_list_venues`

**8. Regulatory filter**

> Which venues that Storm tracks are CFTC-registered DCMs, and what fee schedule does each one charge?

```json
{
  "name": "storm_list_venues",
  "arguments": {}
}
```

---

## `storm_get_alerts_inbox`

**9. Triage**

> Poll my Storm inbox and summarise everything I haven't acked, grouped by alert type.

```json
{
  "name": "storm_get_alerts_inbox",
  "arguments": {}
}
```

---

## `storm_ack_alerts`

**10. Drain after triage**

> Ack all Storm alerts up to right now.

```json
{
  "name": "storm_ack_alerts",
  "arguments": { "up_to": "<current ISO-8601 timestamp>" }
}
```
