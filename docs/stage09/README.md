# Stage 09 · Leaf transmission

Each pair shows the same 960 × 640 inspection camera with transmission off on the left and at 0.8 on the right. The two disabled palm PNGs matched the Stage 08 captures byte for byte before WebP export. These close inspection cameras are confined to the test harness.

### Coconut palm · afternoon
![Backlit fronds](palm.webp)

### Crown · sunset
![Sunset crown](crown.webp)

### Tree-lined street · afternoon
![Shaded lane](lane.webp)

## Controls and limits

Call `environment.setTranslucency(0)` to disable or pass a strength up to 1. Default 0.8, reduced to 0.55 on the existing low-memory or small-texture tier. The uniform changes intensity without rebuilding geometry. Zero retains the shader and texture allocation.

The procedural cutout atlas stores vein coverage in blue and greyscale in red. The Lambert shader uses the Stage 06 sun, view direction, existing canopy shadows and a thickness estimate from blade tone. Dry foliage transmits less. A small indirect lift softens downward-facing blades. Wood is excluded. Cutout alpha, depth writes and shadow geometry remain unchanged. This approximates single scattering. It relies on Three r180 processing the single directional light last and on existing shadow-map coverage. Far canopy cards cannot resolve individual leaf shadows.

## Reproduce

Serve dist locally. With playwright-core and Chromium available, run these from the repository root.

```sh
TRANSMISSION=0 node scripts/check-transmission.cjs http://localhost:8000/ /tmp/off
TRANSMISSION=0.8 node scripts/check-transmission.cjs http://localhost:8000/ /tmp/on
```

The palm, crown and lane retained 23, 29 and 232 draw calls respectively with unchanged triangle counts. No extra texture fetch or render pass. Atlas generation uses temporary CPU canvases at startup. A 25-frame ride scrub measured 0.43 FPS in Chromium SwiftShader with concurrent tests. Hardware frame rate and incremental GPU time remain unmeasured.

Passed ride, alerts, directions, intro, geometry, terrain, plants, sunlight and WebGL checks. Tested 390 × 844 mobile emulation, 1440 × 900 desktop, the 30 m warning under all three presets, and context loss to Canvas.
