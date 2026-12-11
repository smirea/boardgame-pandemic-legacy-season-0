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
  "raw-font-size":
    "DESIGN.md §5: font-size and --font-size-* aliases must use a --font-size-* token directly (no raw values, calc(), clamp(), or shorthand sizes). Splash-screen display sizes >= 3rem (whole rem fractions) may opt out with /* lint-design:allow-display-size */.",
  "font-scale":
    "DESIGN.md §5: theme.css --font-size-* tokens must be whole rem fractions >= 0.75rem (base 16px) or direct var(--font-size-*) aliases, and every referenced --font-size-* variable must be defined.",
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
const FONT_SIZE_PROP = /^--font-size-[a-z0-9-]+$/;
const FONT_SIZE_VAR = /^var\(\s*(--font-size-[a-z0-9-]+)\s*\)$/;
const REM_LITERAL = /^(?:0?\.\d+|\d+(?:\.\d+)?)rem$/;
const DISPLAY_ALLOW_COMMENT = /\/\*\s*lint-design:allow-display-size\s*\*\//;
const MIN_FONT_REM = 0.75;
const MIN_BESPOKE_DISPLAY_REM = 3;

function parseWholeRemFraction(value: string): number | null {
  if (!REM_LITERAL.test(value)) return null;
  const n = Number(value.slice(0, -3));
  if (!Number.isFinite(n)) return null;
  // Whole 1/8-rem fractions map to exact 2px steps at the 16px base.
  if (Math.abs(n * 8 - Math.round(n * 8)) > 1e-9) return null;
  return n;
}

function hasDisplaySizeOptOut(rawCss: string, index: number): boolean {
  const lineStart = rawCss.lastIndexOf("\n", index) + 1;
  const lineEnd = rawCss.indexOf("\n", index);
  const currentLine = rawCss.slice(lineStart, lineEnd === -1 ? rawCss.length : lineEnd);
  if (DISPLAY_ALLOW_COMMENT.test(currentLine)) return true;

  let cursor = lineStart - 1;
  while (cursor > 0) {
    const prevStart = rawCss.lastIndexOf("\n", cursor - 1) + 1;
    const prevLine = rawCss.slice(prevStart, cursor).trim();
    if (prevLine.length > 0) return DISPLAY_ALLOW_COMMENT.test(prevLine);
    cursor = prevStart - 1;
  }
  return false;
}

