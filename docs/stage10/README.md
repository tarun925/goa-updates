# Stage 10 · Mandovi and Miramar

Stage 09 on the left, Stage 10 on the right. The 960 × 640 inspection views use matching transforms and a frozen clock. The navigation angle uses a shore-facing test camera. The public ride and controls are unchanged.

### Miramar from above
![Overhead](overhead.webp)

### Navigation angle
![Navigation](navigation.webp)

### Low afternoon light
![Oblique](oblique.webp)

### Mandovi waterfront
![Mandovi](mandovi.webp)

## Rendering and data

The water mesh still follows the original region.js coastline at −1.2 m in the local frame. No boundary or elevation changes. A 2 m shading field derived from the same OpenStreetMap contributor data (ODbL, see project attribution) encodes signed shore distance and proximity to mapped sand. The wet band affects ground colour only. Colour, sediment, wash, apparent depth and waves are illustrative. No bathymetry, tidal observations or live water measurements are used.

Run `python scripts/water.py` with NumPy, SciPy and Pillow to regenerate tideline.webp and the seeded periodic slope and foam texture ripples.png. No runtime network service is needed. The shader uses three travelling normal scales, mip filtering, flow distortion, softened distant breakers, Schlick-style reflection and the existing sky and shadowed sun. Reduced motion freezes the existing animation clock.

Use `environment.setWater(0)` for the old appearance and 1 for the full effect. `environment.setReflections(0)` retains analytic sky reflection. At 1, an additional 384 × 256 mirror pass can capture opaque scenery including cutout plants near visible banks in low perspective views. Limited-memory devices skip it. Automatic selection requires reported memory of 8 GB and eight logical cores, and backs off at reduced rendering scale. The capture reuses the current visible scene, so culled vegetation and distant details may be missing. Browser capability signals are approximate.

## Checks

Serve dist locally and run the following with Chromium and playwright-core available.

```sh
node scripts/check-water.cjs http://localhost:8000/ /tmp/coast
LITE=1 MOTION=1 VIEW=oblique,navigation node scripts/check-water.cjs http://localhost:8000/ /tmp/wash
COAST=1 LIGHTING=1 node scripts/check-webgl.cjs http://localhost:8000/ /tmp/layout
```

No visible gaps or obvious regular tiling in the four final views. In the lower-left water crops (x 30–349, y 390–609), the 99th percentile absolute RGB channel change after 50 ms was 1/255 in both lite cameras. After 1.4 seconds it was 6/255 and 19/255 for navigation and oblique respectively. This samples fixed cameras only.

The 25-frame ride scrub averaged 0.62 FPS on Chromium SwiftShader during concurrent checks. Physical GPU and phone frame rates remain unmeasured. Mobile emulation (390 × 844), desktop (1440 × 900), marker projection, all three warning lighting checks and Canvas recovery passed. Ride, directions, intro, alerts, geometry, terrain, plants and sun tests passed.
