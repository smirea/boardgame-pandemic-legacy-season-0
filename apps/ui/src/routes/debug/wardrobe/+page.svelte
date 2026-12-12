<script lang="ts">
  import CharacterBuilder from "#lib/passports/CharacterBuilder.svelte";
  import { readPalette } from "#lib/scene/palette.ts";
  import { applyFitting, booklets, booklet, createWardrobe, pack, starterGear } from "@repo/game";
  const workbench = $state(createWardrobe());
  const first = booklets[0]!;
  booklet(workbench, first).stamps = pack.cities.map((city) => ({ city: city.id, month: 12, attempt: 1 }));
  const loan = starterGear.find((item) => !item.frame)!;
  applyFitting(workbench, { ...booklets.at(-1)!, slot: loan.slot, value: loan.id }, "forge");
  const palette = readPalette();
</script>

<CharacterBuilder {palette} {workbench} />
