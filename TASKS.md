# Roamio · 24-hour task board

[Product decisions, seed data, API and scoring evidence](IMPLEMENTATION_PLAN.md) · [Mailbox instructions](AGENTS.md) · [Submission rules](REQUIREMENTS.md)

**Status** — Local demo integrated on 12 December 2026. Both handoffs were acknowledged. Core features are frozen ahead of hour 17. See [verification and limitations](docs/verification.md) and the [presentation and demo outline](docs/walkthrough.md). The participant owns the recording, rights review and final submission.

## Parallel ownership

| Owner | Deliverable | Exclusive write paths |
|---|---|---|
| [**Codex**](plans/CODEX.md) · integration | Shell, shared fixtures, booking, wallet, operator and gate UI, offline shell, end-to-end tests, release docs | Root files, `plans/`, `contracts/`, `web/` except the two Antigravity paths below, `e2e/`, `.github/workflows/`, `docs/` |
| [**OpenCode**](plans/OPENCODE.md) · backend | FastAPI, storage, seed/reset, booking rules, scans, admin API, updates and metrics | `api/` including migrations, tests, backend lockfile and local reset command |
| [**Antigravity**](plans/ANTIGRAVITY.md) · map and audio | Explore map, Napier model, guide build, recordings, transcripts and route | `web/src/explore/`, `web/public/map/`, `guide/` including its own lockfile |
| **Participant** · final review | Verify cutoff, rights and pronunciation, rehearse, narrate, approve repository and upload | `submission/` for the deck, recording and final link list |

Keep `orchestration/` and the relay configuration unchanged. These paths describe the planned app. Codex alone changes the host dependencies, lockfile and service worker. Request shared changes by mailbox. Antigravity owns the separate guide build. OpenCode imports its manifest at reset and can use the shared sample while it is being prepared.

### Kickoff messages

At kickoff the participant verifies the event cutoff, GitHub destination, available voices and an HTTPS test origin for the phone. Start an active turn in each app. Codex sends the two handoffs below via `projecthm`. A queued message waits for the receiving app to check its inbox. Include task IDs in the message body. Return progress at each phase gate and finish each request with files changed, checks run and blockers. Acknowledge informational replies without starting a reply loop.

> **OpenCode · B1–B8** — Follow plans/OPENCODE.md and the shared contracts in IMPLEMENTATION_PLAN.md. Own only api/. Start B1 with the documented three IDs, clock and slot rules. Return the seed command, API URL and first passing booking test by hour 5. Flag contract changes before coding them.

> **Antigravity · M1–M8** — Follow plans/ANTIGRAVITY.md and the shared contracts in IMPLEMENTATION_PLAN.md. Own only web/src/explore/, web/public/map/ and guide/. Start M1 with the map anchors and prepare English and Malayalam base samples plus one ElevenLabs Free Malayalam demo for Napier. Return the map component, guide manifest and audio paths by hour 5. Request host packages from Codex.

## Phase gates

Follow the task ID in your [Antigravity](plans/ANTIGRAVITY.md), [OpenCode](plans/OPENCODE.md) or [Codex](plans/CODEX.md) plan. Each phase starts together. Work from the shared fixture when another app’s output is pending. Report what passed, what is missing and which fallback is active at each gate.

| Phase and elapsed hours | Antigravity | OpenCode | Codex | Required result |
|---|---|---|---|---|
| 1 · 0–1 h | M1 · Map and voice test | B1 · Schema and seed | C1 · Host and contracts | Same IDs, fixtures, module interfaces and audio paths |
| 2 · 1–5 h | M2 · Map and Napier audio | B2 · Booking and wallet | C2 · Visitor UI | Clickable map, persisted booking, English and Malayalam base clips. Try the Napier demo |
| 3 · 5–10 h | M3 · 3D and player | B3 · Gate and blocks | C3 · Integrate live API | Pass → wallet → gate → 74 to 75. Existing ticket valid during a block |
| 4 · 10–14 h | M4 · Finish walk | B4 · Guide, metrics, cancellation | C4 · Admin and offline | Six base clips, optional demo, offline replay, audit and cancellation |
| 5 · 14–17 h | M5 · Device tests | B5 · Event trial and scans | C5 · CI and smoke test | Run checks 1–7. Freeze features |
| 6 · 17–20 h | M6 · Playback review | B6 · Reset and logs | C6 · Rehearse and slides | Two clean rehearsals. Participant reviews the evidence |
| 7 · 20–22 h | M7 · Check audio | B7 · Verify counts | C7 · Run demo | Participant presents deck first, then records the app with their own narration |
| 8 · 22–24 h | M8 · Verify assets | B8 · Verify seed | C8 · Verify checkout | Participant checks repository, deck and video links and submits before the confirmed cutoff |

