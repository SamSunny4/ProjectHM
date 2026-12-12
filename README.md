# RoamIQ · Trivandrum

A local city-pass demo for the Napier Museum area. Explore three stops, compare synthetic crowd levels, book timed entry, present signed QR tickets and save an English and Malayalam audio walk. The operator can pause sales, adjust capacity, cancel unused orders and validate entry and exit. No money changes hands. All ticket and occupancy data is synthetic.

[Demo and five-slide outline](docs/walkthrough.md) · [Release evidence](docs/verification.md) · [Shared fixtures](contracts/demo.json) · [API](api/README.md) · [Task board](TASKS.md)

## Start on Windows

Use Node.js 22.22 or a compatible newer runtime with npm, Python 3.13 and two separate browser profiles. The six audio tracks are already generated. Playback uses local files and requires no speech provider.

```powershell
Set-Location E:\ProjectHM
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r api/requirements.txt
npm.cmd --prefix guide ci
npm.cmd --prefix web ci
.\.venv\Scripts\python.exe demo.py --build
```

Open [the visitor app](http://127.0.0.1:4173/), [the operator console](http://127.0.0.1:4173/operator), and the standalone QR gate scanners (`/scanner`, `/scanner/entry`, `/scanner/exit`) in separate browser profiles. Visitor navigation contains no links or tabs to operator or scanner tools. The local demo login is `admin` with `admin`. Set `ROAMIQ_OPERATOR_USER` / `ROAMIQ_OPERATOR_PASSWORD` before startup to override it. Open [FastAPI docs](http://127.0.0.1:8173/docs) for the REST interface. In **Operator → Crowd Lab**, run sample garden video / webcam CV people counting (`zoo`), inspect Random Forest slot forecasts, and test open-space GPS geofencing (`palace`) alongside primary-source anti-double-counting diagnostics.

To test across devices on your local network with live GPS, camera QR scanning (`jsQR` + `BarcodeDetector`), and Service Worker caching:

```powershell
.\.venv\Scripts\python.exe demo.py --lan --https --state-dir .local\lan-demo
```

The launcher prints active Wi-Fi/LAN HTTP (`:4173`) and HTTPS (`:4443`) URLs (with a self-signed certificate in `.local/lan-certs/`, plus Windows Mobile Hotspot `192.168.137.1` allowed in CORS origins). Switch your Wi-Fi network profile to **Private** (or use USB `adb reverse tcp:4173 tcp:4173`) if a phone cannot reach LAN ports. On the landing map, use **Inside** (or the **Inside Building** tab inside **3D**) to view schematic indoor amenities (toilets, wastebins, drinking water, QR entry/exit gates, first aid, and ramps), tap **Locate** for live device GPS, and browse official Thiruvananthapuram museum timings and counter fees.

The launcher uses port 8173 and stores state under `.local/demo/` to isolate rehearsals from development. Stop both services with Ctrl+C. Restart with `.\.venv\Scripts\python.exe demo.py`. Add `--build` after source, asset or guide changes. For an intentional clean rehearsal, stop the servers, run `.\.venv\Scripts\python.exe demo.py --reset` and reload both profiles. Reset replaces demo reservations, ticket history and sessions in the configured databases, imports the guide, and sets the clock to 10:05 IST on the current local date in Kolkata. The morning pass is valid immediately at Napier. The gallery leg starts at 11:30.

To advance time, stop the server, run the following from the repository root and restart without reset.

```powershell
$env:ROAMIQ_STATE_DIR = Join-Path $PWD '.local/demo'
Push-Location api
..\.venv\Scripts\python.exe -m scripts.advance_clock --minutes 90
Pop-Location
```

For a rehearsal with installed Chrome, run `npm.cmd --prefix web run walkthrough` in another terminal. It opens temporary visitor and operator windows with separate cookies. After downloading the walk, press Enter in that terminal to take just the visitor offline. Press Enter again to reconnect. Closing both windows discards those temporary sessions.

## Local development and offline playback

- Run `python -m app.run` from `api/` with the environment activated. Build the guide with `npm run build` from `guide/`, or use its watch command `npm run dev`. From `web/`, run `npm run dev` for Vite on port 5173. The host proxies `/api/v1` and mounts the guide module at `/guide/entry.js`.
- Test offline mode using the production preview on port 4173. Choose **Audio walk → Download walk** and wait for **Available offline**. Disconnect, reload and play or seek either language at any stop. A working download survives a failed update. Refresh the walk after rebuilding. Confirm availability online before using any ticket. Wallet responses and operator requests never enter the service worker cache.
- On a phone, pass `--lan --https` to `demo.py` (or use `ngrok http 4173 --host-header=localhost:4173` with `ROAMIQ_ALLOWED_ORIGINS` set to the public `https://` origin for full Android WebAPK Home Screen installation; plain LAN HTTP or self-signed `:4443` supports **Add to home screen → Create shortcut**). Camera QR scanning (`BarcodeDetector` / `jsQR`) and live GPS require HTTPS or `localhost` (`adb reverse`); manual QR entry is always available. By default (without `--lan`), `demo.py` binds only to `127.0.0.1`.
- The source copies of the PNG mockups and logo are references. The app uses local vector art, locally bundled fonts and a schematic route with approximate points. This route is an illustration, unsuitable for navigation.

## Test and scan

Run after dependency installation with the Python environment on PATH. Tests use temporary databases. On Windows the browser suite defaults to installed Chrome. CI installs Playwright Chromium. The guide build must precede the host build.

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
