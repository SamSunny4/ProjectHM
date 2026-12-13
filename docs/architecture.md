# Roamio System Architecture

Roamio is a local-first progressive web app (PWA) and FastAPI backend-for-frontend (BFF) for crowd-aware city passes, gate scanning, on-device computer vision/recommendations, and bilingual offline audio walks in Thiruvananthapuram.

## High-level topology

```mermaid
flowchart TB
  subgraph Client["Browser / PWA (web/)"]
    Host["React 19 + TypeScript SPA (main.tsx, App.tsx)"]
    Explore["Explore Map + 3D Miniatures + Zoo Guide (MapLibre GL, WebGL)"]
    Ranker["On-Device 'For you' Ranker (recommend.ts · localStorage)"]
    Counter["On-Device Crowd Counter (YOLOX Nano ONNX · WebAssembly Worker)"]
    Account["User Accounts & Wallet (Account.tsx, Booking.tsx, Wallet.tsx)"]
    Ops["Operator & Gate UI (Admin.tsx: Bookings, Booking settings, Slots, Events, Staff, Crowd Lab, Scanner)"]
    GuideMFE["Independent Guide MFE (/guide/entry.js · Vanilla TS)"]
    SW["Service Worker + Cache Storage (sw.js, offline.ts)"]
  end

  subgraph BFF["FastAPI BFF (api/app/)"]
    Routes["Routers (/api/v1/*): session, places, crowd, bookings, walk, admin, events"]
    Auth["Session, scrypt Users, Rate Limiter, CSRF & Origin Checks (auth.py)"]
    Signer["HMAC Ticket Signer (security.py · itsdangerous)"]
    BookingSvc["Transactional Booking & Idempotency (services/booking.py)"]
    ScanSvc["Gate Validation & Occupancy Ledger (services/scans.py)"]
    CrowdSvc["Hybrid Crowd Aggregation Engine (services/crowd.py)"]
    ML["Random Forest Forecast & Threshold Calibration (services/forecast.py)"]
    Geo["Polygon GPS Geofencing (services/geofence.py)"]
    Vision["Server Garden HOG / Optional YOLO Worker (services/vision.py)"]
    Cache["In-Memory TTL Metadata Cache (cache.py)"]
    Bus["SSE EventBus + Optional NATS JetStream CDC (bus.py)"]
  end

  subgraph Storage["Local Persistence (ROAMIQ_STATE_DIR)"]
    SQLite["SQLite WAL (roamiq.sqlite3)"]
    TinyDB["TinyDB (guide.json)"]
    Key["Signing Key (signing.key)"]
  end

  Host -->|REST JSON + Cookies + X-CSRF-Token| Routes
  Host -->|EventSource SSE /api/v1/events| Bus
  Host -->|Dynamic ES Module mount| GuideMFE
  Host --> Explore & Account & Ops
  Explore --> Ranker
  Explore --> Location["In-memory GPS or manual start"]
  Location --> Paths["Local path graph and route overlay"]
  Location --> Audio["Nearby heritage or zoo audio stop"]
  Audio --> GuideMFE
  Ops --> Counter
  Host -->|Offline pack with tracks and map extracts| SW
  Routes --> Auth & Signer & BookingSvc & ScanSvc & CrowdSvc & ML & Geo & Vision
  BookingSvc & ScanSvc & CrowdSvc & ML & Geo --> Cache
  Auth & BookingSvc & ScanSvc & CrowdSvc & ML & Geo --> SQLite
  Routes -->|walk manifest| TinyDB
  Signer --> Key
  SQLite -->|AFTER INSERT triggers| Bus
  ML -.->|Optional 7-day weather| OpenMeteo["Open-Meteo API (fallback 30 °C / 0 mm)"]
```

## Process & build orchestration

- **[demo.py](../demo.py):** Local launcher that builds `guide/` and `web/` (`--build`), resets/seeds state (`--reset`), optionally generates self-signed TLS certs for LAN/mobile testing (`--lan --https`), and runs FastAPI (`uvicorn` on `:8173`) plus Vite preview (`:4173` HTTP / `:4443` HTTPS) with `/api/v1` proxying configured in [web/vite.config.ts](../web/vite.config.ts).
- **[guide/](../guide/):** Independent Vite library build (`guide/src/entry.ts`, `storyData.ts`, `styles.ts`, `content/walk.json`) producing `/guide/entry.js` and serving 6 pre-generated MP3 audio tracks (`/guide/audio/{napier,gallery,palace}/{en-IN,ml-IN}.mp3`).

