import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { verifyThemeCss } from "./tokens";

describe("design tokens contract", () => {
  test("every TypeScript semantic token is declared in theme.css", () => {
    const css = readFileSync(new URL("../../routes/theme.css", import.meta.url), "utf8");
    expect(verifyThemeCss(css)).toEqual([]);
  });
});