function declarationRules(prop: string, value: string, allowDisplaySize = false): Rule[] {
  const found = new Set<Rule>();
  const v = value.trim().replace(/\s*!important$/, "");

  if (/^overflow(?:-[xy]|-inline|-block)?$/.test(prop) && /\b(?:auto|scroll|overlay)\b/.test(v)) found.add("scrollbox");
  if (prop === "text-overflow" && v.includes("ellipsis")) found.add("truncation");
  if ((prop === "-webkit-line-clamp" || prop === "line-clamp") && !CSS_WIDE.test(v)) found.add("truncation");
  if (prop === "z-index" && !CSS_WIDE.test(v) && !v.includes("var(--z-") && !/^-?[01]$/.test(v)) found.add("raw-z-index");
  if (prop === "font-family" && !CSS_WIDE.test(v) && !v.includes("var(--font-")) found.add("raw-font");
  if (prop === "font" && !CSS_WIDE.test(v)) {
    if (/["']/.test(v)) found.add("raw-font");
    found.add("raw-font-size");
  }
  if (prop === "font-size") {
    if (!CSS_WIDE.test(v) && !FONT_SIZE_VAR.test(v)) {
      const displayRem = allowDisplaySize ? parseWholeRemFraction(v) : null;
      if (displayRem === null || displayRem < MIN_BESPOKE_DISPLAY_REM) {
        found.add("raw-font-size");
      }
    }
  }
  if (FONT_SIZE_PROP.test(prop) && !FONT_SIZE_VAR.test(v)) {
    found.add("raw-font-size");
  }
  if (v.includes("cubic-bezier(")) found.add("raw-easing");
  if (v.replace(/url\([^)]*\)/g, "").match(HEX_COLOR)) found.add("raw-color");
  for (const m of v.matchAll(COLOR_FUNCTION)) if (!m[1]!.includes("var(")) found.add("raw-color");

  return [...found];
}

const DECLARATION = /([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g;

function scanCss(
  css: string,
  report: (index: number, rule: Rule, text: string) => void,
  offset = 0,
  definedFontSizes?: ReadonlySet<string>,
) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, blank);
  const localFontSizes = new Set<string>();
  for (const m of clean.matchAll(DECLARATION)) {
    const prop = m[1]!;
    if (FONT_SIZE_PROP.test(prop)) localFontSizes.add(prop);
  }
  for (const m of clean.matchAll(DECLARATION)) {
    const prop = m[1]!;
    const rawVal = m[2]!;
    const allowDisplay = prop === "font-size" && hasDisplaySizeOptOut(css, m.index);
    const rules = declarationRules(prop, rawVal, allowDisplay);
    for (const rule of rules) report(offset + m.index, rule, m[0].trim());

    if (definedFontSizes && (prop === "font-size" || FONT_SIZE_PROP.test(prop))) {
      const v = rawVal.trim().replace(/\s*!important$/, "");
      const ref = FONT_SIZE_VAR.exec(v)?.[1];
      if (ref && !definedFontSizes.has(ref) && !localFontSizes.has(ref)) {
        report(offset + m.index, "font-scale", m[0].trim());
      }
    }
  }
}

const TAILWIND: [RegExp, Rule][] = [
  [/(?<![\w-])overflow-(?:[xy]-)?(?:auto|scroll)(?![\w-])/, "scrollbox"],
  [/(?<![\w-])(?:truncate|text-ellipsis|line-clamp-(?!none)[\w[\]]+)(?![\w-])/, "truncation"],
  [/(?<![\w-])z-(?:[2-9]|\d{2,}|\[(?!var\(--z-)[^\]]+\])(?![\w-])/, "raw-z-index"],
  [
    /(?<![\w-])text-\[(?!length:var\(--font-size-[a-z0-9-]+\)\])(?:[^\]"']*(?:\d(?:px|rem|em|vw|vh|cqw|cqh|%|pt|ch)|clamp\(|calc\(|min\(|max\(|length:))[^\]"']*\]/,
    "raw-font-size",
  ],
];

function scanMarkup(
  markup: string,
  report: (index: number, rule: Rule, text: string) => void,
  definedFontSizes?: ReadonlySet<string>,
) {
  for (const tag of openingTags(markup)) {
    const isElement = /^[a-z]/.test(tag.name) && !tag.name.includes(".") && !tag.name.startsWith("svelte:");
    const head = tag.raw.split("\n")[0]!.trim();

    if (tag.name === "select" || tag.name === "datalist") report(tag.index, "native-select", head);
    if (tag.name === "title") report(tag.index, "native-title", head);
    if (isElement && (/\stitle\s*=/.test(tag.attrs) || /\s\{title\}/.test(tag.raw))) report(tag.index, "native-title", head);

    for (const [pattern, rule] of TAILWIND) {
      for (const hit of tag.raw.matchAll(new RegExp(pattern.source, "g"))) {
        report(tag.index + hit.index, rule, hit[0]);
      }
    }
    for (const m of tag.raw.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)) scanCss(`${m[1]};`, report, tag.index + m.index, definedFontSizes);
    for (const m of tag.raw.matchAll(/\sstyle:([\w-]+)\s*=\s*(?:"([^"]*)"|\{([^}]*)\})/g)) {
      const prop = m[1]!;
      const rawVal = m[2] ?? m[3] ?? "";
      for (const rule of declarationRules(prop, rawVal)) report(tag.index + m.index, rule, m[0].trim());
      if (definedFontSizes && (prop === "font-size" || FONT_SIZE_PROP.test(prop))) {
        const ref = FONT_SIZE_VAR.exec(rawVal.trim())?.[1];
        if (ref && !definedFontSizes.has(ref)) report(tag.index + m.index, "font-scale", m[0].trim());
      }
    }
    for (const m of tag.raw.matchAll(/\sstyle:font-size(?=\s|>|\/|$)/g)) {
      report(tag.index + m.index, "raw-font-size", m[0].trim());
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
  for (const m of script.matchAll(/\.style\.fontSize\s*=\s*([^;\n]+)/g)) {
    const val = m[1]!.trim();
    if (!/^["'`]var\(\s*--font-size-[a-z0-9-]+\s*\)["'`]$/.test(val)) {
      report(m.index, "raw-font-size", m[0].trim());
    }
  }
}

export function lintThemeFontScale(
  file: string,
  cssText: string,
): { defined: Set<string>; violations: Violation[] } {
  const violations: Violation[] = [];
  const clean = cssText.replace(/\/\*[\s\S]*?\*\//g, blank);
  const defined = new Set<string>();
  const aliases: { index: number; prop: string; target: string; raw: string }[] = [];

  const report = (index: number, rule: Rule, text: string) => {
    const line = cssText.slice(0, index).split("\n").length;
    violations.push({ file, line, rule, text: text.length > 90 ? `${text.slice(0, 87)}...` : text });
  };

  for (const m of clean.matchAll(DECLARATION)) {
    const prop = m[1]!;
    const v = m[2]!.trim().replace(/\s*!important$/, "");
    if (prop === "font-size") {
      report(m.index, "font-scale", m[0].trim());
      continue;
    }
    if (!FONT_SIZE_PROP.test(prop)) continue;
    defined.add(prop);

    const alias = FONT_SIZE_VAR.exec(v)?.[1];
    if (alias) {
      aliases.push({ index: m.index, prop, target: alias, raw: m[0].trim() });
      continue;
    }

    const rem = parseWholeRemFraction(v);
    if (rem === null || rem < MIN_FONT_REM) {
      report(m.index, "font-scale", m[0].trim());
    }
  }

  for (const entry of aliases) {
    if (!defined.has(entry.target) || entry.target === entry.prop) {
      report(entry.index, "font-scale", entry.raw);
    }
  }

  return { defined, violations };
}

export function lintLayoutFontBase(
  file: string,
  cssText: string,
  definedFontSizes?: ReadonlySet<string>,
): Violation[] {
  const violations: Violation[] = [];
  const clean = cssText.replace(/\/\*[\s\S]*?\*\//g, blank);
  const report = (index: number, rule: Rule, text: string) => {
    const line = cssText.slice(0, index).split("\n").length;
    violations.push({ file, line, rule, text: text.length > 90 ? `${text.slice(0, 87)}...` : text });
  };

  const rootHtmlBlock = /\bhtml\s*\{([^}]*)\}/g;
  const rootBaseIndexes = new Set<number>();
  for (const block of clean.matchAll(rootHtmlBlock)) {
    for (const decl of block[1]!.matchAll(DECLARATION)) {
      if (decl[1] === "font-size" && decl[2]!.trim() === "16px") {
        rootBaseIndexes.add(block.index + block[0].indexOf(block[1]!) + decl.index);
      }
    }
  }

  for (const m of clean.matchAll(DECLARATION)) {
    const prop = m[1]!;
    if (prop !== "font-size" && !FONT_SIZE_PROP.test(prop)) continue;
    if (rootBaseIndexes.has(m.index)) continue;
    const rawVal = m[2]!;
    const v = rawVal.trim().replace(/\s*!important$/, "");
    for (const rule of declarationRules(prop, rawVal)) report(m.index, rule, m[0].trim());
    if (definedFontSizes) {
      const ref = FONT_SIZE_VAR.exec(v)?.[1];
      if (ref && !definedFontSizes.has(ref)) report(m.index, "font-scale", m[0].trim());
    }
  }

  return violations;
}

export function lintSource(file: string, source: string, definedFontSizes?: ReadonlySet<string>): Violation[] {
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
    scanCss(style, report, 0, definedFontSizes);
    scanMarkup(markup, report, definedFontSizes);
    if (/\brole\s*=\s*["']tooltip["']/.test(markup) && /position\s*:\s*absolute/.test(style)) {
      const m = /position\s*:\s*absolute/.exec(style);
      if (m) report(m.index, "trapped-tooltip", m[0]);
    }
  } else if (file.endsWith(".css")) {
    scanCss(source, report, 0, definedFontSizes);
  } else {
    scanScript(source, report);
  }
  return violations.sort((a, b) => a.line - b.line);
}

export async function lintTree(root = ROOT): Promise<Violation[]> {
  const violations: Violation[] = [];
  const themeFile = `${UI_SRC}/routes/theme.css`;
  const layoutFile = `${UI_SRC}/routes/layout.css`;
  const themeText = await Bun.file(resolve(root, themeFile)).text();
  const themeCheck = lintThemeFontScale(themeFile, themeText);
  violations.push(...themeCheck.violations);

  const layoutText = await Bun.file(resolve(root, layoutFile)).text();
  violations.push(...lintLayoutFontBase(layoutFile, layoutText, themeCheck.defined));

  const files = [...new Glob(`${UI_SRC}/**/*.{svelte,css,ts}`).scanSync({ cwd: root })].sort();
  for (const file of files) {
    if (TOKEN_SOURCES.has(file) || /\.(?:test|generated|gen|d)\.ts$/.test(file)) continue;
    violations.push(...lintSource(file, await Bun.file(resolve(root, file)).text(), themeCheck.defined));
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
