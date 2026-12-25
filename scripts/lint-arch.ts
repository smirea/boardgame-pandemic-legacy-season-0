#!/usr/bin/env bun
import { $, Glob } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..");

const RULES = {
  "game-determinism":
    "@repo/game engine must remain deterministic: all randomness lives in world.campaign.rng; never call Math.random(), Date.now(), new Date(), or performance.now() in engine modules.",
  "game-framework-free":
    "@repo/game must stay framework- and runtime-free: never import Svelte, Three.js, Node/Bun APIs, app code, or access window/document.",
  "shared-pure":
    "@repo/shared must stay independent of apps, env readers, Node/Bun APIs, and browser frameworks.",
  "server-config-only":
    "In apps/server/src, only src/config.ts may import ./env.ts and only generated src/env.ts may read process.env directly.",
  "ui-no-node-env":
    "Browser code in apps/ui/src must never import apps/ui/env.ts (Node-only Vite reader) or read process.env.",
  "ui-subpath-imports":
    "Use #lib/* subpath imports in apps/ui/src instead of deprecated $lib/* aliases.",
  "debug-catalog-parity":
    "Every built /debug/<slug>/+page.svelte must match a non-stub entry in apps/ui/src/lib/debug/catalog.ts, every non-stub entry must have a page, and built pages must import production modules from #lib/.",
  "debug-isolation-parity":
    "Every kind:\"subsystem\" /debug/<slug> page must directly mount production .svelte components reachable from real non-debug routes and must never mount dead debug-only doppelgänger components outside apps/ui/src/lib/debug/.",
  "no-orphaned-ui-component":
    "Every production .svelte component in apps/ui/src/lib/ (outside lib/debug/) and every .svelte re-export in components.ts must be reachable from a real non-debug route.",
  "no-raw-region-defs":
    "Use <CityBadge> for city and region marks. Only badge and board painters may read badgeShapes directly.",
  "no-raw-popover":
    "Do not wire raw popover=\"manual\", showPopover(), anchoredTopLayer(), or centeredTopLayer() outside canonical top-layer primitives; use InspectSlip, MechanicSlip, or @stefan.inc/boardgame-engine/svelte AnchoredPopover.",
  "no-raw-vote-button":
    "Do not render raw <button data-vote> elements; use <TableVote> (#lib/game/TableVote.svelte) so voting UX and tokens stay unified.",
  "no-duplicate-engine-primitive":
    "Do not re-implement shared focus, top-layer, or sketch-storage helpers locally; import them from @stefan.inc/boardgame-engine/browser or @stefan.inc/boardgame-engine/svelte.",
} as const;

const CANONICAL_POPOVER_FILES = new Set([
  "apps/ui/src/lib/scene/Desk.svelte",
  "apps/ui/src/lib/cards/DeckTally.svelte",
  "apps/ui/src/lib/game/PlayerHand.svelte",
  "apps/ui/src/lib/passports/GearTag.svelte",
  "apps/ui/src/lib/tutorial/RuleTerm.svelte",
  "apps/ui/src/lib/resolution/Briefcase.svelte",
]);

const BADGE_OWNERS = new Set([
  "apps/ui/src/lib/symbols/CityBadge.svelte",
  "apps/ui/src/lib/pieces/SecurityToken.svelte",
  "apps/ui/src/lib/board/cityBadge.ts",
  "apps/ui/src/lib/board/mapTexture.ts",
  "apps/ui/src/lib/cards/cityCard.ts",
  "apps/ui/src/lib/scene/parts/cityPucks.ts",
]);

const CANONICAL_VOTE_BUTTON_FILES = new Set([
  "apps/ui/src/lib/game/TableVote.svelte",
  // Budget keeps two local review/cancel toggles alongside its <TableVote> submit button.
  "apps/ui/src/lib/resolution/Budget.svelte",
]);

const ENGINE_PRIMITIVE_DECL =
  /\bfunction\s+(?:createFocusTrap|restoreTrigger|rememberTrigger|rememberVote|modalFocus|parseStoredDrawings|cleanStoredDrawings|anchoredTopLayer|centeredTopLayer|claimTopLayer|releaseTopLayer|hasActiveTopLayer)\b/g;

