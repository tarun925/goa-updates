# Goa Live

Mobile tourist map prototype for the Panaji shoreline. No API keys, backend, build step or paid feed.

## Ride preview

Open in portrait. Tap **Preview ride** for the accelerated 2.15 km Miramar → Campal → Santa Inez journey. The ride slows on approach to hazards, stays on the main road at Kala Academy and zooms in for the arrival at Santa Inez. Tap the speed control to cycle between 1×, 1.5× and 2×. Pause and swipe up or down on the map or drag the distance slider to present at your own pace. Tap a warning or landmark for details. The location menu switches the visitor's position. Layers changes between a tilted perspective and an overhead plan.

## Run or deploy

Serve the static directory with `python3 -m http.server 8080 --directory dist`. Import the repository root into Vercel using the included vercel.json. No environment variables are needed. Device location requires browser permission and HTTPS or localhost. GPS positions are processed locally in the pilot and never sent to a backend. Voice alerts depend on browser speech synthesis.

## Data confidence

- **Mapped** — local street, coastline, land use and simplified building geometry from OpenStreetMap. The fixed demonstration trace includes the approach to Kala Academy. Points of interest and model placement are approximate. Card distances are straight-line distances and the ride uses metres along the trace.
- **Illustrated** — canvas projection of 3D buildings. Footprints are simplified to rectangles, heights are estimated or exaggerated, and additional buildings, vegetation, cars, two landmark models and generated destination images are illustrative.
- **Simulated** — all road warnings, congestion, speed breakers, work sites and ride movement. There is no live traffic, government validation, enforcement feed or verified inventory of installed speed breakers. This independent prototype is for presentations only. Do not use for navigation.
- **Device** — optional position updates near the route. Selecting a preset or starting the ride stops GPS. No background tracking.

## Attribution

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived map database in dist/region.js is distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The snapshot used the [Panaji bounding box](https://api.openstreetmap.org/api/0.6/map?bbox=73.79,15.45,73.84,15.50). To regenerate, provide this OSM XML as /tmp/goa.xml and run `python3 scripts/prepare.py` from the repository root with Shapely 2 installed. Review the coastline way IDs if source geometry changes. The app loads bundled data only.

Icons by [Lucide](https://lucide.dev), see dist/lucide-LICENSE.txt.
