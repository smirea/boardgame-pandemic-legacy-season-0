<script lang="ts">
  import PassportForge from "#lib/passports/PassportForge.svelte";
  import { readPalette } from "#lib/scene/palette.ts";
  import { booklets, booklet, createWardrobe, pack } from "@repo/game";
  const workbench = $state(createWardrobe());
  for (const b of booklets)
    booklet(workbench, b).stamps = pack.cities.map((city) => ({ city: city.id, month: 12, attempt: 1 }));
  const palette = readPalette();
</script>

<svelte:head><title>2D Wardrobe &amp; Identity</title></svelte:head>
<PassportForge {palette} {workbench} />
