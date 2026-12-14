import { describe, expect, test } from "bun:test";
import { lintPerfSource } from "./lint-perf";

describe("performance lint guardrails", () => {
  test("no-layout-transition rejects layout transitions, transition: all, implicit-all durations, and layout keyframes, while allowing transform/opacity and explicit opt-out", () => {
    const bad = `
      <style>
        .a { transition: width 150ms ease; }
        .b { transition-property: opacity, flex-grow; }
        .c { transition: all 200ms; }
        .d { transition: 180ms ease-out; }
        @keyframes slide { from { top: 0; } to { top: 2rem; } }
      </style>
    `;
    expect(lintPerfSource("apps/ui/src/lib/game/Bad.svelte", bad).map((v) => v.rule)).toEqual([
      "no-layout-transition",
      "no-layout-transition",
      "no-layout-transition",
      "no-layout-transition",
      "no-layout-transition",
      "no-layout-transition",
    ]);

    const ok = `
      <style>
        .a { transition: transform 150ms ease, opacity 150ms, border-left-color 120ms; }
        .b { transition: none; }
        /* lint-perf:allow-layout-transition */
        .c { transition: top 200ms, left 200ms; }
        @keyframes lift { from { transform: translateY(1rem); opacity: 0; } }
      </style>
    `;
    expect(lintPerfSource("apps/ui/src/lib/game/Ok.svelte", ok)).toEqual([]);
  });

  test("no-paint-animation rejects paint-bound keyframes unless opted in", () => {
    const bad = `
      <style>
        @keyframes glow {
          from { stroke-dashoffset: 100; box-shadow: 0 0 0 transparent; }
          to { stroke-dashoffset: 0; filter: blur(4px); }
        }
      </style>
    `;
    expect(lintPerfSource("apps/ui/src/lib/symbols/Bad.svelte", bad).map((v) => v.rule)).toEqual([
      "no-paint-animation",
      "no-paint-animation",
      "no-paint-animation",
      "no-paint-animation",
    ]);

    const ok = `
      <style>
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        /* lint-perf:allow-paint-animation */
        @keyframes trace { from { stroke-dasharray: 0 100; } to { stroke-dasharray: 100 100; } }
      </style>
    `;
    expect(lintPerfSource("apps/ui/src/lib/symbols/Ok.svelte", ok)).toEqual([]);
  });

  test("no-backdrop-filter rejects CSS and inline backdrop-filter over WebGL", () => {
    const bad = `
      <div style="backdrop-filter: blur(8px)"></div>
      <div style:backdrop-filter={"blur(4px)"}></div>
      <style>
        .glass { -webkit-backdrop-filter: blur(6px); }
      </style>
    `;
    expect(lintPerfSource("apps/ui/src/lib/game/Glass.svelte", bad).map((v) => v.rule)).toEqual([
      "no-backdrop-filter",
      "no-backdrop-filter",
      "no-backdrop-filter",
    ]);

    const ok = `<div style:backdrop-filter="none"></div><style>.solid { backdrop-filter: none; }</style>`;
    expect(lintPerfSource("apps/ui/src/lib/game/Solid.svelte", ok)).toEqual([]);
  });

  test("no-body-subtree-observer rejects document.body subtree MutationObservers unless opted in", () => {
    const bad = `
      <script lang="ts">
        const ob = new MutationObserver(() => {});
        ob.observe(document.body, { childList: true, subtree: true });
      </script>
    `;
    expect(lintPerfSource("apps/ui/src/lib/game/Watch.svelte", bad).map((v) => v.rule)).toEqual([
      "no-body-subtree-observer",
    ]);

    const ok = `
      <script lang="ts">
        const ob = new MutationObserver(() => {});
        ob.observe(host, { childList: true });
        /* lint-perf:allow-body-observer */
        ob.observe(document.body, { subtree: true, childList: true });
      </script>
    `;
    expect(lintPerfSource("apps/ui/src/lib/game/WatchOk.svelte", ok)).toEqual([]);
  });

  test("no-uncached-root-font-read rejects direct documentElement.fontSize reads outside tokens.ts", () => {
    const sample = `export const px = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize);`;
    expect(lintPerfSource("apps/ui/src/lib/game/Util.ts", sample).map((v) => v.rule)).toEqual([
      "no-uncached-root-font-read",
    ]);
    expect(lintPerfSource("apps/ui/src/lib/design/tokens.ts", sample)).toEqual([]);
    expect(
      lintPerfSource(
        "apps/ui/src/lib/game/Util.ts",
        `const token = getComputedStyle(document.documentElement).getPropertyValue("--surface-paper");`,
      ),
    ).toEqual([]);
  });

  test("no-sync-png-data-url rejects PNG/bare toDataURL and any toDataURL in Svelte components", () => {
    const badTs = `
      export function a(c: HTMLCanvasElement) { return c.toDataURL(); }
      export function b(c: HTMLCanvasElement) { return c.toDataURL("image/png"); }
    `;
    expect(lintPerfSource("apps/ui/src/lib/surfaces/bad.ts", badTs).map((v) => v.rule)).toEqual([
      "no-sync-png-data-url",
      "no-sync-png-data-url",
    ]);

    const okTs = `export function ok(c: HTMLCanvasElement) { return c.toDataURL("image/webp", 0.92); }`;
    expect(lintPerfSource("apps/ui/src/lib/surfaces/ok.ts", okTs)).toEqual([]);

    const badSvelte = `<script lang="ts">const url = canvas.toDataURL("image/webp", 0.92);</script>`;
    expect(lintPerfSource("apps/ui/src/lib/passports/Card.svelte", badSvelte).map((v) => v.rule)).toEqual([
      "no-sync-png-data-url",
    ]);
    expect(lintPerfSource("apps/ui/src/lib/scene/three.ts", badTs)).toEqual([]);
  });

  test("no-per-frame-three-alloc rejects Three.js math/material allocations inside useTask", () => {
    const bad = `
      <script lang="ts">
        import { useTask } from "@threlte/core";
        import { Color, Vector3 } from "three";
        useTask(() => {
          const v = new Vector3(1, 2, 3);
          const c = new Color("#fff");
          return [v, c];
        });
      </script>
    `;
    expect(lintPerfSource("apps/ui/src/lib/scene/BadTask.svelte", bad).map((v) => v.rule)).toEqual([
      "no-per-frame-three-alloc",
      "no-per-frame-three-alloc",
    ]);

    const ok = `
      <script lang="ts">
        import { useTask } from "@threlte/core";
        import { Vector3 } from "three";
        const scratch = new Vector3();
        useTask(() => {
          scratch.set(1, 2, 3);
        });
      </script>
    `;
    expect(lintPerfSource("apps/ui/src/lib/scene/OkTask.svelte", ok)).toEqual([]);
  });

  test("no-geometry-in-each rejects Three.js geometry primitives inside {#each} blocks in scene components", () => {
    const bad = `
      {#each items as item (item.id)}
        <T.Mesh position={item.pos}>
          <T.CylinderGeometry args={[1, 1, 1, 16]} />
        </T.Mesh>
      {/each}
    `;
    expect(lintPerfSource("apps/ui/src/lib/scene/parts/Pieces.svelte", bad).map((v) => v.rule)).toEqual([
      "no-geometry-in-each",
    ]);

    const ok = `
      {#each items as item (item.id)}
        <T.Mesh position={item.pos}>
          <T is={SHARED_GEO} dispose={false} />
        </T.Mesh>
      {/each}
    `;
    expect(lintPerfSource("apps/ui/src/lib/scene/parts/Pieces.svelte", ok)).toEqual([]);
  });

  test("no-gcr-in-derived rejects getBoundingClientRect and getComputedStyle inside $derived blocks", () => {
    const bad = `
      <script lang="ts">
        const rect = $derived(el?.getBoundingClientRect());
        const font = $derived.by(() => el ? getComputedStyle(el).fontSize : "16px");
      </script>
    `;
    expect(lintPerfSource("apps/ui/src/lib/scene/Aim.svelte", bad).map((v) => v.rule)).toEqual([
      "no-gcr-in-derived",
      "no-gcr-in-derived",
    ]);

    const ok = `
      <script lang="ts">
        let rect = $state<DOMRect>();
        $effect(() => { if (el) rect = el.getBoundingClientRect(); });
        const width = $derived(rect?.width ?? 0);
      </script>
    `;
    expect(lintPerfSource("apps/ui/src/lib/scene/Aim.svelte", ok)).toEqual([]);
  });
});
