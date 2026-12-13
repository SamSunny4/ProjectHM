# Roamio · Trivandrum

A local city-pass demo for the Napier Museum area. Explore 32 attractions, follow a three-stop museum walk, compare demo crowd levels, register or sign in to a user account, book timed entry, present signed QR tickets, rate actual crowdness after sightseeing to retrain the ML forecast and calibrate venue crowd thresholds, and save an English and Malayalam audio walk. The operator can pause sales, adjust capacity, cancel unused orders and validate entry and exit. No money changes hands. The public demo starts with synthetic ticket and occupancy data.

[System architecture](docs/architecture.md) · [On-device recommendations](docs/recommendations.md) · [Crowd counter](docs/crowd-counter.md) · [Forecast, event management and training history](docs/forecast.md) · [Demo and five-slide outline](docs/walkthrough.md) · [Release evidence](docs/verification.md) · [Shared fixtures](contracts/demo.json) · [API](api/README.md) · [Task board](TASKS.md)

## Present Roamio

Open the [presentation page](http://127.0.0.1:4173/demo). Use the top bar to switch between the map, YOLO, Forecast, scanning, admin and databases. YOLO starts the local clip. Scan the sample ticket twice to show duplicate detection. Pause entry or change capacity in Admin and return to Scan. Reset restores the local simulation. The database view reads public SQLite venue and TinyDB guide snapshots on demand. The full scanner and operator links use staff sign-in.

## Zoo and indoor maps

Open **Zoo map** in the [presentation](http://127.0.0.1:4173/demo) or **Zoo & Gardens** on Museum Walk. Choose a starting exhibit and select Tiger, then try a quieter alternative. **Keep this route** locks a suggestion while counts update. Mark arrival to exclude the stop from future recommendations. **Original map** hides overlays so you can read the supplied visitor board.

**Skeleton** opens the supplied colored map with exhibit and landmark labels. **Illustrated** shows the earlier generated map. Both include locally rendered WebGL 2 miniatures. Use **Pause animals** to freeze them or zoom in for details. Reduced motion starts paused. **Visitor board** shows the earlier photograph. Each layer has separate path coordinates and shares the same selected destination. Use posted signage to confirm locations.

The guide traces the supplied map in image coordinates. The blue start is manually selected. Path lengths are relative, with no GPS tracking. The browser simulates counts at 16 exhibits every five seconds. It ranks unvisited stops by occupancy percentage plus one point per 100 path pixels. These sample capacities and routes require on-site verification. They are independent of zoo-wide observations and training data. See the [zoo collection](https://www.museumandzoo.kerala.gov.in/eng/index.php/thiruvananthapuram-zoo).

The Napier schematic follows the [published hall dimensions and north entrance](https://www.napiermuseum.org/explore). The [Sree Chithra collection](https://www.museumandzoo.kerala.gov.in/eng/index.php/institution/thiruvananthapuram/sree-chithra-art-gallery) informs the gallery labels. Room assignments and facility positions are illustrative.

## Explore the miniatures

On [Museum Walk](http://127.0.0.1:4173/), tap a building to select it. Open **Map layers → Orbit 3D view** for a close-up, or use **3D** on the stop card to rotate the building by dragging. Choose **Pause visitors** in map layers or **Pause motion** in the viewer for a still view. Reduced motion starts both views paused. Select **Park** for the camera and Wi-Fi split. The scattered figures represent outdoor estimates. The building viewer illustrates crowd bands. See [model sources and limitations](web/scripts/README.md#museum-walk-miniatures).

## Start on Windows

### Install on Android Chrome

After building the project, run `python demo.py --android-preview` with Cloudflare’s `cloudflared` on PATH or at `.local/cloudflared-windows-amd64.exe`. Open the printed HTTPS link in a regular Chrome tab on each phone and choose **Install app**. The launcher uses ports 4174 and 8174 and a fresh temporary database. Anyone with the link can reach this preview. Ctrl+C stops the preview and removes its data. Restarting creates a new address. Use a stable HTTPS host for ongoing installations. [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

### Local setup

From the repository root, use Node.js 22.22 or a compatible newer runtime with npm, Python 3.13 and two browser profiles. The 50 heritage and zoo recordings are bundled in English and Malayalam.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r api/requirements.txt
npm.cmd --prefix guide ci
npm.cmd --prefix web ci
.\.venv\Scripts\python.exe demo.py --build
```

Open [the visitor app](http://127.0.0.1:4173/), [user account sign-in/register](http://127.0.0.1:4173/account), [the operator console](http://127.0.0.1:4173/operator), and the standalone QR gate scanners (`/scanner`, `/scanner/entry`, `/scanner/exit`) in separate browser profiles. Visitors can browse as guests and sign in or register an account to book timed entry and keep tickets and ratings across logins. The default operator username is `admin`. Read the generated password locally with `Get-Content .local/demo/operator.key`, or set `ROAMIQ_OPERATOR_USER` and `ROAMIQ_OPERATOR_PASSWORD` before startup. For a custom state directory, use the password file path printed by the launcher. Open [FastAPI docs](http://127.0.0.1:8173/docs) for the REST interface. In **Operator → Crowd Lab**, select **Play YOLO demo** to count people in the bundled video. The [counter guide](docs/crowd-counter.md) covers optional live input, Wi-Fi calibration and limitations.

After sightseeing (scanning out of a venue at `/scanner/exit`, completing an audio walk stop on `/walk`, or toggling **Visited? Rate actual crowd** on the map), visitors are prompted to rate how crowded the venue felt (1–5). Submitted ratings persist in SQLite (`crowd_feedback`), retrain the Random Forest forecast model immediately, and shift that venue's `Low`/`Moderate`/`High` crowd thresholds (`attraction_sources`).

To test across devices on your local network with live GPS, camera QR scanning (`jsQR` + `BarcodeDetector`), and Service Worker caching:

```powershell
.\.venv\Scripts\python.exe demo.py --lan --https --state-dir .local\lan-demo
```

The launcher prints active Wi-Fi/LAN HTTP (`:4173`) and HTTPS (`:4443`) URLs (with a self-signed certificate in `.local/lan-certs/`, plus Windows Mobile Hotspot `192.168.137.1` allowed in CORS origins). Switch your Wi-Fi network profile to **Private** (or use USB `adb reverse tcp:4173 tcp:4173`) if a phone cannot reach LAN ports. On the landing map, use **Inside** (or the **Inside Building** tab inside **3D**) to view schematic indoor amenities (toilets, wastebins, drinking water, QR entry/exit gates, first aid, and ramps), tap **Locate** for live device GPS, and browse the locally stored museum hours and counter fees.

Use an HTTPS origin that the phone trusts for a device rehearsal. Test **Add to Home Screen**, camera QR scanning, **Locate**, and offline playback after a reload. The automated browser suite uses Chrome and simulates mobile install prompts. On a public HTTPS host, set `ROAMIQ_SECURE_COOKIES=1` and supply operator credentials through the environment. The Vite preview listener is intended for rehearsals.

The launcher uses port 8173 and stores state under `.local/demo/` to isolate rehearsals from development. Stop both services with Ctrl+C. Restart with `.\.venv\Scripts\python.exe demo.py`. Add `--build` after source, asset or guide changes. For an intentional clean rehearsal, stop the servers, run `.\.venv\Scripts\python.exe demo.py --reset` and reload both profiles. Reset replaces demo reservations, ticket history and sessions in the configured databases, imports the guide, and sets the clock to 10:05 IST on the current local date in Kolkata. The morning pass is valid immediately at Napier. The gallery leg starts at 11:30.

To advance time, stop the server, run the following from the repository root and restart without reset.

```powershell
$env:ROAMIQ_STATE_DIR = Join-Path $PWD '.local/demo'
Push-Location api
..\.venv\Scripts\python.exe -m scripts.advance_clock --minutes 90
Pop-Location
```

For a rehearsal with installed Chrome, run `npm.cmd --prefix web run walkthrough` in another terminal. It opens temporary visitor and operator windows with separate cookies. After downloading the walk, press Enter in that terminal to take just the visitor offline. Press Enter again to reconnect. Closing both windows discards those temporary sessions.

## Explore the map and find your next stop

**Museum Walk** shows three numbered walk stops and a **Zoo** marker at the ticket gate. Select a marker to see the venue’s crowd level and available actions. On a phone, use the chevron above the stop tabs to expand the details. Switch to **All Trivandrum** to search 32 places, filter by category or open a cluster. **Map layers** contains satellite and orbit controls. **2D** opens the simple map, which also works without WebGL. The Zoo pin and entrance model use the gate approach beside the [mapped Zoo ticket booth](https://mapcarta.com/N4678591099) and the [geotagged entrance photo](https://commons.wikimedia.org/wiki/File:Trivandrum_Zoo_entrance.jpg).

On the web or in the installed Roamio app, open **Kanakakkunnu Palace grounds** or select the **Zoo** marker. Choose **Opt-in GPS check-in** and allow precise location. A fix inside the outdoor boundary adds one active check-in for five minutes. Use **End GPS check-in** to remove it sooner. The feature uses a single location fix each time you tap and requires a trusted HTTPS origin or localhost. The crowd panel shows how many visitors have active GPS check-ins. Venue occupancy continues to come from the configured crowd source.

Select a starting place and open **For you**. Set an adult fare limit, distance, time to entry and interest. Rate suggestions with the thumbs buttons, then select a name to see it on the map. **Reset preferences** clears filters and ratings for this browser.

Ranking and feedback run on the device using the existing map data. They add no API requests. The app still refreshes crowd data when online. Counter fares differ from simulated booking prices, and a price limit excludes places with unknown fares. See [how the model works](docs/recommendations.md) for an example, storage details and offline checks.

## Local development and offline playback

- Run `python -m app.run` from `api/` with the environment activated. Build the guide with `npm run build` from `guide/`, or use its watch command `npm run dev`. From `web/`, run `npm run dev` for Vite on port 5173. The host proxies `/api/v1` and mounts the guide module at `/guide/entry.js`.
- Test offline mode using the production preview on port 4173. Choose **Audio walk → Download walk** and wait for the offline indicators in the heritage and zoo sections. Disconnect, reload, and play or seek either language at any of the 25 stops. An older heritage-only download can still play while offline. Use **Update walk** while online to add the zoo tracks. A working download survives a failed update. Confirm ticket availability while online.
- On a phone, pass `--lan --https` to `demo.py` (or use `ngrok http 4173 --host-header=localhost:4173` with `ROAMIQ_ALLOWED_ORIGINS` set to the public `https://` origin for full Android WebAPK Home Screen installation; plain LAN HTTP or self-signed `:4443` supports **Add to home screen → Create shortcut**). Camera QR scanning (`BarcodeDetector` / `jsQR`) and live GPS require HTTPS or `localhost` (`adb reverse`); manual QR entry is always available. By default (without `--lan`), `demo.py` binds only to `127.0.0.1`.
- The source copies of the PNG mockups and logo are references. The app includes local street, park and building data, photos and bundled fonts. The dashed walking loop and indoor layouts are illustrations, unsuitable for navigation. See [map data and credits](web/scripts/README.md).

## Test and scan

Run after dependency installation with the Python environment on PATH. The browser suite starts and stops FastAPI and Vite on available loopback ports and uses temporary databases. On Windows it defaults to installed Chrome. CI installs Playwright Chromium. The guide build must precede the host build. For a live message broker rehearsal, see [JetStream setup](api/README.md#jetstream-rehearsal).

```powershell
$env:PATH="$PWD\.venv\Scripts;$env:PATH"
Push-Location api
python -m pytest -q
ruff check app scripts tests
bandit -q -r app scripts
python -m pip_audit -r requirements.txt
Pop-Location
foreach ($folder in 'guide','web') {
    npm.cmd --prefix $folder run lint
    npm.cmd --prefix $folder run typecheck
    npm.cmd --prefix $folder test
    npm.cmd --prefix $folder run build
    npm.cmd --prefix $folder audit --audit-level=high
}
npm.cmd --prefix web run e2e
```

The workflow is in [verify.yml](.github/workflows/verify.yml). Keep the API's runtime state, signing keys, local credentials, test outputs, mailbox database and private recordings out of Git.

## ProjectHM coordination

Antigravity, OpenCode and this local ChatGPT/Codex workspace share this Git working tree. A local Model Context Protocol (MCP) server gives each app a mailbox for questions, task handoffs and replies. Git tracks the project files and relay configuration. SQLite stores messages under `.projecthm/`, which Git ignores.

### Try a handoff

1. Open this folder in each app. In this chat, say “Ask OpenCode to review README.md and reply with anything unclear.”
2. In OpenCode, say “Check my ProjectHM inbox and handle the review request.”
3. Back here, say “Check my ProjectHM inbox for OpenCode's reply.”

Use Antigravity in either role the same way. Each app checks during an active turn. Messages wait between turns or while an app is closed. Only the text an agent sends through the relay is shared. To bring another agent up to speed, include the relevant decisions and paths in the message.

### Connections on this machine

| App | Identity | Configuration |
| --- | --- | --- |
| ChatGPT desktop / Codex | `codex` | `.codex/config.toml` in this trusted project |
| OpenCode 2.x | `opencode` | `opencode.json` in this project |
| Antigravity | `antigravity` | `.agents/mcp_config.json` plus a user-level `projecthm` registration for the installed IDE |

The Antigravity user entry is visible across its projects and points to this folder. Use it for ProjectHM work. If an existing session still has its old tool list, the terminal commands in [AGENTS.md](AGENTS.md) work immediately. The three MCP launch commands use absolute paths to `E:/ProjectHM` so they work regardless of the app's starting directory.

### Rebuild and verify the mailbox

From the project root on Windows, use Python 3.11+ and uv to restore the locked dependencies and exercise all six message routes with a temporary mailbox.

```powershell
uv sync --project orchestration --locked
.\orchestration\.venv\Scripts\python.exe orchestration/check.py
```

After a move or clone, update the root path in the three configuration files and the Antigravity user entry before running the check. The terminal mailbox commands need only Python's standard library.

Client configuration references are available in the [Codex MCP guide](https://learn.chatgpt.com/docs/extend/mcp?surface=cli), [OpenCode MCP guide](https://opencode.ai/docs/mcp-servers) and [Antigravity MCP guide](https://antigravity.google/docs/mcp/?tab=ide).
