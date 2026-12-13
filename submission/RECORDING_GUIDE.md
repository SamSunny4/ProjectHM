# Roamio · Recording & Final Submission Guide

This checklist prepares your final submission package per [REQUIREMENTS.md](../REQUIREMENTS.md).

## 1. Pre-Recording Reset & Launch

Run from the repository root using the Python virtual environment. Sign in before recording so the video keeps the generated operator password private.

```powershell
.\.venv\Scripts\python.exe demo.py --build --reset
```

Open these URLs in **two separate browser profiles** (or run `npm.cmd --prefix web run walkthrough` to launch isolated Chrome windows):
- **Visitor profile:** `http://127.0.0.1:4173/`
- **Operator / Gate profile** at `http://127.0.0.1:4173/operator`, `/scanner/entry`, and `/scanner/exit`. The default username is `admin`. Read the password locally from `.local/demo/operator.key` or use the environment override if you set one.
- **Presentation mode (optional quick showcase):** `http://127.0.0.1:4173/demo`

## 2. Two-Part Screen Recording Script (With Your Voice)

Per [REQUIREMENTS.md](../REQUIREMENTS.md#2-submission-rules--final-deliverables), record your screen and voice in one continuous walkthrough:

### Part A · PowerPoint Deck (`submission/Roamio_Presentation.pptx`)
Present Slides 1–11 in full-screen presentation mode using the embedded **Speaker Notes** on each slide:
1. **Slide 1–2:** Problem statement (#08), Trivandrum Museum Quarter, three core workflows.
2. **Slide 3:** Cross-platform React PWA + independent Guide MFE (`/guide/entry.js`) + FastAPI BFF.
3. **Slide 4:** REST `/api/v1` protocol (including `/session/register`, `/session/login`, `/crowd/feedback`) + `MemoryCache`.
4. **Slide 5:** Polyglot persistence (SQLite WAL `users`, `bookings`, `tickets`, `scan_ledger`, `crowd_feedback`, `attraction_sources` + TinyDB `guide.json`).
5. **Slide 6:** Anti-double-counting hybrid crowd engine (`qr_scan`, on-device YOLOX Nano + server HOG, polygon GPS geofence, 12-feature Random Forest + calibrated crowd thresholds).
6. **Slide 7:** Show the CDC outbox and SSE refresh. Describe the local JetStream broker test, including replay of a pending scan after restart.
7. **Slide 8:** Automated CI/security (`pytest`, `ruff`, `bandit`, `pip-audit`, `eslint`, `tsc`, `vitest`, `playwright`, `npm audit`), `scrypt` passwords, HMAC QR tokens, latency & 60s rejection alert.
8. **Slide 9–10:** Theoretical cloud auto-scaling / multi-region HA and on-premise Java/SOAP daily reconciliation.
9. **Slide 11:** Summarize the local checks (64 API, 26 web unit, 3 guide unit, and 19 browser tests). Transition to the live demo.

### Part B · Live Application Walkthrough
1. **Account & Map:** Open `/`, click **Sign in → Register** (`/account`), create a visitor account, and return to the map (on Android/mobile, tap a building marker to pop up Napier Museum `74/100`, quieter Sree Chithra Art Gallery `18/100`, or Kanakakkunnu Palace GPS geofence). Open **For you** to show on-device ranking and **Auto · AI preference** (learning preferences from account bookings). With Napier selected, set Art Gallery as the starting point and choose **Show route**, then tap **I’m at Napier Museum** (or GPS arrival) to enter the **Inside Building** map and tap **Back to map**.
2. **₹130 City Pass, Hours & Sales Block:** Open **Book** for Napier, select **City pass**, and confirm booking to show two signed QRs in **My wallet**. Search the reference in **Operator → Bookings**, then pause Napier 10:00 in **Operator → Slots** to show sales protection without revoking existing passes. Show the booking window, weekly closures, and per-location **Opening / Closing time** under **Operator → Booking settings** (noting that unentered tickets become `invalid` once their slot or closing time passes). Use **Discard changes** to leave the rehearsal timetable intact.
3. **Gate Scans & Post-Sightseeing Rating:** Scan the Napier QR at `/scanner/entry` (`74 → 75`), reject a replay, then scan at `/scanner/exit` (`75 → 74`). Reload **My wallet** in the visitor profile to show the **Completed visit · Rate crowdness** prompt, rate it (e.g., `5 Packed`), and highlight the live ML forecast update and calibrated venue thresholds.
4. **Crowd Lab & Forecast:** In **Operator → Crowd Lab**, choose a **Place**, select or add a **Camera**, and click **Play YOLO demo** to run on-device YOLOX Nano on the pedestrian concourse clip (`demo.webm`), adjust zone capacity, test the separate **Nearby Wi-Fi connections** estimate (`hotspot.ps1`), and inspect the Random Forest predictions.
5. **Cancellation & Alert:** Cancel an unused booking in **Operator → Bookings**, scan the voided QR 3 times to trigger the 60s rejection alert, and inspect **Operator → Crowd Lab** metrics.
6. **Offline Bilingual Audio Walk**. Open **Audio walk → Choose on zoo map**, tap **Tiger** and show the **Audio stops** switch. Select **Download walk**. After both sections show their saved status, go offline and reload. Play Napier Museum and Bengal tiger. Switch between English and Malayalam and seek within a track. The pack contains 50 recordings across 25 stops.

## 3. Final Upload Checklist

- [ ] Follow the organizer’s current submission deadline. Keep the source, deck, and recording on the same verified revision.
- [ ] Rehearse with [Roamio_Presentation.pptx](Roamio_Presentation.pptx) open in your presentation app.
- [ ] On your demonstration phone, check Home Screen installation, camera QR scanning, location permission, and offline playback over a trusted origin.
- [ ] Record the deck and live application in one take with your own voice. Verify the final video has audible narration.
- [ ] If the revision is eligible, publish the exact verified source and share the accessible GitHub, PowerPoint, and narrated video links.
