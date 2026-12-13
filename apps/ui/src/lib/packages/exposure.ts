import { pack } from "@repo/game";
import { CITY_POS, cityAt, cityObjectiveMarks, cityStickers, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
import { paintCityMarker, paintRoutes, paintTerrain, type CityStickerState } from "#lib/board/mapTexture.ts";
import { makeCanvas, regionPattern } from "#lib/board/paint.ts";
import type { GameBoxProps, PackageTask } from "#lib/game/surfaces.ts";
import { boardOf } from "#lib/scene/board.ts";
import type { Palette } from "#lib/scene/palette.ts";

export type StickerTask = Extract<PackageTask, { kind: "expose" | "quarantine" | "mark" }>;

export function stickerPrint(palette: Palette, base: HTMLImageElement, game: GameBoxProps["view"]["game"], task: StickerTask) {
  const { city } = task;
  const current = boardOf(game).stickers[city];
  const before: CityStickerState = { ...current };
  const after: CityStickerState = { ...current };
  // A restored filed view already includes this press. Keep only the earlier marks under the loose sticker.
  if (task.kind !== "mark") {
    before.exposedIntensity = null;
    after.exposedIntensity = task.intensity;
  } else {
    if (task.sticker === "bug" && !current?.controlCenter) throw new Error(`Cannot bug ${city} without a Control Center`);
    before.controlCenter = task.sticker === "bug";
    before.bugged = false;
    after.controlCenter = true;
    after.bugged = task.sticker === "bug";
  }

  const point = CITY_POS[city];
  const width = 260;
  const height = 200;
  const x = Math.max(0, Math.min(SHEET_W - width, point.x - width / 2));
  const y = Math.max(0, Math.min(SHEET_H - height, point.y - height / 2));
  const region = palette.region[pack.cityById[city].region];
  function fragment(state: CityStickerState) {
    const { canvas, context: paint } = makeCanvas(width, height, 4);
    paint.translate(-x, -y);
    paintTerrain(paint, palette, base, { x, y, width, height });
    paintRoutes(paint, palette, 0.9, city);
    paintCityMarker(paint, palette, city, regionPattern(paint, region.pattern, region.color, region.tint), state);
    const def = pack.cityById[city];
    const labels = [`${def.name}, ${def.country}`, def.affiliation];
    for (const mark of cityObjectiveMarks(state)) labels.push(mark.label);
    if (state.contaminated) labels.push("Contaminated");
    if (state.permanentSafehouse || def.printedSafehouse) labels.push("Permanent safehouse");
    if (state.exposedIntensity != null) labels.push(state.exposedIntensity ? `Exposed · Intensity ${state.exposedIntensity}` : "Exposed");
    if (state.controlCenter) labels.push(state.bugged ? "Control Center bugged" : "Control Center");
    return { canvas, label: labels.join(" · ") };
  }

  const slots = cityStickers(city, after);
  const slot = task.kind !== "mark" ? slots.exposed! : slots.center!;
  const w = slot.halfW * 2 + 2;
  const h = slot.halfH * 2 + 2;
  const { canvas: sticker, context: ink } = makeCanvas(w, h, 8);
  ink.translate(w / 2 - slot.x, h / 2 - slot.y);
  paintCityMarker(ink, palette, city, regionPattern(ink, region.pattern, region.color, region.tint), after);
  return {
    map: fragment(before), filed: fragment(after), sticker, width: w / width * 100,
    left: (slot.x - x) / width * 100, top: (slot.y - y) / height * 100,
    accepts(u: number, v: number) {
      if (u < 0 || u > 1 || v < 0 || v > 1) return false;
      if (task.kind !== "mark") return true;
      const at = { x: x + u * width, y: y + v * height };
      if (Math.hypot(at.x - slot.x, at.y - slot.y) <= w) return true;
      return task.sticker === "control-center" && cityAt(at, slot.halfW, { [city]: after }) === city;
    },
  };
}
