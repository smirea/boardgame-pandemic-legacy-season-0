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

  const print = $derived(cityStickers(city, stickers));
  const bounds = $derived.by(() => {
    const { tags, label, center, exposed, house, counter } = print;
    const boxes = [label, ...tags, center, exposed, house, counter].filter(box => box !== undefined);
    const { x, y } = CITY_POS[city];
    const spanX = Math.max(124, ...boxes.map(box => Math.abs(box.x - x) + box.halfW + 10));
    const spanY = Math.max(stickers ? 72 : 65.5, ...boxes.map(box => Math.abs(box.y - y) + box.halfH + 8));
    return { width: Math.ceil(4 * spanX), height: Math.ceil(4 * spanY) };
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
    paintCityMarker(ctx, palette, city, pattern, stickers, print);
  }
</script>

<canvas aria-label={pack.cityById[city].name} width={bounds.width} height={bounds.height} {@attach paint}></canvas>

<style>
  canvas { display: block; width: 100%; }
</style>
