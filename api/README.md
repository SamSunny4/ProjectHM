# Roamio API

FastAPI BFF for the demo. Exclusive backend work area: `api/` (storage, seed, tests, scripts, lockfile).

## Start

```powershell
cd E:\ProjectHM\api
python -m pip install -r requirements.txt
python -m scripts.reset          # deterministic seed; safe to repeat
python -m app.run                 # http://127.0.0.1:8000
```

- API base: `http://127.0.0.1:8000/api/v1`
- OpenAPI: `http://127.0.0.1:8000/docs` (also `/api/v1/docs`), JSON at `/openapi.json`
- Health: `http://127.0.0.1:8000/health`
- Advance simulated clock (when `ROAMIQ_SIMULATED_CLOCK=1`): `python -m scripts.advance_clock --minutes 90`
- Live smoke: `python -m scripts.smoke`
- Garden CV worker: `python -m scripts.yolo_worker --source sample --place zoo` (or `--source webcam`)

State lives in `api/var/` by default. It includes `roamiq.sqlite3`, `guide.json`, `signing.key` and `operator.key`.
The default operator username is `admin`. Read its generated password with `Get-Content .\var\operator.key` from `api/`. Set `ROAMIQ_SIGNING_SECRET`, `ROAMIQ_OPERATOR_USER`, and `ROAMIQ_OPERATOR_PASSWORD` through the environment to override the local values. HTTPS sessions use `Secure` cookies. Deployments behind an HTTPS reverse proxy can force the flag with `ROAMIQ_SECURE_COOKIES=1`.

## Contract

Paths below are relative to `/api/v1`. See [client types](../web/src/contracts.ts) and [sample responses](../contracts/demo.json).

- `GET /places` → `{asOf, demoNow, clockMode, bookingRules, places[]}` with levels `Low|Moderate|High`, capacities 100,
  baseline occupancy 74/18/81, waits 15/5/25, and `openingTime` / `closingTime` per location.
