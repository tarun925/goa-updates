# Goa Live

Mobile tourist map prototype for the Panaji shoreline. No API keys, backend, build step or paid feed.

## 3D environment

Three.js renders the mapped pilot with local assets, adaptive detail and a Canvas fallback. The [final visual audit](docs/stage13/README.md) includes the five original-to-final comparisons, development controls, checks and performance limitations. The original renderer can also be selected with `?renderer=canvas`.

## Ride preview

Open in portrait. Tap **Preview ride** for the accelerated 2.15 km Miramar → Campal → Santa Inez journey. The ride slows on approach to hazards, stays on the main road at Kala Academy and zooms in for the arrival at Santa Inez. Tap the speed control to cycle between 1×, 1.5× and 2×. Pause and swipe up or down on the map or drag the distance slider to present at your own pace. Tap a warning or landmark for details. The location menu switches the visitor's position. Layers changes between a tilted perspective and an overhead plan.

Two fictional Campal activities appear on the left of the route between the slow traffic and Kala Academy. Look for the sunset DJ set around 1,260 m and the night market around 1,420 m. Tap a map label to pause and read the details. These sample events use no audio or live listings.

## Run or deploy

Serve the static directory with `python3 -m http.server 8080 --directory dist`. Import the repository root into Vercel using the included vercel.json. No environment variables are needed. Device location requires browser permission and HTTPS or localhost. GPS positions are processed locally in the pilot and never sent to a backend. Tapping Preview ride enables audio for each new ride. Five simulated road hazards each get a one-second double chime followed by an English prompt, sped up by 9% with pitch preserved. The first chime plays before departure. Later cues use the route speed profile and playback rate to anticipate the 200 m threshold. The speaker mutes both sounds for the current ride. Pausing or seeking stops audio immediately. Manual scrubbing shows alerts directly without a chime. Browser speech synthesis is a fallback. Warnings appear up to 200 m ahead and intensify within 50 m. Alerts operate only in the foreground during the simulated ride.

## Data confidence

- **Mapped** — 853 road and path segments, shoreline, land cover and 43 individual trees come from OpenStreetMap. The map combines 528 OpenStreetMap building outlines with 1,679 additional satellite-detected footprints from Microsoft. Derivation includes filtering, clipping and simplification. Coverage and placement may be incomplete or inaccurate.
- **Estimated** — of 2,207 building outlines, 46 use mapped floor counts at 3.2 m per level, 1,900 use the median of valid interior samples from Google Open Buildings Temporal 2023 and 261 use footprint-size defaults. These estimates are unsuitable for measuring individual buildings.
- **Illustrated** — the canvas renderer draws extruded polygons, roofs, windows, road markings, additional trees and cars. Kala Academy and Santa Inez Church have custom landmark models. Images are generated. No photographic 3D mesh is included.
- **Simulated** — all road alerts, congestion, work sites, crossings and vehicle movement are presentation scenarios. No live traffic or government feed is connected. Do not use for navigation.
- **Device** — optional position updates near the route. Choosing a preset or starting the ride stops GPS. Card distances are straight-line estimates. Ride distances follow the fixed trace.

## Attribution

