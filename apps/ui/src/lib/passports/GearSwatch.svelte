<script lang="ts">
  import type { Fitting, Person } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import { swatch } from "./swatches.ts";

  let { palette, face, slot, value, loose = false }: {
    palette: Palette;
    face: Person;
    slot: Fitting["slot"];
    value: string;
    loose?: boolean;
  } = $props();
</script>

<canvas aria-hidden="true" {@attach swatch(palette, face, slot, value, loose)}
  {@attach feedback("GearSwatch", () => ({ face, slot, value, loose }))}></canvas>

<style>
  canvas { display: block; width: 100%; height: 100%; object-fit: contain; }
</style>
