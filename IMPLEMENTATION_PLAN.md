# RoamIQ · Trivandrum in 24 hours

**Build target** — One visitor can find a quieter stop, reserve a timed city pass, enter with a QR code and hear a three-stop walk offline. An operator can inspect bookings, pause sales and cancel an unused reservation. All ticketing and visitor numbers are simulations.

[Parallel work and deadlines](TASKS.md) · [Project brief](PROJECT.md) · [Scoring and submission rules](REQUIREMENTS.md)

**Agent plans** · [Antigravity](plans/ANTIGRAVITY.md) · [OpenCode](plans/OPENCODE.md) · [Codex](plans/CODEX.md)

## 1. What to change

The original proposal is a useful roadmap. Ten top-priority features, six front ends, three database services, a streaming pipeline and an AI planner leave too little time to prove the three journeys in the brief. The original admin endpoints cover reports and metrics but omit booking controls.

At review on 12 December 2026 the repository contains the ProjectHM mailbox, the brief, requirements, three reference screens and a logo. The app, tests, 3D model, audio and seed data still need to be built. All six mailbox routes passed the local check. Git has no configured remote. The plan, briefs and design assets are currently untracked.

| Decision | Delivery within the timebox |
|---|---|
| Keep the three core workflows | One map, one two-venue pass, individual timed tickets, QR validation, a quieter alternative and one downloadable audio walk |
| Add operator controls | A protected screen for bookings, inventory, pausing sales, cancellations, gate checks and audit history |
| Make the map distinctive | One stylized 3D Napier Museum, two simpler landmarks, crowd silhouettes and a cyan route |
| Make language support testable | English and Malayalam at three stops. Six base recordings and one optional ElevenLabs Malayalam demo at Napier |
| Simplify the stack | One web host, one small independent guide, one REST backend, embedded databases and at most one broker |
| Defer | Live payments, AI chat, itinerary optimization, automatic rebooking, forecasting models, amenities reporting, GPS directions, photorealistic city models and separate staff apps |

**Time rule** — Start the clock when the build starts. Aim for a working loop by hour 10, freeze features at hour 17 and reserve the last four hours for the deck, narrated recording and submission. The brief prints 13 November at 5 PM and prohibits later changes. It supplies no updated event date. Verify the actual cutoff before treating this work as an eligible submission. The 24-hour estimate is a development budget.

## 2. One walk, three real places

Center the walk on the **Napier Museum area in Thiruvananthapuram (Trivandrum)**. All coordinates below are approximate **[longitude, latitude]** map anchors. They do not identify an entrance or a verified pedestrian path.

