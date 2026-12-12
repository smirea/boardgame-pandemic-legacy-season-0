<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import type { Palette } from "#lib/scene/palette.ts";
  import { CITY_POS } from "./mapData.ts";
  import { paintCityMarker, type CityStickerState } from "./mapTexture.ts";
  import { regionPattern } from "./paint.ts";

  let { palette, city, stickers }: {
    palette: Palette;
    city: CityId;
    stickers?: CityStickerState;
  } = $props();

  function paint(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot paint city marker");
    const { x, y } = CITY_POS[city];
    const region = palette.region[pack.cityById[city].region];
    ctx.reset();
    ctx.scale(2, 2);
    ctx.translate(124 - x, 72 - y);
    const pattern = regionPattern(ctx, region.pattern, region.color, region.tint);
    paintCityMarker(ctx, palette, city, pattern, stickers);
  }
</script>

<canvas aria-label={pack.cityById[city].name} width="496" height="262" {@attach paint}></canvas>

<style>
  canvas { display: block; width: 100%; }
</style>
