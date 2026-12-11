import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FONT_SIZE_REM, renderThemeCss, verifyThemeCss } from "./tokens";

describe("design tokens contract", () => {
  test("theme.css matches the TypeScript theme generator output verbatim", () => {
    const css = readFileSync(new URL("../../routes/theme.css", import.meta.url), "utf8");
    expect(verifyThemeCss(css)).toEqual([]);
    expect(css).toBe(renderThemeCss());
  });

  test("semantic font-size roles resolve to finite rem values at or above the 0.875rem (14px) readability floor", () => {
    for (const [name, rem] of Object.entries(FONT_SIZE_REM)) {
      expect(Number.isFinite(rem), `${name} must resolve to a finite rem`).toBe(true);
      expect(rem, `${name} must stay >= 0.875rem`).toBeGreaterThanOrEqual(0.875);
    }
    expect(FONT_SIZE_REM.label).toBe(FONT_SIZE_REM.sm);
    expect(FONT_SIZE_REM.telemetry).toBe(FONT_SIZE_REM.sm);
    expect(FONT_SIZE_REM.control).toBe(FONT_SIZE_REM.sm);
    expect(FONT_SIZE_REM.button).toBe(FONT_SIZE_REM.base);
    expect(FONT_SIZE_REM.body).toBe(FONT_SIZE_REM.base);
    expect(FONT_SIZE_REM.cardTitle).toBe(FONT_SIZE_REM.lg);
    expect(FONT_SIZE_REM.sheetTitle).toBe(FONT_SIZE_REM.xl);
    expect(FONT_SIZE_REM.overlayTitle).toBe(FONT_SIZE_REM["2xl"]);
    expect(FONT_SIZE_REM.display).toBe(FONT_SIZE_REM["3xl"]);
    expect(FONT_SIZE_REM.hero).toBe(FONT_SIZE_REM["4xl"]);
    expect(FONT_SIZE_REM.poster).toBe(FONT_SIZE_REM["5xl"]);
  });
});
