import { describe, expect, test } from "bun:test";
import { lintArchSource, lintDebugCatalogParity } from "./lint-arch";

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

  test("/debug catalog entries and built route pages stay in parity and built pages mount #lib/ modules", () => {
    const catalog = `
      export const DEBUG_ENDPOINTS = [
        { slug: "cards", status: "ready" },
        { slug: "stubbed", status: "stub" },
        { slug: "missing-page", status: "in-progress" },
      ];
    `;
    const pages = new Map<string, string>([
      ["cards", `<script>import CityCard from "#lib/cards/CityCard.svelte";</script>`],
      ["stubbed", `<script>const inlineOnly = true;</script>`],
      ["unlisted", `<script>import x from "#lib/design/tokens.ts";</script>`],
    ]);

    const issues = lintDebugCatalogParity(catalog, pages);
    expect(issues.map((v) => `${v.file}:${v.text}`)).toEqual([
      `apps/ui/src/lib/debug/catalog.ts:/debug/stubbed has a built page but catalog status is still "stub"`,
      `apps/ui/src/routes/debug/stubbed/+page.svelte:/debug/stubbed must mount a production module from #lib/ (no standalone debug doppelgängers)`,
      `apps/ui/src/routes/debug/unlisted/+page.svelte:/debug/unlisted has a built page but no entry in catalog.ts`,
      `apps/ui/src/lib/debug/catalog.ts:/debug/missing-page is marked "in-progress" in catalog.ts without a +page.svelte route`,
    ]);
  });
});
