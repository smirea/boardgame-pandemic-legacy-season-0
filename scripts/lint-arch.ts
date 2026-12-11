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
    "Every kind:\"subsystem\" /debug/<slug> page must directly mount production .svelte components that are reachable from live non-debug routes (+page.svelte / replay/+page.svelte) and must never mount dead debug-only doppelgänger components.",
} as const;

export type ArchRule = keyof typeof RULES;
export type ArchViolation = { file: string; line: number; rule: ArchRule; text: string };

const blank = (text: string) => text.replace(/[^\n]/g, " ");

function stripCommentsAndStrings(source: string): string {
  // Replace comments and string literals with spaces while preserving line numbers.
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, blank);
}

function stripCommentsOnly(source: string): string {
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
  }

  return violations.sort((a, b) => a.line - b.line);
}

const DEBUG_SHELL_COMPONENTS = new Set([
  "apps/ui/src/lib/debug/BenchHeader.svelte",
  "apps/ui/src/lib/debug/StubWorkbenchDebug.svelte",
  "apps/ui/src/lib/game/GameDebug.svelte",
]);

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
  entryPoints: readonly string[] = [
    "apps/ui/src/routes/+layout.svelte",
    "apps/ui/src/routes/+page.svelte",
    "apps/ui/src/routes/replay/+page.svelte",
  ],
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
            Boolean(x.resolved && x.resolved.endsWith(".svelte") && !DEBUG_SHELL_COMPONENTS.has(x.resolved)),
        );

      const liveMounts = svelteTargets.filter((x) => liveGraph.has(x.resolved));
      if (liveMounts.length === 0) {
        violations.push({
          file: pageFile,
          line: 1,
          rule: "debug-isolation-parity",
          text: `subsystem /debug/${slug} mounts no production .svelte component reachable from live routes`,
        });
      }
      for (const target of svelteTargets) {
        if (!liveGraph.has(target.resolved)) {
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
  violations.push(...lintDebugCatalogParity(catalogSource, routePages, liveGraph));

  return violations;
}

async function checkoutIndex(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "lint-arch-"));
  await $`git ls-files -z -- packages/game/src packages/shared/src apps/server/src apps/ui/src | git checkout-index -z --stdin --prefix=${dir}/`
    .cwd(ROOT)
    .quiet();
  return dir;
}

async function main() {
  const args = process.argv.slice(2);
  const staged = args.includes("--staged");
  const unknown = args.filter((arg) => arg !== "--staged");
  if (unknown.length > 0) throw new Error(`Unknown argument: ${unknown.join(" ")}. The only flag is --staged.`);

  const root = staged ? await checkoutIndex() : ROOT;
  let violations: ArchViolation[];
  try {
    violations = await lintArchTree(root);
  } finally {
    if (staged) await rm(root, { recursive: true, force: true });
  }

  if (violations.length === 0) {
    console.log("Architecture lint clean.");
    return;
  }

  violations.sort((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule) || a.line - b.line);
  let group = "";
  for (const v of violations) {
    const key = `${v.file}\0${v.rule}`;
    if (key !== group) {
      group = key;
      console.error(`\n${v.file}: ${v.rule}\n  ${RULES[v.rule]}`);
    }
    console.error(`  ${relative(process.cwd(), resolve(ROOT, v.file))}:${v.line}  ${v.text}`);
  }
  console.error(
    `\n${violations.length} architecture lint ${violations.length === 1 ? "violation" : "violations"}. Fix the code before committing.`,
  );
  process.exit(1);
}

if (import.meta.main) await main();