- `GET /slots?date=YYYY-MM-DD` → `{date, demoNow, bookingRules, slots[], passPairs[], suggestion}`. Default slot IDs are
  `napier-YYYY-MM-DD-{0..3}` / `gallery-YYYY-MM-DD-{0..3}` (with extra 90-min slots generated when opening/closing hours expand); status is `open`, `full`, `blocked`, `expired`, `outside_hours`, or a [booking restriction](#booking-settings).
  `passPairs[]` uses `{slotIds, pricePaise:13000}` and contains only eligible pairs.
- `POST/GET/DELETE /session` → `{role, visitorId, csrfToken, authenticated, username, displayName}`.
  `POST /session` enforces role-separated authentication for `role: "operator"` (admin credentials) and `role: "staff"` (active scanner staff account created under `/admin/staff`).
  `POST /session/register` creates a salted `scrypt` visitor account in SQLite `users` and issues a session cookie;
  `POST /session/login` authenticates registered visitor accounts (`role: "visitor"`, rejecting `staff` logins). State-changing requests
  need `X-CSRF-Token` when a session exists. Origins `:5173`, `:8000` and `:4173` are accepted for localhost and 127.0.0.1.
- `POST /bookings` requires an authenticated visitor session, `Idempotency-Key`, and `{product, slotIds}`; returns a booking with
  `tickets[{id, bookingRef, slotId, placeId, startsAt, endsAt, status, invalidReason, exitedAt, crowdRating, qrToken}]`.
  Tokens remain on `entered` tickets so exit validation works. Unentered `issued` tickets (and bookings whose legs all missed entry) become `invalid` with `qrToken: null` once the entry window or venue closing time passes. `GET /me/bookings` returns the same shape under `{bookings:[]}`.
- `GET /admin/bookings`, `GET /admin/bookings/{ref}` (with `history`), `PATCH /admin/slots/{id}`,
  `PUT /admin/places/{id}/days/{date}`, `POST /admin/bookings/{ref}/cancel`, `GET/POST /admin/staff`,
  `PATCH /admin/staff/{staffId}` (all `operator`-only), `POST /admin/scans` and `GET /admin/metrics`
  (`operator` or `staff`), `GET /events` (public SSE).
- `POST /admin/scans` → `{accepted, reason, occupancy, code, ticketStatus, snapshot}`.
- `GET /admin/metrics` → `{bookings, pausedSlots, acceptedScans, rejectedScans, latencyMs,
  feedAgeSec, alert, cacheHits, ...diagnostics}`.
- `GET /walk` serves the Antigravity manifest unchanged; six base tracks, optional Napier Malayalam
  `demoUrl`. No speech-generation endpoint exists.
- `GET /crowd` → `{asOf, demoNow, records[], gpsCheckIns}` returning one primary normalized `CrowdRecord` per
  attraction (`qr_scan`, `computer_vision`, `geofencing`, `prediction`, `simulation`) along with its
  calibrated `thresholds` (`{lowMaxPct, moderateMaxPct}`) without summing overlapping sources.
- `GET /crowd/{placeId}` → primary record plus auxiliary non-summed source diagnostics.
- `GET /crowd/forecast?date=YYYY-MM-DD` → Random Forest (`prediction`) future-slot crowd forecasts.
- `GET /crowd/feedback` & `POST /crowd/feedback` → post-sightseeing 1–5 crowdness ratings stored in
  SQLite `crowd_feedback`; retrains the Random Forest model (`sample_weight=35.0`), calibrates
  `attraction_sources.low_threshold` / `high_threshold`, and invalidates `places`, `crowd`, `forecast:`,
  and `slots:` caches.
- `POST /crowd/ingest`, `POST /crowd/yolo/sample`, `POST /crowd/yolo/frame` and operator GPS demos
  feed `crowd_observations` and `crowd_change_log`.
- `POST /crowd/geofence/ping` accepts `{placeId, optIn, lng, lat, accuracy}` from a visitor session.
  An inside fix with accuracy of 50 meters or better adds an active check-in for five minutes. The
  accuracy radius must fit inside the venue polygon. Send `{placeId, optIn: false}` to remove it.
  `GET /crowd/geofence/status` returns the visitor session’s active place ID. The public
  `gpsCheckIns.byPlace` contains only per-venue counts. An operator can pass `simulatedVisitors`
  to publish a demo reading. Demo readings only affect the occupancy demo.

Errors are `{code, message}`; 401/403 for access, 409 for conflicts (`slot_blocked` when paused),
422 for invalid input. Money is integer paise, dates are IST `YYYY-MM-DD`, timestamps are ISO 8601
with `Z`. Blocking stops new sales and never revokes an existing ticket.

## Booking settings

`GET /admin/booking-settings` requires an operator session. It returns `rules` and `inventoryDays`. The latter includes dates retained for managing existing orders even after the sales window shrinks. Visitors receive the active rules in `bookingRules` on `/places` and `/slots`. Omitting the date on `/slots` selects the current demo date in IST.

To save, send `PUT /admin/booking-settings` with the operator session cookie and `X-CSRF-Token`. Copy the current `rules` fields into the request body, edit the desired values and add a reason. This example extends a fresh demo to seven days ahead and closes Mondays.

```json
{
  "maxDaysAhead": 7,
  "minNoticeMinutes": 30,
  "closedWeekdays": [0],
  "salesPaused": false,
  "passEnabled": true,
  "revision": 0,
  "reason": "Open reservations for the coming week"
}
```

| Field | Accepted values | Default |
| --- | --- | --- |
| `maxDaysAhead` | Integer 0–90, inclusive of the last IST date | 1 |
| `minNoticeMinutes` | Integer 0–1,440. Zero permits sales through slot end. Positive values count back from slot start. | 0 |
| `closedWeekdays` | Up to seven weekday numbers, Monday 0 through Sunday 6 | `[]` |
| `locationHours` | Optional map of `{placeId: {openingTime, closingTime}}` in `HH:MM` IST (`closingTime > openingTime`) | `10:00`–`17:00` per place |
| `salesPaused` | Boolean affecting both venues and products | `false` |
| `passEnabled` | Boolean controlling new City Pass sales | `true` |
| `revision` | Current nonnegative integer from the server | 0 on initial setup |
| `reason` | Required nonblank text, at most 500 characters | Operator input |

A successful write returns the saved rules with a new revision. A stale write returns HTTP 409 with `stale_rules`. Fetch the current rules before resubmitting. Invalid values return HTTP 422. Operators can inspect changes with `GET /admin/audit?action=booking_rules`. The public rules omit the reason.

Checkout checks both legs of a pass against current inventory. HTTP 409 can report `sales_paused`, `outside_window`, `outside_hours`, `weekly_closure` or `notice_required`. These codes also appear as slot statuses. When `passEnabled` is false, the API omits eligible pairs and rejects new pass purchases with `pass_disabled`. A retry of an already confirmed request with the same idempotency key and payload returns the original booking. Existing tickets keep their original entry windows, and unentered `issued` tickets become `invalid` once their slot end or location closing time passes.

## Checks

```powershell
python -m pytest -q
ruff check app scripts tests
bandit -q -r app scripts
pip-audit -r requirements.txt
```

## Notes

- Clock modes: live UTC/IST wall clock by default; when `ROAMIQ_SIMULATED_CLOCK=1` is set (as in tests), `meta.demo_now_utc` (reset to 10:05 IST on day 1) drives ticket windows. Entry is allowed until the slot window and venue closing time; unentered tickets cannot enter later, while entered tickets can still exit.
- Occupancy = seeded baseline + accepted entries − accepted exits; never recomputed from sales.
  The first accepted Napier entry moves 74 → 75 and an exit restores 74; a replay leaves 75.
- Day-2 seeded inventory uses one booking reference per seat (12 Napier 13:00 + 11 gallery 14:30).
- Public metadata is cached for 60s and invalidated on writes; the walk cache key tracks the guide
  DB mtime. Transactional decisions always read SQLite.
- NATS JetStream is optional (`ROAMIQ_NATS_URL`). Without it the service emits in-process SSE refresh
  signals and clients poll snapshots; a SQLite trigger still records every accepted scan in
  `change_log` so a later broker can replay it.

## JetStream rehearsal

The Python requirements install `nats-py`. Download [NATS Server](https://nats.io/download/) and start it from a separate terminal with state outside the source package.

```powershell
nats-server -a 127.0.0.1 -p 4222 -js -sd .local/nats
```

In the app terminal, set `ROAMIQ_NATS_URL` before launching `demo.py`.

```powershell
$env:ROAMIQ_NATS_URL = 'nats://127.0.0.1:4222'
.\.venv\Scripts\python.exe demo.py --state-dir .local/nats-demo
```

Sign in to **Operator → Crowd Lab**, validate a scan, and check that the event mode is `nats-jetstream` and the published and consumed counts advance. Stop the broker, validate a second scan, and restart it. The pending change should publish from SQLite while the scan continues to count once. Use a fresh broker storage directory when starting a blank rehearsal.
