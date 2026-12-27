# Stage 04 · Panaji surface materials

Each pair shows Stage 03 (39c91a3) on the left and Stage 04 on the right. Both halves use the same 960 × 640 inspection camera, geometry and lighting. These close views use an inspection harness. Visitors still see the existing map and ride cameras.

## Miramar roof · lapped terracotta

![Terracotta tiles and plaster](roof.jpg)

## Street frontage · painted plaster, whitewash, wood, railings and glass

![Villa street frontage](facade.jpg)

## Street surface · asphalt, paint, concrete kerbs and basketweave paving

![Road grain and pavement joints](road.jpg)

## Kala Academy · laterite, glazing and concrete

![Kala Academy frontage](academy.jpg)

## Miramar Beach · fine sand

![Beach and path](coast.jpg)

## Park · bark and ground cover

![Palm trunks and ground](bark.jpg)

## Implementation and provenance

The finishes are illustrative. All texture layers are procedural, generated locally by scripts/materials.py with seed 44081. No third-party texture pack or paid API is required. The static reflection probe is rendered from this project's Stage 03 street scene at local coordinates (215, 4, −237) metres. It provides a common, view-dependent reflection for the corridor. It cannot show passing vehicles in real time or reproduce the exact opposite facade at each address. The scene and these captures use © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Microsoft Global ML Building Footprints and Google Open Buildings height estimates. See [data licenses and attribution](../../README.md#attribution).

The batcher stores one unsigned byte per vertex for the finish. Buildings, roads and venues share one MeshStandardMaterial. Vertex colour supplies the base tint. The texture array packs tangent normal XY, roughness and albedo variation with local cavity occlusion. Heights drive normal generation offline without changing geometry or silhouette. Only exposed metal uses a metallic response. Paint is dielectric. Terrain and instanced bark use cheaper diffuse shading with the same texture data. Terrain blends sand, soil and grass using the baked ground colour as a proxy. This can mix finishes at ambiguous boundaries.

Periods in materials.js are in metres. Each 1.2 m clay tile repeat contains six columns and four courses. The same width holds six pairs of 20 × 10 cm paving blocks. Coordinates follow surface orientation in local world space. Rotated secondary samples and broader weathering break up repetition. Regular tiling can still be visible on long slopes and seams can occur across uneven roof planes. Use environment.setMaterials(0.5) then repaint() in the developer console. Values clamp to 0–1. Zero disables the new maps and reflection contribution while retaining the standard shader. Use the baseline revision for an exact Stage 03 comparison.

## Reproduction and checks

The two static assets total 319,162 bytes. The 16-layer BC3 array with eight mip levels occupies 349,952 bytes before GPU alignment. WebGL 2 devices without S3TC decode its first level into RGBA8 and generate mipmaps locally. The array then occupies about 1.33 MiB. The reflection cube is separate. The existing Canvas fallback is unchanged.

No build step is necessary. Optional regeneration from the repository root uses Python with NumPy 2.3.5, SciPy 1.17.0 and Pillow 13.0.0. Run python3 scripts/materials.py. For the cameras, serve each revision's dist directory locally and run the current scripts/check-materials.cjs with playwright-core and CHROMIUM set to a Chromium executable. Set SOFTWARE=1 for SwiftShader. Example commands with Stage 03 served on port 8220 and Stage 04 on port 8224 follow.

```sh
node scripts/check-materials.cjs http://localhost:8220/ before
node scripts/check-materials.cjs http://localhost:8224/ after
RAW=1 node scripts/check-materials.cjs http://localhost:8224/ decoded
PROBE=1 node scripts/check-materials.cjs http://localhost:8220/ probe
montage probe/[0-5].png -tile 3x2 -geometry +0+0 -quality 85 dist/environment/reflection.webp
```

Both texture paths completed all six camera captures in Chromium. The mean absolute pixel difference between native and decoded captures was under 0.5% of full scale for each view. Stage 03 and Stage 04 had identical draw counts and triangle counts in all six views.

| Inspection camera | Draw calls | Triangles |
| --- | ---: | ---: |
| Roof | 62 | 175,330 |
| Frontage | 77 | 181,614 |
| Road | 143 | 363,354 |
| Academy | 122 | 219,537 |
| Beach | 11 | 47,576 |
| Park | 66 | 175,681 |

Ride, alerts, directions, intro, geometry, terrain and planting checks passed. The WebGL and Canvas pan tests retained road widths at all six zoom levels, including 7.5 and 0.55.

Chromium with SwiftShader rendered the 390 × 844 mobile layout and 1440 × 900 desktop layout. Marker error stayed below 0.001 CSS px at the five sampled map positions. The 25-step simulated ride scrub averaged 1.48 fps using software rendering. At 423 m it displayed the Campal raised-road warning. Simulated WebGL context loss returned to Canvas. Software rendering does not establish physical mobile or desktop GPU performance. Hardware frame-rate targets remain unverified.
