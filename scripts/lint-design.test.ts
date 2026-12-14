import { describe, expect, test } from "bun:test";
import { lintLayoutFontBase, lintSource, lintThemeFontScale } from "./lint-design";

const BASE_SCALES = {
  fontSizes: new Set([
    "--font-size-sm",
    "--font-size-base",
    "--font-size-lg",
    "--font-size-xl",
    "--font-size-2xl",
    "--font-size-5xl",
    "--font-size-label",
    "--font-size-telemetry",
    "--font-size-control",
    "--font-size-button",
    "--font-size-body",
    "--font-size-card-title",
    "--font-size-sheet-title",
    "--font-size-overlay-title",
  ]),
  spaces: new Set(["--space-0", "--space-1", "--space-2", "--space-4", "--space-6"]),
};

describe("design lint font-size, spacing, and zero-px rules", () => {
  test("font-size must reference a semantic typography role token or local alias and rejects raw scale steps", () => {
    const ok = `
      <style>
        :root { --font-size-card-header: var(--font-size-sheet-title); }
        h2 { font-size: var(--font-size-card-header); }
        p { font-size: var(--font-size-body); }
        button { font-size: inherit; }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/Card.svelte", ok, BASE_SCALES)).toEqual([]);

    const undefinedToken = `<style>p { font-size: var(--font-size-xxs); }</style>`;
    expect(lintSource("apps/ui/src/lib/Card.svelte", undefinedToken, BASE_SCALES).map((v) => v.rule)).toEqual([
      "font-scale",
    ]);

    const rawScaleToken = `<div class="text-xs text-sm"></div><style>p { font-size: var(--font-size-sm); }</style>`;
    expect(lintSource("apps/ui/src/lib/Card.svelte", rawScaleToken, BASE_SCALES).map((v) => v.rule)).toEqual([
      "semantic-font-size",
      "semantic-font-size",
      "semantic-font-size",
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
    const rules = lintSource("apps/ui/src/lib/Bad.svelte", bad, BASE_SCALES).map((v) => v.rule);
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
    expect(lintSource("apps/ui/src/lib/Hero.svelte", allowed, BASE_SCALES)).toEqual([]);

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
    expect(lintSource("apps/ui/src/lib/Hero.svelte", rejected, BASE_SCALES).map((v) => v.rule)).toEqual([
      "raw-font-size",
      "raw-font-size",
      "raw-font-size",
      "raw-font-size",
    ]);
  });

  test("sizing, spacing, and inset properties forbid px everywhere while borders and shadows remain allowed", () => {
    const ok = `
      <style>
        .box {
          width: var(--card-width-md);
          padding: var(--space-2) var(--space-4);
          margin: 0 auto calc(-1 * var(--space-2));
          gap: var(--space-1);
          top: 0;
          border: 1.5px solid var(--ink-paper);
          border-radius: 4px;
          box-shadow: var(--shadow-slip);
        }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/Box.svelte", ok, BASE_SCALES)).toEqual([]);

    const badPx = `
      <div class="w-[120px] gap-[8px]" style:width="{shownAt}px" style:left={\`\${x}px\`}></div>
      <script>
        node.style.top = "12px";
      </script>
      <style>
        .a { width: 134px; height: 96px; top: -4px; padding: 2px 4px; gap: 3px; }
      </style>
    `;
    const rules = lintSource("apps/ui/src/lib/PxBad.svelte", badPx, BASE_SCALES).map((v) => v.rule);
    expect(rules.filter((r) => r === "no-px-size").length).toBe(10);
  });

  test("padding, margin, gap, and --space-* aliases require defined --space-* tokens", () => {
    const bad = `
      <style>
        .a { padding: 0.42rem 0.68rem; }
        .b { gap: 0.5rem; }
        .c { margin-top: -0.5rem; }
        .d { --space-card: 0.75rem; }
        .e { gap: var(--space-99); }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/SpaceBad.svelte", bad, BASE_SCALES).map((v) => v.rule)).toEqual([
      "raw-spacing",
      "raw-spacing",
      "raw-spacing",
      "raw-spacing",
      "space-scale",
    ]);
  });

  test("theme.css font-size, space, and component rem scales must be whole 1/8-rem fractions at or above 0.875rem", () => {
    const validTheme = `
      html[data-theme] {
        --font-size-sm: 0.875rem;
        --font-size-base: 1rem;
        --font-size-label: var(--font-size-sm);
        --space-0: 0rem;
        --space-1: 0.25rem;
        --space-card-pad: var(--space-1);
        --portrait-width-md: 4.5rem;
      }
    `;
    const ok = lintThemeFontScale("apps/ui/src/routes/theme.css", validTheme);
    expect(ok.violations).toEqual([]);
    expect([...ok.defined].sort()).toEqual(["--font-size-base", "--font-size-label", "--font-size-sm"]);
    expect([...ok.spaces].sort()).toEqual(["--space-0", "--space-1", "--space-card-pad"]);

    const invalidTheme = `
      html[data-theme] {
        --font-size-xs: 0.75rem;
        --font-size-weird: 0.82rem;
        --space-weird: 0.33rem;
        --space-dangling: var(--space-missing);
        --portrait-width-bad: 4.1rem;
      }
    `;
    const bad = lintThemeFontScale("apps/ui/src/routes/theme.css", invalidTheme);
    expect(bad.violations.map((v) => v.rule)).toEqual([
      "font-scale",
      "font-scale",
      "space-scale",
      "space-scale",
      "space-scale",
    ]);
  });

  test("layout.css accepts 16px or viewport-scaled clamp(16px, ..., max) root font-size and rejects smaller floors", () => {
    const fixed = `html { font-size: 16px; } body { font-size: var(--font-size-base); }`;
    expect(lintLayoutFontBase("apps/ui/src/routes/layout.css", fixed, BASE_SCALES)).toEqual([]);

    const scaled = `html { font-size: clamp(16px, min(100vw / 90, 100vh / 56.25), 32px); }`;
    expect(lintLayoutFontBase("apps/ui/src/routes/layout.css", scaled, BASE_SCALES)).toEqual([]);

    const tooSmall = `html { font-size: clamp(12px, min(100vw / 90, 100vh / 56.25), 24px); }`;
    expect(lintLayoutFontBase("apps/ui/src/routes/layout.css", tooSmall, BASE_SCALES).map((v) => v.rule)).toEqual([
      "raw-font-size",
    ]);
  });

  test("3D scene renders and procedural canvas asset painters are exempt from UI token rules while UI components are not", () => {
    const shaderOrPaint = `const tint = "#3a2417";`;
    expect(lintSource("apps/ui/src/lib/scene/parts/CoffeeCup.svelte", `<script>${shaderOrPaint}</script>`, BASE_SCALES)).toEqual([]);
    expect(lintSource("apps/ui/src/lib/cards/deckCards.ts", shaderOrPaint, BASE_SCALES)).toEqual([]);
    expect(lintSource("apps/ui/src/lib/hud/Banner.svelte", `<script>${shaderOrPaint}</script>`, BASE_SCALES).map((v) => v.rule)).toEqual([
      "raw-color",
    ]);
  });

  test("tooltips must mount in the Top Layer, avoid position: absolute, and declare pointer-events: none", () => {
    const ok = `
      <div role="tooltip" popover="manual" class="tip">Info</div>
      <style>.tip { position: fixed; pointer-events: none; }</style>
    `;
    expect(lintSource("apps/ui/src/lib/hud/Tip.svelte", ok, BASE_SCALES)).toEqual([]);

    const bad = `
      <div role="tooltip" class="tip">Info</div>
      <style>.tip { position: absolute; }</style>
    `;
    expect(lintSource("apps/ui/src/lib/hud/Tip.svelte", bad, BASE_SCALES).map((v) => v.rule)).toEqual([
      "trapped-tooltip",
      "trapped-tooltip",
      "trapped-tooltip",
    ]);
  });

  test("table text inputs require autocomplete=off or new-password while non-text and debug inputs are exempt", () => {
    const ok = `
      <input type="text" autocomplete="off" />
      <input type="password" autocomplete="new-password" />
      <input type="range" />
      <input type="file" hidden />
    `;
    expect(lintSource("apps/ui/src/lib/game/Form.svelte", ok, BASE_SCALES)).toEqual([]);

    const bad = `<input placeholder="Agent name" />`;
    expect(lintSource("apps/ui/src/lib/game/Form.svelte", bad, BASE_SCALES).map((v) => v.rule)).toEqual(["no-autofill"]);
    expect(lintSource("apps/ui/src/routes/debug/form/+page.svelte", bad, BASE_SCALES)).toEqual([]);
  });

  test("phone/tablet breakpoints, CSS gradient material fakes, and ungated infinite animations are rejected", () => {
    const okLaptop = `
      <div data-ambient-animation class="pulse"></div>
      <style>
        @media (max-width: 1340px) { .pulse { animation: glow 2s infinite; } }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/hud/Pulse.svelte", okLaptop, BASE_SCALES)).toEqual([]);

    const bad = `
      <div class="sm:flex md:grid box"></div>
      <style>
        @media (max-width: 768px) { .box { display: block; } }
        @media (orientation: portrait) { .box { display: none; } }
        .box {
          background: linear-gradient(var(--surface-manila), var(--surface-manila-deep));
          animation: spin 1s infinite;
        }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/hud/Bad.svelte", bad, BASE_SCALES).map((v) => v.rule)).toEqual([
      "no-phone-breakpoint",
      "no-phone-breakpoint",
      "no-phone-breakpoint",
      "no-phone-breakpoint",
      "no-css-gradient",
      "ambient-animation-gate",
    ]);
  });

  test("region color visuals require geometric pattern pairing and forbid hand-coded region token maps in script", () => {
    const ok = `
      <script>
        import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
        import { REGION_TOKENS } from "#lib/design/tokens.ts";
      </script>
      <svg><RegionPatternDefs prefix="x" /><rect fill={\`url(#x-\${REGION_TOKENS.europe.patternId})\`} /></svg>
    `;
    expect(lintSource("apps/ui/src/lib/stats/GoodRegion.svelte", ok, BASE_SCALES)).toEqual([]);

    const colorOnly = `
      <style>.band { background: var(--region-europe); }</style>
      <div class="band"></div>
    `;
    expect(lintSource("apps/ui/src/lib/stats/ColorOnly.svelte", colorOnly, BASE_SCALES).map((v) => v.rule)).toEqual([
      "color-only-region",
    ]);

    const handCodedMap = `
      <script>
        const REGION_COLOR = { europe: "var(--region-europe)" };
      </script>
      <div class="band">{REGION_COLOR.europe}</div>
    `;
    expect(lintSource("apps/ui/src/lib/stats/HandCoded.svelte", handCodedMap, BASE_SCALES).map((v) => v.rule)).toEqual([
      "no-duplicate-region-tokens",
      "color-only-region",
    ]);
  });

  test("major DOM tabletop components (>= 250 lines) require a feedback attach tag while 3D stages are exempt", () => {
    const padding = "\n".repeat(255);
    const untagged = `<section>${padding}</section>`;
    expect(lintSource("apps/ui/src/lib/stats/BigSheet.svelte", untagged, BASE_SCALES).map((v) => v.rule)).toEqual([
      "missing-feedback-tag",
    ]);

    const tagged = `<section {@attach feedback("BigSheet", () => ({}))}>${padding}</section>`;
    expect(lintSource("apps/ui/src/lib/stats/BigSheet.svelte", tagged, BASE_SCALES)).toEqual([]);

    expect(lintSource("apps/ui/src/lib/scene/DeskScene.svelte", untagged, BASE_SCALES)).toEqual([]);
  });

  test("in-world UI rejects commercial title branding, bureaucratic era kickers, and Hide HUD toggles", () => {
    const bad = `
      <script>
        let hudHidden = false;
        const badge = "PROLOGUE · 1962";
      </script>
      <span>CIA · FORM N4245</span>
      <h1>Pandemic Legacy: Season 0</h1>
      <button>Restore HUD</button>
    `;
    expect(lintSource("apps/ui/src/lib/game/BadLobby.svelte", bad, BASE_SCALES).map((v) => v.rule)).toEqual([
      "no-slop-copy",
      "no-slop-copy",
      "no-slop-copy",
      "no-slop-copy",
      "no-slop-copy",
      "no-slop-copy",
      "no-slop-copy",
    ]);

    expect(
      lintSource(
        "apps/ui/src/lib/scene/parts/GameBox3D.svelte",
        `<img alt="Pandemic Legacy Season 0 box lid" />`,
        BASE_SCALES,
      ),
    ).toEqual([]);
  });

  test("InspectSlip rejects wrapping readable cards, repeating trigger copy, and exceeding density cap", () => {
    const wrapsCard = `
      <InspectSlip {palette} headline={def.name}>
        <p>{def.text}</p>
        {#snippet trigger()}<DeckCard title={def.name} body={def.text} />{/snippet}
      </InspectSlip>
    `;
    expect(lintSource("apps/ui/src/lib/campaign/CardWrap.svelte", wrapsCard, BASE_SCALES).map((v) => v.rule)).toEqual([
      "redundant-tooltip",
    ]);

    const repeatsTrigger = `
      <InspectSlip {palette} headline={def.name}>
        <p>{def.name}</p>
        {#snippet trigger()}<span>{def.name}</span>{/snippet}
      </InspectSlip>
    `;
    expect(
      lintSource("apps/ui/src/lib/hud/EchoTip.svelte", repeatsTrigger, BASE_SCALES).map((v) => v.rule),
    ).toEqual(["redundant-tooltip"]);

    const okHiddenDepth = `
      <InspectSlip {palette} headline={def.name}>
        <p>{def.text}</p>
        {#snippet trigger()}<span>{def.name}</span>{/snippet}
      </InspectSlip>
    `;
    expect(lintSource("apps/ui/src/lib/hud/GoodTip.svelte", okHiddenDepth, BASE_SCALES)).toEqual([]);
  });

  test("scrollbox blocks unplanned inner scrollbars in HUD while allowing explicit archive opt-in", () => {
    const blocked = `<style>.rail { overflow-y: auto; }</style>`;
    expect(lintSource("apps/ui/src/lib/game/Orders.svelte", blocked, BASE_SCALES).map((v) => v.rule)).toEqual([
      "scrollbox",
    ]);

    const optedIn = `
      <style>
        .archive {
          /* lint-design:allow-scroll */
          overflow-y: auto;
        }
      </style>
    `;
    expect(lintSource("apps/ui/src/lib/files/Folio.svelte", optedIn, BASE_SCALES)).toEqual([]);
  });
});
