<script lang="ts">
  import type { Fitting, Person } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { quietArrival } from "#lib/motion/layout.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { swatch } from "./swatches.ts";

  let { palette, face, slot, value, loose = false }: {
    palette: Palette;
    face: Person;
    slot: Fitting["slot"];
    value: string;
    loose?: boolean;
  } = $props();
  const restored = quietArrival();
</script>

<canvas aria-hidden="true" class={{ restored }} {@attach swatch(palette, face, slot, value, loose)}
  {@attach feedback("GearSwatch", () => ({ face, slot, value, loose }))}></canvas>

<style>
  canvas { display: block; width: 100%; height: 100%; object-fit: contain; }
  @media (prefers-reduced-motion: no-preference) {
    canvas:not(.restored):global([data-swatch="waiting"]) { opacity: 0.45; }
    canvas:not(.restored):global([data-swatch="arrived"]) { transition: opacity var(--duration-fast); }
  }
</style>
