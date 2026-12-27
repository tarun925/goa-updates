# Stage 12 · Wind and street life

The mobile interface, navigation, voice, alert logic and mapped road layout are unchanged. All ambient movement is illustrative. It does not report real traffic or any live hazard.

## Movement

- A common onshore direction drives three water normal scales, breaker phase, a launch pennant and instanced vegetation. Gusts are functions of time and location. Root and trunk vertices stay fixed. The foliage depth pass uses the same displacement as the colour pass. Distant foliage stays still.
- The launch follows a closed circuit inside the supplied Mandovi polygon. Its route has no surveyed depth or navigation clearance. Four distant birds circle off Miramar.
- Four walkers follow interior portions of existing footways. Each segment is checked against the offline walking surface. Pedestrians disappear beyond 165 m. The flock is hidden beyond 570 m.
- The original lane slots now mix scooters, hatchbacks, taxis and short buses. Traffic still uses the same deterministic offsets, direction and speed. One-way roads follow their recorded direction. Offscreen vehicles and distant road sections are skipped. Road users are visual models, with no collision or junction simulation.
- The ambient clock excludes hidden time. Reduced motion freezes scenery and suppresses ambient repaints. Intentional navigation still works. The development control `environment.setWind(0)` through `environment.setWind(1)` adjusts wind response. The boat and street activity use their own paths.

## Matching cameras

Stage 11 is on the left and Stage 12 on the right at four seconds. Open the original to inspect small details.

### Miramar palms
![Palms](shore.webp)

### Street
![Street](street.webp)

### Mandovi launch
![Estuary](estuary.webp)

## Reproduce

Run `node scripts/check-motion.mjs` for anchor, wind, left-hand lane, footpath, water boundary and scheduling checks. For browser captures use playwright-core, Chromium, ffmpeg and an HTTP server serving dist. Pass a fresh output directory per run.

```sh
node scripts/check-living.cjs http://localhost:8000/ /tmp/views
LIGHTING=1 node scripts/check-webgl.cjs http://localhost:8000/ /tmp/webgl
node scripts/record-ride.cjs http://localhost:8000/ /tmp/realtime
node scripts/sample-ride.cjs http://localhost:8000/ /tmp/fixed
```

The real-time script records the mobile compositor using its own timestamps. The separate six-second clip steps the ride and environment in 100 ms increments. It plays at 10 FPS independent of rendering speed. Both clips are silent.

## Measurements

Chromium 138 with SwiftShader software WebGL, emulated 390 × 844 mobile screen. The final real-time capture submitted 9 WebGL frames in 18.56 seconds (0.48 FPS). The separate 25-frame ride scrub averaged 0.39 FPS with concurrent rendering. Video encoding rate and compositor samples include held or UI-only frames. These results indicate very slow software rendering. Performance on a physical phone or desktop GPU remains unverified.

The navigation and desktop checks passed at 390 × 844 and 1440 × 900, including the 30 m alert under all three presets and recovery to Canvas. Ride, alerts, directions, intro, sun, geometry, terrain, plants and motion checks passed.
