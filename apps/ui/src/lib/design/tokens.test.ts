import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FONT_SIZE_REM, renderThemeCss, verifyThemeCss } from "./tokens";

describe("design tokens contract", () => {
  test("theme.css matches the TypeScript theme generator output verbatim", () => {
    const css = readFileSync(new URL("../../routes/theme.css", import.meta.url), "utf8");
    expect(verifyThemeCss(css)).toEqual([]);
    expect(css).toBe(renderThemeCss());
  });

  test("every typography token resolves to a finite rem value at or above the 0.875rem (14px) readability floor", () => {
    for (const [name, rem] of Object.entries(FONT_SIZE_REM)) {
      expect(Number.isFinite(rem), `${name} must resolve to a finite rem`).toBe(true);
      expect(rem, `${name} must stay >= 0.875rem`).toBeGreaterThanOrEqual(0.875);
    }
  });
});
