import { pack } from "@repo/game";
import { expect, test } from "bun:test";
import { CITY_POS, CITY_RIM, EDGE_SIGNS, MAP_FRAME, SIGN_FACE, cityAt, cityLabel, cityStickers, labelOffset, objectiveMarks, type CityStickerState } from "./mapData.ts";

test("Objective footprints stay on the map and belong unambiguously to their city across all single and paired objectives", () => {
  const states: CityStickerState[] = objectiveMarks.map(({ key }) => ({ [key]: true }));
  for (let i = 0; i < objectiveMarks.length; i++) {
    for (let j = i + 1; j < objectiveMarks.length; j++) {
      states.push({ [objectiveMarks[i]!.key]: true, [objectiveMarks[j]!.key]: true });
    }
  }
  const collisions = new Set<string>();
  for (const state of states) {
    for (const { id } of pack.cities) {
      const boxes = [cityLabel(id, state), ...cityStickers(id, state).tags];
      for (const box of boxes) {
        const { x, y, halfW, halfH } = box;
        if (x - halfW < MAP_FRAME.x || x + halfW > MAP_FRAME.x + MAP_FRAME.width ||
            y - halfH < MAP_FRAME.y || y + halfH > MAP_FRAME.y + MAP_FRAME.height) collisions.add(id + " outside frame");
        if (cityAt(box, 0, { [id]: state }) !== id) collisions.add(id + " missed");
        for (const { id: other } of pack.cities) {
          const point = CITY_POS[other];
          const dx = Math.max(0, Math.abs(point.x - x) - halfW);
          const dy = Math.max(0, Math.abs(point.y - y) - halfH);
          if (Math.hypot(dx, dy) < CITY_RIM) collisions.add(id + " touches rim of " + other);
          if (other === id) continue;
          for (const label of [cityLabel(other), cityLabel(other, state)]) {
            if (Math.abs(label.x - x) < halfW + label.halfW && Math.abs(label.y - y) < halfH + label.halfH) {
              collisions.add(id + " overlaps " + other);
            }
          }
        }
      }
    }
  }
  expect([...collisions]).toEqual([]);
});

test("North-label cities keep Exposed and Control Center stickers clear of safehouses, rims, and edge signs", () => {
  const issues: string[] = [];
  for (const { id } of pack.cities.filter(c => labelOffset(c.id) < 0)) {
    const pos = CITY_POS[id];
    for (const state of [
      { exposedIntensity: 2, controlCenter: true },
      { exposedIntensity: 2, controlCenter: true, quarantine: true, bugCenter: true },
      { controlCenter: true, target: true },
    ] satisfies CityStickerState[]) {
      const { exposed, center } = cityStickers(id, state);
      for (const box of [exposed, center].filter((item): item is NonNullable<typeof item> => !!item)) {
        if (Math.abs(box.x - (pos.x + 33)) < box.halfW + 10 && Math.abs(box.y - (pos.y + 1)) < box.halfH + 13) issues.push(id + " overlaps safehouse");
        for (const other of pack.cities) {
          const op = CITY_POS[other.id];
          if (Math.hypot(Math.max(0, Math.abs(op.x - box.x) - box.halfW), Math.max(0, Math.abs(op.y - box.y) - box.halfH)) < CITY_RIM) issues.push(id + " touches rim of " + other.id);
        }
        for (const sign of EDGE_SIGNS) {
          const sx = sign.align === "left" ? sign.at.x + sign.width / 2 : sign.align === "right" ? sign.at.x - sign.width / 2 : sign.at.x;
          const sh = (SIGN_FACE.size + SIGN_FACE.leading * (sign.lines.length - 1) + SIGN_FACE.stroke) / 2;
          if (Math.abs(sx - box.x) < box.halfW + sign.width / 2 && Math.abs(sign.at.y - box.y) < box.halfH + sh) issues.push(id + " overlaps edge sign");
        }
      }
    }
  }
  expect(issues).toEqual([]);
});
