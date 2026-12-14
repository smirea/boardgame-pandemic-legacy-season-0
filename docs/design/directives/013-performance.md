# 013 · 120 FPS performance budget and guardrails

Owner direction, December 14, 2026. This complements [011 · Effortless table](011-effortless-table.md) so the full tabletop — including late-campaign December boards with 70+ surveillance tokens, 30+ agents, 4 full hands, sweeping beacons, card flights, pan/zoom, and 3D vehicle movement — sustains 120 FPS (`<= 8.33 ms` per frame) without sacrificing visual fidelity or animation richness.

## Performance architecture

- **Zero idle cost.** `restWhenStill` keeps idle WebGL draws at `0`, `table.overlay` runs a self-stopping `requestAnimationFrame` loop only while pure-2D actors are active, and `soundscape`'s meter timer runs only when `/debug/story` subscribes via `observeMeter()`.
- **Separate 2D overlay motion from WebGL.** Card flights (`flight`), spreads/flips (`show`), beats (`beat`), objective/ring pulses (`ring`, `targets`), and `Beacon` sweeps live in the DOM overlay (`table.overlay` + GPU-composited `transform`/`opacity`/`mask-image`). Pure-2D animations never invalidate or wake the Three.js renderer.
- **Keep 3D scene draw calls and raycasts tiny.**
  - All board and supply-shelf miniatures (solid and ghost) render through GPU `InstancedMesh` batches (`apps/ui/src/lib/scene/parts/pieceInstances.ts` + `pieceKit.ts`), with `raycast = noop` on visual meshes and two 12-triangle-box proxy `InstancedMesh`es for hover/click picking.
  - All 48 city pucks share one merged two-group `BufferGeometry` (`apps/ui/src/lib/scene/parts/cityPucks.ts`) with per-city AABB culling before triangle intersection and O(1) `faceIndex` lookup.
  - `FoldedMap` uses analytical 3-iteration sheet raycasting instead of testing all 6,144 terrain triangles.
  - Only the desk lamp (`SpotLight`) casts shadows; the Venetian-blinds window light projects its gobo map without a second shadow pass.
  - Camera-only glides (`table.tick() === "view"`) skip shadow-map rebuilds; `OrbitControls` wheel and drag events coalesce to one update per animation frame.
- **Cache procedural artwork and bake audio off-thread.**
  - Card canvases (`print.ts`), standee textures and hit masks (`Pawn.svelte`), base map layers and region paths (`mapTexture.ts`), paper grain noise (`paint.ts`), paper/leather/passport WebP textures (`materials.ts`, `passportData.ts`), and `rootFontSizePx()` (`tokens.ts`) are memoized and reused synchronously on cache hits.
  - Common paper/leather materials prewarm one per idle frame on tabletop mount (`prewarmMaterials()`).
  - Audio noise, reverb impulses, and drum buffers bake in a module Web Worker (`apps/ui/src/lib/audio/bake.worker.ts`) using Transferables so first interaction never stalls the main thread.
- **GPU-composite all DOM transitions and animations.**
  - `Beacon` sweeps use a cached quantized `mask-image` plus a GPU-rotated glint (`transform: rotate(...)`) instead of `stroke-dashoffset` repaints.
  - Card flights (`TableCards.svelte`), hand card hovers (`PlayerHand.svelte`), passport page-corner curls (`PassportBook.svelte`), and hover overlays (`CityAim.svelte`) animate `transform`/`opacity` only and pre-measure layout via `ResizeObserver` or static endpoint snapshots outside per-frame derivations.

## Mechanical guardrails (`bun run lint:perf`)

`scripts/lint-perf.ts` runs in parallel in pre-commit (`lefthook.yml`) and CI (`.github/workflows/ci.yml`) to prevent regressions from slipping back in:

| Rule | Prevents | Canonical pattern |
| --- | --- | --- |
| `no-layout-transition` | CSS transitions or `@keyframes` animating `width`, `height`, `top`, `left`, `margin`, `padding`, `flex-*`, `gap`, `font-size`, or `all` | Animate `transform`, `translate`, `scale`, `rotate`, or `opacity` (`/* lint-perf:allow-layout-transition */` for rare non-hot shifts) |
| `no-paint-animation` | `@keyframes` animating `stroke-dashoffset`, `stroke-dasharray`, `box-shadow`, `background-position`, `filter`, `border-width`, or `outline-offset` | Composite with `transform`/`opacity`/`mask-image` (`/* lint-perf:allow-paint-animation */` for one-shot accents) |
| `no-backdrop-filter` | `backdrop-filter` / `-webkit-backdrop-filter` over WebGL | Opaque or tinted surfaces without blur compositing |
| `no-body-subtree-observer` | `MutationObserver.observe(document.body, { subtree: true })` | Observe narrow hosts or ancestor `inert` attributes directly (`/* lint-perf:allow-body-observer */` for error-only recovery) |
| `no-uncached-root-font-read` | Direct `getComputedStyle(document.documentElement).fontSize` reads | Import cached `rootFontSizePx()` from `#lib/design/tokens.ts` |
| `no-sync-png-data-url` | Synchronous PNG `toDataURL()` encoding or `.toDataURL()` inside `.svelte` components | Memoized `toDataURL("image/webp", ...)` inside `.ts` painter modules, or `CanvasTexture` / `drawImage` directly |
| `no-per-frame-three-alloc` | Allocating Three.js math/material/texture objects inside `useTask()` | Hoist reusable scratch instances to module or component scope |
| `no-geometry-in-each` | Instantiating `<T.*Geometry>` inside `{#each}` blocks in `apps/ui/src/lib/scene/` | Share a module-scope geometry (`<T is={geo} dispose={false} />`) or GPU-instance with `InstancedMesh` |
| `no-gcr-in-derived` | Calling `getBoundingClientRect()` or `getComputedStyle()` inside `$derived` / `$derived.by` | Measure in `ResizeObserver` or one-shot event handlers |
