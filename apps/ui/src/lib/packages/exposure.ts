import { pack, type CityId } from "@repo/game";
import { CITY_POS, cityStickers, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
import { paintCityMarker, paintRoutes, paintTerrain } from "#lib/board/mapTexture.ts";
import { makeCanvas, regionPattern } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";

export function exposurePrint(palette: Palette, base: HTMLImageElement, city: CityId, intensity: number) {
  const point = CITY_POS[city];
  const width = 260;
  const height = 200;
  const x = Math.max(0, Math.min(SHEET_W - width, point.x - width / 2));
  const y = Math.max(0, Math.min(SHEET_H - height, point.y - height / 2));
  const { canvas: map, context: paint } = makeCanvas(width, height, 4);
  paint.translate(-x, -y);
  paintTerrain(paint, palette, base, { x, y, width, height });
  paintRoutes(paint, palette, 0.9, city);
  const region = palette.region[pack.cityById[city].region];
  const pattern = regionPattern(paint, region.pattern, region.color, region.tint);
  paintCityMarker(paint, palette, city, pattern);

  // Cut the movable mark from the same board print that will remain on the table.
  const state = { exposedIntensity: intensity };
  const slot = cityStickers(city, state).exposed!;
  const w = slot.halfW * 2 + 2;
  const h = slot.halfH * 2 + 2;
  const { canvas: sticker, context: ink } = makeCanvas(w, h, 8);
  ink.translate(w / 2 - slot.x, h / 2 - slot.y);
  paintCityMarker(ink, palette, city, pattern, state);
  return {
    map, sticker, width: w / width * 100,
    left: (slot.x - x) / width * 100, top: (slot.y - y) / height * 100,
  };
}
