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
    Ops["Operator & Gate UI (Admin.tsx: Bookings, Slots, Events, Crowd Lab, Scanner)"]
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
  Ops --> Counter
  GuideMFE -->|Cached MP3s + walk.geojson| SW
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

## Frontend modules (`web/src/`)

- **Shell & Routing ([App.tsx](../web/src/App.tsx), [main.tsx](../web/src/main.tsx)):**
  - `/`: Interactive map ([explore/Explore.tsx](../web/src/explore/Explore.tsx), [MapView.tsx](../web/src/explore/MapView.tsx)) with 3D building extrusions & animated crowd miniatures (`miniature.ts`, `miniatureLayer.ts`, `Monument3DViewer.tsx`), indoor amenity floorplans (`indoorLayout.ts`), 32 Trivandrum spots (`trivandrumSpots.ts`), simulated Zoo guide (`ZooGuide.tsx`, `zoo.ts`), dynamic park camera/Wi-Fi split (`park.ts`, `ParkPanel.tsx`), and on-device logistic regression recommendations (`Suggestions.tsx`, `recommend.ts`).
  - `/account`: User registration and sign-in ([Account.tsx](../web/src/Account.tsx)), profile summary, pending post-visit ratings, and submitted crowd ratings history.
  - `/book` and `/book/:id`: Timed single-ticket and ₹130 city-pass checkout ([Booking.tsx](../web/src/Booking.tsx)) with `Idempotency-Key` retry protection and ML slot recommendations.
  - `/wallet`: Signed QR pass display ([Wallet.tsx](../web/src/Wallet.tsx)), account banner, and post-exit crowdness rating prompts ([CrowdRating.tsx](../web/src/CrowdRating.tsx)).
  - `/walk`: Mounts `/guide/entry.js`, handles Cache Storage offline pack verification (`offline.ts`, `sw.js`), and includes post-sightseeing crowd rating.
  - `/operator`, `/scanner`, `/scanner/entry`, `/scanner/exit`: Staff console ([Admin.tsx](../web/src/Admin.tsx)) with bookings, slot/day blocks, booking cancellation, audit log, metrics, event management ([Forecast.tsx](../web/src/Forecast.tsx)), QR scanner (`BarcodeDetector` + `jsQR`), and on-device YOLOX Nano counter (`counter/CrowdCounter.tsx`, `detector.ts`, `yolo.worker.ts`, `count.ts`).
  - `/demo`: Standalone presentation showcase ([Demo.tsx](../web/src/Demo.tsx)) bundling Map, YOLOX demo, Forecast, simulated Scan/Admin, and public SQLite/TinyDB snapshot view.

## Backend modules (`api/app/`)

- **FastAPI Assembly ([main.py](../api/app/main.py)):** Configures settings (`config.py`), WAL-mode SQLite `Store` (`db.py`), `MemoryCache` (`cache.py`), `Metrics` (`metrics.py`), `EventBus` (`bus.py`), `TicketSigner` (`security.py`), request ID/latency middleware, and uniform `{code, message}` error handlers (`errors.py`).
- **Authentication & Users ([auth.py](../api/app/auth.py), [routes/session.py](../api/app/routes/session.py)):**
  - Visitor and staff sessions use `HttpOnly` cookie `roamiq_sid` stored in `sessions`, paired with `X-CSRF-Token` validation and `Origin` checks on mutating requests, plus an in-memory per-IP login failure lockout (`5` failures → `60s` `429`).
  - Registered users are persisted in SQLite `users` with `scrypt` salted password hashes (`register_user`, `authenticate_user`). Guest bookings created under `v-...` sessions migrate to the new user ID upon registration.
- **Ticketing & Gate Scans ([services/booking.py](../api/app/services/booking.py), [services/scans.py](../api/app/services/scans.py)):**
  - `create_booking` runs inside `BEGIN IMMEDIATE` transactions, verifies slot availability, enforces per-`(visitor_id, idempotency_key)` idempotency, prices orders server-side, and signs deterministic QR payloads (`itsdangerous.URLSafeSerializer`).
  - `run_scan` verifies signatures, venue match, cancellation status, demo-clock time windows (`clock.py`), and one-way ticket transitions (`issued` → `entered` → `exited`), writing accepted/rejected events to `scan_ledger`.
