<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import type { Palette } from "#lib/scene/palette.ts";
  import { CITY_POS, cityStickers } from "./mapData.ts";
  import { paintCityMarker, type CityStickerState } from "./mapTexture.ts";
  import { regionPattern } from "./paint.ts";

  let { palette, city, stickers }: {
    palette: Palette;
    city: CityId;
    stickers?: CityStickerState;
  } = $props();

  const width = $derived.by(() => {
    const { tags } = cityStickers(city, stickers);
    const span = Math.max(124, ...tags.map(tag => Math.abs(tag.x - CITY_POS[city].x) + tag.halfW + 10));
    return 4 * span;
  });

  function paint(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot paint city marker");
    const { x, y } = CITY_POS[city];
    const region = palette.region[pack.cityById[city].region];
    ctx.reset();
    ctx.scale(2, 2);
    ctx.translate(canvas.width / 4 - x, canvas.height / 4 - y);
    const pattern = regionPattern(ctx, region.pattern, region.color, region.tint);
    paintCityMarker(ctx, palette, city, pattern, stickers);
  }
</script>

<canvas aria-label={pack.cityById[city].name} {width} height={stickers ? 288 : 262} {@attach paint}></canvas>

<style>
  canvas { display: block; width: 100%; }
</style>
