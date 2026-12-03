import { describe, expect, test } from "bun:test";
import { activeHandlerFor, pickBark, RADIO_BARKS } from "./barks.ts";
import { allStoryLines, sceneForReading, STORY_SCENES } from "./beats.ts";
import { CAST } from "./cast.ts";

describe("story invariants", () => {
  test("handler routing switches from Cooper (0-4) to Morris (5-12 CIA) and Sabik (11-12 Sabik)", () => {
    for (let month = 0; month <= 4; month++) {
      expect(activeHandlerFor(month, "cia")).toBe("cooper");
      expect(activeHandlerFor(month, "sabik")).toBe("cooper");
    }
    for (let month = 5; month <= 12; month++) {
      expect(activeHandlerFor(month, "cia")).toBe("morris");
    }
    for (let month = 5; month <= 10; month++) {
      expect(activeHandlerFor(month, "sabik")).toBe("morris");
    }
    expect(activeHandlerFor(11, "sabik")).toBe("sabik");
    expect(activeHandlerFor(12, "sabik")).toBe("sabik");

    // Cooper must never be picked as a radio bark after April's shift to Dr. Morris.
    expect(pickBark("turn-start", { month: 5, branch: "cia" })?.speaker).toBe("morris");
    expect(pickBark("turn-start", { month: 11, branch: "sabik" })?.speaker).toBe("sabik");
  });

  test("every story line and radio bark has a globally unique clip ID and valid cast speaker", () => {
    const ids = new Set<string>();
    for (const { line } of allStoryLines()) {
      expect(ids.has(line.id)).toBe(false);
      ids.add(line.id);
      expect(line.speaker in CAST).toBe(true);
    }
    for (const bark of RADIO_BARKS) {
      expect(ids.has(bark.id)).toBe(false);
      ids.add(bark.id);
      expect(bark.speaker in CAST).toBe(true);
    }
  });

  test("every scene triggerRef is unique and every keystone campaign beat resolves via sceneForReading", () => {
    const refs = new Set<string>();
    for (const scene of STORY_SCENES) {
      expect(refs.has(scene.triggerRef)).toBe(false);
      refs.add(scene.triggerRef);
      expect(scene.lines.length).toBeGreaterThanOrEqual(2);
    }

    const requiredRefs = [
      "legacy/00-01",
      "legacy/00-05",
      "debrief/160",
      "legacy/01-01",
      "debrief/210",
      "operations/60",
      "operations/61",
      "legacy/02-01",
      "debrief/174",
      "box/0001",
      "legacy/03-01",
      "legacy/03-07",
      "debrief/114",
      "legacy/04-01",
      "box/0007",
      "legacy/04-03",
      "door/14",
      "door/19",
      "door/24",
      "legacy/05-01",
      "box/0004",
      "debrief/223",
      "legacy/06-01",
      "debrief/189",
      "debrief/200",
      "box/0006",
      "operations/81",
      "legacy/07-01",
      "box/0008",
      "box/0002",
      "debrief/123",
      "legacy/08-10",
      "box/0003",
      "debrief/182",
      "debrief/105",
      "legacy/10-01",
      "debrief/180",
      "debrief/222",
      "legacy/11-01",
      "operations/76",
      "debrief/242",
      "debrief/139",
      "legacy/sealed-11-01",
      "legacy/12-01",
      "legacy/sealed-12-01",
      "debrief/107",
      "debrief/155",
      "debrief/181",
      "debrief/184",
      "debrief/243",
      "debrief/244",
      "debrief/249",
      "debrief/250",
      "debrief/251",
    ];
    for (const ref of requiredRefs) {
      expect(sceneForReading(ref)).not.toBeNull();
    }
  });

  test("pickBark avoids repeating recently played barks until the matching pool wraps", () => {
    const first = pickBark("turn-start", { month: 1, branch: "cia" }, [], 0);
    expect(first).not.toBeNull();
    const second = pickBark("turn-start", { month: 1, branch: "cia" }, [first!.id], 0);
    expect(second).not.toBeNull();
    expect(second!.id).not.toBe(first!.id);
  });
});
