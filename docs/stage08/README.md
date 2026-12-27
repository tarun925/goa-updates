# Stage 08 · Ambient occlusion and contact shadows

Each comparison shows **ambient occlusion disabled on the left and enabled on the right** with identical 960 × 640 inspection cameras, traffic time and Stage 06 sun presets. The switch controls the new shading only. Existing tile cavities, indirect light, directional shadows and root shading stay enabled in both views.

## Vehicles

![Contact disabled and enabled beneath a car](vehicle.webp)

[Stage 07 compared with Stage 08](vehicle-baseline.webp) also shows the tyre correction. The previous wheel centre was 0.38 m above the road. The new placement uses the lowest point of the existing tyre mesh. The vehicle path, speed and heading are unchanged.

## Windows, balconies and eaves

![Façade before and after](balcony.webp)

## Building bases and a narrow passage

![Shaded street comparison](passage.webp)

## Kerbs and interlocking pavement

![Kerb comparison](kerb.webp)

## Palm roots and street furniture

![Palm comparison](palm.webp)

![Streetlight comparison](lamp.webp)

## Roof tiles

![Tile cavity comparison](roof.webp)

## Approach

- A local 128 m square mask is baked from actual footprint and courtyard rings, nearby walls, mapped kerb and path edges, poles and planted tree locations. It is rebuilt on a 16 m grid or when local building detail changes. The origin advances in whole texels on both quality tiers. Shading fades before reaching the edge of the field. No screen borders or camera depth buffers are involved.
- Batched architectural panels carry three extra unsigned bytes per vertex for edge coordinates and shading. The shader uses the existing tile cavity texture, window positions and Stage 07 balcony and eave coverage. Indirect diffuse loss is capped at 49%. Direct sun, alert overlays and route geometry are unaffected.
- Cars share a single instanced contact pass. The soft mask follows the body and all four wheel positions. This adds one draw call in the inspection views. Ground and façade shading add no draw calls.
- The pilot data has no bench inventory. An optional bench footprint input accepts local metre rings. The test uses a synthetic bench in an isolated mask and does not add fictional street furniture to the public scene.
- Contact data is generated locally with no additional downloaded textures. Existing [source licenses and attribution](../../README.md#attribution) apply, including © OpenStreetMap contributors, Microsoft Global ML Building Footprints and Google Open Buildings height estimates.

## Quality and timing

The default is local contact shading, with a 512² mask on the lite path and 1024² otherwise. Mipmapped RGBA8 memory is approximately 1.33 MiB or 5.33 MiB respectively, excluding the source canvas. No screen-space AO pass is enabled. No physical GPU was available to establish sufficient headroom.

The paired benchmark used Chromium SwiftShader, an emulated 390 × 844 viewport and the lite path. It warmed both states, alternated off/on/on/off, sampled six positions twice per state and used a one-pixel readback after each frame to include GPU completion. The sequence includes a mask recenter. These are full render times including readback, not isolated GPU shader timings.

| Configuration | Median off | Median on | Difference |
| --- | ---: | ---: | ---: |
| First trial, 160 m field | 758.0 ms | 840.1 ms | +10.8% |
| Final, 128 m field with whole-texel shifts | 855.4 ms | 798.1 ms | −6.7% |

Both tests had substantial timing scatter. The results do not demonstrate a speedup or establish the incremental cost on a phone. The 30 fps mobile and 60 fps desktop targets remain unverified.

## Reproduction

After WebGL initialises, run `environment.setAO(0)` followed by `repaint()` in the developer console. Use 1 to restore the default. Intermediate strengths are supported. The Canvas fallback is unchanged.

Serve the static dist directory on port 8274. Use playwright-core and set CHROMIUM to the browser executable. SOFTWARE=1 selects SwiftShader.

```sh
AO=0 node scripts/check-ao.cjs http://localhost:8274/ off
AO=1 node scripts/check-ao.cjs http://localhost:8274/ on
node scripts/measure-ao.cjs http://localhost:8274/
LIGHTING=1 node scripts/check-webgl.cjs http://localhost:8274/ ui
node scripts/check-pan.cjs http://localhost:8274/ pan
```

## Validation

The near-ground mask checks used a pole, a test bench and a clipped kerb. Samples at fixed world positions stayed identical after recentering in both quality tiers. No stripe appeared along the test tile boundary. The seven AO comparisons used the same cameras as the Stage 07 baseline. Disabling AO retains the tyre height correction. This accounts for small differences in baseline frames containing cars.

Ride, voice and chime timing, intro, directions, geometry, terrain, planting and sun tests passed. Both Canvas and lite WebGL kept road width stable at six zoom levels. The 390 × 844 mobile test reported less than 0.001 CSS px of marker error at five positions. The 30 m Campal warning remained visible under all three sun presets. The 25-step ride scrub averaged 0.71 fps on SwiftShader. The 1440 × 900 desktop layout and context-loss fallback were also checked.
