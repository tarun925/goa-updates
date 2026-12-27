# Stage 06 · Coastal sunlight

Each grid uses one fixed camera. The **top row** shows Stage 05 on the left and clear daytime on the right. The **bottom row** shows late afternoon on the left and golden hour on the right. The Stage 05 inspection harness supplies a flat pale sky. Stage 06 uses the rendered sky. Inspection cameras leave the public navigation controls unchanged.

## Miramar street

![Building light and pavement shadows](street.webp)

## Rooftops and carriageway

![Overhead view of the same road at each setting](avenue.webp)

## Palm grove

![Leaf shadows and shaded ground](palms.webp)

## Western shoreline

![Western sky at the beach](coast.webp)

## Navigation

The mobile comparison reads left to right from clear day to afternoon to golden hour.

![Same Campal approach at 375 metres](ride.webp)

## Reproducing the presets

Clear day is the default. In the developer console run the following after the WebGL map loads. The public UI has no lighting switch.

```js
environment.setLighting('sunset')
environment.setShadows(1)
repaint()
```

Use day, afternoon or sunset as the preset name. Shadow strength is clamped to 0–1. The scene uses local X east and Z south. These are illustrative solar angles for Panaji, independent of the device clock, season and weather.

| Preset | Sun azimuth clockwise from north | Elevation | Shadow length for 10 m on level ground |
|---|---:|---:|---:|
| day | 133° | 61° | 5.54 m |
| afternoon | 246° | 30° | 17.32 m |
| sunset | 263° | 13° | 43.31 m |

A directional source and a cool sky hemisphere with ground bounce illuminate buildings, terrain and foliage. The sky gradient uses the inverse camera projection. AgX tone mapping runs on the WebGL environment. The route, map labels, warnings and interface retain their own colours. The existing reflection probe is static. The hemisphere approximates indirect light. No measured sky imagery or new third-party assets were added. Existing [attribution and licenses](../../README.md#attribution) apply, including © OpenStreetMap contributors, Microsoft Global ML Building Footprints and Google Open Buildings height estimates.

## Shadows and limits

One filtered directional shadow map uses 2048² pixels or 1024² in lite mode. Its camera tracks the map focus in whole light-space texel increments. Its width changes between 256, 448 and 768 metres. The map fades near its edges and as the map zooms out. At overview scale subsequent shadow refreshes stop. Ground-level street surfaces only receive shadows. Nearby and mid-distance trees cast through their alpha-tested leaf atlas. The culling margin expands at low sun angles. Small plants and distant foliage omit projected shadows. Filtered shadows approximate soft edges. Fine leaf silhouettes may change at detail transitions.

## Checks

Run node scripts/check-sun.mjs to test the default, directional transforms, shadow lengths, texel snapping, control bounds and both map resolutions. The browser checks require playwright-core and CHROMIUM set to a Chromium binary. With Stage 05 served on port 8246 and Stage 06 on 8245, run

```sh
node scripts/check-lighting.cjs http://localhost:8246/ shots
node scripts/check-lighting.cjs http://localhost:8245/ shots
LIGHTING=1 node scripts/check-webgl.cjs http://localhost:8245/ ui
node scripts/check-pan.cjs http://localhost:8245/ pan
```

The mobile viewport was 390 × 844 and the desktop viewport 1440 × 900. Sampled marker error was below 0.001 CSS px. WebGL lite and Canvas retained road widths across six zoom levels. Pinch, wheel, ride exit, context loss, route, alert timing, intro, directions, geometry, terrain and foliage checks passed.

At 375 m, the Campal raised-road warning was visible, fully opaque and unobstructed at its centre under each preset. The 25-step ride scrub averaged 0.82 and 0.87 fps in two Chromium SwiftShader runs. This is software rendering. The 30 fps mobile and 60 fps desktop hardware targets remain unverified.
