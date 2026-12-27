# Goa Live · Final visual audit

All five locations use the pilot's mapped roads, building footprints and coastline. Roof details, planting and atmospheric conditions are illustrative. The ride and alerts remain simulated. See the [data notes and attribution](../../README.md).

**Reading each comparison**  
The first image pairs the original Canvas prototype on the left with Stage 13 on the right. The original halves come from the [Stage 01 review](../stage01/README.md), captured at commit 130c620. Both sides use 390 × 844 portrait framing at the same centre, bearing, tilt and zoom. The second image compares Stage 12 and Stage 13 at matching 960 × 640 inspection cameras, with the clock frozen. These lower viewpoints are for inspection only.

[Beach](#miramar-beach) · [Roundabout](#miramar-roundabout) · [Promenade](#campal-promenade) · [Academy](#kala-academy) · [Church](#santa-inez-church) · [Test results](#test-results)

## Miramar Beach

1. The far water ended at a distinct line. Long paths now converge towards the actual sky horizon colour.
2. Foam formed a regular bright ribbon. The wash now varies in width along the existing shore and fades when unresolved.
3. The sand looked flat. The damp band now has broken patches and small windrows that disappear at subpixel scale.

![Original and final Miramar Beach](beach-mobile.webp)
![Stage 12 and 13 shoreline](beach-detail.webp)

## Miramar roundabout

1. The island was an unbroken disc of grass. Deterministic, low ornamental planting stays inside the mapped median.
2. The uniform turf had little variation around plants. Two subtle, darker bed zones follow the planting.
3. Fine asphalt detail competed with lane markings at distance. Normal perturbations and material contrast now fall away with pixel coverage. The lane centre lines are unchanged.

![Original and final roundabout](circle-mobile.webp)
![Stage 12 and 13 island and markings](circle-detail.webp)

## Campal Promenade

1. Distant ripples broke into bright speckles. Surface slope now tapers with the projected water footprint.
2. Rooftop tanks read as bare cylinders. Bases, covers, local ribs and supply risers give them scale.
3. Mid-distance palms shared one silhouette. Two seeded mesh variants now persist into the middle distance. Multisample alpha coverage softens frond edges on supported devices.

![Original and final Campal](campal-mobile.webp)
![Stage 12 and 13 promenade and estuary](campal-detail.webp)

## Kala Academy

1. The large roof lacked a defined perimeter. A low coping follows its mapped outline.
2. The entrance was hard to distinguish from the long colonnade. Shaded timber doors and a canopy articulate the existing steps.
3. The gallery and upper roof appeared flat. Horizontal sunshades and small roof ribs break up their long surfaces.

![Original and final academy](academy-mobile.webp)
![Stage 12 and 13 academy](academy-detail.webp)

## Santa Inez Church

1. The nave had a flat top next to a pitched wing. A pitched nave and ridge now join the two roof volumes.
2. The arched windows appeared painted onto the facade. Segmented reveals and upper louvres give them depth.
3. The central door was indistinguishable from the windows. Recessed timber leaves and a threshold distinguish the entrance.

![Original and final church](church-mobile.webp)
![Stage 12 and 13 church](church-detail.webp)

## Rendering and camera

- Depth and height drive a linear-light blend that gradually lowers saturation and contrast at distance. AgX handles filmic tone mapping. Day and sunset use preset exposure. An analytic solar halo provides restrained highlight bloom without a full-screen blur. No photographic depth of field, vignette, motion blur or film grain was added.
- The surface atlas uses trilinear mip filtering and up to 2× anisotropy. The renderer requests multisampling. The existing snapped shadow projection now has hysteresis at zoom boundaries.
- The follow camera interpolates nearby route samples symmetrically over a 12 m span. The GPS marker, distance checks and warning schedule still use the actual position. Browsing keeps its fixed-scale projection. The ride retains perspective.
- For development, call `environment.setAerial(v)` or `environment.setBloom(v)` with a value from 0 to 1, then `repaint()`. The existing atmosphere, shadow, lighting, water, foliage and motion controls remain available.

## Test results

| Speed | Simulated time | Distance | WebGL and Canvas |
| --- | ---: | ---: | --- |
| 1× | 148.9 s | 2,150.3 m | Reached church, all alerts |
| 1.5× | 99.3 s | 2,150.3 m | Reached church, all alerts |
| 2× | 74.5 s | 2,150.3 m | Reached church, all alerts |

The route tests advance all playback ticks at a virtual 60 Hz. The browser renders nine checkpoints per trip per renderer, including the end. This measures playback logic separately from throughput. The voice and chime test runs separately. Recorded cue leads ranged from 967 to 1,017 ms.

- Checked 390 × 844 portrait mobile emulation, 1440 × 900 desktop, explicit Canvas mode and WebGL context-loss recovery. The 30 m warning stayed visible under all three lighting presets.
- Projected GPS error at sampled ride checkpoints was below 0.001 CSS pixel. Road width stayed fixed through pans at six zoom levels from 0.55 to 7.5. Pinch, scroll, ride entry and exit passed.
- Terrain checks returned zero grade mismatches at 159,723 footprint samples and 1,060,730 road-edge samples. Geometry checks covered all 2,207 footprints, 853 road/path segments and courtyard triangulation. The mapped data and height sources have not changed. Visual checks cannot certify the real-world heights or exclude every intersection artefact.
- The 25-frame browser scrub reported 0.91 FPS for Stage 12 and 1.35 FPS for Stage 13 on software WebGL. These are single runs with variable system load, measuring callback throughput. They cannot establish a speedup or hardware frame rate. The five mobile views added 2 draws each and 68–1,124 triangles per frame. A physical phone and desktop GPU performance test is still needed.

## Reproduce

From the repository root, run the bundled Node checks. Browser checks require playwright-core and Chromium. Serve dist locally on port 8080.

```sh
node scripts/check-ride.cjs
node scripts/check-alerts.cjs
node scripts/check-directions.cjs
node scripts/check-intro.cjs
for check in geometry terrain plants sun motion; do node scripts/check-$check.mjs; done
node scripts/check-complete-ride.cjs http://localhost:8080/
node scripts/check-pan.cjs http://localhost:8080/
LIGHTING=1 node scripts/check-webgl.cjs http://localhost:8080/ /tmp/layout
node scripts/check-final.cjs http://localhost:8080/ /tmp/locations
```