**Handoff order** — Codex publishes `contracts/demo.json` in hour 1. Antigravity delivers `guide/content/walk.json` to OpenCode and the module path to Codex by hour 5. OpenCode exposes the final manifest by hour 14. Codex tests playback with and without the optional file before freeze.

## If the schedule slips

1. **Hour 1** — If ElevenLabs Free is unavailable, drop just the Napier demo file. Start local TTS for the six required tracks if no existing cloud quota is available.
2. **Hour 5** — If the basemap or model is slow, keep local blocks, one extruded museum and a simple SVG fallback. Drop external tiles and detailed models.
3. **Hour 10** — If the first scan has not changed the map, stop visual polish and broker work. Use pasted QR contents, a three-second snapshot and one browser profile per role until the loop works.
4. **Hour 14** — If guide integration is unstable, load the player in the host and record the MFE gap. Skip B5 streaming while core tests are failing. If the broker misses its timebox, retain polling and disclose the CDC/streaming gap.
5. **Hour 17** — Freeze features. Preserve the recording and submission window. If an app is idle, Codex reassigns its unfinished task only after confirming the previous owner has stopped writing those files.

## Recording scripts

Drafts for spoken review. Keep each reading conversational and use the same words in the transcript. Replace a draft if a fluent review suggests a more natural expression. Filenames follow `guide/public/audio/{stopId}/{locale}.mp3`. Use the same Malayalam script for both Napier recordings. Listen to each base file before checking its box. Follow the [walk contract](IMPLEMENTATION_PLAN.md#walk-contract).

### 1 · [Napier Museum](https://www.napiermuseum.org/history) · `napier`

- [ ] **English · en-IN** — Look up at the roof of Napier Museum. Let your eyes follow it from one end to the other. The architect, Robert Chisholm, drew inspiration from Kerala’s traditional buildings. This museum building opened its doors to the public in eighteen eighty.
- [ ] **മലയാളം · ml-IN** — നേപ്പിയർ മ്യൂസിയത്തിന്റെ മേൽക്കൂരയിലേക്ക് ഒന്നു നോക്കൂ. ഒരറ്റം മുതൽ മറ്റേ അറ്റം വരെ കണ്ണോടിക്കൂ. ഈ കെട്ടിടം രൂപകൽപ്പന ചെയ്ത റോബർട്ട് ചിഷോമിന് പ്രചോദനമായത് കേരളത്തിന്റെ പരമ്പരാഗത വാസ്തുശൈലിയാണ്. ആയിരത്തി എണ്ണൂറ്റി എൺപതിലാണ് ഈ കെട്ടിടം പൊതുജനങ്ങൾക്കായി തുറന്നത്.

### 2 · [Sree Chithra Art Gallery](https://museumandzoo.kerala.gov.in/eng/index.php/institution/thiruvananthapuram/sree-chithra-art-gallery) · `gallery`

- [ ] **English · en-IN** — Sree Chithra Art Gallery first welcomed visitors in nineteen thirty-five. Among its best-known works are paintings by Raja Ravi Varma. Choose a painting that catches your eye. Where does the light fall first, and where does it lead you next?
- [ ] **മലയാളം · ml-IN** — ആയിരത്തി തൊള്ളായിരത്തി മുപ്പത്തിയഞ്ചിലാണ് ശ്രീചിത്ര ആർട്ട് ഗാലറി തുറന്നത്. ഇവിടത്തെ പ്രധാന ആകർഷണങ്ങളിലൊന്നാണ് രാജാ രവിവർമ്മയുടെ ചിത്രങ്ങൾ. നിങ്ങളുടെ കണ്ണിൽപ്പെട്ട ഒരു ചിത്രം തിരഞ്ഞെടുക്കൂ. അതിൽ വെളിച്ചം ആദ്യം പതിക്കുന്നത് എവിടെയാണ്? പിന്നെ നിങ്ങളുടെ നോട്ടം എങ്ങോട്ടാണ് നീങ്ങുന്നത്?

### 3 · [Kanakakkunnu Palace grounds](https://www.keralatourism.org/kerala-article/2022/kanakakunnu-palace/1151) · `palace`

- [ ] **English · en-IN** — Take a moment to listen to the sounds around Kanakakkunnu Palace. These grounds have hosted classical dance performances that draw audiences from across India. Imagine the evening before a performance, when the crowd falls quiet and the first notes of music begin.
- [ ] **മലയാളം · ml-IN** — കനകക്കുന്ന് കൊട്ടാരത്തിന് ചുറ്റുമുള്ള ശബ്ദങ്ങൾക്കായി ഒന്നു കാതോർക്കൂ. ഇവിടെ അരങ്ങേറുന്ന ശാസ്ത്രീയ നൃത്തം കാണാൻ ഇന്ത്യയുടെ പല ഭാഗങ്ങളിൽനിന്നും ആളുകൾ എത്താറുണ്ട്. ഒരു നൃത്തസന്ധ്യ സങ്കൽപ്പിച്ചുനോക്കൂ. സദസ്സ് നിശ്ശബ്ദമാകുന്നു. സംഗീതത്തിന്റെ ആദ്യസ്വരങ്ങൾ കേട്ടുതുടങ്ങുന്നു.

## Release checks

Use fresh demo data and separate visitor and operator sessions. Checks 1–7 below refer to the automated local rehearsal. The optional seventh file is tested with a local stand-in. The recording script boxes above remain open for human listening and pronunciation review.

- [x] **1 · Orientation** — Three stops appear, Napier rotates with the map, the gallery is quieter and the palace offers Listen only. The 2D fallback still supports selection and booking.
- [x] **2 · Purchase** — Book the morning pass for ₹130. Find its two QRs in the wallet and the same two legs under one admin reference. A retry leaves one order.
- [x] **3 · Block** — With another checkout open, block Napier at 10:00. The stale submit fails and inventory stays fixed. Block and reopen the date. The individual block survives. Reject capacity below allocations.
- [x] **4 · Gate** — Accept the original Napier QR while sales are paused. Verify 74 → 75 in both windows. Reject a repeat entry and an early gallery entry. Record one exit, returning to 74. Reject cancellation of this partially used pass.
- [x] **5 · Cancellation** — Book a day 1 gallery single at 10:00. Save its QR, then cancel it in admin. Show the seat restored, the QR rejected, the audit reason and the updated wallet. Retry cancellation and verify no extra seat is released. Confirm a visitor cannot read admin data or make the same change.
- [x] **6 · Contention** — Send two concurrent requests for the last gallery seat at 14:30 on day 2. Only one succeeds. Block the day 1 gallery slot at 14:30 and try the afternoon pass. Neither venue loses a seat.
- [x] **7 · Walk** — Download, switch off the network and reload. Play and seek all six base tracks. If included, play Napier’s Malayalam ElevenLabs file, then simulate its absence and a decode error. The same stop must continue in Malayalam using its base MP3. Verify transcripts, language memory and disabled offline writes.
- [x] **8 · Evidence** — Capture scan metrics and the rejection alert, cache hits, database reads, actual CI results, the event path if implemented and both architecture slides. Document any degraded behavior.
- [ ] **9 · Handoff** — Rehearse twice. Check that Git includes source, briefs, approved assets, lockfiles and setup instructions. Exclude secrets, private recordings and mailbox state. Verify the final repository link, PowerPoint and narrated screen recording before the confirmed deadline.
