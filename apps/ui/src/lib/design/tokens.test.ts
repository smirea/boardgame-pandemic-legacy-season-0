import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FONT_SIZE_REM, renderThemeCss, verifyThemeCss } from "./tokens";

describe("design tokens contract", () => {
  test("theme.css matches the TypeScript theme generator output verbatim", () => {
    const css = readFileSync(new URL("../../routes/theme.css", import.meta.url), "utf8");
    expect(verifyThemeCss(css)).toEqual([]);
    expect(css).toBe(renderThemeCss());
  });

  test("semantic font-size aliases resolve to finite rem values above the 0.75rem floor", () => {
    for (const [name, rem] of Object.entries(FONT_SIZE_REM)) {
      expect(Number.isFinite(rem), `${name} must resolve to a finite rem`).toBe(true);
      expect(rem, `${name} must stay >= 0.75rem`).toBeGreaterThanOrEqual(0.75);
    }
    expect(FONT_SIZE_REM.label).toBe(FONT_SIZE_REM.xs);
    expect(FONT_SIZE_REM.button).toBe(FONT_SIZE_REM.sm);
    expect(FONT_SIZE_REM.body).toBe(FONT_SIZE_REM.sm);
    expect(FONT_SIZE_REM.cardTitle).toBe(FONT_SIZE_REM.base);
    expect(FONT_SIZE_REM.sheetTitle).toBe(FONT_SIZE_REM.xl);
    expect(FONT_SIZE_REM.overlayTitle).toBe(FONT_SIZE_REM["2xl"]);
  });
});
