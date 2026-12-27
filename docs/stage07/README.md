# Stage 07 · Indirect light in Panaji

**Stage 06 is on the left and Stage 07 is on the right.** The pairs use the same 960 × 640 camera, sun preset, geometry, exposure and tone mapping. These WebGL inspection views leave the public map controls unchanged.

## Shaded passage · afternoon

Look at the change in the cool road shadow between pale walls. The walls block some of the sky and reflect warm light across the street.

![Shaded street before and after](passage.webp)

## Painted façade · golden hour

![Façade before and after](facade.webp)

## Tree-lined road · clear day

The colour change is concentrated on the verges and lower trunks. The road centre stays comparatively neutral.

![Tree-lined street before and after](trees.webp)

## Under the balconies · afternoon

![Street-level balcony and eave comparison](balcony.webp)

## Beach and coastal road · clear day

![Beach sand and palm trunk comparison](coast.webp)

![Coastal roadside planting comparison](canopy.webp)

## How the approximation works

The offline bake reads all 2,207 building footprints, their modelled eave heights and linear wall reflectance from the Stage 06 shell generator. It also rasterises the existing clipped road polygons. The 2 m grid covers the Stage 02 terrain. For 778,963 outdoor samples near buildings it scans 16 horizontal directions at eight ranges out to approximately 26 m. Higher, more distant walls contribute only above the horizon formed by nearer walls. Distance attenuates their reflected light. The three channels store wall energy, blocked sky fraction and nearby asphalt coverage.

The WebGL shaders combine this data with the existing canopy and beach masks, the current hemisphere and the preset's direct irradiance. The adjustment affects diffuse indirect light on buildings, streets, terrain and plants. Surface orientation and height control how much ground bounce reaches a surface. Balcony recesses use the same bay spacing and alternating layout as the façade generator. No additional render pass, runtime ray tracing or external API is needed.

These are illustrative diffuse-light estimates. The field uses a reference height of 1 m and fades with elevation. It approximates local reflectance and visibility without tracing light between individual windows, moving vehicles or leaves. Sand and canopy use broad coverage masks. The glass probe remains the Stage 04 static capture. Stage 06 sunlight and shadow transforms are unchanged. See [source attribution](../../README.md#attribution) for © OpenStreetMap contributors, Microsoft Global ML Building Footprints and Google Open Buildings estimates.

## Controls and reproduction

In the developer console, run `environment.setIndirect(0.5)` then `repaint()`. The amount clamps to 0–1. Zero restores the previous diffuse lighting and one is the default. There are no new public controls. The 370,588-byte WebP is loaded with the other assets. Its mipmapped RGBA8 allocation is approximately 16 MiB at 1536 × 2048 or 4 MiB at 768 × 1024 on the lite path, excluding decoding and temporary memory.

Static hosting requires no build. Optional regeneration from the repository root uses Node.js, NumPy 2.3.5, SciPy 1.17.0 and Pillow 13.0.0. The browser harness uses playwright-core, CHROMIUM and optional SOFTWARE=1 for SwiftShader. Serve Stage 06 on port 8264 and Stage 07 on 8263.

```sh
python3 scripts/indirect.py
node scripts/check-indirect.cjs http://localhost:8264/ before
node scripts/check-indirect.cjs http://localhost:8263/ after
GI=0 node scripts/check-indirect.cjs http://localhost:8263/ off
LIGHTING=1 node scripts/check-webgl.cjs http://localhost:8263/ ui
node scripts/check-pan.cjs http://localhost:8263/ pan
```

## Verification

All six matching views retained their Stage 06 draw calls and triangle counts. Ride, alert timing, intro, directions, geometry, terrain, planting and sun checks passed. The lite WebGL and Canvas paths retained road widths at six zoom levels, including pinch, wheel and ride exit checks.

With indirect lighting disabled, all six uncompressed screenshot pixel arrays matched Stage 06 exactly. The mobile viewport was 390 × 844 and desktop was 1440 × 900. Marker error was below 0.001 CSS px at the five sampled positions. The Campal alert was visible and fully opaque 30 metres ahead under all three presets. Context loss returned to Canvas. The 25-step ride scrub measured 0.64 fps in Chromium SwiftShader while other captures were running. This is a software-renderer measurement. Mobile and desktop GPU targets remain unverified.
