# OpenCode · Booking and operations backend

**Goal** — Deliver one FastAPI service that persists an all-or-nothing city pass, enforces operator controls, updates attendance once per accepted scan and serves the bilingual walk manifest.

[Shared schedule](../TASKS.md#phase-gates) · [REST contract](../IMPLEMENTATION_PLAN.md#contract-to-freeze-in-hour-1) · [Demo data](../IMPLEMENTATION_PLAN.md#reproducible-seed) · [Release checks](../TASKS.md#release-checks)

**Write only** `api/`, including its tests, dependency lockfile, migrations and demo commands. Read `contracts/demo.json` from Codex and `guide/content/walk.json` from Antigravity. Report contract changes through [ProjectHM](../AGENTS.md). Keep the service independent of all speech providers.

## Phase 1 · 0–1 h · B1 · Bootstrap and seed

- [ ] Create `api/pyproject.toml`, `api/app/`, `api/tests/` and a local-only reset command. Use one FastAPI worker and a separate SQLite database for tests. Keep state outside the tracked tree. Share the API URL, OpenAPI URL, startup and reset instructions with Codex.
- [ ] Seed three places, two bookable venues, two dates and 16 slots. Fix the demo clock at 10:05 IST on day 1. Keep wall time for metrics. Set day 2 Napier 13:00 to sold out and gallery 14:30 to one seat left.
- [ ] Start with `GET /api/v1/places` and `GET /api/v1/slots?date=...`. Use the shared IDs, timestamp format and exact response fields. Separate visitor and operator sessions. Deny protected actions by default.

**Exit** — Reset twice and obtain identical initial counts of 74, 18 and 81 for Napier, the gallery and the palace.

## Phase 2 · 1–5 h · B2 · Book and issue tickets

- [ ] Implement session creation and logout, booking creation and the visitor’s own wallet. Price singles at 10,000 and 6,000 paise respectively. Charge 13,000 paise for each eligible same-day pass. Reject unknown sites, invented pairs and client-supplied price changes.
- [ ] Use a single write transaction for availability, day and slot blocks, pass pairing, allocation and ticket issuance. Persist idempotency keys scoped to visitor and request. Return the previous order for an identical retry and a conflict for a changed payload.
- [ ] Issue one signed opaque QR per leg. Keep signing keys server-side. Never expose another visitor’s orders. Match the agreed error body and codes.

**Exit** — Give Codex one working booking example and test output. A double submit creates one order. Two attempts at the last seat yield a single winner. A failed second leg reserves nothing.

## Phase 3 · 5–10 h · B3 · Enforce blocks and gate rules

- [ ] Implement protected booking search, detail and audit history. Filter by reference, venue, date, slot and status. Return allocation counts for confirmation prompts without leaking QR tokens.
- [ ] Keep venue-date and individual slot blocks independent. Require an operator reason. Preserve existing reservations on every block. Reject stale checkouts with 409. Reopening a day leaves individual blocks intact.
- [ ] On entry validate signature, venue, current window and ticket state. On exit require a previous entry and allow departure after the window. Audit rejections without changing occupancy. Make transitions atomic under concurrent scans.
- [ ] Return the latest snapshot for Codex’s three-second polling. Derive occupancy from accepted entries and exits, independently of bookings.

**Exit** — An operator can pause sales, admit an already-confirmed pass, reject replay and record an exit. Napier moves 74 → 75 → 75 → 74.

## Phase 4 · 10–14 h · B4 · Complete admin and import audio metadata

- [ ] Allow capacity changes down to the allocated count. Reject cancellation if any leg was used. Otherwise void every leg and release inventory exactly once. Record actor, reason, timestamp and before/after values.
- [ ] Expose admin counters, scan latency, feed age and an alert on three rejections in 60 seconds. Redact secrets in structured logs.
- [ ] Import the [walk contract](../IMPLEMENTATION_PLAN.md#walk-contract) into TinyDB at reset. Require the three stop IDs in order and exactly `en-IN` and `ml-IN` per stop. Validate nonempty transcripts and same-origin base URLs. Accept `demoUrl` only for Napier Malayalam. Reject unexpected fields that point to remote audio.
- [ ] Serve `GET /api/v1/walk` with or without that optional key. Let the host serve static files. No TTS endpoint or speech credentials. Cache public metadata for 60 seconds, invalidate on reset or version change and bypass the cache for transactional decisions.

**Exit** — Test both six-track and seven-file manifests. A missing optional key passes. A missing required locale fails validation. Demonstrate a cache hit and test direct visitor access to all operator endpoints.

## Phase 5 · 14–17 h · B5 · Test and timebox streaming

- [ ] Run API tests, lint, Bandit and pip-audit. Include tampered QR, expiry, wrong venue, blocked pass, duplicate cancellation and concurrent scans. Give Codex the commands and actual findings for CI.
- [ ] Only after core checks pass, allow 90 minutes for SQLite trigger → committed change log → NATS JetStream → SSE refresh. Retry after broker downtime. Replaying a notification must leave the ledger count unchanged. Keep polling if incomplete and describe the gap.

## Phase 6 · 17–20 h · B6 · Rehearse from reset

- [ ] Reimport the final guide, reset before each rehearsal and capture sanitized booking, scan, cache and alert evidence. Keep the demo clock stable.

## Phase 7 · 20–22 h · B7 · Support recording

- [ ] Verify the demo seed before recording. Confirm the gate counts and logs shown match the action on screen. Avoid resets during the recording.

## Phase 8 · 22–24 h · B8 · Verify reproducibility

- [ ] Test startup, seed and core API checks from a clean checkout. Finish the original mailbox message with commands, results, event mode and outstanding issues. Exclude local databases, tokens and credentials.
