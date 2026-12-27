# Road alignment during map browsing

Each pair shows a 29 px right, 128 px downward drag at the same starting centre (215 m east, 237 m north of the map origin). Read left to right. The top row is Stage 02 at 08af526. The bottom row is the fix. The cameras share the same tilt, bearing, zoom, centre and input gesture. The fixed camera uses parallel projection during browsing so equal distances stay the same size across the screen.

## Maximum zoom, 7.5×

![Close road view before and after a drag](zoom-0.jpg)

## Minimum zoom, 0.55×

![Zoomed out before and after a drag](zoom-5.jpg)

## Findings

The road vertices were stable. The perspective camera magnified points toward the bottom of the screen, while the drag handler assumed a constant scale. The same test cross-section grew from 40.98 to 55.46 CSS px at maximum zoom and from 3.00 to 4.07 at minimum zoom. The new tilted orthographic view preserves the existing roads, angles, landmarks and height model. Distant objects look larger than in the previous perspective view. The ride uses its original perspective camera, including while paused.

The new sample widths matched before and after dragging in WebGL and Canvas at 7.50, 5.77, 4.44, 3.41, 1.00 and 0.55 zoom. The tests compare the projected positions of five points within 0.01 CSS px. Panning still stops at the existing pilot bounds. The fallback draws dashed lines using cumulative path length. Pinching follows the two-finger midpoint and uses the original span to avoid zoom drift at the limits. Wheel scrolling pans after exploring or changing zoom, and Ctrl/Command-wheel zooms around the cursor. The untouched home view keeps the scroll-to-ride shortcut.

## Verification

Serve dist over HTTP. With playwright-core and CHROMIUM configured as in the previous stages, run `node scripts/check-pan.cjs http://localhost:8080/ /tmp/pan`. Set SOFTWARE=1 for SwiftShader. The test exercises a 390 × 844 mobile viewport, drag, pinch, zoom-limit translation, wheel pan, ride entry and exit. The existing WebGL runner also exercised the 1440 × 900 desktop layout and Canvas fallback on context loss. The 25-frame software scrub measured 1.67 updates/s. Physical phones and hardware GPU frame rates remain untested.

Ride, alerts, directions, intro, geometry and terrain checks passed. Application edits are confined to dist/map.js, dist/app.js and dist/environment/renderer.js. No change to geographic data or zoom limits.
