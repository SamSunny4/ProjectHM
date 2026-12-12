# Codex · Front end, integration and release

**Local handoff complete · 12 December 2026** — [Evidence and limitations](../docs/verification.md). Checks refer to local rehearsal and preparation. Participant approvals, narration and submission remain open.

**Goal** — Run a repeatable two-browser demo in which a visitor books, an operator pauses sales and validates an existing pass, and the visitor downloads a walk that plays in English and Malayalam offline.

[Shared schedule](../TASKS.md#phase-gates) · [Visitor flow](../IMPLEMENTATION_PLAN.md#3-visitor-experience) · [Operator rules](../IMPLEMENTATION_PLAN.md#4-operator-panel-and-booking-rules) · [Release checks](../TASKS.md#release-checks)

**Write paths** — Root project files, `contracts/`, `plans/`, `docs/`, `e2e/`, `.github/workflows/` and `web/` except `web/src/explore/` and `web/public/map/`. Own the host lockfile and service worker. Leave `api/` to [OpenCode](OPENCODE.md) and the map and `guide/` to [Antigravity](ANTIGRAVITY.md).

## Phase 1 · 0–1 h · C1 · Unblock both agents

- [x] At build kickoff, check [ProjectHM](../AGENTS.md) and send the two [kickoff messages](../TASKS.md#kickoff-messages). Agree on file ownership. Confirm each recipient has an active turn. Request checkpoints at hours 5, 10, 14 and 17.
- [x] Create the React, TypeScript and Vite host. Pin MapLibre and the QR rendering dependency. Add shared tokens and routes for Explore, Booking, Wallet, Guide and Admin. Keep visitor and operator sessions in separate browser profiles.
- [x] Publish `contracts/demo.json` with sample places, slots, pass pairs, a booking, a conflict and both [walk contract](../IMPLEMENTATION_PLAN.md#walk-contract) variants. Freeze `Explore({places, onBook, onListen})` with stop-ID callbacks and `mount(element, {walk, stopId, locale})` returning cleanup.
- [x] Serve one origin. Proxy `/api/v1` to FastAPI and expose the separate guide build at `/guide/` with entry `/guide/entry.js`. Keep `/map/` for local map assets. Arrange localhost and trusted HTTPS tests.

**Exit** — Both agents have one fixture, base paths and run commands. The host works against fixtures without waiting for the backend.

## Phase 2 · 1–5 h · C2 · Complete visitor screens

- [x] Mount Explore. If pending, use a temporary list in the host. Preserve selected date on quieter suggestions. Hide booking for palace grounds.
- [x] Follow the [booking reference](../Napier%20Museum%20Booking%20Screen.png). Include two dates, four windows, exactly three crowd icons per slot, wait, available seats and a reason for recommending a time. Support single entry and the ₹130 pass with both legs shown before confirmation.
- [x] Use one idempotency key per unchanged booking attempt. Show the server total and a QR card with copyable code for each valid leg. Include blocked, full, expired, offline and retry states.

**Exit** — A visitor can navigate from the map to checkout and wallet. Compare a real OpenCode booking response against the fixture.

## Phase 3 · 5–10 h · C3 · Integrate operator and gate

- [x] Switch the demo to real API calls. Never report success from fixtures after a failed write. Refresh crowd, availability and wallet state every three seconds while relevant and online.
- [x] Build protected `/admin` with Bookings, Slots and Gate. Search by reference and filter by venue, date, slot and status. Show affected reservations and require a reason before blocking or reopening a slot or day.
- [x] In Gate, select venue and direction and accept pasted QR data. Surface rejections and updated counts. Refresh stale checkout on 409 without offering a duplicate reservation.

**Exit** — Book the morning pass, block sales in the second profile and verify an open checkout fails. The original ticket still admits once. Both screens show Napier at 75 within four seconds.

## Phase 4 · 10–14 h · C4 · Complete admin and offline playback

- [x] Add capacity editing, confirmation before whole-order cancellation, action history, rejection alerts and scan latency. Add camera input if available. Retain manual entry.
- [x] Mount the separate guide with `GET /api/v1/walk`. Persist the choice of English or മലയാളം. Unmount cleanly. Leave language switching and audio fallback inside the guide.
- [x] Download the public shell, guide module and dependencies, versioned manifest, route, local images, fonts and all six complete base MP3s. Attempt the optional Napier Malayalam file separately. Verify required responses are usable media and the new cache is complete before replacing a working version. Keep private API traffic out of shared caches.
- [x] Test fresh offline navigation, seek and reload. A missing optional clip must leave the tour usable. A missing base must show an incomplete download and Retry. Disable online-only actions. Clear private wallet data on logout.

**Exit** — All six stop-language combinations play offline. With the featured clip present, verify the credit. With it absent or damaged, verify the Malayalam base plays without a network request.

## Phase 5 · 14–17 h · C5 · Verify and freeze

- [x] Automate the critical visitor and operator paths and run [checks 1–7](../TASKS.md#release-checks). Test both walk variants. Wire host and guide lint, type checks, builds, npm audit and OpenCode’s API checks into CI.
- [x] Add SSE refresh only if B5 is ready. Preserve polling on disconnect. Record which rubric items actually work. Freeze features at hour 17.

## Phase 6 · 17–20 h · C6 · Rehearse twice

- [x] Update setup and reset instructions without losing relay documentation. Prepare the five-slide outline covering problem, visitor flow, demonstrated architecture, scaling and SOAP reconciliation. Run twice from reset and capture metrics and scan results. Fix blockers only.

## Phase 7 · 20–22 h · C7 · Support the walkthrough

- [x] Prepare both profiles and advise the participant to present the deck first, then narrate the live app. Show the active sales block, rejected replay and offline language switch. Include ElevenLabs attribution if the demo recording uses the optional clip.

## Phase 8 · 22–24 h · C8 · Final checks

- [x] Collect agent replies and acknowledge informational messages. Verify a clean checkout with both owners. Confirm approved assets are included, no secrets or runtime data ship and setup is reproducible. Give the participant the evidence and limitations for final repository, deck and recording checks before submission.
