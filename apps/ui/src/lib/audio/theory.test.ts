import { describe, expect, test } from "bun:test";
import { availablePitchClasses, colorChord, formBars, modeForThreat, PERIOD_SCORES } from "./theory.ts";

describe("score theory", () => {
  test("every period is a 16 to 32 bar form with at least two distinct sections, never a short loop", () => {
    for (const [period, score] of Object.entries(PERIOD_SCORES)) {
      const bars = formBars(score.form);
      expect({ period, ok: bars >= 16 && bars <= 32 }).toEqual({ period, ok: true });
      const charts = new Set(score.form.map((s) => JSON.stringify(s.bars)));
      expect({ period, sections: charts.size >= 2 }).toEqual({ period, sections: true });
    }
  });

  test("threat bends the cool Dorian bed to natural minor at 3 and Phrygian's flat second at 4", () => {
    const tonic = 2;
    const tonicChord = { root: tonic, q: "m9" as const };
    expect(modeForThreat("dorian", 2)).toBe("dorian");
    expect(modeForThreat("dorian", 3)).toBe("aeolian");
    expect(modeForThreat("dorian", 4)).toBe("phrygian");
    const calm = availablePitchClasses(colorChord(tonicChord, 2, tonic, 0), modeForThreat("dorian", 2), tonic);
    const dire = availablePitchClasses(colorChord(tonicChord, 4, tonic, 0), modeForThreat("dorian", 4), tonic);
    const flatTwo = (tonic + 1) % 12;
    expect(calm.includes(flatTwo)).toBe(false);
    expect(dire.includes(flatTwo)).toBe(true);
  });
});