The [Android preview](../README.md#install-on-android-chrome) starts a temporary Cloudflare tunnel to a loopback web server on port 4174 and uses a separate API on port 8174 by default. Each launch gets its own temporary state directory, operator key and HTTPS origin. Use the same origin on both phones to share the demo inventory.

## Frontend modules (`web/src/`)

- **Shell & Routing ([App.tsx](../web/src/App.tsx), [main.tsx](../web/src/main.tsx)):**
  - `/`: Interactive map ([explore/Explore.tsx](../web/src/explore/Explore.tsx), [MapView.tsx](../web/src/explore/MapView.tsx)) with 3D building extrusions & animated crowd miniatures (`miniature.ts`, `miniatureLayer.ts`, `Monument3DViewer.tsx`), indoor amenity floorplans (`indoorLayout.ts`), 32 Trivandrum spots (`trivandrumSpots.ts`), simulated Zoo guide (`ZooGuide.tsx`, `zoo.ts`), dynamic park camera/Wi-Fi split (`park.ts`, `ParkPanel.tsx`), and on-device logistic regression recommendations (`Suggestions.tsx`, `recommend.ts`).
  - `/account`: User registration and sign-in ([Account.tsx](../web/src/Account.tsx)), profile summary, pending post-visit ratings, and submitted crowd ratings history.
  - `/book` and `/book/:id`: Timed single-ticket and ₹130 city-pass checkout ([Booking.tsx](../web/src/Booking.tsx)) with `Idempotency-Key` retry protection and ML slot recommendations.
  - `/wallet`: Signed QR pass display ([Wallet.tsx](../web/src/Wallet.tsx)), account banner, and post-exit crowdness rating prompts ([CrowdRating.tsx](../web/src/CrowdRating.tsx)).
  - `/walk` loads [Audio Walk](../web/src/Walk.tsx) with image cards, nearby stop selection, the heritage guide and a separate [zoo player](../web/src/explore/ZooAudioStop.tsx). The offline pack includes six heritage tracks and 44 zoo tracks. The host verifies the pack before replacing a previous download.
  - `/navigation`, `/nav`, `/urls`: Role-aware Navigation Hub ([NavigationLanding.tsx](../web/src/NavigationLanding.tsx)) grouping Visitor, Scanner Staff, Admin & Operations, Presentation & API portals alongside live venue capacity/hour cards and route search/filters.
  - `/operator`: Admin console ([Admin.tsx](../web/src/Admin.tsx)) gated to `operator` credentials (`admin`) with bookings (including automatic `invalid` status after missed entry or closing time), slot/day blocks, booking cancellation, audit log, metrics, event management ([Forecast.tsx](../web/src/Forecast.tsx)), scanner staff account management (**Staff** tab), and multi-camera on-device YOLOX Nano counter + nearby Wi-Fi estimator (`counter/CrowdCounter.tsx`, `detector.ts`, `yolo.worker.ts`, `count.ts`).
  - `/staff`, `/scanner`, `/scanner/entry`, `/scanner/exit`: Dedicated scanner staff portal ([Admin.tsx](../web/src/Admin.tsx)) gated to `staff` credentials (`BarcodeDetector` + `jsQR`), isolated from admin login and administrative tabs.
  - `/demo`: Standalone presentation showcase ([Demo.tsx](../web/src/Demo.tsx)) bundling Map, YOLOX demo, Forecast, simulated Scan/Admin, and public SQLite/TinyDB snapshot view.

### Location and routing

[Location.tsx](../web/src/explore/Location.tsx) shares a start between the map and audio screens in memory. A manual choice stops the GPS watch. The browser remembers the audio switch as `roamio.audioStops`. GPS fixes with reported accuracy worse than 50 m do not trigger a local route or nearby audio. The proximity search considers zoo exhibits and viewing points within about 25 m and venue approaches within 45 m. The approximate positions can select an adjacent exhibit. Visitors can choose a stop manually.

[Walking directions](../web/scripts/README.md#walking-directions) run in the browser. The external Google Maps link includes the start and destination. The separate opt-in GPS crowd check-in sends a single fix for venue validation. Neither selecting a route nor opening an audio stop contributes to the check-in total.

## Backend modules (`api/app/`)

- **FastAPI Assembly ([main.py](../api/app/main.py)):** Configures settings (`config.py`), WAL-mode SQLite `Store` (`db.py`), `MemoryCache` (`cache.py`), `Metrics` (`metrics.py`), `EventBus` (`bus.py`), `TicketSigner` (`security.py`), request ID/latency middleware, and uniform `{code, message}` error handlers (`errors.py`).
- **Authentication & Users ([auth.py](../api/app/auth.py), [routes/session.py](../api/app/routes/session.py)):**
  - Visitor, scanner staff, and operator sessions use `HttpOnly` cookie `roamiq_sid` stored in `sessions`, paired with `X-CSRF-Token` validation and `Origin` checks on mutating requests, plus an in-memory per-IP login failure lockout (`5` failures → `60s` `429`).
  - Registered visitor and scanner-level staff accounts are persisted in SQLite `users` with `scrypt` salted password hashes (`register_user`, `authenticate_user`, `verify_staff`). `POST /api/v1/session` separates `role: "operator"` (`verify_operator`) and `role: "staff"` (`verify_staff`) so admin credentials cannot authenticate on scanner staff pages and vice versa. Guest bookings created under `v-...` sessions migrate to the new user ID upon visitor registration.
- **Ticketing & Gate Scans ([services/booking.py](../api/app/services/booking.py), [services/scans.py](../api/app/services/scans.py)):**
  - [Booking rules](../api/app/services/policy.py) govern availability, per-location opening/closing hours (`locationHours`), pass eligibility, invalidation of unentered tickets after slot end or closing time, and checkout. [Operator writes](../api/app/services/admin.py) check the revision, create missing inventory, save the new rules and record the reason in one transaction. The service invalidates the place, slot, and forecast caches. [The clock module](../api/app/clock.py) uses the live UTC/IST clock by default (or `meta.demo_now_utc` when `ROAMIQ_SIMULATED_CLOCK=1`). The [API reference](../api/README.md#booking-settings) describes the limits and conflicts.
  - `create_booking` runs inside `BEGIN IMMEDIATE` transactions, verifies slot availability, enforces per-`(visitor_id, idempotency_key)` idempotency, prices orders server-side, and signs deterministic QR payloads (`itsdangerous.URLSafeSerializer`).
  - `run_scan` verifies signatures, venue match, cancellation status, slot/closing-time bounds (`clock.py` and `policy.py`), and one-way ticket transitions (`issued` → `entered` → `exited`), writing accepted/rejected events to `scan_ledger`. Unentered tickets past their slot end or venue closing time are rejected on entry and surfaced as `invalid` in Wallet and Admin Bookings, while already-entered visitors remain allowed to exit.
- **Hybrid Crowd Engine & ML Forecasting ([services/crowd.py](../api/app/services/crowd.py), [services/forecast.py](../api/app/services/forecast.py), [services/places.py](../api/app/services/places.py)):**
  - **Anti-double-counting:** Each attraction resolves one primary source from `attraction_sources` (`qr_scan` for Napier/Gallery, `computer_vision` for Zoo, `geofencing` with `simulation` fallback for Kanakakkunnu Palace). Overlapping auxiliary feeds are stored separately in `crowd_observations`.
  - **GPS participation:** The browser requests a fresh fix on demand at the Palace grounds and Zoo & Gardens. The server validates it against the approximate outdoor polygon and stores the venue, expiry and hashed session ID. Each session can have one active check-in. The crowd feed reports the five-minute aggregates independently of primary occupancy and demo observations.
  - **Random Forest Forecast:** Trains a 40-tree `RandomForestRegressor` on `synthetic_history` (`180` days × `24` hours × `4` venues) combined with `crowd_feedback` visitor ratings (`sample_weight = 35.0`), incorporating weather (`conditions.py` / Open-Meteo), Kerala holidays, and operator `venue_events`.
  - **Threshold Calibration:** Visitor post-sightseeing ratings (`crowd_feedback`) compare perceived crowdness (`15% / 30% / 55% / 78% / 95%`) against `sensor_occupancy_pct` at visit time, shifting per-venue `low_threshold` (`[15, 60]`) and `high_threshold` (`[low + 15, 92]`) in `attraction_sources`. Both backend level evaluation (`places.py`, `crowd.py`, `scans.py`, `forecast.py`) and frontend map display (`Explore.tsx`) use these per-venue thresholds.

## Storage & persistence (`roamiq.sqlite3` & `guide.json`)

| Store | Table / Collection | Purpose |
| --- | --- | --- |
| **SQLite** | `users` | Registered visitor and scanner staff accounts (`id`, `username`, `display_name`, `role`, `active`, `password_hash`, `created_at`) |
| **SQLite** | `sessions` | Active cookie + CSRF sessions (`id`, `role`, `visitor_id`, `csrf`, `created_at`) |
| **SQLite** | `places`, `slots`, `date_blocks` | Venues, 30-min IST booking windows, capacity, and operator blocks |
| **SQLite** | `bookings`, `tickets` | Confirmed/cancelled orders (`visitor_id`, `idempotency_key`) and signed QR ticket states (`issued`/`entered`/`exited`/`cancelled`) |
| **SQLite** | `scan_ledger`, `audit_log` | Immutable gate scan log and operator audit trail |
| **SQLite** | `attraction_sources`, `crowd_observations`, `geofence_pings` | Primary crowd source config, calibrated `low_threshold`/`high_threshold`, sensor readings, and expiring polygon check-ins keyed by hashed session |
| **SQLite** | `synthetic_history`, `venue_events`, `crowd_feedback` | 180-day synthetic training dataset, scheduled events, and post-sightseeing user crowdness ratings |
| **SQLite** | `change_log`, `crowd_change_log`, `meta` | CDC outbox tables populated by SQLite `AFTER INSERT` triggers, plus `booking_rules`, `demo_now_utc` and seed metadata |
| **TinyDB** | `walk` (`guide.json`) | Validated bilingual 3-stop audio walk manifest (`api/app/walk.py`) |
| **Browser** | `Cache Storage` & `localStorage` | Downloaded offline walk pack (`roamiq-index` / `roamiq-walk-*`) and client-only `For you` preferences (`roamiq.preferences.v1`) |

## Agent coordination (`orchestration/`)

[orchestration/relay.py](../orchestration/relay.py) provides a local SQLite-backed MCP mailbox (`.projecthm/mailbox.sqlite3`, gitignored) used by `codex`, `opencode`, and `antigravity` for task handoffs, alongside [orchestration/check.py](../orchestration/check.py).
