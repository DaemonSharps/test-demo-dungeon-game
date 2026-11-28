# Café graphics: lighting, materials and a bounded render budget

The visual approach was reviewed against [Noniv/abyssal-garden](https://github.com/Noniv/abyssal-garden) at commit [`a596354eff400d458bc2aeb9bdf5e0a9734b2bcf`](https://github.com/Noniv/abyssal-garden/tree/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf). The café keeps its existing Three.js/WebGL rendering and Canvas compatibility path. The implementation below is original code inspired by the reference's rendering decisions; no reference engine or shader source was copied.

## How the ideas are adapted

| Reference approach and exact source | Café implementation | Deliberate limit |
| --- | --- | --- |
| Bake procedural height, slope and mottling once, then sample a mipmapped detail texture. [`shaders.js`, `W_DETAIL`, lines 98–130](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L98-L130); [`main.js`, lines 302–311](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L302-L311). | `cafe-room.js` generates small shared plaster, wood, stone and cloth maps once; `lighting.js` adds a small brushed-metal roughness map to tools. The maps vary color/roughness and small amounts of bump rather than adding dense geometry. | Most surface maps are 128–256 pixels across. The plank floor uses 512 on mobile and 1024 on desktop. No multi-octave procedural noise runs in every fragment of every frame. |
| Compute light shafts at half width and half height, then apply a depth-aware blur and composite. [`shaders.js`, `W_RAYS` / `W_RBLUR` / `W_POST`, lines 686–780](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L686-L780); [`quality.js`, line 14](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/quality.js#L14). | `atmosphere.js` uses feathered, transparent world-space planes aligned to the real window and sunlight direction. A shared 64 × 256 gradient softens their sides and ends. | Two planes on mobile/Canvas; four on desktop. This approximates scattering in air and is not volumetric ray tracing. No extra framebuffer, depth readback or raymarch pass. |
| Animate a fixed particle buffer with slow drift, size variation and fading. [`world.js`, lines 375–377](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/world.js#L375-L377); [`shaders.js`, `vsSnow` / `fsSnow`, lines 662–682](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L662-L682). | A deterministic dust pool drifts gently inside the window beams. WebGL uses one `Points` object with reused typed arrays. Canvas uses one instanced `PlaneGeometry` pool and a shared matrix helper. | 24 particles on mobile/Canvas; 64 on desktop. Two shared atmosphere textures in total. No particle spawning, geometry creation or new buffers during animation. Reduced-motion preference freezes decorative movement. |
| Use consistent distance scattering, exposure and filmic color response. [`shaders.js`, `fogIn`, lines 210–216](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L210-L216); [`shaders.js`, final composite, lines 766–780](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/shaders.js#L766-L780). | `lighting.js` shares a sky/haze color, adds restrained distance fog outside, and uses ACES tone mapping. Warm sunlight and pendant lights contrast with cooler skylight while retaining the pink room palette. | The reference's underwater absorption coefficients are not used for air. No depth of field, motion blur or fullscreen bloom is required for the café controls to remain readable. Canvas uses its own inexpensive shading approximation. |
| Precompute stable lighting information and lower expensive detail on constrained devices. [`world.js`, openness/skylight volume, lines 342–356](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/world.js#L342-L356); [`main.js`, one-time shadows, lines 302–324](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L302-L324). | `lighting.js` captures a small reflection environment once. A single sun casts shadows; pendant spotlights have no shadow maps. Soft lamp pools supply inexpensive local light cues. | The café needs periodic sun-shadow updates because its door, visitors and tools move. It does not copy the reference's large 3D lighting volume or 2048/4096 shadow textures. |
| Choose a device profile, batch repeated geometry, and adapt resolution with delayed recovery. [`quality.js`, lines 1–14](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/quality.js#L1-L14); [`main.js`, cell culling, lines 395–423](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L395-L423); [`main.js`, dynamic resolution, lines 535–551](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/source/src/main.js#L535-L551). | `render-quality.js` caps backing pixels/DPR, paces frames while advancing gameplay by elapsed time, and adapts resolution. The mobile profile also rebuilds curved tool surfaces at lower tessellation. Static meshes sharing a material are batched while interactive objects retain their identities. Street repetition uses instancing. | The compact café does not need the reference's large-world cell grid. Quality changes do not remove recipe steps or change visitors' orders. Frame-rate targets are configuration, not a hardware performance guarantee. |

## Mobile sharpness

The default mobile WebGL profile starts at up to DPR 2.25 and 2.5 million backing pixels, with antialiasing requested. The adaptive lower ratio is 1.5, limited by native DPR and the overall pixel cap. Six seconds of startup are excluded from quality decisions, and a sustained slow period is required before reducing resolution. A viewport resize recomputes available resolution from an adaptive fraction so that returning from a large viewport does not leave the phone view permanently blurred.

For a 390 × 844 CSS viewport and native DPR 3, Three.js receives a 2.25 ratio: its integer backing dimensions are 877 × 1899. This is a calculated configuration example, not a measured phone frame rate. The old 1.25 maximum used only about 514 thousand pixels for the same viewport. The quality increase also raises pixel work, so the 30 fps target, bounded street pools and infrequent shadow updates remain.

Mobile tool geometry retains 48 cylinder/lathe segments, up to 8 × 56 torus segments, six extrusion curve segments and three bevel segments. Window shadows use 1024². Foreground texture anisotropy is requested at 4. If an antialiased WebGL context is unavailable, a fresh canvas attempts ordinary WebGL before the Canvas fallback; Canvas can now use DPR 1.5 within its own smaller pixel budget.

## Atmosphere geometry and integration

```js
import { createCafeAtmosphere } from './atmosphere.js';

const atmosphere = createCafeAtmosphere(THREE, {
  mobile: profile.mobile,
  canvas: profile.canvas,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
});
scene.add(atmosphere.root);
// In the existing animation loop:
atmosphere.update(dt, elapsed);
// On scene teardown:
atmosphere.dispose();
```

The rear opening is at `z = -20.2`, `x = -12.5…-2.9`, `y = -3.7…5.9`. Beams begin just inside the panes at `z = -19.77`. Their direction is `(22, -24, 32)`, matching the vector from sun position `(-22, 22, -42)` to target `(0, -2, -10)`. Each plane stops 0.09 world units above the floor at `y = -6.5`. Desktop adds two shorter beams through the lower panes.

The beam material is transparent, does not write depth and does test depth on WebGL. Canvas uses explicit scene ordering to keep beams behind furniture, visitors and the bar tools. Atmosphere objects have no gameplay actions and disable raycasting. `stats` exposes beam/particle/texture counts, draw-object count and atmosphere triangle count; Canvas triangle count includes its dust quads, while WebGL dust uses points.

## Practical limits

- These beams are a lightweight visual approximation. They do not compute full volumetric shadows from moving people or tools. Their low opacity and feathered bounds are intentional.
- The dust pool is finite and deterministic. It oscillates inside the lit area without popping, spawning or following the camera.
- The Canvas path has painter ordering rather than a depth buffer and does not reproduce WebGL material lighting. Its mapped atmosphere geometry uses `PlaneGeometry`, supported by the compatibility renderer.
- The mobile profile uses two beams and 24 particles regardless of viewport orientation. Canvas uses the same compact budget even on a large display.
- Render timings, visual checks and real-device profiling are required before claiming a sustained frame rate. Decorative atmospheric effects should be reduced before changing the coffee-making interaction.
