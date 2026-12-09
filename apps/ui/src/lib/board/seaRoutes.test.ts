import { describe, expect, test } from "bun:test";
import { CITY_POS, COASTAL_CITIES, classifyTravelMode, computeSeaRoute } from "./mapData.ts";

describe("coastal sea routing", () => {
  test("any two coastal cities travel by sea along a connected shipping route regardless of distance", () => {
    const ports = [...COASTAL_CITIES];
    for (const from of ports) {
      for (const to of ports) {
        if (from === to) continue;
        expect(classifyTravelMode(from, to)).toBe("sea");
        const path = computeSeaRoute(from, to, CITY_POS);
        expect(path).not.toBeNull();
        expect(path!.length).toBeGreaterThanOrEqual(2);
        expect(path![0]).toEqual(CITY_POS[from]);
        expect(path!.at(-1)).toEqual(CITY_POS[to]);
      }
    }
    expect(classifyTravelMode("atlanta", "moscow")).toBe("air");
    expect(classifyTravelMode("washington", "moscow")).toBe("air");
    expect(classifyTravelMode("washington", "atlanta")).toBe("land");
  });
});
