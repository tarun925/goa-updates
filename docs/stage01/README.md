# Goa Live · Stage 01 geometry review

The original Canvas renderer at commit 130c620 is on the left. The new Three.js renderer is on the right. Both use the same 390 × 844 viewport, 0.23 radian bearing, 0.878 radian tilt, local centre and zoom, with reduced motion for repeatability. The GPS dot and header still refer to the Miramar visitor preset as the camera moves. Water, ground cover and lighting are deliberately simple at this stage.

| Camera | East, south (metres) | Zoom | Draw calls | Triangles |
| --- | --- | ---: | ---: | ---: |
| Miramar Beach | −154, 58 | 1.75 | 45 | 82,616 |
| Miramar roundabout | 10, 2 | 3.25 | 45 | 139,704 |
| Campal Promenade | 123, −574 | 2.1 | 32 | 85,012 |
| Kala Academy | 935, −1225 | 3.8 | 30 | 84,186 |
| Santa Inez Church | 1241, −867 | 5.6 | 51 | 155,649 |

## Miramar Beach

![Miramar Beach](view-0.jpg)

## Miramar roundabout

![Miramar roundabout](view-1.jpg)

## Campal Promenade

![Campal Promenade](view-2.jpg)

## Kala Academy

![Kala Academy](view-3.jpg)

## Santa Inez Church

![Santa Inez Church](view-4.jpg)

## Desktop overhead and mobile ride

![Desktop overhead and mobile ride controls](controls.jpg)

## Findings

- Headless Chromium 138, software WebGL through SwiftShader. In a short 25-frame manual scrub from 375 to 423 m, the final test averaged 1.73 updates per second. This includes CPU/GPU work on a shared software-rendering host. It falls short of the targets. Physical phone and hardware GPU performance are unknown.
- In-frustum ground anchors matched the original projection to within 0.001 CSS pixels in the five comparison views. HTML marker collision rules and label offsets still apply. Context loss was explicitly tested. The renderer returned to Canvas.
- The ride, directions, intro and alert checks passed. A separate geometry check exercises a synthetic courtyard and verifies finite mesh positions in three neighbourhoods.
- The only source of horizontal building geometry is region.js. All 2,207 records are included. The source has exterior rings only. The new triangulator accepts interior rings at field 7 when available. Missing courtyards cannot be reconstructed. The height inputs are mapped levels, satellite estimates or defaults. Architecture, tower profiles, rooftop fixtures, gates and steps are illustrative.
- The offline road cache combines 853 width-aware paths, preserving the mapped centreline network in region.js and the routing graph in streets.js. Buffered surfaces, junctions and planted islands are clipped at buildings. The offline script checks for positive-area intersection before centimetre quantization. Markings, kerbs, walkways and islands are interpretations. Individual decorative protrusions have not been surveyed or exhaustively checked.
- The land plane is flat. Existing tree artwork is reused. Detailed material, wind, water and lighting stages are deferred. Simplified landmark geometry uses local placement frames in landmarks.js for future model replacement. No GLB assets or loaders are required.

## Reproduce

Serve dist over HTTP. Three.js r180 and its MIT license are under dist/vendor. ES modules load locally. Unsupported WebGL 2 or gzip stream decoding, module failure and context loss leave Canvas available. Use `?renderer=canvas` for a forced fallback. Set `environment.setDetail(0.5); repaint()` in the console to adjust architectural detail from 0 to 1. Building shells stay present at zero.

Run `node scripts/check-geometry.mjs` and the existing check-ride, check-intro, check-alerts and check-directions CJS scripts. For optional browser QA install playwright-core outside the production site. Set CHROMIUM to a local executable and optionally SOFTWARE=1. Run `node scripts/check-webgl.cjs http://localhost:8080/ /tmp/results http://localhost:8081/` with the original site on 8081. Omit the second URL for a current-only check.

Only after changing source geography, regenerate the committed gzip road cache with `python scripts/road-surface.py` using Shapely 2.1.2. It derives from the OpenStreetMap and Microsoft map database under the same ODbL terms and attribution documented in the repository README. Normal Vercel deployment serves dist directly.
