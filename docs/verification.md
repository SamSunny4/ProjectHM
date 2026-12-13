# Roamio · Local verification

**13 December 2026, Windows, Chrome, Node 22.22.0, Python 3.13.** Check the repository’s [GitHub Actions](https://github.com/SamSunny4/ProjectHM/actions/workflows/verify.yml) for remote results on a specific commit.

## Live clock, location hours, booking invalidation, and multi-camera Crowd Lab · 13 December 2026

- **API checks:** `ruff check app tests` passed; `pytest tests/test_booking_rules.py tests/test_scans.py tests/test_admin.py tests/test_booking.py` (23 passed) and `pytest tests/test_seed.py tests/test_b5_gaps.py tests/test_auth.py tests/test_auth_and_feedback.py` (21 passed) passed, covering live clock mode, per-location opening/closing hours (`outside_hours` & extended slots), invalidation of unentered tickets after slot end and closing time while preserving exit for entered visitors.
- **Web checks:** `npm run build` (`tsc --noEmit && vite build`), `npm run lint`, and `npx vitest run src/counter/count.test.ts` (4 passed) passed, plus PowerShell parser validation on `web/scripts/hotspot.ps1`.
- **Environment note:** Playwright E2E and full multi-worker Vitest runs could not complete on this machine due to Windows virtual memory / pagefile limits (`Fatal process out of memory: Zone` / `AlignedAlloc Allocation failed`).

## Booking settings and walking directions · 13 December 2026

The local checkout passed 68 API tests, 28 web unit tests and 13 selected Chrome scenarios. The web production build, web lint and Ruff checks on the changed Python files passed. These counts describe the focused update. The earlier full rehearsal below covered a different set of browser scenarios.

- [Booking rules](../api/tests/test_booking_rules.py) cover operator access, stale revisions, booking limits, weekly closures, date rollover, retained reservations and pass sales. The [operator browser test](../e2e/settings.spec.ts) checks the visitor calendar and sales controls across two profiles.
- [Routing tests](../web/src/explore/routing.test.ts) cover connected entrance paths and missing connections. [Location scenarios](../e2e/location.spec.ts) cover clearing a route, placing a start on the map, fitting the route, simulated GPS and switching zoo audio stops off.
- The temporary HTTPS preview served the updated app and returned HTTP 401 for signed-out access to booking settings. Physical Android installation, real-world GPS accuracy, entrance alignment and path accessibility still need a field check.

To repeat the selected Chrome scenarios after the [production build](../README.md#local-setup), run this from the repository root.

```powershell
npm.cmd --prefix web run e2e -- location.spec.ts settings.spec.ts map.spec.ts live.spec.ts zoo.spec.ts
```

## Earlier submission rehearsal

- 64 API tests, 26 web unit tests, 3 guide unit tests, and 19 Chrome browser scenarios passed. Lint, type checks, production builds, Bandit, pip-audit, and npm audits passed. The standard browser command starts and stops both services on temporary loopback ports.
- The HTTPS launcher used the declared Python dependencies, issued a secure session cookie, and accepted the generated operator password. A local NATS Server 2.15.3 broker published and consumed SQLite outbox events and replayed a scan that committed while the broker was down.
- SQLite’s integrity and foreign-key checks passed. The post-visit flow verified one new training row per rating. The occupancy reading supplies the model input and the rating supplies the target. The held-out performance numbers use synthetic data.
- The production offline pack saved 6 heritage and 44 zoo recordings. Chrome played both languages after an offline reload and preserved a complete download after an update failed.
- The [presentation deck](../submission/Roamio_Presentation.pptx) and [recording guide](../submission/RECORDING_GUIDE.md) use these results. Native phone installation, hardware camera, live GPS, and site Wi-Fi still require a device rehearsal. Complete the narrated recording in the participant’s own voice.

## Earlier full-stack update (13 December 2026)

- **Backend (`api/`):**
  - `python -m pytest api/tests -q`: 61 passed, including [auth and feedback checks](../api/tests/test_auth_and_feedback.py) verifying SQLite `users` registration, guest booking migration, `scrypt` login, failed-login throttling, post-exit `crowd_feedback` submission, Random Forest retraining, and calibrated venue threshold shifts (`low_threshold` / `high_threshold`) changing crowd levels.
  - `ruff check app scripts tests`: passed (`All checks passed!`).
  - `bandit -q -r app scripts`: 0 issues (`# nosec B311` documented on deterministic synthetic history PRNG in `forecast.py`).
  - `python -m pip_audit -r requirements.txt`: `No known vulnerabilities found`.
- **Guide MFE (`guide/`):** `npm run lint`, `npm run typecheck`, `npm test` (3 passed), `npm run build` (`dist/entry.js`), and `npm audit --audit-level=high` (0 vulnerabilities) passed.
- **Frontend (`web/`):** `npm run lint`, `npm run typecheck`, `npm test` (22 Vitest unit tests across 6 files), `npm run build`, and `npm audit --audit-level=high` (0 vulnerabilities) passed.
- **Browser E2E (`npm.cmd --prefix web run e2e`):** 15 passed in Chrome, including [counter.spec.ts](../e2e/counter.spec.ts) running YOLOX Nano on the bundled pedestrian clip (`web/public/counter/demo.webm`) and [post_visit_auth.spec.ts](../e2e/post_visit_auth.spec.ts) verifying user registration, booking persistence across sign-out/sign-in, entry/exit gate scans, post-sightseeing crowdness prompt in the wallet, ML forecast update, and threshold calibration.
- **Presentation deck:** Updated [Roamio_Presentation.pptx](../submission/Roamio_Presentation.pptx) and added [RECORDING_GUIDE.md](../submission/RECORDING_GUIDE.md) for the participant's final narrated video recording and upload.

## Museum Walk miniatures (12 December 2026)

On 12 December 2026 the production web build, web lint, 16 unit tests and 12 browser scenarios passed locally. [Geometry tests](../web/src/explore/explore.test.ts) check for finite triangle data and independent visitor animation phases for each crowd band. [Chrome tests](../e2e/map.spec.ts) exercise the motion controls, orbit, reduced-motion defaults, wireframe and reset for the three walk stops. Screen checks include widths from 320 to 1366 pixels. The [building references](../web/scripts/README.md#museum-walk-miniatures) describe the limits of the model geometry.

## Local crowd counter

On 12 December 2026 web lint, the production build, 16 web unit tests and 11 Playwright scenarios passed. The [counter scenario](../e2e/counter.spec.ts) ran the bundled YOLOX model in Chrome on the CC0 clip, observed changing counts, changed capacity, tested separate Wi-Fi estimates and recorded no POSTs during those interactions. The file picker test used simulated hotspot data. The [unit checks](../web/src/counter/count.test.ts) cover decoding, duplicate suppression, capacity thresholds, calibration and unavailable readings.

An additional local run used the clip poster as both an image and a simulated MediaStream. Each produced 12 detections at 48% of the example capacity. Stopping the camera ended the track. Windows PowerShell returned an off state and null client count on the test PC. No physical camera, active hotspot or ground-truth accuracy study was used. See the [counter guide](crowd-counter.md).

## Map and recommendation update

On 12 December 2026 the working checkout passed web lint, the TypeScript and Vite build, 12 web unit tests and 10 Playwright scenarios in Chrome. These results cover the updated frontend. The earlier clean-export runs below retain their original counts and measurements.

- [Ranking tests](../web/src/explore/recommend.test.ts) cover fare, distance, time, closures, origin exclusion, interest matching and the effect of feedback on similar places.
- [Browser tests](../e2e/map.spec.ts) check stop labels and booking actions across six viewports, search, category filtering, 2D clusters and selection. The recommendation scenario loads the map, takes the browser offline and intercepts requests. Ratings change the ranking and survive closing the panel. The fare filter and reset work with zero intercepted requests during those interactions.
- The network check covers the loaded panel. Initial asset delivery, map navigation, online crowd refresh and ticket operations have separate network requirements. No recommendation accuracy study or server load benchmark was performed.

See [on-device recommendations](recommendations.md) for reproduction steps.

## Earlier rehearsals from a clean source export

The export used a temporary Git index built from this checkout and the new non-ignored files. This exercises pending source files without staging or committing on the participant’s branch. Both frontend projects installed with `npm ci`. The guide was built first. A fresh Python environment used `api/requirements.txt`. Each Playwright invocation started a new FastAPI instance and a new pair of SQLite and TinyDB files, a production Vite preview, and separate browser contexts. The participant’s local demo data was untouched.

| Observed result | First rehearsal | Second rehearsal |
| --- | ---: | ---: |
| Browser scenarios passed | 6 / 6 | 6 / 6 |
| Time from starting gate entry to visible 75 on visitor map | 187 ms | 219 ms |
| Accepted scans including exit | 2 | 2 |
| Rejected scans | 3 | 3 |
| Rejection alert | Active | Active |
| API recent average scan latency | 1.98 ms | 1.96 ms |
| Public metadata cache hits / misses | 36 / 27 | 33 / 28 |
| Committed change records / unpublished | 2 / 2 | 2 / 2 |
| Napier at end of scenario | 74 / 100 | 74 / 100 |

These are individual local observations, not performance guarantees. The browser measurement includes UI interaction and does not isolate network latency. The API measurement covers scan processing. The full sanitized metric responses are in [run 1](evidence/rehearsal-1.json) and [run 2](evidence/rehearsal-2.json).

## Checks and evidence

- [Map](../e2e/map.spec.ts) and [live journey](../e2e/live.spec.ts) cover three selectable stops, palace listen-only actions, WebGL markers, the 2D fallback, a quieter gallery and a mobile booking. Separately, rotation changed the projected marker position and reset restored it. Browser sizes included 390 × 844 and 1366 × 768. Booking, wallet, sign-in and guide were also checked for horizontal overflow at 320, 390, 870 and 1280 CSS pixels.
- The live journey validates the ₹130 pass, two QR cards, same-key retry, session reload, an in-flight checkout rejected after a pause, independent day and slot blocks, capacity limits, admission during a pause, replay rejection, early entry denial, exit, cancellation restrictions, seat restoration, rejection of a cancelled QR, and access control. Two requests raced for one seat. Only one won. An unavailable pass leg produced no partial sale.
- [Fixture checkout](../e2e/visitor.spec.ts) deliberately drops the first POST. The retry reuses its key. Fixture responses are isolated to that test. The app can show read-only sample or last-known information if the service is unavailable. It cannot confirm a purchase without a live response.
- [Walk tests](../e2e/walk.spec.ts) cover offline reload, playback and seeking for all six tracks, matching transcripts, remembered stop and language, disabled writes, an incomplete download, a failed update preserving the old pack, and a missing or corrupt optional clip. The optional URL was exercised with a local copy of Napier Malayalam for testing. There is no ElevenLabs recording in the delivered guide.
- The independent guide exports `mount` and cleanup at `/guide/entry.js`. The host checks file hashes against the build inventory, decodes the MP3s and switches caches only after all required assets succeed. The service worker handles media ranges. No private API response is cached. Private tickets are held in memory and refreshed from the current server session. Reloading the wallet requires connectivity.
- The clean export passed 8 host tests, 3 guide tests, 41 Python tests, both TypeScript builds, both ESLint runs, Ruff, Bandit, pip-audit and both npm audits. No known dependency vulnerabilities were reported at check time. The build warns about the lazy MapLibre chunk. Starlette warns that the test client’s current HTTPX integration is deprecated. A first-session HTTP 401 is expected before a visitor session is created.
- SQLite stores orders, allocations, operator changes and the scan ledger. TinyDB serves guide documents. The agent checks exercise metadata cache expiry and guide reimport. The host listens for public SSE refresh signals and retains a three-second snapshot poll. The tested event mode is `memory-only`. A SQLite trigger recorded accepted scans. An external JetStream broker, replay and multi-region operation were not demonstrated.
- See the [five-slide outline](walkthrough.md) for the proposed scaling and on-premise SOAP designs. These are design proposals only.

## Limits and participant review

- Tests used desktop Chrome and mobile viewport sizes. Local HTTPS returned 200 with a verified certificate for the shell, service worker, API proxy, guide module and Malayalam MP3. Only the test client trusted the temporary certificate. Physical phone playback, trusted LAN HTTPS on a phone, native iOS or Android packaging, and live camera scanning were not verified. Gate testing used pasted signed QR data. Camera controls depend on browser support.
- The backend currently treats the exact closing instant as inside the slot. It rejects later entry. The rejection flag is recomputed when another scan is processed. Admin history is per booking. Day and slot changes are recorded in the server audit log.
- Antigravity provided manifest `2026.12.12-1` and six pre-generated Piper recordings. The voices are [Lessac high](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/lessac/high/MODEL_CARD) and [Arjun medium](https://huggingface.co/rhasspy/piper-voices/blob/main/ml/ml_IN/arjun/medium/MODEL_CARD). English uses a US accent. The participant still needs to check pronunciation, narration rights and asset permissions before redistribution. The app does not call a speech service.
- The event brief prints November 13 at 5 PM. No revised official cutoff has been confirmed. The 24-hour schedule here is a development budget. Confirm eligibility, review the source and assets, present the final deck first, record the walkthrough in your own voice and check any final links before submission. No repository remote, finished participant recording or external link is provided by this local run.
