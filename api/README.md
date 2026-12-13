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
- Advance simulated clock: `python -m scripts.advance_clock --minutes 90`
- Live smoke: `python -m scripts.smoke`
- Garden CV worker: `python -m scripts.yolo_worker --source sample --place zoo` (or `--source webcam`)

State lives in `api/var/` by default. It includes `roamiq.sqlite3`, `guide.json`, `signing.key` and `operator.key`.
The default operator username is `admin`. Read its generated password with `Get-Content .\var\operator.key` from `api/`. Set `ROAMIQ_SIGNING_SECRET`, `ROAMIQ_OPERATOR_USER`, and `ROAMIQ_OPERATOR_PASSWORD` through the environment to override the local values. HTTPS sessions use `Secure` cookies. Deployments behind an HTTPS reverse proxy can force the flag with `ROAMIQ_SECURE_COOKIES=1`.

## Contract

Source of truth: `contracts/demo.json` and `web/src/contracts.ts` (owned by Codex). The API matches:

- `GET /places` → `{asOf, demoNow, places[]}` with levels `Low|Moderate|High`, capacities 100,
  baseline occupancy 74/18/81 and waits 15/5/25.
- `GET /slots?date=YYYY-MM-DD` → `{date, demoNow, slots[], passPairs[], suggestion}`. Slot IDs are
  `napier-YYYY-MM-DD-{0..3}` / `gallery-YYYY-MM-DD-{0..3}`; status is `open|full|blocked|expired`;
  `passPairs[]` uses `{slotIds, pricePaise:13000}` and contains only eligible pairs.
- `POST/GET/DELETE /session` → `{role, visitorId, csrfToken, authenticated, username, displayName}`.
  `POST /session/register` creates a salted `scrypt` account in SQLite `users` and issues a session cookie;
  `POST /session/login` authenticates registered users or operator credentials. State-changing requests
  need `X-CSRF-Token` when a session exists. Origins `:5173`, `:8000` and `:4173` are accepted for localhost and 127.0.0.1.
- `POST /bookings` requires an authenticated visitor session, `Idempotency-Key`, and `{product, slotIds}`; returns a booking with
  `tickets[{id, bookingRef, slotId, placeId, startsAt, endsAt, status, exitedAt, crowdRating, qrToken}]`.
  Tokens remain on entered tickets so exit validation works. `GET /me/bookings` returns the same shape under `{bookings:[]}`.
- `GET /admin/bookings`, `GET /admin/bookings/{ref}` (with `history`), `PATCH /admin/slots/{id}`,
  `PUT /admin/places/{id}/days/{date}`, `POST /admin/bookings/{ref}/cancel`, `POST /admin/scans`,
  `GET /admin/metrics`, `GET /events` (public SSE).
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

## Checks

```powershell
python -m pytest -q
ruff check app scripts tests
bandit -q -r app scripts
pip-audit -r requirements.txt
```

## Notes

- Two clocks: wall time for freshness; simulated clock (`meta.demo_now_utc`, reset to 10:05 IST on
  day 1) for ticket windows. Entry is allowed until a window ends; future tickets cannot enter early.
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

### Booking settings

Under Operator desk → Booking settings, choose a maximum of 0–90 days ahead (inclusive, IST), 0–1,440 minutes of advance notice, weekly closures, a new-sales pause and City Pass availability. Defaults keep today and tomorrow available through the end of each slot, with no weekly closures. New dates use the demo timetable. Existing tickets, blocks and capacity edits survive changes.

Operators read `GET /admin/booking-settings` and submit the returned `rules` object plus a reason to `PUT /admin/booking-settings`. Weekdays run from Monday (0) to Sunday (6). A stale revision returns HTTP 409. Changes appear in the audit log under `booking_rules`. The visitor API returns the active rules in `bookingRules` and checks them again at checkout.
