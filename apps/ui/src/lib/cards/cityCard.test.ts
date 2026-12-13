import { expect, test } from "bun:test";
import { pack } from "@repo/game";
import { cardFrame, MAP_WINDOW } from "./cityCard.ts";

test("Every city crop preserves the full target and its clearance on all four sides", () => {
  for (const { id } of pack.cities) {
    const { x, y } = cardFrame(id).spot;
    const clearance = Math.min(x - MAP_WINDOW.left, MAP_WINDOW.right - x, y - MAP_WINDOW.top, MAP_WINDOW.bottom - y);
    expect(clearance, id).toBeGreaterThanOrEqual(34);
  }
});
