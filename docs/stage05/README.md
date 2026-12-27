# Stage 05 · Coastal weathering

Left halves show Stage 04 (7b3d700). Right halves show Stage 05 at the same 960 × 640 inspection cameras. The public map retains its existing layout and camera controls.

## Miramar frontage and balcony edges

![Wall and balcony comparison](wall.jpg)

## Fired tile variation

![Roof comparison](roof.jpg)

## Kerb dust and a flush drain grille

![Drain comparison](drain.jpg)

## Resurfacing and painted lines

![Asphalt comparison](repair.jpg)

## Street view

![Road comparison](road.jpg)

## Plant litter under palms

![Park comparison](ground.jpg)

## Open beach

![Beach comparison](coast.jpg)

## Scope and confidence

The synthetic finishes, repair seams, covers and drain grilles are illustrative. Their locations are generated for visual testing. They supply no safety information, have no collision or hazard triggers and do not represent surveyed assets. The original hazards and navigation overlays are unchanged.

The shader uses height below the eave, wall orientation relative to the existing sun and a canopy mask to estimate exposure. Rain streaks, plaster variation, paint fading, moss and balcony wear use the existing world-space surface textures. Shadow and moisture are approximations. A 4 m context grid represents tree cover, coconut proximity and distance to beach polygons. Leaves, stones and dry fronds are flat texture details. The road mask uses mapped road edges and offset lane centre lines. At 1 m per sample (2 m for the lite renderer), tyre tracks and dust are intentionally broad. Surface patterns can repeat up close.

The three new assets total 417,323 bytes. All patterns are generated locally. The geographic inputs and derived masks retain the [existing database licenses and attribution](../../README.md#attribution), including © OpenStreetMap contributors, Microsoft Global ML Building Footprints and Google Open Buildings height estimates.

## Validation

All 2,664 decal footprints were checked against the stored asphalt and paint polygons after coordinate rounding. The 1,010 drains, 553 utility covers, 571 patches and 530 sealed seams fit inside the asphalt and avoid markings. A single instanced pass adds one draw call and 5,328 submitted triangles across the ten inspection views. The road mask occupies 12 MiB on the GPU or 3 MiB in lite mode, excluding the separate context and litter maps.

Ride, alerts, intro, directions, building geometry, terrain and plant checks passed. Chromium rendered at 390 × 844 and 1440 × 900. The five sampled marker positions agreed within 0.001 CSS px. The lite WebGL and Canvas pan checks retained widths at six zoom levels. Pinch, wheel, ride exit and context-loss recovery passed. The warning at 423 m remained active. The software-rendered 25-step ride scrub averaged 1.08 fps with other tests running. Physical mobile and desktop GPU targets remain unverified.

## Reproduction

Use environment.setWeathering(0.6) in the developer console for all surfaces or environment.setWeathering(0.6, 0.4, 0.8) for buildings, roads and ground respectively. Call repaint() after changes. The controls clamp to 0–1 and default to 1.

No build step is required. Optional offline regeneration uses Python, Shapely 2.1, NumPy, SciPy and Pillow with seed 215941. Run these commands from the repository root. The camera script uses playwright-core, CHROMIUM and optional SOFTWARE=1. Serve the Stage 04 dist on port 8230 and Stage 05 dist on 8231 for the comparison.

```sh
python3 scripts/weather.py
python3 scripts/check-weather-placement.py
node scripts/check-weather.cjs http://localhost:8230/ before
node scripts/check-weather.cjs http://localhost:8231/ after
LITE=1 WEAR=0 node scripts/check-weather.cjs http://localhost:8231/ disabled
```
