# Stage 03 · Tropical foliage

The left image in each pair is the Stage 02 pan fix (e9662de). The right image shows Stage 03. These 960 × 640 WebGL captures use identical inspection cameras with a plain background. The close and street views use the test harness only. The public interface keeps its tilted map and ride cameras.

## Miramar coconut canopy

![Palm detail before and after](crown.jpg)

## Street view at 1.8 m

![Street planting before and after](street.jpg)

## Miramar aerial view

![Aerial canopy before and after](aerial.jpg)

## Placement and confidence

The existing region.js and roads.bin supply the geographic inputs. [Source attribution and licensing](../../README.md#attribution) apply to the derived planting.bin database, including © OpenStreetMap contributors under ODbL 1.0. Species, age, height, crown form and all additional planting are illustrative. The source has 9,088 tree records, including 43 with the mapped flag. All 43 original coordinates remain in both datasets. Three fall inside modeled road or pavement surfaces, so the WebGL layer suppresses them pending review at (602.9, −668.6), (638.8, −646.9) and (622.5, −659.6) metres east and south. The other 40 retain their source positions, including 21 within the more conservative synthetic planting buffer.

The offline generator retains 6,445 compatible synthetic records and adds 19,918 vegetation records from land cover and 8,867 from roadside zones. The total of 35,273 includes grass and shrub clumps. It checks new root locations against building outlines, water, beach, channels, parking, road and pavement polygons, landmarks, events, shared junctions, traffic signals and the Miramar circle. Species-dependent spacing protects the ground footprint. Crowns can overhang their planting zones. Park polygons may include pitches or playgrounds because the original source grouped them together. Field placement is unverified.

## Rendering

- [Botany](../../dist/environment/botany.js) generates the shared cutout atlas and deterministic templates. Palms have bent tapered trunks with ring textures, segmented arching fronds, near-field leaflet geometry and senescent leaves. Broadleaf and casuarina forms use branching stems and intersecting sprays. The nine families include coconut, areca, mango, banyan, rain tree, casuarina, shrubs, ornamentals and grass.
- [Foliage](../../dist/environment/foliage.js) groups records into 64 m cells. Frustum culling and screen-size estimates feed near, medium and distant InstancedMesh batches. The ornamental and ground layers drop out at distance. Soft contact shading uses one shared batch. Hard detail transitions can be visible while zooming. Close models remain stylised and leaf clusters use textured geometry.
- [Renderer](../../dist/environment/renderer.js) and [scene](../../dist/environment/scene.js) replace the WebGL billboard layer. The existing Canvas fallback keeps the original lightweight artwork. Set `environment.setFoliage(0.5); repaint()` in the console to vary density and detail from 0 to 1. Zero retains a sparse distant canopy. `environment.plants.stats` reports the visible batches.

## Performance and verification

| View | Visible plants | Foliage calls including contact | Total triangles before | Total triangles after |
| --- | ---: | ---: | ---: | ---: |
| Crown | 510 | 26 | 115,198 | 182,520 |
| Street | 1,724 | 23 | 296,514 | 357,420 |
| Aerial | 493 | 16 | 165,996 | 191,282 |

Chromium 138 with SwiftShader on a shared host averaged 1.92 updates/s during a 25-frame manual ride scrub from 375 to 423 m. This software measurement falls below the targets. Phone and hardware GPU performance remain unverified. The tests exercised a 390 × 844 mobile viewport and a 1440 × 900 desktop viewport. The projection check, Canvas recovery on context loss, navigation, ride, terrain, alert, intro, building geometry and plant checks passed.

Serve dist over HTTP. No build or API key is needed. To regenerate the committed [planting cache](../../dist/environment/planting.bin), run `python scripts/planting.py` with Shapely 2.1.2. Run `node scripts/check-plants.mjs` to check mapped coordinates, species, model determinism and geometry. With playwright-core and CHROMIUM configured, run `node scripts/check-foliage.cjs http://localhost:8080/ /tmp/views`. Use SOFTWARE=1 for SwiftShader. Repeat on the parent commit using the same harness for comparisons. The harness overrides camera parameters in the browser only.
