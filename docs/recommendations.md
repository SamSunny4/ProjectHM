# For you · On-device place recommendations

Select a place in **Explore**, then open **For you**. The selected place is the starting point. The panel considers the other places in the 32-place catalog, including places outside the current map category. It does not require GPS. Select a suggestion to open that destination on the map.

## Try a short walk

Start at Napier Museum (e.g., at 10:05 IST on Saturday when running with `ROAMIQ_SIMULATED_CLOCK=1`, or using the live IST clock). Choose **Up to ₹20**, **0.5 km** and **15 min**. With the default five-minute queue, Sree Chithra Art Gallery is about 236 metres away in a straight line. The estimate is four minutes walking and five minutes waiting, or nine minutes to entry. The listed adult counter fare is ₹20.

The estimate ends at entry. Allow additional time for the visit, road crossings and detours. The illustrated route does not provide walking directions. Selecting a suggestion neither reserves a ticket nor guarantees admission.

## What changes the results

| Control | Default | Effect |
| --- | --- | --- |
| Auto · AI preference | Off | Analyzes the signed-in account's previous bookings (`/me/bookings`), automatically sets **Adult fare**, **Distance**, **Time to entry**, and **Interest**, and feeds booking/rating signals into the on-device ML model. |
| Adult fare | Any price | A limit excludes unpriced places. **Free only** requires a listed zero fare. |
| Distance | 5 km | Maximum straight-line distance from the selected stop. |
| Time to entry | 60 min | Maximum estimated walking, opening delay and queue time combined. |
| Interest | Any | Matching places receive a ranking boost. Other categories remain eligible. |
| Thumbs up or down | No ratings | Changes the ranking for that place and similar places. Select the same thumb again to remove the rating. |

If the list is empty, increase the time or distance limit, or select **Any price**. The model checks the active IST clock (live by default, or simulated when `ROAMIQ_SIMULATED_CLOCK=1`). Offline results use the last available snapshot or bundled sample data.

### Prices and hours

The [local admission table](../web/src/explore/recommend.ts) covers eight places. These values are guide data and can differ from the simulated single-ticket and pass prices at checkout.

| Place | Adult counter fare used for ranking |
| --- | ---: |
| Napier Museum | ₹30 |
| Sree Chithra Art Gallery | ₹20 |
| Kanakakkunnu Palace grounds | Free |
| Zoo & Gardens | ₹40 |
| Planetarium | ₹90 |
| Sree Padmanabhaswamy Temple, general darshan | Free |
| Kuthiramalika Palace Museum | ₹70 |
| Vizhinjam Lighthouse | ₹10 |

For these eight places the app checks same-day entry windows, including Monday closures where applicable, Wednesday museum openings and split hours. It estimates walking time at 4.5 km/h, rounds up to whole minutes, waits for the next opening if necessary and adds the estimated queue. Entry must fall before the window closes. For other places it shows **Fare unknown** and **Check hours**. Holiday exceptions, event charges, special fares, access restrictions and individual showtimes require confirmation. When editing the catalog, keep the admission table and [visitor details](../web/src/explore/trivandrumSpots.ts) consistent.

## How the browser ranks places

1. [Explore](../web/src/explore/Explore.tsx) combines the bundled catalog with crowd records already available to the map. The ranker removes the origin and places outside the selected limits.
2. A regularized logistic regression model learns initial weights from 18 hand-authored synthetic examples when the module loads. It uses fare, distance, time to entry, interest match, occupancy and a missing-fare indicator.
3. A second logistic model learns from explicit thumbs up/down ratings and—when **Auto · AI preference** is enabled—from the account's previous bookings (`inferPreferencesFromBookings`, weighted by recency, visit completion, cancellations, and post-visit `crowdRating`) using a feature for each venue and a shared feature for its interest group. For example, booking or liking one museum can raise the rank of another museum. The browser adds the two model scores and sorts eligible places in descending order. These scores express relative preference and have no validated accuracy on real visitor behavior.

**Quieter nearby** is a separate rule for lower-occupancy bookable stops. The booking screen uses the server's slot data and forecasts. Neither feature trains the personal model.

## Storage and server impact

[Suggestions](../web/src/explore/Suggestions.tsx) stores filters, the `autoAi` toggle, and ratings under `roamiq.preferences.v1` in browser local storage. The model rebuilds its personal weights from those ratings and, when **Auto · AI preference** is enabled for a visitor session while online, reads `/me/bookings` (also summarized on [Account](../web/src/Account.tsx)). No thumbs feedback is uploaded, and ranking requires no inference endpoint or external model download. The existing app still fetches assets, refreshes crowds and contacts the server for bookings. The [city map](../web/scripts/README.md) loads on demand, and satellite imagery requires connectivity.

Preferences belong to the browser profile and site origin. People sharing a profile can see the same preferences. Use **Reset preferences** to clear them, including after a shared-device demo. Resetting the server database does not clear browser storage. If storage is unavailable, changes last only while the panel is open.

## Verify locally

After the [Windows setup](../README.md), run from the repository root with the project's Python environment on PATH.

```powershell
npm.cmd --prefix web test -- src/explore/recommend.test.ts
npm.cmd --prefix guide run build
npm.cmd --prefix web run build
npm.cmd --prefix web run e2e -- map.spec.ts
```

The browser suite uses a temporary database. Its offline scenario blocks requests after the map loads and checks ranking, filtering, persistence and reset. To try an offline **reload**, first use the production preview and choose **Audio walk → Download walk**. Wait for **Available offline**, disconnect, reload and return to **Explore → For you**. Update the walk after rebuilding the app.
