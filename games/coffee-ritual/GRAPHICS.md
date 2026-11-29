# Café graphics: surfaces, room enclosure and bounded rendering

The visual approach was reviewed against [Noniv/abyssal-garden](https://github.com/Noniv/abyssal-garden) at commit [`a596354eff400d458bc2aeb9bdf5e0a9734b2bcf`](https://github.com/Noniv/abyssal-garden/tree/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf). The café keeps its existing Three.js/WebGL rendering and Canvas compatibility path. The café lighting, atmosphere and scene code adapt the reference's rendering decisions; no Abyssal Garden engine or shader source was copied. The antialiasing and output shaders are separately vendored from Three.js r170 under its MIT license, as documented below.

## Shift gameplay and scene integration

[cafe-shift.js](cafe-shift.js) provides a 240-second active-play session and a persistent career. [shift-ui.js](shift-ui.js) shows a home menu before work and an itemized report afterward; these screen panels are hidden during the shift. The existing physical instruction card carries the shift number, remaining time, cups sold and revenue through `cafe.setShift()`. The top-right gear opens quality settings, current stocks and an early-finish action. Preparation remains controlled through the existing 3D objects.

Every visitor's order is selected independently from the three recipes, including the first order; consecutive repeats are valid. [visitors.js](visitors.js) uses Web Crypto with rejection sampling when available, otherwise `Math.random()`. A customer has 40 seconds after reaching the counter. The waiting indicator reuses one track and one fill plane, shared with the active customer, and changes only visibility, position, scale and color. Its fill shrinks from the right and transitions green → orange → red. Those meshes are excluded from static batching. Expired waits and wrong-drink handoffs start an unpaid departure; a wrong cup stays on the tray until the player picks it up. The existing actor pool and outdoor routes remain bounded.

Prices in [recipes.js](recipes.js) are 200 RUB for espresso, 250 RUB for americano and 350 RUB for cappuccino. A correctly accepted cup records one sale at ownership transfer; its later pickup animation does not add a second sale. Resource use is independent of successful service: `CafeState` requests beans while grinding, water while extracting, adding water or steaming, and milk while filling the pitcher. Transfers, tamping, pouring milk already in the pitcher and discards do not charge the same ingredient again. Each request is limited to available stock; an exhausted stock closes the shift.

`SHIFT_RULES` contains provisional game-balance values: a one-time starter balance of 3,000 RUB and stock of 500 g beans, 5,000 ml water and 3,000 ml milk; ingredient rates of 1.20 RUB/g beans, 0.02 RUB/ml water and 0.10 RUB/ml milk; rent of 150 RUB per started shift; and electricity of `15 × active seconds / 240` RUB. These are gameplay constants, not sourced market prices. `RESOURCE_USE` maps full visual operations to 18 g beans per dosing cup, 40 ml water per espresso, 120 ml additional water per americano, 300 ml milk per pitcher and 5 ml water per full steam cycle. Partial operations consume proportional quantities.

Stock falls at use time. Revenue accumulates in the shift, and the ledger settles the till once when the shift ends: prior balance plus revenue minus ingredient costs, rent and elapsed electricity. Costs are rounded on aggregate resource lines to integer kopecks, not on every frame. The disabled shop performs no purchases; subsequent shifts keep the remaining stock rather than replenishing it. If any required stock is empty, starting another shift is disabled until restocking is available.

The shift and patience clocks receive visible elapsed seconds independently of the rendering/animation delta cap. Hiding the page pauses those clocks and electricity, stops machinery, and saves the ledger. Opening settings does not pause time. Saving during active work is throttled to roughly one update per active second, with immediate saves for sales and lifecycle boundaries. Local Storage uses `coffee-ritual:career:v1`; an interrupted saved shift settles once on reload, retaining consumed stock and sales. Storage failure falls back to the current session. The existing graphics-choice storage remains separate.

## How the ideas are adapted

| Reference approach and exact source | Café implementation | Deliberate limit |
| --- | --- | --- |
| Bake procedural height, slope and mottling once, then sample a mipmapped detail texture. [`shaders.js`, `W_DETAIL`, lines 98–130](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L98-L130); [`main.js`, lines 302–311](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L302-L311). | `surface-materials.js` generates shared base-color, tangent-normal and roughness maps from ten periodic pattern families. Materials on the room, tools and botanical decor select a family through semantic tags. Existing authored color maps are retained. | New maps are 64, 128 or 256 pixels across according to the explicit quality choice. The 1024-pixel plank-floor color map remains at all levels. Generation runs at initialization or an explicit quality change, never in the animation loop. |
| Compute light shafts at half width and half height, then apply a depth-aware blur and composite. [`shaders.js`, `W_RAYS` / `W_RBLUR` / `W_POST`, lines 686–780](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L686-L780); [`quality.js`, line 14](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/quality.js#L14). | `atmosphere.js` uses feathered, transparent world-space planes aligned to the real window and sunlight direction. A shared 64 × 256 gradient softens their sides and ends. | The running app uses two planes at every quality level. This approximates scattering in air and is not volumetric ray tracing. The atmosphere adds no framebuffer, depth readback or raymarch pass. |
| Animate a fixed particle buffer with slow drift, size variation and fading. [`world.js`, lines 375–377](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/world.js#L375-L377); [`shaders.js`, `vsSnow` / `fsSnow`, lines 662–682](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L662-L682). | A deterministic dust pool drifts gently inside the window beams. WebGL uses one `Points` object with reused typed arrays. Canvas uses one instanced `PlaneGeometry` pool and a shared matrix helper. | The running app uses 24 particles at every quality level. Two shared atmosphere textures in total. No particle spawning, geometry creation or new buffers during animation. Reduced-motion preference freezes decorative movement. |
| Use consistent distance scattering, exposure and filmic color response. [`shaders.js`, `fogIn`, lines 210–216](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L210-L216); [`shaders.js`, final composite, lines 766–780](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L766-L780). | `lighting.js` shares a sky/haze color, adds restrained distance fog outside, and uses ACES tone mapping. Warm sunlight and pendant lights contrast with cooler skylight while retaining the pink room palette. | The reference's underwater absorption coefficients are not used for air. No depth of field, motion blur or fullscreen bloom is required for the café controls to remain readable. Canvas uses its own inexpensive shading approximation. |
| Precompute stable lighting information and lower expensive detail on constrained devices. [`world.js`, openness/skylight volume, lines 342–356](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/world.js#L342-L356); [`main.js`, one-time shadows, lines 302–324](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L302-L324). | `lighting.js` captures a small reflection environment once. A single sun casts shadows; pendant spotlights have no shadow maps. Soft lamp pools supply inexpensive local light cues. | The café needs periodic sun-shadow updates because its door, visitors and tools move. It does not copy the reference's large 3D lighting volume. The selected preset determines the single sun-shadow size and update interval. |
| Choose a device profile, batch repeated geometry, and adapt resolution with delayed recovery. [`quality.js`, lines 1–14](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/quality.js#L1-L14); [`main.js`, cell culling, lines 395–423](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L395-L423); [`main.js`, dynamic resolution, lines 535–551](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L535-L551). | `render-quality.js` uses explicit Low, Medium and High presets chosen in the HUD. It caps backing pixels/DPR and paces frames while advancing gameplay by elapsed time. Automatic device classification and timing-based resolution changes are not used. Static meshes sharing a material are batched while interactive objects retain their identities. Street repetition uses instancing. | The compact café does not need the reference's large-world cell grid. The app retains original WebGL tool geometry at all quality levels, including phones. Quality changes do not restart recipes or visitors. Frame-rate targets are configuration, not a hardware performance guarantee. |

## Manual quality

The only persistent HUD control is a 44 × 44 pixel gear button in the top-right corner. It opens a general **Settings** panel with a **Graphics quality** section; the current level appears inside the panel, not beside the gear. The controls in [index.html](index.html), [style.css](style.css) and [quality-settings.js](quality-settings.js) support pointer, touch and keyboard input. Clicking the gear again, clicking outside or pressing Escape closes the panel; settings input is kept separate from scene gestures.

The section offers Low, Medium and High. A new session without a valid stored choice starts at Medium. The choice persists under `coffee-ritual:graphics-quality` in Local Storage when storage is available; blocked storage still permits changes in the current session. [app.js](app.js) applies changes to the existing renderer, antialiasing targets, shadow map, texture filtering and shared surface-map resolution. It does not recreate the scene, replace held objects or restart orders.

[render-quality.js](render-quality.js) defines the budgets:

| Setting | Low | Medium (default) | High |
| --- | --- | --- | --- |
| WebGL DPR ceiling | 1 | 2 | 3 |
| WebGL backing pixels | 900,000 | 2,400,000 | 4,000,000 |
| Sun-shadow size | 512² | 1024² | 2048² |
| Shadow update interval | 0.25 s | 0.14 s | 0.05 s |
| Requested texture anisotropy | 1 | 4 | 8 |
| Shared procedural surface-map size | 64² | 128² | 256² |
| WebGL frame target | 30 fps | 30 fps | 60 fps |
| Canvas DPR ceiling | 1 | 1.5 | 2.5 |
| Canvas backing pixels | 800,000 | 1,500,000 | 3,000,000 |

The actual pixel ratio is `min(nativeDPR, presetDPR, sqrt(pixelBudget / (CSSwidth × CSSheight)))`. This fixed sizing bound can change on resize; it never selects a different preset and never responds to slow frames. Input responsiveness, camera framing on narrow screens and reduced-motion preferences remain independent of graphics quality. Requested anisotropy is capped by the rendering context's supported maximum. Frame targets are configuration, not measured phone frame rates.

For a 390 × 844 CSS viewport and native DPR 3, High WebGL renders at 1170 × 2532 = **2,962,440 pixels**, below its four-million-pixel cap. Medium renders at 780 × 1688 = **1,316,640 pixels**. These are calculated configuration examples, not hardware measurements.

The simulation has one fixed compact pool: three cars, four street/visiting actors plus one resident, two light beams and 24 dust particles. The room has three pendants; their WebGL lights cast no shadows. These objects do not disappear or restart when quality changes. WebGL tool geometry is not reduced by the selected preset or phone detection; static batching retains all of its triangles and excludes interactive or animated objects.

## Enclosed room, camera and botanical decor

[cafe-room.js](cafe-room.js) closes the room with an opaque, double-sided ceiling whose underside is at `y = 9`, and a full wall behind the player with its inside face at `z = 10.54`. Cornices and shallow ceiling beams make the enclosure visible when looking up. The ceiling spans the wall edges; neither it nor the new wall fills the existing street-facing window or doorway. The room exposes `roomBounds`, `ceiling` and `backWall` so camera logic and geometry checks use the same enclosure.

[cafe-camera.js](cafe-camera.js) clamps camera position inside those bounds with safety margins: the viewpoint stays at or below `y = 8.25` and at or in front of `z = 9.9`. Orbit, zoom, pan and narrow-screen framing all use this controller. When the room limits camera distance, the vertical field of view widens from 43° up to 80° instead of moving the viewpoint outside. The actual near plane is checked at extreme controls in the camera tests. Canvas also clips triangles crossing the near plane, so the large ceiling does not disappear when part of its geometry is behind the camera.

The muted wall colors are `#d2c3c3`, `#b8a5aa` and `#9f8990`; wood, upholstery and rug colors are coordinated with them. [cafe-decor.js](cafe-decor.js) adds four framed botanical prints, a wall clock, seven potted or hanging plants and three table bouquets. The two pre-existing floor plants remain. New decor stays behind the worktop and clear of the visitor doorway. It carries no gameplay actions.

The new decor uses seven instanced pools for leaves, stems, hanging cords and flower petals/centres. Its construction totals **35 mesh draw objects**, **13,826 triangles including instances**, **12 shared geometries**, **115 leaf instances** and **90 petal instances** before optional scene batching. These are geometry counts, not measured GPU draw calls or frame rates. Two print textures and one clock texture are generated once; no per-frame decorative geometry is created. Canvas assigns the frames and printed faces successive painter layers behind furniture, preventing the backing geometry from covering part of an image. Resource disposal releases shared assets once.

## Shared procedural PBR surfaces

[surface-materials.js](surface-materials.js) exports `createCafeSurfaceMaterials(THREE, options)`, with `apply(root)`, `setQuality(level)`, `stats` and `dispose()`. The app applies it to the constructed scene and changes its resolution along with the user's quality choice. Eligible `MeshStandardMaterial` instances declare `material.userData.surface`; untagged materials are left alone.

| Pattern family | Surface tags |
| --- | --- |
| Plaster | `plaster` |
| Wood | `wood` |
| Stone | `stone` |
| Glaze | `ceramic`, `enamel`, `paint`, `plastic` |
| Fabric | `fabric` |
| Leaf | `leaf` |
| Metal | `steel`, `brass`, `darkMetal` |
| Granular | `soil`, `coffee` |
| Rubber | `rubber` |
| Paper | `paper` |

Each required family is generated lazily and shares three maps among its materials. A periodic height field supplies small base-color variation, wrapped finite-difference normals and roughness variation. The color map is a `CanvasTexture` in **sRGB**; tangent-space normal and roughness maps are RGBA8 `DataTexture` objects with **NoColorSpace** (linear data). Typed-array rows are reversed to align those maps with the Canvas color image's UV orientation. Texture repetition and mipmaps are enabled, and normal strength varies by semantic surface. Existing material tint is retained.

Authored color maps such as floor planks and tool labels are preserved. Printed paper textures, transparent glass and dynamic liquid materials are excluded from replacement. The maps add surface detail to existing geometry; they do not provide geometric displacement or ray-traced reflections. Canvas does not evaluate the normal maps or WebGL's physical reflections.

A quality change builds the new family maps, rebinds managed materials, then disposes the old maps. Reapplying the same level creates no replacement textures. No procedural texture generation runs per frame. For all ten families at High, the estimated RGBA8 storage including a complete mip chain is `10 families × 3 maps × 256² pixels × 4 bytes × 4/3 ≈ 10 MiB`. The equivalent estimates are 2.5 MiB at Medium and 0.625 MiB at Low. These are calculated texture estimates; actual use depends on the families present and excludes pre-existing maps, CPU copies, driver overhead and the temporary old/new overlap while switching levels. `stats` reports the actual family and texture counts.

## Coffee mound and tamper contact

[coffee-grounds.js](coffee-grounds.js) replaces the cylindrical coffee fill with one persistent, closed surface: 48 angular segments, seven radial rings, 386 vertices and 768 triangles. Filling spreads the dose over the basket and raises its centre into a mound. Tamping progressively lowers that mound, reaching a level puck at the recipe's `tamped >= 0.86` threshold. Used coffee remains flat until the basket is cleaned.

The mesh exposes the current centre height through `grounds.userData.surfaceY`. [app.js](app.js) uses that same height plus a 0.002-unit contact offset for the tamper's base, so the tool follows the visible surface. Position and normal buffers are reused and updated only when fill or packing changes. The mesh is marked dynamic and excluded from static batching; Canvas projection observes the changed positions as well. This is a visual preparation model, without individual-grain physics or strict conservation of coffee volume.

## Explicit antialiasing and color

[antialiasing.js](antialiasing.js) adds an explicit postprocessing pipeline when a renderable HDR target is supported:

1. Render the scene into a linear HalfFloat RGBA target with depth.
2. Apply ACES tone mapping and sRGB output conversion into an unsigned-byte display-color target.
3. Apply FXAA to that encoded display image and present it without a second color conversion.

This order follows the [Three.js r170 FXAA example](https://github.com/mrdoob/three.js/blob/r170/examples/webgl_postprocessing_fxaa.html). The vendored [FXAAShader](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/shaders/FXAAShader.js) and [OutputShader](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/shaders/OutputShader.js) retain source attribution and are covered by [assets/THREE-LICENSE.txt](assets/THREE-LICENSE.txt). Using a linear HalfFloat scene target avoids clipping HDR highlights before tone mapping. The display-color target intentionally uses `NoColorSpace` because its RGB values are already encoded for display.

FXAA runs at every preset on this path. High additionally requests up to four MSAA samples, choosing a count supported by both RGBA16F color and DEPTH_COMPONENT24 renderbuffers. If no common count is available, High retains FXAA. Low and Medium use FXAA without a multisampled scene target. The browser context's `antialias` flag alone does not control smoothing of these offscreen targets.

FXAA reciprocal resolution is updated from the actual drawing-buffer dimensions, including explicit quality changes and viewport resizes. The two postprocessing draws reuse a fullscreen triangle, materials and targets. Target resizing happens only when dimensions change, and changing the sample count disposes the previous allocation. No history buffer, camera jitter or temporal ghosting is introduced.

If HDR color-buffer support is absent, the game retains direct WebGL rendering and the context's available antialiasing. If WebGL itself cannot be created, the Canvas compatibility renderer remains available. These are capability fallbacks; they do not overwrite the user's selected preset.

## Canvas supersampling and detail

[canvas-renderer.js](canvas-renderer.js) uses an additional persistent Canvas surface for Medium and High. It draws the projected scene at a larger resolution, then performs one filtered `drawImage` into the visible input canvas. Low draws directly. Image smoothing is explicitly enabled for this presentation operation; enabling it on triangle paths alone would not provide the supersampling step.

| Canvas detail | Low | Medium | High |
| --- | --- | --- | --- |
| Supersampling factor per dimension | 1 | up to 1.35 | up to 1.5 |
| Supersampled source-pixel ceiling | no separate buffer | 2,400,000 | 6,000,000 |
| Cylinder / lathe segments | up to 24 | up to 32 | up to 48 |
| Torus radial × tubular segments | up to 6 × 32 | up to 8 × 40 | up to 10 × 64 |
| Tube radial × tubular segments | up to 6 × 20 | up to 8 × 28 | up to 10 × 48 |
| Extrusion curve / bevel segments | up to 3 / 1 | up to 4 / 2 | up to 6 / 3 |

The source-pixel ceiling may reduce the supersampling factor. The source is never smaller than the visible output. The visible DOM canvas and pointer coordinates remain unchanged. Renderer-owned geometry copies and caches are rebuilt only on an explicit quality change; original scene geometry and raycasting identities are preserved. If a second Canvas context is unavailable, direct rendering still works. Canvas remains limited to 20 fps and uses approximate lighting with painter ordering rather than WebGL's depth buffer and physical material response.

## Verification

Automated repository tests cover fixed preset budgets, storage failure, the gear-only settings trigger, gameplay state across quality switches, target sizing and sample changes, resource disposal, Canvas supersampling/detail and the three coffee recipes. New tests cover ceiling/back-wall ray coverage and open window/door paths, camera and near-plane containment, Canvas near-plane clipping, bounded decorative geometry, the mound-to-puck deformation, surface-map sharing and color spaces, normal/roughness alignment and replacement-map disposal. Run them with `node --test tests/coffee-*.test.mjs` from the repository root.

Shift/resource tests additionally cover the exact 240-second boundary, sale prices and duplicate tokens, partial ingredient use and waste, stock exhaustion, aggregate kopeck rounding, interrupted-save settlement and blocked storage. Visitor checks cover independent repeating orders, the 20-second waiting deadline, unpaid departures, bounded indicator allocation and preserving actor identity through resets. These are deterministic logic and scene-structure checks; they are not frame-rate measurements.

Browser checks exercised all three HUD choices, the default Medium setting, immediate application and persistence across reloads. That browser used Canvas. Separate shader validation used the current vendored sources and bundled r170 shader chunks in an EGL surfaceless OpenGL ES 3.2 context, implemented by Mesa llvmpipe. FXAA and ACES/sRGB output compiled and linked. On a 128 × 128 two-tone diagonal (channel values 22 and 238), FXAA produced 256 intermediate-intensity edge pixels, changing 256 pixels while leaving flat regions unchanged. A constant linear HDR input `[2, 0.5, 0.125]` at exposure 1.05 produced byte color `[253, 207, 142, 255]` after ACES/sRGB; FXAA preserved it with a maximum channel difference of zero. This checks actual shader execution and color ordering on a software implementation, not browser integration or physical-phone performance.

## Atmosphere geometry and integration

```js
import { createCafeAtmosphere } from './atmosphere.js';

const atmosphere = createCafeAtmosphere(THREE, {
  compact: true,
  canvas: profile.canvas,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
});
scene.add(atmosphere.root);
// In the existing animation loop:
atmosphere.update(dt, elapsed);
// On scene teardown:
atmosphere.dispose();
```

The rear opening is at `z = -20.2`, `x = -12.5…-2.9`, `y = -3.7…5.9`. Beams begin just inside the panes at `z = -19.77`. Their direction is `(22, -24, 32)`, matching the vector from sun position `(-22, 22, -42)` to target `(0, -2, -10)`. Each plane stops 0.09 world units above the floor at `y = -6.5`. The app keeps this compact two-beam arrangement at every quality level.

The beam material is transparent, does not write depth and does test depth on WebGL. Canvas uses explicit scene ordering to keep beams behind furniture, visitors and the bar tools. Atmosphere objects have no gameplay actions and disable raycasting. `stats` exposes beam/particle/texture counts, draw-object count and atmosphere triangle count; Canvas triangle count includes its dust quads, while WebGL dust uses points.

## Practical limits

- These beams are a lightweight visual approximation. They do not compute full volumetric shadows from moving people or tools. Their low opacity and feathered bounds are intentional.
- The dust pool is finite and deterministic. It oscillates inside the lit area without popping, spawning or following the camera.
- The Canvas path has painter ordering rather than a depth buffer and does not reproduce WebGL material lighting, normal mapping or physical reflections. Its mapped atmosphere and printed-art geometry use `PlaneGeometry`, supported by the compatibility renderer.
- The fixed scene uses two beams and 24 particles regardless of viewport orientation, rendering backend or selected quality.
- Physical-device profiling is required before claiming a sustained phone frame rate. The user can choose Low if a higher level is too expensive; the app does not silently lower the selection.
