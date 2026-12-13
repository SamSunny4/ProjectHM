# Roamio presentation and demo

Present the five slides first. Then switch to the running app and explain the visitor and operator actions in your own voice. Checkout prices, queues, tickets and visitor counts are demo data. The visitor guide lists adult counter fares separately.

## Slide 1 · A morning in Trivandrum

**Can a visitor spend less time waiting?** On the map, Napier Museum has 74 of 100 places occupied. Sree Chithra Art Gallery has 18. Show both counts before selecting a starting point. Select Napier and choose **Map layers → Orbit 3D view**. Point out the miniature visitors walking along the forecourt. Their group size represents a crowd band. Choose **Reset 3D map view** to return to all three stops. The **Quieter nearby** shortcut checks for a lower visitor count and uses available entry windows when the schedule is loaded. **For you** ranks places across the city using the visitor’s preferences. The palace grounds offer a walk and audio without a ticket.

## Slide 2 · One pass, two entry windows

Show the booking screen and wallet side by side. A single visit to each museum costs ₹160 in total. The ₹130 pass reserves Napier at 10:00 and the gallery at 11:30 for one person. Each stop has a different signed QR. The checkout compares the estimated waits for available entry windows. Its slot forecasts come from the server. End with an offline switch from English to Malayalam.

## Slide 3 · What runs locally

```mermaid
flowchart LR
  Host["React PWA · Explore, booking, wallet, operations"] -->|REST| BFF["One FastAPI process"]
  Host -->|Selected place and existing crowd data| Ranker["For you · browser logistic models"]
  Ranker <-->|Preferences and ratings| Browser["Browser localStorage"]
  Host -->|Operator preview| Counter["YOLOX Nano · local worker and separate Wi-Fi estimate"]
  Host -->|mount and cleanup| Guide["Independent /guide/entry.js"]
  Guide --> Local["Saved MP3s, transcripts and local map data"]
  BFF --> Cache["Short-lived metadata cache"]
  BFF --> SQL["SQLite · users, bookings, tickets, scan ledger, crowd_feedback"]
  BFF --> Docs["TinyDB · guide documents"]
  SQL -->|insert trigger| Log["Committed change log"]
  BFF -->|SSE refresh signal| Host
  Host -->|3-second snapshot fallback| BFF
```

Show how the [on-device ranker](recommendations.md) uses the existing city catalog and crowd snapshot. Visitors can register/sign in on `/account`, change filters and rate places offline, or rate actual crowdness after sightseeing to retrain the server's Random Forest forecast and calibrate venue thresholds. The three-second poll and refresh events serve the existing app. See [architecture.md](architecture.md) for the full module breakdown.

Open **Operator → Crowd Lab**, choose a **Place** and **Camera** (or click **Add camera**), and select **Play YOLO demo**. Point out how each highlighted pedestrian contributes to the current count. Change the capacity from 25 to 50. For the same count, the density halves. Stop the counter, enter 22 nearby Wi-Fi connections, exclude two fixed routers and set 1.25 devices per visitor. The result is 16 estimated visitors, or 32% of 50. These are independent examples. See the [counter guide](crowd-counter.md).

Explain how the server prices the order, controls operator access and commits both seats together. The change log records accepted scans. Refresh events prompt a new snapshot. Only describe a broker if the rehearsal evidence includes a successful broker delivery. A local event stream alone does not demonstrate a distributed broker.

## Slide 4 · Peak-hour service design

```mermaid
flowchart LR
  Clients --> CDN["CDN · static bundles and audio"]
  Clients --> LB["Regional load balancer"]
  LB --> API["Stateless BFF replicas"]
  API --> Cache["Shared metadata cache"]
  API --> Writer["Primary SQL writer · one region"]
  Writer --> Standby["Replicated standby"]
  Writer --> Outbox["Committed events"]
  Outbox --> Queue["Durable message broker"]
  Queue --> Consumers["Refresh and reporting workers"]
```

Proposed deployment only. Scale replicas on request latency and workers on queue depth. Bound concurrent writes, shed nonessential reads and return retry guidance during overload. Keep keys, sessions and rate limits shared. Replicate to a standby, fence the old writer before promotion and reconcile outstanding bookings before accepting writes. No peak throughput or regional recovery target has been measured.

## Slide 5 · Reconcile with the tourism board

