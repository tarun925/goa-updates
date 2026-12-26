# Stage 02 · Miramar and the Mandovi waterfront

Stage 01 (`ae7c503`) appears on the left of each pair. Stage 02 appears on the right. Each view uses the same 390 × 844 CSS pixel mobile viewport, 0.23 radian bearing, 0.878 radian tilt, centre, zoom and reduced-motion setting. Panning leaves the visitor preset at Miramar.

### Miramar Beach

![Miramar Beach before and after](coast-0.jpg)

### Mandovi waterfront at Campal Promenade

![Campal before and after](coast-1.jpg)

### Miramar foreshore and beach access path

![Near beach before and after](coast-2.jpg)

### Mandovi bank and promenade paths

![Near river bank before and after](coast-3.jpg)

## Where the terrain comes from

**The height model is illustrative.** The original project maps metres east and south of 73.809° E, 15.4833° N. The terrain uses the same coordinates, all 177 shoreline points and the existing land cover, channels, streets, plots and clipped road cache. The project source is [region.js](../../dist/region.js), with the [original attribution and ODbL terms](../../README.md#attribution). Map data © OpenStreetMap contributors. The derived terrain cache retains those terms. No new external elevation tiles or images are distributed.

The review found no verifiable, openly reusable bare-earth survey at the scale of this corridor's beach slopes and kerbs. [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) is a globally available surface model with approximately 30 m sampling under its [free licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf). Buildings and vegetation can affect those heights. That scale cannot resolve the narrow bank, paths or shallow dunes. [Survey of India](https://onlinemaps.surveyofindia.gov.in/) is a possible source for future ground control. Verify survey date, resolution, vertical datum, tidal reference and redistribution rights before adopting a local dataset.

The 1 m surface texture and 2 m height posts describe rendering resolution only. The streets define the local zero. The synthetic surface ranges from −1.22 m to +0.62 m, with a nominal estuary level of −1.20 m. These values have no surveyed vertical datum. They must not be used for flood, erosion-rate, tide, accessibility or engineering decisions.

## What changed

- The renderer uses 128 m terrain tiles. Near views use 2 m samples on uneven surfaces. Far views simplify interiors to 8 m, retain dense transitions to level ground and stitch their boundaries. Uniform tiles share one draw call. Frustum tests limit construction, and distant unused geometry is disposed.
- The existing shoreline polygon still defines the estuary. A damp band, a narrow submerged sediment margin and irregular high-water marks soften the visual edge. Embankment faces connect elevated paths to the estuary where necessary. Long, straight source segments remain in the geometry. Sediment colours may cross an edge by a texel during filtering.
- The offline generator confines low dunes to the landward sand margin. It uses seeded noise at 57, 17, 5 and 1 m scales, with protective masks for built ground. A nine-step runoff pass transports water and sediment over exposed foreshore and vegetated drain edges. Its largest local changes were about 3 mm of incision and 5 mm of deposition before rounding. These affect surface colour and can fall below the 1 cm mesh quantisation. No catchment survey, tidal model or erosion forecast is implied.
- Roads and structures retain their original grade. Tree placement, GPS and ordinary place anchors sample the elevation field. Existing label offsets and elevated landmark pins remain. The fine height sampler can differ slightly from the simplified mesh in distant views.
- Ground data adds about 556 KiB for the full WebP and gzip height cache, or about 342 KiB using the smaller texture. The 1536 × 2048 texture is selected when reported device memory is at most 4 GB or the maximum texture dimension is below 4096. The 3072 × 4096 version can occupy roughly 64 MiB with RGBA mipmaps. Some browsers do not expose device memory.
- Only the WebGL ground changed visually. The Canvas fallback, ride logic, alerts, map data, navigation graph and public controls remain in place. Dynamic water, advanced lighting and new vegetation models are outside this stage.

## Checks and performance

| View | East, south in m | Zoom | Stage 01 triangles | Stage 02 triangles | Stage 02 calls |
| --- | --- | ---: | ---: | ---: | ---: |
| Miramar | −154, 58 | 1.75 | 82,616 | 161,245 | 80 |
| Campal | 123, −574 | 2.1 | 85,012 | 123,884 | 54 |
| Beach access | −192, 105 | 4.3 | 61,173 | 105,409 | 38 |
| Mandovi bank | 465, −826 | 3.8 | 68,512 | 90,621 | 31 |

Headless Chromium 138 used SwiftShader software WebGL on a shared host. A short 25-update scrub from 375 to 423 m averaged **2.05 updates/s before and 1.66 after**. This single-run comparison includes frame scheduling and preparation. It falls short of the 30/60 FPS targets. Physical phones and hardware GPU frame rates remain untested.

The browser check exercised the 390 × 844 ride and 1440 × 900 overhead layout. The maximum projection difference for tested in-view ground anchors was below 0.001 CSS pixels. Context loss returned to Canvas. A separate 360 × 800 browser test with simulated 2 GB device memory requested the small texture. Blocking the height cache also returned to Canvas.

The terrain test sampled 1,060,730 road-surface ring positions and 159,723 building perimeter positions at intervals of at most 1 m. All were on the zero grade. Five representative patches passed area and winding checks with 19,630 near and 12,560 distant triangles in total. These checks establish consistency with the application geometry. Field accuracy remains unknown. Ride, directions, alerts, intro and Stage 01 geometry checks passed.

## Review and reproduction

Serve the static site with `python -m http.server 8080 --directory dist`. In the browser console, `environment.setTerrain(0.5); environment.setGrain(0.5); repaint()` adjusts relief detail and fine surface grain independently from 0 to 1. At zero the base beach and drainage profiles and baked colours remain. Architectural detail is separate. Use `?renderer=canvas` for the original fallback.

For optional regeneration run `python scripts/terrain.py` from the project root after preparing roads.bin. Tested with NumPy 2.3.5, SciPy 1.17.0 and Pillow 13.0.0. The script writes the two local WebP textures and terrain.bin. The latter holds two gzip-compressed signed centimetre grids in a single stream, base then relief, each 1537 × 2049 posts starting at (−768, −2176).

Run `node scripts/check-terrain.mjs`, `node scripts/check-geometry.mjs` and the four CJS checks for ride, directions, intro and alerts. For camera comparisons use playwright-core, point CHROMIUM at a browser, serve Stage 01 on port 8081, and run `COAST=1 SOFTWARE=1 node scripts/check-webgl.cjs http://localhost:8080/ /tmp/results http://localhost:8081/`. Omit SOFTWARE on hardware. The two screens per view are combined horizontally for review.

### File index

- [Scene](../../dist/environment/scene.js), [renderer](../../dist/environment/renderer.js), [terrain](../../dist/environment/terrain.js) and [app](../../dist/app.js)
- [Height grid](../../dist/environment/terrain.bin), [full texture](../../dist/environment/ground.webp) and [smaller texture](../../dist/environment/ground-lite.webp)
- [Offline generation](../../scripts/terrain.py), [terrain tests](../../scripts/check-terrain.mjs) and [camera tests](../../scripts/check-webgl.cjs)
