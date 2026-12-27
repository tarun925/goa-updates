# Stage 11 · Coastal atmosphere

## Daytime and golden hour

Each pair uses the same inspection camera. Daylight is on the left and golden hour is on the right. Captures use the maximum scattering and shaft settings to make the change easier to see. The standard shaft strength in the app is 0.85 and the lower-memory setting is 0.45.

### Miramar shoreline
![Coast](coast.webp)

### Light through the palms
![Palms](palms.webp)

### Road and building visibility
![Road](road.webp)

## Stage 10 and Stage 11

The left side shows the original and the right shows the new atmosphere, with a frozen water clock.

### Daylight
![Daylight before and after](day.webp)

### Golden hour
![Golden hour before and after](sunset.webp)

## Implementation

The material shaders calculate optical depth from view depth and surface elevation. Subtracting the elevated map camera's distance to the central ground plane prevents haze from blanketing the overhead view. The fog ramp starts 36 m beyond the focus depth. Over water a second falloff softens the horizon. The existing sun direction, horizon colours and elevation control the warm tint.

A single filtered shadow lookup approximates shaft visibility partway to sun-facing surfaces at low camera heights. The lighting follows actual shadow casters including palms. This surface approximation cannot draw free-standing beams against empty sky. No ray marching, extra render targets or new draw passes. The Canvas fallback, route and warning overlays are unchanged.

Use `environment.setAtmosphere(0)` to disable all effects or a value up to 1 to adjust intensity. `environment.setShafts(0)` disables only the directional highlight. The standard atmosphere setting is 1. These presets are illustrative, independent of live weather.

## Reproduce

Serve dist locally with Chromium and playwright-core available. Use the same script against the previous release for Stage 10 captures.

```sh
node scripts/check-atmosphere.cjs http://localhost:8000/ /tmp/air
AIR=0 node scripts/check-atmosphere.cjs http://localhost:8000/ /tmp/no-air
LIGHTING=1 node scripts/check-webgl.cjs http://localhost:8000/ /tmp/ui
```

Across the six 960 × 640 inspection views the bottom 135 pixel rows of the original PNGs matched Stage 10 exactly. Draw calls and triangle counts matched in every pair. These checks cover the sampled views only. A 25-frame ride scrub measured 0.65 FPS in software-rendered Chromium with concurrent work. This does not measure physical device throughput or isolate the cost of scattering.
