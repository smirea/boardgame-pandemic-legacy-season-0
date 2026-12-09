#!/usr/bin/env bun
import { $, Glob } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
const UI_SRC = "apps/ui/src";

// theme.css is where raw values are allowed to live, and layout.css binds them to Tailwind and the font files.
const TOKEN_SOURCES = new Set([`${UI_SRC}/routes/theme.css`, `${UI_SRC}/routes/layout.css`, `${UI_SRC}/lib/design/tokens.ts`]);

// The /debug workbench and the audio director panel are developer tools, not table surfaces, so plain form
// controls and a scrolling page are fine there. The token rules still apply to them.
const DEV_TOOLING = /\/routes\/debug\/|Debug\.svelte$/;
const TABLE_ONLY_RULES = new Set<string>(["native-select", "scrollbox", "truncation"]);

const RULES = {
  "native-select": "DESIGN.md §7: no <select> or <datalist>. Act on the tabletop object, or lay the choices out as a spread.",
  "native-title":
    "DESIGN.md §7: no native title tooltip (a title attribute, or a <title> inside an svg). Use the styled hover surface.",
  scrollbox: "DESIGN.md §6: no inner scrollbox. Size the spread to fit instead of overflow auto/scroll.",
  truncation: "DESIGN.md §6: no ellipsis or line clamp. Size the content to fit.",
  "raw-color": "DESIGN.md §5: no color literal. Use a token from theme.css; color-mix() over tokens is fine.",
  "raw-font": "DESIGN.md §5: no font family literal. Use --font-ui, --font-display or --font-typewriter.",
  "raw-z-index":
    "DESIGN.md §5: no z-index above 1 outside a --z-* token. 0 and ±1 are allowed for order inside one component.",
  "raw-easing": "DESIGN.md §8: no cubic-bezier() literal. Use --ease-mechanical or add a token to theme.css.",
  "trapped-tooltip":
    "DESIGN.md §2 & §7: tooltips (role=\"tooltip\" / --z-tooltip) must use position: fixed + Top Layer (#lib/surfaces/portal.ts), never position: absolute inside transformed paper sheets.",
} as const;

type Rule = keyof typeof RULES;
export type Violation = { file: string; line: number; rule: Rule; text: string };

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

const SCRIPT_BLOCK = /<script\b[^>]*>[\s\S]*?<\/script>/g;
const STYLE_BLOCK = /<style\b[^>]*>[\s\S]*?<\/style>/g;

function splitSvelte(source: string) {
  const script = maskRanges(source, SCRIPT_BLOCK, true);
  const style = maskRanges(source, STYLE_BLOCK, true).replace(/<\/?style\b[^>]*>/g, blank);
  const markup = maskRanges(maskRanges(source, SCRIPT_BLOCK, false), STYLE_BLOCK, false)
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/<svelte:head>[\s\S]*?<\/svelte:head>/g, blank);
  return { script, style, markup };
}

type Tag = { name: string; index: number; raw: string; attrs: string };

// A regex cannot find where a tag ends: `>` and quotes also appear inside {expressions}.
function* openingTags(markup: string): Generator<Tag> {
  const open = /<([a-zA-Z][\w:.-]*)/g;
  for (let m = open.exec(markup); m; m = open.exec(markup)) {
    let depth = 0;
    let quote = "";
    let attrs = "";
    let i = open.lastIndex;
    for (; i < markup.length; i++) {
      const ch = markup[i]!;
      if (depth === 0 && (ch === '"' || ch === "'")) quote = quote === ch ? "" : quote || ch;
      else if (ch === "{") depth++;
      else if (ch === "}") depth = Math.max(0, depth - 1);
      else if (ch === ">" && depth === 0 && !quote) break;
      attrs += depth > 0 && ch !== "{" && ch !== "\n" ? " " : ch;
    }
    yield { name: m[1]!, index: m.index, raw: markup.slice(m.index, i), attrs };
    open.lastIndex = i;
  }
}