export type ArchRule = keyof typeof RULES;
export type ArchViolation = { file: string; line: number; rule: ArchRule; text: string };

const blank = (text: string) => text.replace(/[^\n]/g, " ");

export function stripCommentsAndStrings(source: string): string {
  // Replace comments and string literals with spaces while preserving line numbers.
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, blank);
}

export function stripCommentsOnly(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, blank);
}

const IMPORT_SPECIFIER = /\b(?:import|export)\b[^'";]*?\bfrom\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;

function extractImports(source: string): { specifier: string; index: number; raw: string }[] {
  const clean = stripCommentsOnly(source);
  const out: { specifier: string; index: number; raw: string }[] = [];
  for (const m of clean.matchAll(IMPORT_SPECIFIER)) {
    const specifier = m[1] ?? m[2];
    if (specifier) out.push({ specifier, index: m.index, raw: m[0].trim() });
  }
  return out;
}

export function lintArchSource(file: string, source: string): ArchViolation[] {
  const violations: ArchViolation[] = [];
  const report = (index: number, rule: ArchRule, text: string) => {
    const line = source.slice(0, index).split("\n").length;
    violations.push({ file, line, rule, text: text.length > 90 ? `${text.slice(0, 87)}...` : text });
  };

  if (/\.(?:test|generated|gen|d)\.ts$/.test(file)) return violations;

  const code = stripCommentsAndStrings(source);
  const imports = extractImports(source);

  if (file.startsWith("packages/game/src/")) {
    for (const m of code.matchAll(/\bMath\.random\s*\(/g)) {
      report(m.index, "game-determinism", m[0]);
    }
    if (file !== "packages/game/src/record.ts") {
      for (const m of code.matchAll(/\b(?:Date\.now\s*\(|new\s+Date\s*\(|performance\.now\s*\()/g)) {
        report(m.index, "game-determinism", m[0]);
      }
    }
    for (const imp of imports) {
      if (/^(?:node:|bun$|bun:|svelte(?:\/|$)|@sveltejs\/|three(?:\/|$)|@threlte\/|#lib\/|@repo\/ui|@repo\/server)/.test(imp.specifier)) {
        report(imp.index, "game-framework-free", imp.raw);
      }
    }
    for (const m of code.matchAll(/\b(?:window|document)\.[a-zA-Z_$]/g)) {
      report(m.index, "game-framework-free", m[0]);
    }
  }

  if (file.startsWith("packages/shared/src/")) {
    for (const imp of imports) {
      if (
        /^(?:node:|bun$|bun:|svelte(?:\/|$)|@sveltejs\/|three(?:\/|$)|@threlte\/|#lib\/|@repo\/ui|@repo\/server)/.test(
          imp.specifier,
        ) ||
        /(?:^|\/)env(?:\.ts)?$/.test(imp.specifier)
      ) {
        report(imp.index, "shared-pure", imp.raw);
      }
    }
    for (const m of code.matchAll(/\b(?:window|document|process\.env)\b/g)) {
      report(m.index, "shared-pure", m[0]);
    }
  }

  if (file.startsWith("apps/server/src/")) {
    if (file !== "apps/server/src/config.ts" && file !== "apps/server/src/env.ts") {
      for (const imp of imports) {
        if (/(?:^|\/)env(?:\.ts)?$/.test(imp.specifier)) {
          report(imp.index, "server-config-only", imp.raw);
        }
      }
    }
    if (file !== "apps/server/src/env.ts") {
      for (const m of code.matchAll(/\bprocess\.env\b/g)) {
        report(m.index, "server-config-only", m[0]);
      }
    }
  }

  if (file.startsWith("apps/ui/src/")) {
    for (const imp of imports) {
      if (/^\$lib(?:\/|$)/.test(imp.specifier)) {
        report(imp.index, "ui-subpath-imports", imp.raw);
      }
      if (/^(?:\.\.\/)+env(?:\.ts)?$/.test(imp.specifier)) {
        report(imp.index, "ui-no-node-env", imp.raw);
      }
    }
    for (const m of code.matchAll(/\bprocess\.env\b/g)) {
      report(m.index, "ui-no-node-env", m[0]);
    }

    if (file.startsWith("apps/ui/src/lib/")) {
      const noComments = stripCommentsOnly(source);

      if (!BADGE_OWNERS.has(file)) {
        for (const m of noComments.matchAll(/\bbadgeShapes\b/g)) {
          report(m.index, "no-raw-region-defs", m[0]);
        }
      }

      if (!CANONICAL_POPOVER_FILES.has(file)) {
        for (const m of noComments.matchAll(/\bpopover\s*=\s*["']manual["']/g)) {
          report(m.index, "no-raw-popover", m[0]);
        }
        for (const m of code.matchAll(/\.showPopover\s*\(|\b(?:anchoredTopLayer|centeredTopLayer)\s*\(/g)) {
          report(m.index, "no-raw-popover", m[0]);
        }
      }

      if (!CANONICAL_VOTE_BUTTON_FILES.has(file)) {
        for (const m of noComments.matchAll(/<button\b[^>]*\bdata-vote(?![=-])/g)) {
          report(m.index, "no-raw-vote-button", m[0]);
        }
      }

      for (const m of code.matchAll(ENGINE_PRIMITIVE_DECL)) {
        report(m.index, "no-duplicate-engine-primitive", m[0]);
      }
    }
  }

  return violations.sort((a, b) => a.line - b.line);
}

function resolveUiImport(fromFile: string, specifier: string): string | null {
  if (specifier.startsWith("#lib/")) {
    return `apps/ui/src/lib/${specifier.slice(5)}`;
  }
  if (specifier.startsWith(".")) {
    const joined = join(dirname(fromFile), specifier).replace(/\\/g, "/");
    return joined;
  }
  return null;
}

export function computeLiveProductionGraph(
  files: ReadonlyMap<string, string>,
  entryPoints: readonly string[] = [...files.keys()].filter((file) =>
    /^apps\/ui\/src\/routes\/(?!debug\/)(?:[^/]+\/)*\+(?:page|layout)(?:\.svelte|\.ts)$/.test(file),
  ),
): Set<string> {
  const visited = new Set<string>();
  const queue: string[] = [];
  for (const entry of entryPoints) {
    if (files.has(entry)) {
      visited.add(entry);
      queue.push(entry);
    }
  }
  while (queue.length > 0) {
    const current = queue.shift()!;
    const source = files.get(current);
    if (!source) continue;
    for (const imp of extractImports(source)) {
      const target = resolveUiImport(current, imp.specifier);
      if (!target) continue;
      const candidates = [target, `${target}.ts`, `${target}.svelte`, `${target}/index.ts`];
      for (const cand of candidates) {
        if (files.has(cand) && !visited.has(cand)) {
          visited.add(cand);
          queue.push(cand);
          break;
        }
      }
    }
  }
  return visited;
}

export function lintDebugCatalogParity(
  catalogSource: string,
  routePages: ReadonlyMap<string, string>,
  liveGraph?: ReadonlySet<string>,
): ArchViolation[] {
  const violations: ArchViolation[] = [];
  const catalogFile = "apps/ui/src/lib/debug/catalog.ts";

  // Extract { slug, kind, status } entries from DEBUG_ENDPOINTS.
  const endpointsStart = catalogSource.indexOf("export const DEBUG_ENDPOINTS");
  const slice = endpointsStart === -1 ? catalogSource : catalogSource.slice(endpointsStart);
  const catalogEntries = new Map<string, { status: string; kind: string; line: number }>();

  for (const m of slice.matchAll(
    /slug\s*:\s*["']([a-z0-9-]+)["'][\s\S]*?kind\s*:\s*["'](subsystem|workbench)["'][\s\S]*?status\s*:\s*["'](stub|in-progress|ready)["']/g,
  )) {
    const slug = m[1]!;
    const kind = m[2]!;
    const status = m[3]!;
    const absIdx = (endpointsStart === -1 ? 0 : endpointsStart) + m.index;
    const line = catalogSource.slice(0, absIdx).split("\n").length;
    catalogEntries.set(slug, { status, kind, line });
  }

  for (const [slug, pageSource] of routePages) {
    const pageFile = `apps/ui/src/routes/debug/${slug}/+page.svelte`;
    const entry = catalogEntries.get(slug);
    if (!entry) {
      violations.push({
        file: pageFile,
        line: 1,
        rule: "debug-catalog-parity",
        text: `/debug/${slug} has a built page but no entry in catalog.ts`,
      });
    } else if (entry.status === "stub") {
      violations.push({
        file: catalogFile,
        line: entry.line,
        rule: "debug-catalog-parity",
        text: `/debug/${slug} has a built page but catalog status is still "stub"`,
      });
    }

    const imports = extractImports(pageSource);
    const hasProductionImport = imports.some((i) => i.specifier.startsWith("#lib/"));
    if (!hasProductionImport) {
      violations.push({
        file: pageFile,
        line: 1,
        rule: "debug-catalog-parity",
        text: `/debug/${slug} must mount a production module from #lib/ (no standalone debug doppelgängers)`,
      });
    }

    if (liveGraph && entry?.kind === "subsystem") {
      const svelteTargets = imports
        .map((i) => ({ imp: i, resolved: resolveUiImport(pageFile, i.specifier) }))
        .filter(
          (x): x is { imp: { specifier: string; index: number; raw: string }; resolved: string } =>
            Boolean(x.resolved && x.resolved.endsWith(".svelte")),
        );

      const liveMounts = svelteTargets.filter((x) => liveGraph.has(x.resolved));
      if (liveMounts.length === 0) {
        violations.push({
          file: pageFile,
          line: 1,
          rule: "debug-isolation-parity",
          text: `subsystem /debug/${slug} mounts no production .svelte component reachable from the public library or live routes`,
        });
      }
      for (const target of svelteTargets) {
        if (!liveGraph.has(target.resolved) && !target.resolved.startsWith("apps/ui/src/lib/debug/")) {
          const line = pageSource.slice(0, target.imp.index).split("\n").length;
          violations.push({
            file: pageFile,
            line,
            rule: "debug-isolation-parity",
            text: `${target.imp.specifier} is mounted by subsystem /debug/${slug} but has 0 live production callers`,
          });
        }
      }
    }
  }

  for (const [slug, entry] of catalogEntries) {
    if (entry.status !== "stub" && !routePages.has(slug)) {
      violations.push({
        file: catalogFile,
        line: entry.line,
        rule: "debug-catalog-parity",
        text: `/debug/${slug} is marked "${entry.status}" in catalog.ts without a +page.svelte route`,
      });
    }
  }

  return violations;
}

export function lintOrphanedUiComponents(
  uiSources: ReadonlyMap<string, string>,
  liveGraph: ReadonlySet<string>,
): ArchViolation[] {
  const violations: ArchViolation[] = [];
  for (const file of [...uiSources.keys()].sort()) {
    if (!file.startsWith("apps/ui/src/lib/") || file.startsWith("apps/ui/src/lib/debug/") || !file.endsWith(".svelte")) {
      continue;
    }
    if (!liveGraph.has(file)) {
      violations.push({
        file,
        line: 1,
        rule: "no-orphaned-ui-component",
        text: `${file} has 0 live production callers; wire it into live routes, move debug-only helpers under apps/ui/src/lib/debug/, or delete it`,
      });
    }
  }

  const componentsFile = "apps/ui/src/lib/components.ts";
  const componentsSource = uiSources.get(componentsFile);
  if (componentsSource) {
    for (const imp of extractImports(componentsSource)) {
      const target = resolveUiImport(componentsFile, imp.specifier);
      if (target && target.endsWith(".svelte") && !liveGraph.has(target)) {
        const line = componentsSource.slice(0, imp.index).split("\n").length;
        violations.push({
          file: componentsFile,
          line,
          rule: "no-orphaned-ui-component",
          text: `${imp.specifier} is exported in components.ts but has 0 live production callers`,
        });
      }
    }
  }

  return violations;
}

export async function lintArchTree(root = ROOT): Promise<ArchViolation[]> {
  const violations: ArchViolation[] = [];
  const patterns = [
    "packages/game/src/**/*.ts",
    "packages/shared/src/**/*.ts",
    "apps/server/src/**/*.ts",
    "apps/ui/src/**/*.{ts,svelte}",
  ];

  const uiSources = new Map<string, string>();
  for (const pattern of patterns) {
    const files = [...new Glob(pattern).scanSync({ cwd: root })].sort();
    for (const file of files) {
      const text = await Bun.file(resolve(root, file)).text();
      if (file.startsWith("apps/ui/src/")) uiSources.set(file, text);
      violations.push(...lintArchSource(file, text));
    }
  }

  const catalogPath = resolve(root, "apps/ui/src/lib/debug/catalog.ts");
  const catalogSource = await Bun.file(catalogPath).text();
  const routeFiles = [...new Glob("apps/ui/src/routes/debug/*/+page.svelte").scanSync({ cwd: root })].sort();
  const routePages = new Map<string, string>();
  for (const file of routeFiles) {
    const slug = file.split("/")[5]!;
    if (slug === "[id]") continue;
    routePages.set(slug, await Bun.file(resolve(root, file)).text());
  }
  const liveGraph = computeLiveProductionGraph(uiSources);
  violations.push(...lintOrphanedUiComponents(uiSources, liveGraph));
  violations.push(...lintDebugCatalogParity(catalogSource, routePages, liveGraph));

  return violations;
}

// The pre-commit hook lints what is staged, not the working tree: several agents can share one checkout, and
// another thread's unfinished edits must not fail this commit.
async function checkoutIndex(label: string, paths: string[]): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), `lint-${label.toLowerCase()}-`));
  await $`git ls-files -z -- ${paths} | git checkout-index -z --stdin --prefix=${dir}/`.cwd(ROOT).quiet();
  return dir;
}

/** The command-line entry point shared by the three lint scripts. */
export async function runLint<R extends string>(options: {
  label: string;
  paths: string[];
  lint: (root: string) => Promise<{ file: string; line: number; rule: R; text: string }[]>;
  rules: Record<R, string>;
  advice: string;
}): Promise<void> {
  const { label, paths, lint, rules, advice } = options;
  const args = process.argv.slice(2);
  const staged = args.includes("--staged");
  const unknown = args.filter((arg) => arg !== "--staged");
  if (unknown.length > 0) throw new Error(`Unknown argument: ${unknown.join(" ")}. The only flag is --staged.`);

  const root = staged ? await checkoutIndex(label, paths) : ROOT;
  let violations: Awaited<ReturnType<typeof lint>>;
  try {
    violations = await lint(root);
  } finally {
    if (staged) await rm(root, { recursive: true, force: true });
  }

  if (violations.length === 0) {
    console.log(`${label} lint clean.`);
    return;
  }

  violations.sort((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule) || a.line - b.line);
  let group = "";
  for (const v of violations) {
    const key = `${v.file}\0${v.rule}`;
    if (key !== group) {
      group = key;
      console.error(`\n${v.file}: ${v.rule}\n  ${rules[v.rule]}`);
    }
    console.error(`  ${relative(process.cwd(), resolve(ROOT, v.file))}:${v.line}  ${v.text}`);
  }
  console.error(
    `\n${violations.length} ${label.toLowerCase()} lint ${violations.length === 1 ? "violation" : "violations"}. ${advice}`,
  );
  process.exit(1);
}

if (import.meta.main) {
  await runLint({
    label: "Architecture",
    paths: ["packages/game/src", "packages/shared/src", "apps/server/src", "apps/ui/src"],
    lint: lintArchTree,
    rules: RULES,
    advice: "Fix the code before committing.",
  });
}
