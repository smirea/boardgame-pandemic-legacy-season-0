import type { Affiliation, RegionId } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import { affiliationGlyph, type Paint } from "./paint.ts";

// Coordinates in a 56-unit square, centred at the origin. The label meets the widest chord.
export const badgeShapes = {
  "north-america": { path: "M-23 -22 Q0 -27 23 -22 V-2 Q23 16 0 28 Q-23 16 -23 -2Z", chord: -2, offset: -1, scale: 0.96 },
  "south-america": { path: "M-20 -24 H20 Q24 -24 24 -20 V20 Q24 24 20 24 H-20 Q-24 24 -24 20 V-20 Q-24 -24 -20 -24Z", chord: 0, offset: 0, scale: 1 },
  europe: { path: "M-3 -26 Q0 -29 3 -26 L26 -3 Q29 0 26 3 L3 26 Q0 29 -3 26 L-26 3 Q-29 0 -26 -3Z", chord: 0, offset: 0, scale: 0.85 },
  africa: { path: "M-24 -23 H24 Q29 -23 27 -18 L15 21 Q14 24 11 24 H-11 Q-14 24 -15 21 L-27 -18 Q-29 -23 -24 -23Z", chord: -20, offset: -3, scale: 0.96 },
  asia: { path: "M-25 0 A25 25 0 1 1 25 0 A25 25 0 1 1 -25 0Z", chord: 0, offset: 0, scale: 1 },
  "pacific-rim": { path: "M-13 -23 H13 L27 0 L13 23 H-13 L-27 0Z", chord: 0, offset: 0, scale: 0.98 },
} satisfies Record<RegionId, { path: string; chord: number; offset: number; scale: number }>;

const glyphInk = { allied: "#69d2ff", neutral: "#fffaeb", soviet: "#ff6448" };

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
  const inset = onRegion ? 0.88 : 0.76;
  paint.scale(inset, inset);
  paint.fillStyle = "#101419";
  paint.fill(path);
  const radius = 20 * shape.scale * (faction === "soviet" ? 0.91 : 1);
  affiliationGlyph(paint, palette.affiliation[faction].icon, 0, shape.offset, radius, glyphInk[faction]);
  paint.restore();
}