const COLOR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g;
const HEX_COLOR = /(?<!url\(|href=["'`]|&)#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
const CSS_WIDE = /^(?:auto|inherit|initial|unset|revert|revert-layer|none)$/;

function declarationRules(prop: string, value: string): Rule[] {
  const found = new Set<Rule>();
  const v = value.trim().replace(/\s*!important$/, "");

  if (/^overflow(?:-[xy]|-inline|-block)?$/.test(prop) && /\b(?:auto|scroll|overlay)\b/.test(v)) found.add("scrollbox");
  if (prop === "text-overflow" && v.includes("ellipsis")) found.add("truncation");
  if ((prop === "-webkit-line-clamp" || prop === "line-clamp") && !CSS_WIDE.test(v)) found.add("truncation");
  if (prop === "z-index" && !CSS_WIDE.test(v) && !v.includes("var(--z-") && !/^-?[01]$/.test(v)) found.add("raw-z-index");
  if (prop === "font-family" && !CSS_WIDE.test(v) && !v.includes("var(--font-")) found.add("raw-font");
  if (prop === "font" && /["']/.test(v)) found.add("raw-font");
  if (v.includes("cubic-bezier(")) found.add("raw-easing");
  if (v.replace(/url\([^)]*\)/g, "").match(HEX_COLOR)) found.add("raw-color");
  for (const m of v.matchAll(COLOR_FUNCTION)) if (!m[1]!.includes("var(")) found.add("raw-color");

  return [...found];
}

const DECLARATION = /([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g;

function scanCss(css: string, report: (index: number, rule: Rule, text: string) => void, offset = 0) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, blank);
  for (const m of clean.matchAll(DECLARATION)) {
    for (const rule of declarationRules(m[1]!, m[2]!)) report(offset + m.index, rule, m[0].trim());
  }
}

const TAILWIND: [RegExp, Rule][] = [
  [/(?<![\w-])overflow-(?:[xy]-)?(?:auto|scroll)(?![\w-])/, "scrollbox"],
  [/(?<![\w-])(?:truncate|text-ellipsis|line-clamp-(?!none)[\w[\]]+)(?![\w-])/, "truncation"],
  [/(?<![\w-])z-(?:[2-9]|\d{2,}|\[(?!var\(--z-)[^\]]+\])(?![\w-])/, "raw-z-index"],
];

function scanMarkup(markup: string, report: (index: number, rule: Rule, text: string) => void) {
  for (const tag of openingTags(markup)) {
    const isElement = /^[a-z]/.test(tag.name) && !tag.name.includes(".") && !tag.name.startsWith("svelte:");
    const head = tag.raw.split("\n")[0]!.trim();

    if (tag.name === "select" || tag.name === "datalist") report(tag.index, "native-select", head);
    if (tag.name === "title") report(tag.index, "native-title", head);
    if (isElement && (/\stitle\s*=/.test(tag.attrs) || /\s\{title\}/.test(tag.raw))) report(tag.index, "native-title", head);

    for (const [pattern, rule] of TAILWIND) {
      const hit = tag.raw.match(pattern);
      if (hit) report(tag.index + hit.index!, rule, hit[0]);
    }
    for (const m of tag.raw.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)) scanCss(`${m[1]};`, report, tag.index + m.index);
    for (const m of tag.raw.matchAll(/\sstyle:([\w-]+)\s*=\s*(?:"([^"]*)"|\{([^}]*)\})/g)) {
      for (const rule of declarationRules(m[1]!, m[2] ?? m[3] ?? "")) report(tag.index + m.index, rule, m[0].trim());
    }
    for (const m of tag.raw.replace(/\sstyle\s*=\s*"[^"]*"/g, blank).matchAll(HEX_COLOR)) {
      report(tag.index + m.index, "raw-color", m[0]);
    }
  }
}

function scanScript(script: string, report: (index: number, rule: Rule, text: string) => void) {
  for (const m of script.matchAll(/(["'`])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\1/gi)) {
    report(m.index, "raw-color", m[0]);
  }
}

export function lintSource(file: string, source: string): Violation[] {
  const violations: Violation[] = [];
  const devTooling = DEV_TOOLING.test(file);
  const report = (index: number, rule: Rule, text: string) => {
    if (devTooling && TABLE_ONLY_RULES.has(rule)) return;
    const line = source.slice(0, index).split("\n").length;
    violations.push({ file, line, rule, text: text.length > 90 ? `${text.slice(0, 87)}...` : text });
  };

  if (file.endsWith(".svelte")) {
    const { script, style, markup } = splitSvelte(source);
    scanScript(script, report);
    scanCss(style, report);
    scanMarkup(markup, report);
    if (/\brole\s*=\s*["']tooltip["']/.test(markup) && /position\s*:\s*absolute/.test(style)) {
      const m = /position\s*:\s*absolute/.exec(style);
      if (m) report(m.index, "trapped-tooltip", m[0]);
    }
  } else if (file.endsWith(".css")) {
    scanCss(source, report);
  } else {
    scanScript(source, report);
  }
  return violations.sort((a, b) => a.line - b.line);
}

export async function lintTree(root = ROOT): Promise<Violation[]> {
  const violations: Violation[] = [];
  const files = [...new Glob(`${UI_SRC}/**/*.{svelte,css,ts}`).scanSync({ cwd: root })].sort();
  for (const file of files) {
    if (TOKEN_SOURCES.has(file) || /\.(?:test|generated|gen|d)\.ts$/.test(file)) continue;
    violations.push(...lintSource(file, await Bun.file(resolve(root, file)).text()));
  }
  return violations;
}

// The pre-commit hook lints what is staged, not the working tree: several agents can share one checkout, and
// another thread's unfinished edits must not fail this commit.
async function checkoutIndex(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "lint-design-"));
  await $`git ls-files -z -- ${UI_SRC} | git checkout-index -z --stdin --prefix=${dir}/`.cwd(ROOT).quiet();
  return dir;
}

async function main() {
  const args = process.argv.slice(2);
  const staged = args.includes("--staged");
  const unknown = args.filter((arg) => arg !== "--staged");
  if (unknown.length > 0) throw new Error(`Unknown argument: ${unknown.join(" ")}. The only flag is --staged.`);

  const root = staged ? await checkoutIndex() : ROOT;
  let violations: Violation[];
  try {
    violations = await lintTree(root);
  } finally {
    if (staged) await rm(root, { recursive: true, force: true });
  }

  if (violations.length === 0) {
    console.log("Design lint clean.");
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
  console.error(`\n${violations.length} design lint ${violations.length === 1 ? "violation" : "violations"}. Fix the code: no violation is allowed to stay.`);
  process.exit(1);
}

if (import.meta.main) await main();