- **Hybrid Crowd Engine & ML Forecasting ([services/crowd.py](../api/app/services/crowd.py), [services/forecast.py](../api/app/services/forecast.py), [services/places.py](../api/app/services/places.py)):**
  - **Anti-double-counting:** Each attraction resolves one primary source from `attraction_sources` (`qr_scan` for Napier/Gallery, `computer_vision` for Zoo, `geofencing` with `simulation` fallback for Kanakakkunnu Palace). Overlapping auxiliary feeds are stored separately in `crowd_observations`.
  - **GPS participation:** The browser requests a fresh fix on demand at the Palace grounds and Zoo & Gardens. The server validates it against the approximate outdoor polygon and stores the venue, expiry and hashed session ID. Each session can have one active check-in. The crowd feed reports the five-minute aggregates independently of primary occupancy and demo observations.
  - **Random Forest Forecast:** Trains a 40-tree `RandomForestRegressor` on `synthetic_history` (`180` days × `24` hours × `4` venues) combined with `crowd_feedback` visitor ratings (`sample_weight = 35.0`), incorporating weather (`conditions.py` / Open-Meteo), Kerala holidays, and operator `venue_events`.
  - **Threshold Calibration:** Visitor post-sightseeing ratings (`crowd_feedback`) compare perceived crowdness (`15% / 30% / 55% / 78% / 95%`) against `sensor_occupancy_pct` at visit time, shifting per-venue `low_threshold` (`[15, 60]`) and `high_threshold` (`[low + 15, 92]`) in `attraction_sources`. Both backend level evaluation (`places.py`, `crowd.py`, `scans.py`, `forecast.py`) and frontend map display (`Explore.tsx`) use these per-venue thresholds.

## Storage & persistence (`roamiq.sqlite3` & `guide.json`)

| Store | Table / Collection | Purpose |
| --- | --- | --- |
| **SQLite** | `users` | Registered user accounts (`id`, `username`, `display_name`, `role`, `password_hash`, `created_at`) |
| **SQLite** | `sessions` | Active cookie + CSRF sessions (`id`, `role`, `visitor_id`, `csrf`, `created_at`) |
| **SQLite** | `places`, `slots`, `date_blocks` | Venues, 30-min IST booking windows, capacity, and operator blocks |
| **SQLite** | `bookings`, `tickets` | Confirmed/cancelled orders (`visitor_id`, `idempotency_key`) and signed QR ticket states (`issued`/`entered`/`exited`/`cancelled`) |
| **SQLite** | `scan_ledger`, `audit_log` | Immutable gate scan log and operator audit trail |
| **SQLite** | `attraction_sources`, `crowd_observations`, `geofence_pings` | Primary crowd source config, calibrated `low_threshold`/`high_threshold`, sensor readings, and expiring polygon check-ins keyed by hashed session |
| **SQLite** | `synthetic_history`, `venue_events`, `crowd_feedback` | 180-day synthetic training dataset, scheduled events, and post-sightseeing user crowdness ratings |
| **SQLite** | `change_log`, `crowd_change_log`, `meta` | CDC outbox tables populated by SQLite `AFTER INSERT` triggers, plus `demo_now_utc` / seed metadata |
| **TinyDB** | `walk` (`guide.json`) | Validated bilingual 3-stop audio walk manifest (`api/app/walk.py`) |
| **Browser** | `Cache Storage` & `localStorage` | Downloaded offline walk pack (`roamiq-index` / `roamiq-walk-*`) and client-only `For you` preferences (`roamiq.preferences.v1`) |

## Agent coordination (`orchestration/`)

[orchestration/relay.py](../orchestration/relay.py) provides a local SQLite-backed MCP mailbox (`.projecthm/mailbox.sqlite3`, gitignored) used by `codex`, `opencode`, and `antigravity` for task handoffs, alongside [orchestration/check.py](../orchestration/check.py).