```mermaid
flowchart LR
  Entries["Accepted entry ledger"] --> Unique["Deduplicate scan IDs"]
  Unique --> Batch["Group by venue and IST date"]
  Batch --> Adapter["Private adapter · stable daily key"]
  Adapter -->|SOAP over protected link| Board["On-premise Java service"]
  Board --> Receipt["Persist receipt and compare totals"]
  Receipt -->|Match| Close["Close daily batch"]
  Receipt -->|Mismatch| Review["Manual review with original ledger"]
```

This is a proposed adapter. Export aggregate counts only. Exclude exits, rejected scans and personal data. Use a unique venue, business date and batch revision for idempotency. Check for an existing receipt after a timeout. Limit retries and review mismatches without editing the source ledger.

## Recording sequence

1. Start from the [reset procedure](../README.md) (with `ROAMIQ_SIMULATED_CLOCK=1` if you want the fixed 10:05 IST rehearsal window, or default live clock). Use `/navigation` as a launcher hub if presenting links cleanly, or in separate browser profiles open the visitor map (`/`), admin operator console (`/operator`), and entry/exit QR scanners (`/staff`, `/scanner/entry`, `/scanner/exit`). Sign into `/operator` with admin credentials, create a scanner staff user in **Operator → Staff**, and sign into `/scanner/entry` and `/scanner/exit` with that staff account. Allow the map to finish loading. Show all three stops, listed hours and counter fares, the optional GPS control and **Inside Building** amenities (toilets, wastebins, gates). Point out the clock.
   - Select Napier as the destination (on mobile/Android, tap the Napier building on the map to pop up its card). Choose **Set current location → Art Gallery → Show route**. Point out the blue walking line, its distance and estimated time. Tap **I’m at Napier Museum** (or arrive via GPS within 25 m) to move directly into the **Inside Building** floorplan, then tap **Back to map**. Switch to **2D**, then choose **Clear location** to restore the overview. To demonstrate a dropped pin, choose **Pick start on map** and tap a nearby path. Clear the pin before continuing.
   - Select Napier and open **For you**. Enable **Auto · AI preference** to infer interest, fare, distance, and ML weights from the account's previous bookings, or try **Up to ₹20**, **0.5 km** and **15 min**.
   - Clear the limits with **Reset preferences** in the rehearsal profile. Rate a suggestion and show how the order changes. Select a place to return to the map, then return to Napier for checkout.
2. Book the morning city pass. Show its two QR cards and server total. Keep the Napier code available. Search the same reference in **Operator → Bookings**.
   - Open **Operator → Booking settings**. Set **Maximum days ahead** to 7 and adjust a location's **Opening time** / **Closing time** (IST). Choose **Review changes**, enter a reason and confirm. In the visitor profile, show the new **Visit date** field and venue hours (and note that unentered tickets become `invalid` once their slot or closing time passes). Restore 1 day ahead and default `10:00`–`17:00` hours before continuing.
3. Open a second checkout at Napier 10:00. Pause that slot in **Operator → Slots** with a reason. The visitor sees the selected time become unavailable. The automated test holds a submit in flight to demonstrate the server conflict without racing the UI. Reopen the day after pausing it and show the separate slot pause survives.
4. On `/scanner/entry` (or `/staff` / `/scanner`, signed in as scanner staff), select Napier and paste or scan with the camera the original code. Show 74 → 75, reject a replay and an early gallery entry, then switch to `/scanner/exit` for Napier Exit. Show 74 and the used-pass restriction.
5. Choose the quieter gallery, book a single at 10:00 and copy its code before cancellation. Cancel the entire unused booking in Bookings. Show the reason, restored seat and changed wallet. Attempt the cancelled code as a gallery entry. Three rejections within a minute trigger the warning.
6. In **Audio walk**, select **Choose on zoo map** and tap **Tiger**. Show the current exhibit and play the narration. Turn **Audio stops** off and back on, then choose **Download walk**. Wait for Available offline. Disconnect the visitor profile, reload and switch languages while playing. Seek, change stops and show the transcript. Return to **Explore → For you** while offline, change an interest and show the updated results. Restore the network.
7. Describe which checks ran locally and which parts are proposals. Verify that the recording includes your voice and the player audio. The pack includes 50 recordings for 25 stops. The six heritage tracks use local synthetic narration. If an eligible optional clip is added later, verify the on-screen ElevenLabs credit and usage terms first.

The participant controls the final deck, narration, rights review, deadline confirmation, repository and upload. The printed November 13 cutoff has no confirmed replacement in the workspace.
