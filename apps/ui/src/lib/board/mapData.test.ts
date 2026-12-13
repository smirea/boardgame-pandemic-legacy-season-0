import { pack } from "@repo/game";
import { expect, test } from "bun:test";
import { CITY_POS, CITY_RIM, MAP_FRAME, cityAt, cityLabel, cityStickers, objectiveMarks } from "./mapData.ts";

test("Objective footprints stay on the map and belong unambiguously to their city", () => {
  const states = [...objectiveMarks.map(({ key }) => ({ [key]: true })), { target: true, trial: true }];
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
