# RoamIQ · Local verification

**12 December 2026, Windows, Chrome, Node 22.22.0, Python 3.13.1.** These are local results. GitHub Actions is configured in [verify.yml](../.github/workflows/verify.yml). No remote run, publication, device certification or competition submission is claimed.

## Two rehearsals from a clean source export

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
