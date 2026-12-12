<script lang="ts">
  import type { Fitting, Person } from "@repo/game";
  import type { Palette } from "#lib/scene/palette.ts";
  import { swatch } from "./swatches.ts";

  let { palette, face, slot, value }: {
    palette: Palette;
    face: Person;
    slot: Fitting["slot"];
    value: string;
  } = $props();
</script>

<canvas aria-hidden="true" {@attach swatch(palette, face, slot, value)}></canvas>

<style>
  canvas { display: block; width: 100%; height: 100%; object-fit: contain; }
</style>
