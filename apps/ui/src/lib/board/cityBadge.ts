import type { Affiliation, RegionId } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import { paintTracedIcon, type Paint } from "./paint.ts";

// Coordinates in a 56-unit square, centred at the origin. The label meets the widest chord.
export const badgeShapes = {
  "north-america": { path: "M-23 -22 Q0 -27 23 -22 V-2 Q23 16 0 28 Q-23 16 -23 -2Z", chord: -2, offset: -1, scale: 0.96 },
  "south-america": { path: "M-20 -24 H20 Q24 -24 24 -20 V20 Q24 24 20 24 H-20 Q-24 24 -24 20 V-20 Q-24 -24 -20 -24Z", chord: 0, offset: 0, scale: 1 },
  europe: { path: "M-2 -26 Q0 -28 2 -26 L25 -10 Q27 -9 26 -6 L18 21 Q17 24 14 24 H-14 Q-17 24 -18 21 L-26 -6 Q-27 -9 -25 -10Z", chord: -8, offset: 1, scale: 0.97 },
  africa: { path: "M-24 21 V-1 A24 24 0 0 1 24 -1 V21 Q24 24 21 24 H-21 Q-24 24 -24 21Z", chord: -1, offset: 0, scale: 1 },
  asia: { path: "M-25 0 A25 25 0 1 1 25 0 A25 25 0 1 1 -25 0Z", chord: 0, offset: 0, scale: 1 },
  "pacific-rim": { path: "M-13 -23 H13 L27 0 L13 23 H-13 L-27 0Z", chord: 0, offset: 0, scale: 0.98 },
} satisfies Record<RegionId, { path: string; chord: number; offset: number; scale: number }>;

export const badgeInterior = "#101419";
export const badgeInset = 0.76;
const glyphInk = { medusa: "#fffaeb", allied: "#69d2ff", neutral: "#fffaeb", soviet: "#ff6448" };

export function badgeGlyph(region: RegionId, mark: Affiliation | "medusa") {
  return { size: 48 * badgeShapes[region].scale * (mark === "soviet" ? 0.91 : 1), color: glyphInk[mark] };
}

export function paintCityBadge(
  paint: Paint, palette: Palette, region: RegionId, faction: Affiliation,
  x: number, y: number, size: number, onRegion = false,
) {
  const shape = badgeShapes[region];
  const path = new Path2D(shape.path);
  paint.save();
  paint.translate(x, y);
  paint.scale(size / 56, size / 56);
  if (!onRegion) {
    paint.fillStyle = palette.region[region].color;
    paint.fill(path);
  }
  const inset = onRegion ? 0.88 : badgeInset;
  paint.scale(inset, inset);
  paint.fillStyle = badgeInterior;
  paint.fill(path);
  const glyph = badgeGlyph(region, faction);
  paintTracedIcon(paint, faction, 0, shape.offset, glyph.size, glyph.color);
  paint.restore();
}

export function cityOutline(region: RegionId) {
  return { d: badgeShapes[region].path, viewBox: "-28 -28 56 56" };
}