| Stable ID and stop | Approximate point | Tour content and product role | Synthetic start |
|---|---|---|---|
| `napier` · [Napier Museum](https://www.napiermuseum.org/history) | [76.95515, 8.50893](https://mapcarta.com/W28188229) | Chisholm's design and the building opened in 1880. Featured 3D landmark, timed entry and pass stop 1 | 74/100 · Moderate · ₹100 |
| `gallery` · [Sree Chithra Art Gallery](https://museumandzoo.kerala.gov.in/eng/index.php/institution/thiruvananthapuram/sree-chithra-art-gallery) | [76.95513, 8.51105](https://mapcarta.com/N4678591093) | Raja Ravi Varma's paintings. Quieter alternative, timed entry and pass stop 2 | 18/100 · Low · ₹60 |
| `palace` · [Kanakakkunnu Palace grounds](https://www.keralatourism.org/kerala-article/2022/kanakakunnu-palace/1151) | [76.95810, 8.51068](https://mapcarta.com/W136626524) | Cultural events on the grounds. Walk and audio only, with no claim of interior access | 81/100 · High · No booking |

Show **Demo data · No real tickets** on the map, checkout, wallet and operator views. Use the sources above for place names and history. Mark the model and path as illustrations. Generate prices, hours, queues, attendance, capacity, reservations, confirmations and operator accounts locally. No real visitor records, scraping, ticket provider or payment credentials.

### Reproducible seed

- A local reset fixes the demo clock to **10:05 IST on day 1**. Display the demo clock in both views. Start day 1 on the reset date in Asia/Kolkata. Provide a local test command to advance the clock. Store timestamps in UTC.
- Two bookable venues × two dates × four 30-minute entry windows = **16 slots**. Start at 10:00, 11:30, 13:00 and 14:30 IST. Permit entry and booking until the window ends, including the active 10:00 slot. Future tickets cannot enter early.
- One person per order. Each slot starts with 12 seats before reservations. On day 2, seed 12 confirmed seats for Napier at 13:00 and 11 for the gallery at 14:30. Leave day 1 open for the demo. Derive remaining seats from valid allocations.
- A **₹130 Museum Pass** reserves Napier at 10:00 plus the gallery at 11:30 on the same day. Offer a second fixed pair at 13:00 and 14:30. A single ticket reserves one window. Use integer paise in the API. Issue a separate QR for each stop.
- Keep venue occupancy separate from timed inventory. Use seeded baseline + accepted entries − accepted exits. Low is below 40%, Moderate is 40% to below 75%, High starts at 75%. The first accepted Napier entry moves **74 → 75**. Target a visible map change within four seconds on the local network. A replay leaves it at 75. An exit restores 74.
- For a single ticket, suggest the lowest seeded wait among open, unexpired slots with space. Break ties by earliest time. For a pass, compare the sum for eligible pairs. A quieter nearby suggestion must have lower occupancy and a bookable slot. Show the reason and let the visitor choose. Call this a rule-based suggestion.

## 3. Visitor experience

Use the supplied [map](Neon%20Crowd-Aware%20City%20Museum%20Map.png), [booking](Napier%20Museum%20Booking%20Screen.png), [audio](Napier%20Museum%20AI%20Audio%20Tour.png) and [logo](tourism-logo.svg) as design references. Keep the dark navy background, cyan route, violet primary action and readable labels. Use a bottom sheet on phones and a side panel on desktop. Reuse the same data and components across sizes.

### Map and 3D monument

**Yes, the tilted map and a real 3D landmark are feasible.** The reference is a stylized city illustration. It supplies no building mesh. Build one recognizable, simplified museum and spend the remaining time on the visitor interaction.

1. Use **MapLibre GL JS** with a local style, dark background and local GeoJSON for the three points, a few illustrative blocks, green spaces and the walk. Fit the three points with padding for the sheet. Start around 50° pitch and −15° bearing. Keep zoom and rotation controls, plus a reset view.
2. At Napier's point, draw a broad central hall, two wings and stacked, progressively smaller roof polygons. Set each polygon's `base`, `height` in metres and `color`. Render warm terracotta roofs over cream walls with [MapLibre building extrusions](https://maplibre.org/maplibre-gl-js/docs/examples/display-buildings-in-3d/). These solid shapes turn with the camera. They approximate the museum's silhouette.
3. Trace a schematic **Napier → Gallery → Palace → Napier** loop with a wide translucent cyan line under a thin dashed line. Label it “Illustrative walk”. Use clickable name pins above the layer. Keep the diagram and stop list usable offline. Credit [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) for OSM-derived positions. Avoid prefetching [public map tiles](https://operations.osmfoundation.org/policies/tiles/).
4. Draw 3, 7 or 12 small human silhouettes around each pin in stable preset positions for Low, Moderate and High. Add level text and counts. Collapse to a badge when zoomed out. Show “Last known” on stale data. The silhouettes convey density, never individual locations.
5. Tap a place to see its name, occupancy, simulated wait, quieter option, **Book** where available and **Listen**. Opening a recommendation keeps the date. On the booking screen, show exactly three people per slot, with one green, two amber or three red figures filled and the remainder gray. Label these as estimates for that time.
6. With WebGL unavailable, render an SVG route and the same accessible stop list and actions. If a licensed lightweight `.glb` is already available after the main flow passes, allow up to 60 minutes for a [Three.js custom layer](https://maplibre.org/maplibre-gl-js/docs/examples/add-3d-tiles-3d-objects-and-models-using-threejs/) anchored at the same point. Keep the extrusions when the model fails. Avoid a second 3D engine dependency for the baseline.

```ts
// After adding the local GeoJSON source "napier-parts" on map load
map.addLayer({
  id: "napier-museum", type: "fill-extrusion", source: "napier-parts",
  paint: {
    "fill-extrusion-base": ["get", "base"],
    "fill-extrusion-height": ["get", "height"],
    "fill-extrusion-color": ["get", "color"]
  }
})
```

### English and Malayalam audio

**Three stops, two languages, six required MP3s.** Feature a seventh file for the Napier Museum Malayalam demo if available. Generate all narration before packaging the walk. No app, API server or offline player calls a speech service.

| Selection | First choice | If unavailable |
|---|---|---|
| English · `en-IN` · every stop | Saved English MP3, preferably Google Chirp 3 HD `en-IN-Chirp3-HD-Charon` | Render locally with Piper |
| മലയാളം · `ml-IN` · Napier | One saved ElevenLabs Free **Eleven v3** reading with an original narrator | Play Napier’s local Malayalam TTS from the same script |
| മലയാളം · `ml-IN` · Gallery, Palace and Napier backup | Saved Malayalam MP3, preferably `ml-IN-Chirp3-HD-Charon` | Render locally with Piper |

Use [Google’s voice catalog](https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types) only with an existing project and available quota. Google’s API [requires billing setup](https://docs.cloud.google.com/text-to-speech/docs/get-started). The [Antigravity plan](plans/ANTIGRAVITY.md) includes a local TTS option. Do not enable billing, purchase credits or depend on a cloud account for playback.

[ElevenLabs Free](https://elevenlabs.io/text-to-speech) supports speech synthesis and excludes voice cloning. Use the free clip only for eligible noncommercial use, credit **ElevenLabs · elevenlabs.io** in the player and recording, and label it AI narration. No Mammootty clone or implied endorsement is part of this demo. If the clip cannot be included, omit it from the build and use the six base tracks.

#### Walk contract

Antigravity owns `guide/content/walk.json`. OpenCode imports it and returns the same public structure from `GET /api/v1/walk`. Codex downloads the full manifest and assets. The complete manifest has a string `version`, `routeUrl` set to `/map/walk.geojson`, and `stops` in the order `napier`, `gallery`, `palace`. Each stop has `id`, `name`, `sourceUrl`, `imageUrl` and `tracks`. The Napier `tracks` example uses shortened transcripts.

```json
{
  "en-IN": {
    "transcript": "Look up at the roof of Napier Museum.",
    "baseUrl": "/guide/audio/napier/en-IN.mp3"
  },
  "ml-IN": {
    "transcript": "നേപ്പിയർ മ്യൂസിയത്തിന്റെ മേൽക്കൂരയിലേക്ക് ഒന്നു നോക്കൂ.",
    "baseUrl": "/guide/audio/napier/ml-IN.mp3",
    "demoUrl": "/guide/audio/napier/ml-IN.elevenlabs.mp3"
  }
}
```

- Use the [six scripts](TASKS.md#recording-scripts) in full. Files live under `guide/public/audio/{stopId}/`. Only Napier’s Malayalam track may have `demoUrl`. Omit that key if the optional file is unavailable. Bump `version` whenever scripts or files change.
- Offer only **English** and **മലയാളം**. Remember language and stop. Stop the old audio on a switch. Include matching transcript, play/pause, seek, next stop and local artwork. If the featured file fails to load or decode, try its base once. If the base fails, show that language’s transcript and Retry.
- **Download walk** saves the shell, guide bundle, route, illustrations, fonts, manifest and six complete base tracks. Try the optional clip separately. Mark offline readiness only after validating required files. Play and seek using local Blob URLs or [range-aware media caching](https://developer.chrome.com/docs/workbox/serving-cached-audio-and-video). Check both the six-file and seven-file builds offline.
- The wallet may store the current visitor’s confirmed tickets and last sync time privately. Clear them on logout. Refresh status on reconnect. Booking, operator actions and gate validation require a connection. Exclude authenticated responses from shared caches.

## 4. Operator panel and booking rules

Use one protected `/admin` route with **Bookings**, **Slots** and **Gate** tabs. A visitor only sees their own wallet. For the demo one authenticated operator handles both administration and the gate. Use a separate browser profile for the operator.

| Operator action | Required behavior |
|---|---|
| Find a booking | Search by reference. Filter by venue, IST date, slot and status. Open the price, pass legs, QR status and action history. Hide raw QR secrets. |
| Pause or resume sales | Block one slot or a whole date at a venue. Show the number of affected existing bookings before confirmation. Require a reason. Preserve existing tickets, scans and seat allocations. |
| Reopen a date | Remove only the date block. A separately blocked slot stays blocked. Reopening never overrides sold-out or expired status. |
| Edit capacity | Reject negative values and values below seats already allocated, including used tickets. Display sold and remaining. |
| Cancel a booking | Require a reason and explicit confirmation. Cancel the whole order only if every ticket is unused. Void its QRs and release seats atomically, exactly once. Retain history. A blocked slot stays blocked. |
| Validate entry or exit | Select venue, direction and scan QR or paste its code. Show accepted or the rejection reason. Reject wrong venue, tampering, early/expired entry, cancellation, repeat entry, exit before entry and repeat exit. An admitted visitor can exit after the window. |
| Monitor | Show occupancy, bookings, paused slots, accepted/rejected scans, recent scan latency, feed freshness and a warning when updates stall. Record operator, action, target, reason, time and before/after values for changes. |

**Blocking means stopping new sales.** It never revokes a paid or confirmed pass. Closing a physical venue and mass refunds are outside this demo. Display the block reason to operators and a generic unavailable state to visitors.

### Invariants shared by all screens

- On confirmation, the server prices the product, checks both block levels, time, inventory and valid pass pairing in a single SQLite write transaction. Roll back the entire pass if either slot fails. Use a unique visitor + idempotency key and request fingerprint. An identical retry returns the same booking. A different request with the same key fails.
- Serialize block, capacity, cancellation, scan and booking writes. A page opened before a block must get a conflict on submit and refresh availability. Signed QR codes carry opaque ticket IDs. Check signatures and state online. Valid transitions are **issued → entered → exited** or **issued → cancelled**. An exit never makes a ticket reusable.
- Use server-issued sessions, a server-side operator check on every protected request, same-origin requests with CSRF protection, parameterized SQL, sign-in throttling and secrets outside Git. Keep QR tokens and private data out of logs. Test direct unauthorized calls following [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## 5. Smallest architecture worth demonstrating

A React + TypeScript + Vite progressive web app (PWA) serves visitors and operators. A single FastAPI backend for frontend (BFF) owns every write. Run one API worker and serve the host, guide and API from one origin. Test on localhost and use [trusted HTTPS on the phone](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts) for service workers and camera access. Python, Node, uv and FFmpeg are available locally. Docker and WSL were unavailable during review, so the core build has no container prerequisite.

```mermaid
flowchart LR
    Web[Explore / Book / Wallet / Admin] -->|REST| API[FastAPI BFF]
    Web -->|Load separate bundle| Guide[Audio walk]
    Guide -->|Manifest| API
    API --> SQL[(SQLite)]
    API --> Docs[(TinyDB guide documents)]
    API --> Cache[Short-lived memory cache]
    SQL -->|Trigger| Changes[Change log]
    Changes -->|Publisher| Broker[NATS JetStream]
    Broker -->|Refresh signal| API
    API -->|Server-sent events| Web
```

**Build the direct path first.** Read occupancy and availability from the API every three seconds until push updates work. Seed SQLite with venues, slots, date blocks, bookings, tickets, scan ledger and audit log. Seed [TinyDB](https://tinydb.readthedocs.io/en/latest/usage.html) once with the three guide documents and route. Keep that document store read-only during the demo. Cache repeated guide and place metadata reads for 60 seconds. Show a cache hit. Always recheck ticket and slot state in SQLite.

**Timebox push to 90 minutes once the core works.** Use an [SQLite trigger](https://www.sqlite.org/lang_createtrigger.html) to capture accepted ledger inserts in a change log in the same transaction. Publish committed rows to a local [NATS server with JetStream](https://docs.nats.io/concepts/getting-started/) and mark sent after acknowledgement. A consumer sends a refresh signal via server-sent events (SSE). Clients fetch the latest snapshot. Never add counts again on message delivery. Keep periodic refresh for bookings and as a fallback when events stop. This is trigger-based change data capture (CDC) on one local broker. Demonstrate recovery by pausing the broker and replaying a change.

### Contract to freeze in hour 1

All paths below are under `/api/v1`. Use the same field names in fixtures and API tests. Keep IDs opaque strings, money in paise, dates `YYYY-MM-DD` in IST and timestamps ISO 8601. Use `{code, message}` errors and 401/403 for access, 409 for state conflicts and 422 for invalid input.

| Method and path | Contract |
|---|---|
| `POST /session`, `DELETE /session` | Start a demo visitor session or verify operator credentials. Sign out and clear local tickets. |
| `GET /places` | `{asOf, demoNow, places[]}` with `id, name, lng, lat, occupancy, capacity, level, waitMin, bookable` per place. Use wall time for freshness and latency, simulated time for ticket windows. |
| `GET /slots?date=...` | Both venues' slots with `id, placeId, startsAt, endsAt, capacity, allocated, remaining, slotBlocked, dayBlocked, status, waitMin, level, pricePaise` and eligible pass pairs |
| `POST /bookings` | `Idempotency-Key` header and `{product: "single" or "pass", slotIds: [...]}` → `{ref, totalPaise, tickets[]}` |
| `GET /me/bookings` | Own references and ticket legs with slot, status and QR for valid tickets |
| `GET /walk` | [Walk contract](#walk-contract) with ordered stops and two local audio tracks per stop |
| `GET /admin/bookings`, `GET /admin/bookings/{ref}` | Filtered rows and full details including audit history |
| `PATCH /admin/slots/{id}` | `{blocked?, capacity?, reason}` changes only the specified fields |
| `PUT /admin/places/{id}/days/{date}` | `{blocked, reason}` sets the venue's day block independently of slot overrides |
| `POST /admin/bookings/{ref}/cancel` | `{reason}` → cancelled order or conflict |
| `POST /admin/scans` | `{token, placeId, direction}` → result, reason and latest occupancy |
| `GET /admin/metrics`, `GET /events` | Protected operational metrics and separate public SSE refresh signals without personal data |

## 6. What to show the judges

The [ten scoring areas](REQUIREMENTS.md) have equal weight. Treat these as evidence targets. Claim only the parts demonstrated.

| Area | Evidence to capture and limits |
|---|---|
| 1 · Cross-platform | Same PWA on desktop and a phone. Record which browsers and devices passed. Native iOS/Android packages are outside the timebox. Confirm whether mobile web qualifies. |
| 2 · Micro frontends and BFF | Build the guide separately as a small JS module exposing `mount` and cleanup. Load it at runtime from the host. Demonstrate an independent rebuild. A bundled React page alone leaves MFE coverage incomplete. |
| 3 · API | Show FastAPI's OpenAPI page, a reservation and a blocked request. |
| 4 · Caching | Show a miss, hit and expiry for repeat metadata reads. |
| 5 · Persistence | Query a real SQLite reservation and the matching stop's TinyDB document through the BFF. |
| 6 · Streaming and CDC | Show a committed scan, trigger row, JetStream delivery and browser refresh. Polling alone earns no claim of broker integration. A local instance does not demonstrate a distributed deployment. |
| 7 · Automated review and security | Run lint, type checks, tests, Bandit, pip-audit and npm audit in CI. Include the run results and any unresolved findings. |
| 8 · Monitoring | Show structured request logs, scan latency, rejection counts and an automatic dashboard warning after three rejected scans in one minute. |
| 9 · Scaling slide | CDN → load balancer → stateless BFF replicas → managed SQL writer and cache. Scale on latency and queue depth. Apply backpressure at peak load. Route writes to one region, replicate to standby, fence the old writer before failover. Distinguish targets from measurements. |
| 10 · Legacy slide | Accepted entries → deduplicate scan IDs → group by venue and IST day → adapter → on-prem Java/SOAP → compare returned totals. Use a unique daily key, bounded retries and manual review for mismatches. Preserve the ledger. |

### Finish line

Show the architecture slides first, then demonstrate a pass purchase, an admin block against an already-open checkout, a valid existing QR, a rejected replay, a quieter suggestion and an offline language switch. Rehearse the [full acceptance sequence](TASKS.md#release-checks) twice from reset. Reserve time for the participant's own voice recording and the accessible repository, deck and video links.
