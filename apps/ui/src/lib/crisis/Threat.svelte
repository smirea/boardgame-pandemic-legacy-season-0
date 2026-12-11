<script lang="ts">
  import { pack, type ThreatCard } from "@repo/game";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import type { Palette } from "#lib/scene/palette.ts";

  let { palette, mapBase, card }: {
    palette: Palette;
    mapBase: HTMLImageElement;
    card: Pick<ThreatCard, "city" | "kind">;
  } = $props();

  const city = $derived(pack.cityById[card.city]);
</script>

<DeckCard
  {palette}
  {mapBase}
  kind={card.kind === "infection" ? "infection" : "threat"}
  city={card.city}
  title={city.incidentTitle}
  body={city.incidentText}
  fill
/>