The derived map database in [dist/region.js](dist/region.js) is distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.
- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), India quadkey 123303002, [CDLA Permissive 2.0](dist/microsoft-LICENSE.txt).
- [Google Open Buildings 2.5D Temporal](https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1), 2023 height estimates, ODbL 1.0. Contains modified Copernicus Sentinel data (2023).
- Icons by [Lucide](https://lucide.dev), see [license](dist/lucide-LICENSE.txt).

## Development

Run `node scripts/check-ride.cjs` from the repository root to check the ride. The data is already bundled. To refresh it, use Python 3 with Shapely 2.1, numpy, pyproj, rasterio and tifffile, plus curl and a filesystem supporting sparse files. The following commands use temporary paths in /tmp. Source updates can change counts. Review the coastline way IDs and the route before publishing a refresh.

```sh
curl -fsSL 'https://api.openstreetmap.org/api/0.6/map?bbox=73.79,15.45,73.84,15.50' -o /tmp/goa.xml
curl -fsSL 'https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv' -o /tmp/links.csv
curl -fsSL "$(grep '^India,123303002,' /tmp/links.csv | head -1 | cut -d, -f3)" -o /tmp/ms.gz
python3 scripts/heights.py
python3 scripts/prepare.py
```

## Opening film

The opening sequence is an eight-second, silent camera tour in four two-second clips of four original Blender miniatures. The beach, church, lighthouse and street are artistic interpretations. The map loads behind the welcome screen. Skip intro dismisses the film as soon as the map is ready. Reduced motion and blocked autoplay use a WebP contact sheet. All media is served locally with the site.

Run `node scripts/check-intro.cjs` to verify the timeline and skipping. Run `node scripts/check-alerts.cjs` to check the simulated voice prompts. To re-render the bundled intro using Blender 4.3 and FFmpeg with libx264 and WebP support, run the following from the repository root.

```sh
frames=$(mktemp -d)
for scene in 0 1 2 3; do
  blender -b -t 8 -P scripts/intro.py -- "$scene" 0 59 "$frames"
done
sh scripts/encode-intro.sh "$frames"
```

## Destination previews

The chevron collapses the nearby cards. Panning orders cards by distance from the map centre while distances and directions still use the visitor pin. Use Location options to opt into foreground device GPS. Start takes a snapshot and stops the watch before animating the route.

The derived OpenStreetMap road network and named places in dist/streets.js are also distributed under ODbL 1.0. Regenerate with python3 scripts/streets.py using the same /tmp/goa.xml extract. The planner respects encoded one-way edges and filters common access restrictions. It does not model turn restrictions, closures, entrance access or live traffic. Start and end connectors are approximate straight-line gaps. All trips are illustrative. Device speech handles destination announcements where available.

Run node scripts/check-directions.cjs to check the three preset origins.

### 3D details
The original vehicle and rooftop designs in scripts/models.mjs use [Sculta](https://github.com/wrong-nebula/sculta) at build time. Run `npm install --no-save --ignore-scripts sculta-3d@0.5.1` then `node scripts/models.mjs > dist/models.js` from the project root. The mobile client projects the precomputed meshes onto the map. Traffic on individual road segments, roof details, vegetation and coastal effects are illustrative. The Canvas fallback retains flat ground. Vehicle positions are simulated.

### Stage 02 terrain

See [the coastal comparisons and validation notes](docs/stage02/README.md). The WebGL view uses a local terrain mesh. Elevations, sand, erosion, embankments and drainage profiles are illustrative. Use the bundled files as supplied. After changing map sources, regenerate roads first with `python scripts/road-surface.py`, then terrain with `python scripts/terrain.py`. Map derivatives retain the database attribution and licence above. Run `node scripts/check-terrain.mjs` to check surfaces and road contact.

### Regional SolarPlot map
Open **Explore North Goa in 3D** from the map controls or Map layers. This is a
separate, lazy-loaded view of the supplied circular export (15 km diameter,
7.5 km radius, about 177 km²; centered at 15.51555 N, 73.81439 E). The detailed
Panaji ride and simulated alerts remain unchanged. Coordinates use a local
metre approximation; the source has no explicit georeferencing sidecar.
The overview loads a height grid and a raster drawn from source geometry;
at closer zoom the viewer streams 1.5 km indexed 3D mesh tiles. Ground,
water, green areas, sand, roads, buildings and roofs are included. Individual
tree meshes, north arrow and solar path are omitted for mobile performance.
Building heights and roofs may be estimated by the exporter. The GPS marker
is an opt-in browser watch stored only in memory, stops on exit, and reports
outside coverage. This is not a surveyed or live-traffic navigation map.

Source: SolarPlot export provided by the project owner. Map data ©
OpenStreetMap contributors (ODbL), additional building outlines from
Overture Maps Foundation, terrain from AWS Terrain Tiles. See the in-app
attribution. To regenerate from the source ZIP, run
`python scripts/solarplot.py path/to/export.zip` with numpy, scipy and Pillow
installed. The raw ZIP and OBJ are not deployed.
