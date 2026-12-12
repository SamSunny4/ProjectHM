# RoamIQ presentation and demo

Present the five slides first. Then switch to the running app and explain the visitor and operator actions in your own voice. All prices, queues, tickets and visitor counts are generated for this demo.

## Slide 1 · A morning in Trivandrum

**Can a visitor spend less time waiting?** On the map, Napier Museum has 74 of 100 places occupied. Sree Chithra Art Gallery has 18. Show both counts alongside the illustrated loop. The gallery suggestion also requires an available entry window. The palace grounds offer a story and a walk only.

## Slide 2 · One pass, two entry windows

Show the booking screen and wallet side by side. A single visit to each museum costs ₹160 in total. The ₹130 pass reserves Napier at 10:00 and the gallery at 11:30 for one person. Each stop has a different signed QR. The recommendation compares the estimated waits for the available choices. End with an offline switch from English to Malayalam.

## Slide 3 · What runs locally

```mermaid
flowchart LR
  Host["React PWA · Explore, booking, wallet, operations"] -->|REST| BFF["One FastAPI process"]
  Host -->|mount and cleanup| Guide["Independent /guide/entry.js"]
  Guide --> Local["Saved MP3s, transcript and route"]
  BFF --> Cache["Short-lived metadata cache"]
  BFF --> SQL["SQLite · inventory, tickets, scan ledger"]
  BFF --> Docs["TinyDB · guide documents"]
  SQL -->|insert trigger| Log["Committed change log"]
  BFF -->|SSE refresh signal| Host
  Host -->|3-second snapshot fallback| BFF
```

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

1. Start from the [reset procedure](../README.md) (or add `--lan --https` for multi-device testing). In separate browser profiles open the visitor map (`/`), operator console (`/operator`), and entry/exit QR scanners (`/scanner/entry`, `/scanner/exit`). Allow the map to finish loading. Show all three stops, real Trivandrum timings/fees, live GPS locate, **Inside Building** amenities (toilets, wastebins, gates), and the 2D route. Point out the demo clock.
2. Book the morning city pass. Show its two QR cards and server total. Keep the Napier code available. Search the same reference in **Operator → Bookings**.
3. Open a second checkout at Napier 10:00. Pause that slot in **Operator → Slots** with a reason. The visitor sees the selected time become unavailable. The automated test holds a submit in flight to demonstrate the server conflict without racing the UI. Reopen the day after pausing it and show the separate slot pause survives.
4. On `/scanner/entry` (or `/scanner`), select Napier and paste or scan with the camera the original code. Show 74 → 75, reject a replay and an early gallery entry, then switch to `/scanner/exit` for Napier Exit. Show 74 and the used-pass restriction.
5. Choose the quieter gallery, book a single at 10:00 and copy its code before cancellation. Cancel the entire unused booking in Bookings. Show the reason, restored seat and changed wallet. Attempt the cancelled code as a gallery entry. Three rejections within a minute trigger the warning.
6. In Audio walk, choose Download walk. Wait for Available offline. Disconnect the visitor profile, reload and switch languages while playing. Seek, change stops and show the transcript. Restore the network.
7. Describe which checks ran locally and which parts are proposals. Verify that the recording includes your voice and the player audio. The six-track build uses local synthetic narration. If an eligible optional clip is added later, verify the on-screen ElevenLabs credit and usage terms first.

The participant controls the final deck, narration, rights review, deadline confirmation, repository and upload. The printed November 13 cutoff has no confirmed replacement in the workspace.
