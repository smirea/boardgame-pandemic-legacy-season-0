<script lang="ts">
  import { pack } from "@repo/game";
  import type { CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CARD_WIDTH_REM, CARD_WIDTH_VARS, rootFontSizePx, type CardSize } from "#lib/design/tokens.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { CARD, NO_MARKS, paintCityCard } from "./cityCard.ts";
  import type { CardMarks } from "./cityCard.ts";

  type Props = {
    palette: Palette;
    mapBase: HTMLImageElement;
    city: CityId;
    marks?: CardMarks;
    size?: CardSize;
    fill?: boolean;
  };
  let { palette, mapBase, city, marks = NO_MARKS, size = "xl", fill = false }: Props = $props();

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
    const shownPx = CARD_WIDTH_REM[size] * rootFontSizePx();
    const resolution = Math.min(4, Math.max(1.5, (shownPx / CARD.width) * window.devicePixelRatio));
    const painted = paintCityCard(palette, mapBase, city, marks, resolution);
    canvas.width = painted.width;
    canvas.height = painted.height;
    canvas.getContext("2d")!.drawImage(painted, 0, 0);
  });
</script>

<canvas
  bind:this={canvas}
  role="img"
  aria-label={label}
  style:width={fill ? "100%" : CARD_WIDTH_VARS[size]}
  {@attach feedback("CityCard", () => ({ city, marks, size }))}
></canvas>

<style>
  canvas {
    display: block;
    aspect-ratio: 250 / 350;
    border-radius: 3.5% / 2.5%;
    box-shadow: var(--shadow-slip);
  }
</style>
