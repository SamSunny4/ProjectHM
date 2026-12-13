# Explore map data

`public/map/quarter.geojson` and `public/map/city.geojson` contain selected and grouped features from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Both derived datasets are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The city overview uses [OpenFreeMap](https://openfreemap.org/) vector tiles and the [© OpenMapTiles](https://openmaptiles.org/) schema.

The checked-in files work without a tile server or API key. The app loads the city overview on demand and includes both extracts in the offline walk. The optional satellite layer requests Esri World Imagery online. The building models, indoor layouts and crowd estimates are separate demo content.

## Walking directions

[The router](../src/explore/routing.ts) builds a graph from the `path` and `lane` lines in `quarter.geojson`. Shared coordinates join paths. A crossing on the drawing alone does not create a junction. The router snaps the origin to a segment within 25 m and runs Dijkstra’s algorithm to the selected entrance. It omits the line for disconnected routes, starts within 10 m of the destination and GPS accuracy worse than 50 m. Estimated minutes assume 75 m per minute, rounded up.

[MapView](../src/explore/MapView.tsx) projects the path over the 3D scene. The [2D view](../src/explore/ExploreFallbackSvg.tsx) uses the same line. `walk.geojson` contains the three heritage stop points. It supplies no fixed loop. Keep these points aligned with the entrance coordinates when refreshing the extract. The zoo gate uses `ZOO_ENTRANCE` in [trivandrumSpots.ts](../src/explore/trivandrumSpots.ts).

After regeneration, run `npm.cmd --prefix web run test -- routing.test.ts` from the repository root. Verify the Napier–Gallery and Napier–Zoo routes and inspect any new connection across Museum Road before changing the palace test. Check the entrance locations on site before using them for visitor navigation.

## Regenerating the extracts

From `web/`, after `npm ci`, run `node scripts/basemap.mjs <directory>` with the following input files in that directory.

- `museum.json` is the [OpenStreetMap map extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=76.949,8.502,76.965,8.518) for the museum quarter. The script keeps roads, buildings and selected land cover and omits editor metadata.
- `{x}-{y}.pbf` are decoded (uncompressed) tiles from `https://tiles.openfreemap.org/planet/20261122_124456_pt/12/{x}/{y}.pbf` for x = 2919–2925 and y = 1948–1953 inclusive. For newer snapshots, use the tile URL from [OpenFreeMap TileJSON](https://tiles.openfreemap.org/planet). Minor streets are limited to the central area.

Regeneration is optional. Changes to the underlying map data can alter the results.

## Museum Walk miniatures

The map and exterior viewer share [three local meshes](../src/explore/miniature.ts). They are hand-built architectural illustrations. Their locations, orientations and approximate proportions use these references.

- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), India quadkey `123321123`, February 2026 release, [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/). The satellite-derived detections near Napier are fragmented. The three groups guided the central hall and flanking wings. Two detections at the gallery informed the angle and placement of its southern pavilion. Neither location had usable height estimates.
- [Napier Museum](https://www.openstreetmap.org/way/28188229), [gallery](https://www.openstreetmap.org/way/391890161), [southern pavilion](https://www.openstreetmap.org/way/391890160) and [Kanakakkunnu Palace](https://www.openstreetmap.org/way/136626524) outlines from © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The mapped museum outline sets the diagonal axis. The palace uses the mapped twin curved bays because the satellite dataset lacked a matching palace outline.

The renderer rotates local coordinates into the map at each site. Roof slopes, heights, windows, landscaping and pedestrian paths are artistic approximations. The map exaggerates the figures for visibility. Low, moderate and high show 3, 7 and 12 animated figures respectively. They represent bands of occupancy. They do not track individuals or use camera frames.

These models require WebGL 2 and run locally without imagery requests. Only the optional Satellite basemap fetches online imagery. The 2D walk remains available without WebGL, and the exterior viewer uses simplified canvas models on those devices.
