import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderThemeCss, verifyThemeCss } from "./tokens";

describe("design tokens contract", () => {
  test("theme.css matches the TypeScript theme generator output verbatim", () => {
    const css = readFileSync(new URL("../../routes/theme.css", import.meta.url), "utf8");
    expect(verifyThemeCss(css)).toEqual([]);
    expect(css).toBe(renderThemeCss());
  });
});
