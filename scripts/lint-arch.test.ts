import { describe, expect, test } from "bun:test";
import { computeLiveProductionGraph, lintArchSource, lintDebugCatalogParity, lintOrphanedUiComponents } from "./lint-arch";

describe("architecture boundary lints", () => {
  test("@repo/game rejects Math.random, wall-clock Date/performance calls, and framework/runtime imports", () => {
    const ok = `import { createStackEngine } from "@stefan.inc/boardgame-engine"; export const x = 1;`;
    expect(lintArchSource("packages/game/src/engine.ts", ok)).toEqual([]);

    const bad = `
      import { readFileSync } from "node:fs";
      import * as THREE from "three";
      export function f() {
        const a = Math.random();
        const b = Date.now();
        const c = window.innerWidth;
        return [a, b, c, readFileSync, THREE];
      }
    `;
    expect(lintArchSource("packages/game/src/actions.ts", bad).map((v) => v.rule)).toEqual([
      "game-framework-free",
      "game-framework-free",
      "game-determinism",
      "game-determinism",
      "game-framework-free",
    ]);
  });

  test("@repo/shared rejects app, env, Node, and browser framework dependencies", () => {
    const ok = `import { z } from "zod"; export const StatusSchema = z.object({ ok: z.boolean() });`;
    expect(lintArchSource("packages/shared/src/index.ts", ok)).toEqual([]);

    const bad = `
      import env from "../../apps/server/src/env.ts";
      import { readFileSync } from "node:fs";
      export const x = process.env.PORT ?? env;
    `;
    expect(lintArchSource("packages/shared/src/bad.ts", bad).map((v) => v.rule)).toEqual([
      "shared-pure",
      "shared-pure",
      "shared-pure",
    ]);
  });

  test("server code outside config.ts cannot import ./env.ts or read process.env directly", () => {
    expect(lintArchSource("apps/server/src/config.ts", `import env from "./env.ts"; export const p = env.API_PORT;`)).toEqual([]);
    expect(lintArchSource("apps/server/src/index.ts", `import env from "./env.ts"; const p = process.env.API_PORT;`).map((v) => v.rule)).toEqual([
      "server-config-only",
      "server-config-only",
    ]);
  });

  test("UI browser sources forbid $lib aliases, Node env.ts imports, and process.env reads", () => {
    expect(lintArchSource("apps/ui/src/lib/hud/Bar.svelte", `<script>import { x } from "#lib/design/tokens.ts";</script>`)).toEqual([]);

    const bad = `
      <script>
        import { x } from "$lib/design/tokens.ts";
        import env from "../../env.ts";
        const y = process.env.API_URL;
      </script>
    `;
    expect(lintArchSource("apps/ui/src/lib/hud/Bad.svelte", bad).map((v) => v.rule)).toEqual([
      "ui-subpath-imports",
      "ui-no-node-env",
      "ui-no-node-env",
    ]);
  });

  test("/debug catalog entries and built route pages stay in parity and subsystem pages mount live production components", () => {
    const catalog = `
      export const DEBUG_ENDPOINTS = [
        { slug: "cards", kind: "subsystem", status: "ready" },
        { slug: "crisis", kind: "subsystem", status: "ready" },
        { slug: "stubbed", kind: "workbench", status: "stub" },
        { slug: "missing-page", kind: "workbench", status: "in-progress" },
      ];
    `;
    const pages = new Map<string, string>([
      ["cards", `<script>import CityCard from "#lib/cards/CityCard.svelte";</script>`],
      [
        "crisis",
        `<script>import CityCard from "#lib/cards/CityCard.svelte"; import CrisisDebug from "#lib/crisis/CrisisDebug.svelte";</script>`,
      ],
      ["stubbed", `<script>const inlineOnly = true;</script>`],
      ["unlisted", `<script>import x from "#lib/design/tokens.ts";</script>`],
    ]);
    const uiFiles = new Map<string, string>([
      ["apps/ui/src/routes/+page.svelte", `<script>import Game from "#lib/game/Game.svelte";</script>`],
      ["apps/ui/src/lib/game/Game.svelte", `<script>import CityCard from "#lib/cards/CityCard.svelte";</script>`],
      ["apps/ui/src/lib/cards/CityCard.svelte", `<div />`],
      ["apps/ui/src/lib/crisis/CrisisDebug.svelte", `<div />`],
    ]);
    const liveGraph = computeLiveProductionGraph(uiFiles);

    const issues = lintDebugCatalogParity(catalog, pages, liveGraph);
    expect(issues.map((v) => `${v.rule}:${v.file}:${v.text}`)).toEqual([
      `debug-isolation-parity:apps/ui/src/routes/debug/crisis/+page.svelte:#lib/crisis/CrisisDebug.svelte is mounted by subsystem /debug/crisis but has 0 live production callers`,
      `debug-catalog-parity:apps/ui/src/lib/debug/catalog.ts:/debug/stubbed has a built page but catalog status is still "stub"`,
      `debug-catalog-parity:apps/ui/src/routes/debug/stubbed/+page.svelte:/debug/stubbed must mount a production module from #lib/ (no standalone debug doppelgängers)`,
      `debug-catalog-parity:apps/ui/src/routes/debug/unlisted/+page.svelte:/debug/unlisted has a built page but no entry in catalog.ts`,
      `debug-catalog-parity:apps/ui/src/lib/debug/catalog.ts:/debug/missing-page is marked "in-progress" in catalog.ts without a +page.svelte route`,
    ]);
  });

  test("components.ts does not mask dead UI components from live route reachability, while lib/debug helpers remain allowed", () => {
    const uiFiles = new Map<string, string>([
      ["apps/ui/src/routes/+page.svelte", `<script>import Live from "#lib/game/Live.svelte";</script>`],
      ["apps/ui/src/lib/game/Live.svelte", `<div />`],
      ["apps/ui/src/lib/game/Dead.svelte", `<div />`],
      ["apps/ui/src/lib/debug/Workbench.svelte", `<div />`],
      ["apps/ui/src/lib/components.ts", `export { default as Live } from "./game/Live.svelte";\nexport { default as Dead } from "./game/Dead.svelte";`],
    ]);
    const liveGraph = computeLiveProductionGraph(uiFiles);
    expect(liveGraph.has("apps/ui/src/lib/game/Live.svelte")).toBe(true);
    expect(liveGraph.has("apps/ui/src/lib/game/Dead.svelte")).toBe(false);

    const orphans = lintOrphanedUiComponents(uiFiles, liveGraph);
    expect(orphans.map((v) => `${v.rule}:${v.file}:${v.line}`)).toEqual([
      "no-orphaned-ui-component:apps/ui/src/lib/game/Dead.svelte:1",
      "no-orphaned-ui-component:apps/ui/src/lib/components.ts:2",
    ]);
  });

  test("anti-duplication guards reject raw RegionPatternDefs, raw popovers, raw vote buttons, and cloned engine helpers", () => {
    const bad = `
      <script lang="ts">
        import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
        import { anchoredTopLayer } from "@stefan.inc/boardgame-engine/browser";
        function restoreTrigger() {}
        const attach = anchoredTopLayer(() => null);
      </script>
      <svg><defs><RegionPatternDefs /></defs></svg>
      <div popover="manual"></div>
      <button type="button" data-vote>Vote</button>
    `;
    expect(lintArchSource("apps/ui/src/lib/game/Feature.svelte", bad).map((v) => v.rule)).toEqual([
      "no-raw-region-defs",
      "no-duplicate-engine-primitive",
      "no-raw-popover",
      "no-raw-region-defs",
      "no-raw-popover",
      "no-raw-vote-button",
    ]);

    // data-vote-return focus anchors and canonical owners remain clean
    expect(
      lintArchSource(
        "apps/ui/src/lib/game/Feature.svelte",
        `<button type="button" data-vote-return>Back</button>`,
      ),
    ).toEqual([]);
    expect(
      lintArchSource(
        "apps/ui/src/lib/design/RegionSwatch.svelte",
        `<script>import RegionPatternDefs from "./RegionPatternDefs.svelte";</script><RegionPatternDefs />`,
      ),
    ).toEqual([]);
  });
});
