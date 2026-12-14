#!/usr/bin/env bun
import { $, Glob } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..");

const RULES = {
  "no-layout-transition":
    "Do not transition or keyframe-animate layout properties (width, height, top, left, right, bottom, margin, padding, flex-*, gap, font-size, or all). Animate GPU-composited transform/translate/scale/rotate/opacity instead, or opt in with /* lint-perf:allow-layout-transition */ for rare non-hot shifts.",
  "no-paint-animation":
    "Do not animate paint-bound properties (stroke-dashoffset, stroke-dasharray, box-shadow, background-position, filter, border-width, outline-offset) in @keyframes. Composite with transform/opacity/mask instead, or opt in with /* lint-perf:allow-paint-animation */ for one-shot non-looping accents.",
  "no-backdrop-filter":
    "Do not use backdrop-filter or -webkit-backdrop-filter over the tabletop/WebGL canvas. Use opaque or tinted surfaces so the browser skips per-frame full-viewport blur compositing.",
  "no-body-subtree-observer":
    "Do not attach a subtree MutationObserver to document.body. Observe the narrowest host or ancestor attributes directly, or opt in with /* lint-perf:allow-body-observer */ for error-only recovery.",
  "no-uncached-root-font-read":
    "Do not read getComputedStyle(document.documentElement).fontSize directly. Import the cached rootFontSizePx() helper from #lib/design/tokens.ts.",
  "no-sync-png-data-url":
    "Do not call toDataURL() / toDataURL(\"image/png\") synchronously on the main thread, and keep memoized toDataURL(\"image/webp\", ...) calls inside .ts painter modules rather than .svelte components.",
  "no-per-frame-three-alloc":
    "Do not allocate Three.js math/material/texture objects inside useTask() callbacks. Hoist reusable scratch instances to module or component scope.",
  "no-geometry-in-each":
    "Do not instantiate <T.*Geometry> inside {#each} blocks in scene components. Share one module-level geometry (<T is={geo} dispose={false} />) or GPU-instance with InstancedMesh.",
  "no-gcr-in-derived":
    "Do not call getBoundingClientRect() or getComputedStyle() inside $derived/$derived.by blocks. Measure via ResizeObserver or event handlers to avoid per-frame layout thrashing.",
} as const;

export type PerfRule = keyof typeof RULES;
export type PerfViolation = { file: string; line: number; rule: PerfRule; text: string };

const LAYOUT_PROPS = new Set([
  "all",
  "width",
  "height",
  "min-width",
  "max-width",
  "min-height",
  "max-height",
  "inline-size",
  "block-size",
  "min-inline-size",
  "max-inline-size",
  "min-block-size",
  "max-block-size",
  "top",
  "right",
  "bottom",
  "left",
  "inset",
  "inset-inline",
  "inset-block",
  "inset-inline-start",
  "inset-inline-end",
  "inset-block-start",
  "inset-block-end",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "margin-inline",
  "margin-inline-start",
  "margin-inline-end",
  "margin-block",
  "margin-block-start",
  "margin-block-end",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "padding-inline",
  "padding-inline-start",
  "padding-inline-end",
  "padding-block",
  "padding-block-start",
  "padding-block-end",
  "flex-grow",
  "flex-shrink",
  "flex-basis",
  "gap",
  "row-gap",
  "column-gap",
  "grid-gap",
  "font-size",
]);

const PAINT_KEYFRAME_PROPS = new Set([
  "stroke-dashoffset",
  "stroke-dasharray",
  "box-shadow",
  "background-position",
  "background-position-x",
  "background-position-y",
  "filter",
  "border-width",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
  "outline-offset",
]);

const ALLOW_LAYOUT_TRANSITION = /\/\*\s*lint-perf:allow-layout-transition\s*\*\//;
const ALLOW_PAINT_ANIMATION = /\/\*\s*lint-perf:allow-paint-animation\s*\*\//;
const ALLOW_BODY_OBSERVER = /\/\*\s*lint-perf:allow-body-observer\s*\*\//;

