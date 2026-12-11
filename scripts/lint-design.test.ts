import { describe, expect, test } from "bun:test";
import { lintLayoutFontBase, lintSource, lintThemeFontScale } from "./lint-design";

const BASE_TOKENS = new Set([
  "--font-size-xs",
  "--font-size-sm",
  "--font-size-base",
  "--font-size-lg",
  "--font-size-xl",
  "--font-size-2xl",
  "--font-size-5xl",
]);

describe("design lint font-size scale rules", () => {
  test("font-size must reference a defined --font-size-* token or local semantic alias", () => {
    const ok = `
      <style>
        :root { --font-size-card-header: var(--font-size-xl); }
        h2 { font-size: var(--font-size-card-header); }
        p { font-size: var(--font-size-sm); }
        button { font-size: inherit; }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/Card.svelte", ok, BASE_TOKENS)).toEqual([]);

    const undefinedToken = `<style>p { font-size: var(--font-size-xxs); }</style>`;
    expect(lintSource("apps/ui/src/lib/Card.svelte", undefinedToken, BASE_TOKENS).map((v) => v.rule)).toEqual([
      "font-scale",
    ]);
  });

  test("raw font-size values, calc(), clamp(), fallbacks, shorthand font, and arbitrary Tailwind sizes are rejected", () => {
    const bad = `
      <div class="text-[11px] text-[0.7rem]" style="font-size: 12px" style:font-size="{size}px"></div>
      <style>
        .a { font-size: 0.75rem; }
        .b { font-size: calc(var(--font-size-sm) * 0.9); }
        .c { font-size: clamp(0.75rem, 1cqw, 1rem); }
        .d { font-size: var(--font-size-xs, 10px); }
        .e { --font-size-card-header: calc(var(--font-size-xl) - 2px); }
        .f { font: 700 10px/1.2 var(--font-ui); }
      </style>
    `;
    const rules = lintSource("apps/ui/src/lib/Bad.svelte", bad, BASE_TOKENS).map((v) => v.rule);
    expect(rules.length).toBe(10);
    expect(rules.every((r) => r === "raw-font-size")).toBe(true);
  });

  test("bespoke display-size opt-out allows whole rem fractions >= 3rem and rejects anything smaller or computed", () => {
    const allowed = `
      <style>
        .hero {
          /* lint-design:allow-display-size */
          font-size: 10.5rem;
        }
        .hero-inline { font-size: 3rem; /* lint-design:allow-display-size */ }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/Hero.svelte", allowed, BASE_TOKENS)).toEqual([]);

    const rejected = `
      <style>
        .too-small {
          /* lint-design:allow-display-size */
          font-size: 0.625rem;
        }
        .below-display-floor {
          /* lint-design:allow-display-size */
          font-size: 2.5rem;
        }
        .non-fraction {
          /* lint-design:allow-display-size */
          font-size: 3.1rem;
        }
        .computed {
          /* lint-design:allow-display-size */
          font-size: calc(4rem + 1vw);
        }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/Hero.svelte", rejected, BASE_TOKENS).map((v) => v.rule)).toEqual([
      "raw-font-size",
      "raw-font-size",
      "raw-font-size",
      "raw-font-size",
    ]);
  });

  test("theme.css font-size tokens must be whole rem fractions >= 0.75rem or valid aliases", () => {
    const validTheme = `
      html[data-theme] {
        --font-size-xs: 0.75rem;
        --font-size-sm: 0.875rem;
        --font-size-card-header: var(--font-size-sm);
      }
    `;
    const ok = lintThemeFontScale("apps/ui/src/routes/theme.css", validTheme);
    expect(ok.violations).toEqual([]);
    expect([...ok.defined].sort()).toEqual(["--font-size-card-header", "--font-size-sm", "--font-size-xs"]);

    const invalidTheme = `
      html[data-theme] {
        --font-size-tiny: 0.625rem;
        --font-size-weird: 0.82rem;
        --font-size-calc: calc(1rem - 2px);
        --font-size-dangling: var(--font-size-missing);
      }
    `;
    const bad = lintThemeFontScale("apps/ui/src/routes/theme.css", invalidTheme);
    expect(bad.violations.map((v) => v.rule)).toEqual(["font-scale", "font-scale", "font-scale", "font-scale"]);
  });

  test("layout.css allows only html { font-size: 16px } as a raw base font-size", () => {
    const valid = `html { font-size: 16px; } body { font-size: var(--font-size-base); }`;
    expect(lintLayoutFontBase("apps/ui/src/routes/layout.css", valid, BASE_TOKENS)).toEqual([]);

    const invalid = `html { font-size: 14px; }`;
    expect(lintLayoutFontBase("apps/ui/src/routes/layout.css", invalid, BASE_TOKENS).map((v) => v.rule)).toEqual([
      "raw-font-size",
    ]);
  });
});
