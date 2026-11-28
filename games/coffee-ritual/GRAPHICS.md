# Café graphics: manual quality, antialiasing and bounded rendering

The visual approach was reviewed against [Noniv/abyssal-garden](https://github.com/Noniv/abyssal-garden) at commit [`a596354eff400d458bc2aeb9bdf5e0a9734b2bcf`](https://github.com/Noniv/abyssal-garden/tree/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf). The café keeps its existing Three.js/WebGL rendering and Canvas compatibility path. The café lighting, atmosphere and scene code adapt the reference's rendering decisions; no Abyssal Garden engine or shader source was copied. The antialiasing and output shaders are separately vendored from Three.js r170 under its MIT license, as documented below.

## How the ideas are adapted

| Reference approach and exact source | Café implementation | Deliberate limit |
| --- | --- | --- |
| Bake procedural height, slope and mottling once, then sample a mipmapped detail texture. [`shaders.js`, `W_DETAIL`, lines 98–130](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L98-L130); [`main.js`, lines 302–311](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L302-L311). | `cafe-room.js` generates small shared plaster, wood, stone and cloth maps once; `lighting.js` adds a small brushed-metal roughness map to tools. The maps vary color/roughness and small amounts of bump rather than adding dense geometry. | Most surface maps are 128–256 pixels across. The running app uses a 1024-pixel plank-floor map on all devices. No multi-octave procedural noise runs in every fragment of every frame. |
| Compute light shafts at half width and half height, then apply a depth-aware blur and composite. [`shaders.js`, `W_RAYS` / `W_RBLUR` / `W_POST`, lines 686–780](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L686-L780); [`quality.js`, line 14](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/quality.js#L14). | `atmosphere.js` uses feathered, transparent world-space planes aligned to the real window and sunlight direction. A shared 64 × 256 gradient softens their sides and ends. | The running app uses two planes at every quality level. This approximates scattering in air and is not volumetric ray tracing. The atmosphere adds no framebuffer, depth readback or raymarch pass. |
| Animate a fixed particle buffer with slow drift, size variation and fading. [`world.js`, lines 375–377](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/world.js#L375-L377); [`shaders.js`, `vsSnow` / `fsSnow`, lines 662–682](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L662-L682). | A deterministic dust pool drifts gently inside the window beams. WebGL uses one `Points` object with reused typed arrays. Canvas uses one instanced `PlaneGeometry` pool and a shared matrix helper. | The running app uses 24 particles at every quality level. Two shared atmosphere textures in total. No particle spawning, geometry creation or new buffers during animation. Reduced-motion preference freezes decorative movement. |
| Use consistent distance scattering, exposure and filmic color response. [`shaders.js`, `fogIn`, lines 210–216](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L210-L216); [`shaders.js`, final composite, lines 766–780](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L766-L780). | `lighting.js` shares a sky/haze color, adds restrained distance fog outside, and uses ACES tone mapping. Warm sunlight and pendant lights contrast with cooler skylight while retaining the pink room palette. | The reference's underwater absorption coefficients are not used for air. No depth of field, motion blur or fullscreen bloom is required for the café controls to remain readable. Canvas uses its own inexpensive shading approximation. |
| Precompute stable lighting information and lower expensive detail on constrained devices. [`world.js`, openness/skylight volume, lines 342–356](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/world.js#L342-L356); [`main.js`, one-time shadows, lines 302–324](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L302-L324). | `lighting.js` captures a small reflection environment once. A single sun casts shadows; pendant spotlights have no shadow maps. Soft lamp pools supply inexpensive local light cues. | The café needs periodic sun-shadow updates because its door, visitors and tools move. It does not copy the reference's large 3D lighting volume. The selected preset determines the single sun-shadow size and update interval. |
| Choose a device profile, batch repeated geometry, and adapt resolution with delayed recovery. [`quality.js`, lines 1–14](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/quality.js#L1-L14); [`main.js`, cell culling, lines 395–423](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L395-L423); [`main.js`, dynamic resolution, lines 535–551](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L535-L551). | `render-quality.js` uses explicit Low, Medium and High presets chosen in the HUD. It caps backing pixels/DPR and paces frames while advancing gameplay by elapsed time. Automatic device classification and timing-based resolution changes are not used. Static meshes sharing a material are batched while interactive objects retain their identities. Street repetition uses instancing. | The compact café does not need the reference's large-world cell grid. The app retains original WebGL tool geometry at all quality levels, including phones. Quality changes do not restart recipes or visitors. Frame-rate targets are configuration, not a hardware performance guarantee. |

## Manual quality

The top-right HUD in [quality-settings.js](quality-settings.js) offers Low, Medium and High. A new session without a valid stored choice starts at Medium. The choice persists under `coffee-ritual:graphics-quality` in Local Storage when storage is available; blocked storage still permits changes in the current session. [app.js](app.js) applies changes to the existing renderer, antialiasing targets, shadow map and texture filtering. It does not recreate the scene, replace held objects or restart orders.

[render-quality.js](render-quality.js) defines the budgets:

| Setting | Low | Medium (default) | High |
| --- | --- | --- | --- |
| WebGL DPR ceiling | 1 | 2 | 3 |
| WebGL backing pixels | 900,000 | 2,400,000 | 4,000,000 |
| Sun-shadow size | 512² | 1024² | 2048² |
| Shadow update interval | 0.25 s | 0.14 s | 0.05 s |
| Requested texture anisotropy | 1 | 4 | 8 |
| WebGL frame target | 30 fps | 30 fps | 60 fps |
| Canvas DPR ceiling | 1 | 1.5 | 2.5 |
| Canvas backing pixels | 800,000 | 1,500,000 | 3,000,000 |

The actual pixel ratio is `min(nativeDPR, presetDPR, sqrt(pixelBudget / (CSSwidth × CSSheight)))`. This fixed sizing bound can change on resize; it never selects a different preset and never responds to slow frames. Input responsiveness, camera framing on narrow screens and reduced-motion preferences remain independent of graphics quality. Requested anisotropy is capped by the rendering context's supported maximum. Frame targets are configuration, not measured phone frame rates.

For a 390 × 844 CSS viewport and native DPR 3, High WebGL renders at 1170 × 2532 = **2,962,440 pixels**, below its four-million-pixel cap. Medium renders at 780 × 1688 = **1,316,640 pixels**. These are calculated configuration examples, not hardware measurements.

The simulation has one fixed compact pool: three cars, four street/visiting actors plus one resident, two light beams and 24 dust particles. The room has three pendants; their WebGL lights cast no shadows. These objects do not disappear or restart when quality changes. WebGL tool geometry is not reduced by the selected preset or phone detection; static batching retains all of its triangles and excludes interactive or animated objects.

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

Automated repository tests cover fixed preset budgets, storage failure, UI changes, gameplay state across quality switches, target sizing and sample changes, resource disposal, Canvas supersampling/detail and the three coffee recipes. Run them with `node --test tests/coffee-*.test.mjs` from the repository root.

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
- The Canvas path has painter ordering rather than a depth buffer and does not reproduce WebGL material lighting. Its mapped atmosphere geometry uses `PlaneGeometry`, supported by the compatibility renderer.
- The fixed scene uses two beams and 24 particles regardless of viewport orientation, rendering backend or selected quality.
- Physical-device profiling is required before claiming a sustained phone frame rate. The user can choose Low if a higher level is too expensive; the app does not silently lower the selection.