const SCRIPT_BLOCK = /<script\b[^>]*>[\s\S]*?<\/script>/g;
const STYLE_BLOCK = /<style\b[^>]*>[\s\S]*?<\/style>/g;
const DECLARATION = /([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g;
const DURATION_START = /^(?:\d|\.\d|var\(\s*--duration-|calc\()/i;

const PER_FRAME_THREE_ALLOC =
  /\bnew\s+(?:THREE\.)?(?:Vector[234]|Matrix[34]|Quaternion|Euler|Color|Box[23]|Ray|Raycaster|Plane|Mesh(?:Standard|Basic|Physical|Lambert|Phong)Material|CanvasTexture|DataTexture)\s*\(/g;

const THREE_GEOMETRY_TAG =
  /<T\.(?:Box|Cylinder|Sphere|Circle|Plane|Torus|Ring|Cone|Capsule|Icosahedron|Octahedron|Extrude|Shape|Tube|Lathe|Dodecahedron|Tetrahedron|Polyhedron|Buffer)Geometry\b/g;

const blank = (text: string) => text.replace(/[^\n]/g, " ");

function maskRanges(source: string, pattern: RegExp, keepMatch: boolean): string {
  if (!keepMatch) return source.replace(pattern, blank);
  let out = "";
  let last = 0;
  for (const m of source.matchAll(pattern)) {
    out += blank(source.slice(last, m.index)) + m[0];
    last = m.index + m[0].length;
  }
  return out + blank(source.slice(last));
}

function splitSvelte(source: string) {
  const script = maskRanges(source, SCRIPT_BLOCK, true).replace(/<\/?script\b[^>]*>/g, blank);
  const style = maskRanges(source, STYLE_BLOCK, true).replace(/<\/?style\b[^>]*>/g, blank);
  const markup = maskRanges(maskRanges(source, SCRIPT_BLOCK, false), STYLE_BLOCK, false).replace(
    /<!--[\s\S]*?-->/g,
    blank,
  );
  return { script, style, markup };
}

function stripCommentsAndStrings(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, blank);
}

function stripCommentsOnly(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, blank);
}

function hasInlineOrPrevComment(raw: string, index: number, commentPattern: RegExp): boolean {
  const lineStart = raw.lastIndexOf("\n", index) + 1;
  const lineEnd = raw.indexOf("\n", index);
  const currentLine = raw.slice(lineStart, lineEnd === -1 ? raw.length : lineEnd);
  if (commentPattern.test(currentLine)) return true;

  let cursor = lineStart - 1;
  while (cursor > 0) {
    const prevStart = raw.lastIndexOf("\n", cursor - 1) + 1;
    const prevLine = raw.slice(prevStart, cursor).trim();
    if (prevLine.length > 0) return commentPattern.test(prevLine);
    cursor = prevStart - 1;
  }
  return false;
}

function splitTopLevelCommas(value: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]!;
    if (ch === "(") {
      depth++;
      current += ch;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (ch === "," && depth === 0) {
      if (current.trim()) items.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) items.push(current.trim());
  return items;
}

function findBalancedEnd(text: string, openIndex: number, openChar: string, closeChar: string): number {
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return text.length - 1;
}

function scanCss(
  rawCss: string,
  report: (index: number, rule: PerfRule, text: string) => void,
  offset = 0,
) {
  const clean = rawCss.replace(/\/\*[\s\S]*?\*\//g, blank);

  for (const m of clean.matchAll(DECLARATION)) {
    const prop = m[1]!.toLowerCase();
    const rawVal = m[2]!.trim().replace(/\s*!important$/i, "");

    if ((prop === "backdrop-filter" || prop === "-webkit-backdrop-filter") && rawVal.toLowerCase() !== "none") {
      report(offset + m.index, "no-backdrop-filter", m[0].trim());
    }

    if (prop === "transition" || prop === "transition-property") {
      if (hasInlineOrPrevComment(rawCss, m.index, ALLOW_LAYOUT_TRANSITION)) continue;
      const items = splitTopLevelCommas(rawVal);
      for (const item of items) {
        if (/^none$/i.test(item)) continue;
        const firstToken = item.split(/\s+/)[0]?.toLowerCase() ?? "";
        if (LAYOUT_PROPS.has(firstToken) || (prop === "transition" && DURATION_START.test(firstToken))) {
          report(offset + m.index, "no-layout-transition", m[0].trim());
          break;
        }
      }
    }
  }

  for (const km of clean.matchAll(/@(?:-\w+-)?keyframes\s+[^{]+\{/gi)) {
    const braceIdx = km.index + km[0].length - 1;
    const endIdx = findBalancedEnd(clean, braceIdx, "{", "}");
    const bodyStart = braceIdx + 1;
    const body = clean.slice(bodyStart, endIdx);
    const allowLayoutAtHeader = hasInlineOrPrevComment(rawCss, km.index, ALLOW_LAYOUT_TRANSITION);
    const allowPaintAtHeader = hasInlineOrPrevComment(rawCss, km.index, ALLOW_PAINT_ANIMATION);

    for (const dm of body.matchAll(DECLARATION)) {
      const prop = dm[1]!.toLowerCase();
      const absIdx = bodyStart + dm.index;
      if (LAYOUT_PROPS.has(prop) && prop !== "all") {
        if (!allowLayoutAtHeader && !hasInlineOrPrevComment(rawCss, absIdx, ALLOW_LAYOUT_TRANSITION)) {
          report(offset + absIdx, "no-layout-transition", dm[0].trim());
        }
      }
      if (PAINT_KEYFRAME_PROPS.has(prop)) {
        if (!allowPaintAtHeader && !hasInlineOrPrevComment(rawCss, absIdx, ALLOW_PAINT_ANIMATION)) {
          report(offset + absIdx, "no-paint-animation", dm[0].trim());
        }
      }
    }
  }
}

function scanScript(
  file: string,
  rawScript: string,
  report: (index: number, rule: PerfRule, text: string) => void,
) {
  const code = stripCommentsAndStrings(rawScript);
  const noComments = stripCommentsOnly(rawScript);
  const isDebug = file.startsWith("apps/ui/src/lib/debug/") || file.startsWith("apps/ui/src/routes/debug/");

  for (const m of code.matchAll(/\.observe\s*\(\s*document\.body\b/g)) {
    const parenIdx = m.index + m[0].indexOf("(");
    const endIdx = findBalancedEnd(code, parenIdx, "(", ")");
    const callSlice = code.slice(m.index, endIdx + 1);
    if (/\bsubtree\s*:\s*true\b/.test(callSlice)) {
      if (!hasInlineOrPrevComment(rawScript, m.index, ALLOW_BODY_OBSERVER)) {
        report(m.index, "no-body-subtree-observer", rawScript.slice(m.index, endIdx + 1).replace(/\s+/g, " "));
      }
    }
  }

  if (file !== "apps/ui/src/lib/design/tokens.ts") {
    for (const m of code.matchAll(/\bgetComputedStyle\s*\(\s*document\.documentElement\s*\)\s*\.fontSize\b/g)) {
      report(m.index, "no-uncached-root-font-read", m[0]);
    }
  }

  if (file.startsWith("apps/ui/src/lib/") && !isDebug && file !== "apps/ui/src/lib/scene/three.ts") {
    for (const m of noComments.matchAll(/\.toDataURL\s*\(/g)) {
      const parenIdx = m.index + m[0].length - 1;
      const endIdx = findBalancedEnd(noComments, parenIdx, "(", ")");
      const callText = noComments.slice(m.index, endIdx + 1);
      const argSlice = noComments.slice(parenIdx + 1, endIdx).trim();
      if (file.endsWith(".svelte")) {
        report(m.index, "no-sync-png-data-url", callText.replace(/\s+/g, " "));
      } else if (argSlice === "" || /^["'`]image\/png["'`]/i.test(argSlice)) {
        report(m.index, "no-sync-png-data-url", callText.replace(/\s+/g, " "));
      }
    }
  }

  if (file.startsWith("apps/ui/src/lib/scene/")) {
    for (const m of code.matchAll(/\buseTask\s*\(/g)) {
      const parenIdx = m.index + m[0].length - 1;
      const endIdx = findBalancedEnd(code, parenIdx, "(", ")");
      const bodyStart = parenIdx + 1;
      const body = code.slice(bodyStart, endIdx);
      for (const alloc of body.matchAll(PER_FRAME_THREE_ALLOC)) {
        report(bodyStart + alloc.index, "no-per-frame-three-alloc", alloc[0].trim());
      }
    }
  }

  if (file.startsWith("apps/ui/src/lib/") && !isDebug) {
    for (const m of code.matchAll(/\$derived(?:\.by)?\s*\(/g)) {
      const parenIdx = m.index + m[0].length - 1;
      const endIdx = findBalancedEnd(code, parenIdx, "(", ")");
      const bodyStart = parenIdx + 1;
      const body = code.slice(bodyStart, endIdx);
      for (const read of body.matchAll(/\b(?:getBoundingClientRect|getComputedStyle)\s*\(/g)) {
        report(bodyStart + read.index, "no-gcr-in-derived", read[0].trim());
      }
    }
  }
}

function scanMarkup(
  file: string,
  markup: string,
  report: (index: number, rule: PerfRule, text: string) => void,
) {
  for (const m of markup.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)) {
    scanCss(`${m[1]};`, report, m.index);
  }
  for (const m of markup.matchAll(/\sstyle:(?:-webkit-)?backdrop-filter\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^}]*)\})/gi)) {
    const val = (m[1] ?? m[2] ?? m[3] ?? "").trim().toLowerCase();
    if (val !== "none" && val !== '"none"' && val !== "'none'") {
      report(m.index, "no-backdrop-filter", m[0].trim());
    }
  }

  if (file.startsWith("apps/ui/src/lib/scene/")) {
    let eachDepth = 0;
    const token = /\{#each\b|\{\/each\}|<T\.(?:Box|Cylinder|Sphere|Circle|Plane|Torus|Ring|Cone|Capsule|Icosahedron|Octahedron|Extrude|Shape|Tube|Lathe|Dodecahedron|Tetrahedron|Polyhedron|Buffer)Geometry\b/g;
    for (const m of markup.matchAll(token)) {
      if (m[0].startsWith("{#each")) {
        eachDepth++;
      } else if (m[0] === "{/each}") {
        eachDepth = Math.max(0, eachDepth - 1);
      } else if (eachDepth > 0 && THREE_GEOMETRY_TAG.test(m[0])) {
        THREE_GEOMETRY_TAG.lastIndex = 0;
        report(m.index, "no-geometry-in-each", m[0]);
      }
    }
  }
}

export function lintPerfSource(file: string, source: string): PerfViolation[] {
  const violations: PerfViolation[] = [];
  if (/\.(?:test|generated|gen|d)\.ts$/.test(file)) return violations;
  if (!file.startsWith("apps/ui/src/")) return violations;

  const report = (index: number, rule: PerfRule, text: string) => {
    const line = source.slice(0, index).split("\n").length;
    violations.push({ file, line, rule, text: text.length > 90 ? `${text.slice(0, 87)}...` : text });
  };

  if (file.endsWith(".css")) {
    scanCss(source, report);
  } else if (file.endsWith(".svelte")) {
    const { script, style, markup } = splitSvelte(source);
    scanCss(style, report);
    scanMarkup(file, markup, report);
    scanScript(file, script, report);
  } else if (file.endsWith(".ts")) {
    scanScript(file, source, report);
  }

  return violations.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
}

export async function lintPerfTree(root = ROOT): Promise<PerfViolation[]> {
  const violations: PerfViolation[] = [];
  const files = [...new Glob("apps/ui/src/**/*.{svelte,ts,css}").scanSync({ cwd: root })].sort();
  for (const file of files) {
    const text = await Bun.file(resolve(root, file)).text();
    violations.push(...lintPerfSource(file, text));
  }
  return violations;
}

async function checkoutIndex(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "lint-perf-"));
  await $`git ls-files -z -- apps/ui/src | git checkout-index -z --stdin --prefix=${dir}/`.cwd(ROOT).quiet();
  return dir;
}

async function main() {
  const args = process.argv.slice(2);
  const staged = args.includes("--staged");
  const unknown = args.filter((arg) => arg !== "--staged");
  if (unknown.length > 0) throw new Error(`Unknown argument: ${unknown.join(" ")}. The only flag is --staged.`);

  const root = staged ? await checkoutIndex() : ROOT;
  let violations: PerfViolation[];
  try {
    violations = await lintPerfTree(root);
  } finally {
    if (staged) await rm(root, { recursive: true, force: true });
  }

  if (violations.length === 0) {
    console.log("Performance lint clean.");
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
    `\n${violations.length} performance lint ${violations.length === 1 ? "violation" : "violations"}. Fix the code before committing.`,
  );
  process.exit(1);
}

if (import.meta.main) await main();
