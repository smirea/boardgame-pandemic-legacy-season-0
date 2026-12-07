<script lang="ts">
  import { pack } from "@repo/game";
  import type { CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import { CARD, NO_MARKS, paintCityCard } from "./cityCard.ts";
  import type { CardMarks } from "./cityCard.ts";

  type Props = {
    palette: Palette;
    mapBase: HTMLImageElement;
    city: CityId;
    marks?: CardMarks;
    /** How wide the card is shown, in CSS pixels, so it is painted at the size it is seen and no finer. */
    shownAt: number;
  };
  let { palette, mapBase, city, marks = NO_MARKS, shownAt }: Props = $props();

  let canvas: HTMLCanvasElement;
  const def = $derived(pack.cities.find((entry) => entry.id === city)!);

  const carried = $derived(
    [
      marks.here && `${marks.here} pin: the holder stands here`,
      marks.shown && "stamped shown",
      marks.counted && `clipped in as ${marks.counted.place} of ${marks.counted.of}`,
      marks.ruledOut && "crossed out as the target",
      marks.target && "stamped target",
      marks.report &&
        `report: ${marks.report.agents} agents, surveillance ${marks.report.surveillance}${marks.report.incident ? ", incident" : ""}${marks.report.safehouse ? ", safehouse" : ""}${marks.report.team ? `, ${marks.report.team} team` : ""}`,
      marks.locked && "dimmed, no use for this action",
    ].filter(Boolean),
  );
  const label = $derived(
    `${def.name}, ${def.country}. ${def.region.replace("-", " ")}, ${def.affiliation}, keypad ${def.keypad}.${carried.length > 0 ? ` ${carried.join("; ")}.` : ""}`,
  );

  $effect(() => {
    const painted = paintCityCard(palette, mapBase, city, marks, (shownAt / CARD.width) * window.devicePixelRatio);
    canvas.width = painted.width;
    canvas.height = painted.height;
    canvas.getContext("2d")!.drawImage(painted, 0, 0);
  });
</script>

<canvas bind:this={canvas} role="img" aria-label={label} {@attach feedback("CityCard", () => ({ city, marks }))}></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 250 / 350;
    border-radius: 3.5% / 2.5%;
    box-shadow: var(--shadow-slip);
  }
</style>
