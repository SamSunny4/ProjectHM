# On-device crowd counter

## Show the demo

1. [Start Roamio](../README.md#start-on-windows) and sign in to the [operator console](http://127.0.0.1:4173/operator). Open **Crowd Lab**.
2. Choose a **Place**, select an existing **Camera** (or choose **Add camera** to scale to additional camera feeds at that location), and select **Play YOLO demo**. Chrome on localhost is the tested configuration.
3. Watch the green boxes and **Visible people** change. The demo loop uses recorded pedestrian footage. Each displayed frame and its boxes come from the same sample. People are counted once per frame, with no tracking across frames.
4. Set **Camera label**, optional **Hardware camera input**, and **Zone capacity** per camera. The initial 25 is an example. At 10 visible people, a capacity of 25 gives 40% occupancy. Changing capacity to 50 gives 20%. The camera strip summarizes counts across all cameras configured for the selected place. No venue settings are changed.
5. Choose **Stop counter** to release the worker. **Open image / video** accepts a local still image or video clip. **Use camera** requests video only over HTTPS or localhost (using the selected webcam input if chosen). Only use authorized footage. Leaving the panel stops the camera.

## How to read the result

Both readings use the same capacity. Density here means occupancy as a percentage of capacity. Low is below 40%, moderate starts at 40% and high starts at 75%. The bar stops at full width. The number can exceed 100%. Missing measurements and invalid capacity leave density unavailable.

A camera can miss distant, obscured or poorly lit people. Boxes can also be false positives. The visible count only represents the camera view. To estimate a real venue, define the monitored area, set its actual limit and compare counts against manual observations across different times and crowd levels. This demo has no validated accuracy or safety threshold.

## Nearby Wi-Fi connections

Enter the count of nearby Wi-Fi connections manually, or run the Windows Wi-Fi scanner helper to scan visible nearby networks and hotspots (`netsh wlan show networks mode=bssid`, counting distinct nearby BSSIDs/SSIDs rather than only connected hotspot clients).

1. In Windows PowerShell 5.1, run this from the repository root (ensure Windows Location services are enabled so `netsh wlan` can report nearby Wi-Fi networks):

   ```powershell
   powershell.exe -NoProfile -File .\web\scripts\hotspot.ps1
   ```

2. In Chrome or Edge on the same PC, open the console on localhost or HTTPS. Choose **Link Wi-Fi scan file** and select `.local/hotspot.json`. The helper writes only `state`, `nearby` count, and timestamp (`at`) every three seconds. The browser reads the selected file locally. An unavailable scanner, missing Location permission, unreadable file, or reading older than 15 seconds makes the count unavailable.
3. Set **Excluded devices** for fixed staff routers/infrastructure. Estimate **Devices per visitor** by dividing participating devices by a simultaneous manual visitor count. For example, 22 nearby Wi-Fi connections minus 2 fixed routers, divided by 1.25, gives 16 visitors. With capacity 40, density is 40%. The estimate rounds to the nearest whole person and floors at zero. Participation and multiple devices can bias it.
4. Choose **Disconnect file** and press Ctrl+C in PowerShell to stop the helper. When local file access is unavailable, use manual input.

The two sensors may cover different areas or the same people. Their readings are never added or published. Use a common capacity only when both cover the same zone.

## Processing and assets

[YOLOX Nano](https://github.com/Megvii-BaseDetection/YOLOX/releases/tag/0.1.1rc0) runs through ONNX Runtime Web in a single-threaded WebAssembly worker. A 416 × 416 letterboxed BGR input yields person boxes at confidence 0.35 or higher. Non-maximum suppression removes overlapping duplicates above 0.45 intersection over union. Only one frame is in flight at once.

The app serves the model, runtime and clip as local static files on demand, about 20 MB combined before compression. The visitor offline pack excludes them. Inference sends no frames or sensor readings to the API. The console's existing venue polling continues independently.

- Local pedestrian concourse clip (`web/public/counter/demo.webm`), transcoded from `15855868_3840_2160_60fps.mp4` to 960 × 540 VP9 at 15 fps, muted. The poster (`web/public/counter/demo.jpg`) is the first frame. This clip illustrates the detector, with no connection to Trivandrum venue counts.
- [Model download](https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_nano.onnx) and [bundled Apache 2.0 license](../web/public/counter/YOLOX-LICENSE.txt). SHA-256 `c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d`.

Run `npm.cmd --prefix web test` for the math and decoder checks. After building the app, run `npm.cmd --prefix web run e2e -- counter.spec.ts` for the browser demo and simulated Wi-Fi scan input.
