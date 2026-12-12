# Antigravity · Map and audio guide

**Goal** — Open a tilted map of the Napier Museum area, select a landmark and listen in English or Malayalam. The downloaded walk must work offline even if the featured recording is unavailable.

[Shared schedule](../TASKS.md#phase-gates) · [Map design](../IMPLEMENTATION_PLAN.md#map-and-3d-monument) · [Walk contract](../IMPLEMENTATION_PLAN.md#walk-contract) · [Recording scripts](../TASKS.md#recording-scripts)

**Write only** `web/src/explore/`, `web/public/map/` and `guide/`. Ask Codex for host packages or service worker changes through [ProjectHM](../AGENTS.md). OpenCode owns all API and database work. Use `contracts/demo.json` until the API is ready.

## Phase 1 · 0–1 h · M1 · Lock the interfaces

- [ ] Export `Explore({places, onBook, onListen})` from `web/src/explore/index.tsx`. Each action passes a stop ID. Agree with Codex on `/guide/entry.js` exporting `mount(element, {walk, stopId, locale})` and returning a cleanup function.
- [ ] Prepare `web/public/map/walk.geojson` and `guide/content/walk.json` with IDs `napier`, `gallery`, `palace`. Use the plan’s longitude-first anchors. Only the first two take bookings.
- [ ] Audition one sentence in each language. Check pronunciation of “Napier” and “നേപ്പിയർ” before generating complete files. Choose the base voice once per language.

**Exit** — Send Codex the dependency list and OpenCode the manifest shape. Report which voices are usable. Continue without waiting for the optional clip.

## Phase 2 · 1–5 h · M2 · Deliver the first working stop

- [ ] Build the dark MapLibre view using local GeoJSON. Fit all three pins, show the cyan loop, display the quieter gallery and connect Book and Listen. Follow the [map reference](../Neon%20Crowd-Aware%20City%20Museum%20Map.png). Include map attribution and the illustrative route label.
- [ ] Save both Napier base MP3s first. Use one 15–25 second reading per script. Keep pace measured, with a short pause after the opening sentence. Listen on a phone speaker and match the volume between languages.
- [ ] For English, prefer `en-IN-Chirp3-HD-Charon`. For Malayalam bases, prefer `ml-IN-Chirp3-HD-Charon`. Use [Google Cloud TTS](https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types) only with existing access and available quota. With no cloud setup, export locally using Piper with [Lessac high](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/lessac/high/MODEL_CARD) for English and [Arjun medium](https://huggingface.co/rhasspy/piper-voices/blob/main/ml/ml_IN/arjun/medium/MODEL_CARD) for Malayalam. Check each voice’s terms before distribution. The English backup has a US accent. Use FFmpeg to convert WAV exports to MP3 if needed.

### One ElevenLabs Free demo

1. In the ElevenLabs web text-to-speech editor, choose [Eleven v3 with Malayalam support](https://elevenlabs.io/docs/overview/models) and a free stock voice. Aim for a warm, deep, unhurried documentary reading. Use an original narrator.
2. Paste only the Napier Malayalam passage in its original script. Preview names and dates. Cap this experiment at 15 minutes and two generations. Export the best acceptable MP3.
3. Save as `guide/public/audio/napier/ml-IN.elevenlabs.mp3`. Add `demoUrl` to that track only. Keep `ml-IN.mp3` beside it. Do not generate English or other stops with ElevenLabs.
4. [Free tier conditions](https://elevenlabs.io/text-to-speech) include attribution and noncommercial use, and exclude voice cloning. No actor samples, imitation or claims of celebrity narration. Label the demo **AI narration · ElevenLabs · elevenlabs.io**. If use or sharing is uncertain, omit the file and key from the submission build.

**Exit** — Hand off a selectable map, the manifest, the module URL and the two Napier bases. State whether the featured MP3 is included.

## Phase 3 · 5–10 h · M3 · Add the museum and the player

- [ ] Add real 3D volume with layered `fill-extrusion` polygons for the hall, wings and terracotta roofs. Use 3, 7 or 12 silhouettes for increasing crowd levels, plus text and counts. Update when props change without resetting the camera. Confirm 74 → 75 changes Napier’s indicator.
- [ ] Build the guide as a separate module. Follow the [audio reference](../Napier%20Museum%20AI%20Audio%20Tour.png). Include artwork, two language choices, a native-script transcript, play/pause, seek and next stop. Remember the last selected locale. On switch or unmount, stop playback and detach old handlers.
- [ ] Play `demoUrl` when present. On missing, unreadable or corrupt media, try `baseUrl` once. On failure show the transcript and Retry. Do not auto-switch languages. A browser autoplay restriction should show Play. Keep the credit consistent with the file actually playing.

**Exit** — Changing language keeps the stop. A failed Napier demo plays Malayalam once without overlapping tracks or a retry loop.

## Phase 4 · 10–14 h · M4 · Finish the offline assets

- [ ] Export the gallery and palace base tracks. Each stop needs `en-IN.mp3` and `ml-IN.mp3` under `guide/public/audio/{stopId}/`. Match every full transcript to the recording.
- [ ] Deliver a versioned manifest with local image URLs, source links, the route and all audio paths. Add a local SVG route and accessible place list for devices without WebGL. Send Codex the guide bundle, CSS, fonts and image paths to cache. Tell OpenCode to reimport the final version.

**Exit** — Six base files decode and seek locally. The optional seventh file can be removed without breaking the tour.

## Phase 5 · 14–17 h · M5 · Device checks and freeze

- [ ] Test narrow and desktop layouts, large text, Malayalam glyphs, portrait map controls and route fallback. Check both offline variants with Codex. Verify a missing base prevents a false “Available offline” status. Keep the extruded museum if a detailed model would risk the deadline.

## Phase 6 · 17–20 h · M6 · Rehearse

- [ ] Review all six readings and the optional clip with the participant. Record pronunciation issues, sources, attribution and final playback results. Fix only release failures.

## Phase 7 · 20–22 h · M7 · Recording support

- [ ] Check that the walkthrough captures the guide audio and the participant’s voice clearly. Verify attribution is visible when the featured clip plays.

## Phase 8 · 22–24 h · M8 · Final handoff

- [ ] Check all referenced files in the clean checkout. Finish the original mailbox message with the manifest version, audio count, active voices, device results and remaining limitations.
