#!/usr/bin/env bun
import { $, Glob } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { RAW_FONT_SIZE_SCALE_VARS, renderThemeCss } from "../apps/ui/src/lib/design/theme.ts";

const ROOT = resolve(import.meta.dir, "..");
const UI_SRC = "apps/ui/src";

// theme.ts/theme.css own raw values, and layout.css binds the root scale and font faces.
const TOKEN_SOURCES = new Set([
  `${UI_SRC}/lib/design/theme.ts`,
  `${UI_SRC}/lib/design/tokens.ts`,
  `${UI_SRC}/routes/theme.css`,
  `${UI_SRC}/routes/layout.css`,
]);

// The /debug workbench and the audio director panel are developer tools, not table surfaces, so plain form
// controls and a scrolling page are fine there. The token rules still apply to them.
const DEV_TOOLING = /\/routes\/debug\/|Debug\.svelte$/;
const NON_INTERACTIVE_STAGE = /\/lib\/scene\/DeskScene\.svelte$/;
const TABLE_ONLY_RULES = new Set<string>([
  "native-select",
  "scrollbox",
  "truncation",
  "no-autofill",
  "no-css-gradient",
  "color-only-region",
  "missing-feedback-tag",
  "no-slop-copy",
  "redundant-tooltip",
]);

const COMMERCIAL_TITLE_ALLOWLIST =
  /\/lib\/(?:feedback\.ts$|scene\/parts\/GameBox3D\.svelte$|debug\/)/;
const RAW_SCALE_SHOWCASE_ALLOWLIST = /\/routes\/debug\/tone\//;

// Design tokens, spacing scales, and color rules govern DOM/CSS interfaces — not 3D scene renders or
// procedural canvas/asset generators (which freely use literal shading, lighting, and texture pixels).
const RENDER_OR_ASSET_GEN =
  /\/lib\/(?:scene\/(?:parts\/|DeskScene\.svelte$|art\.ts$|models\.ts$|three\.ts$|tracks\.ts$)|pieces\/PieceTrayScene\.svelte$|board\/[^/]+\.ts$|cards\/[^/]+\.ts$|surfaces\/materials\.ts$|passports\/passportData\.ts$|agents\/identity\.svelte\.ts$)/;
const INTERFACE_ONLY_RULES = new Set<string>([
  "raw-color",
  "raw-font",
  "raw-font-size",
  "raw-spacing",
  "no-px-size",
  "no-css-gradient",
  "color-only-region",
  "no-duplicate-region-tokens",
  "missing-feedback-tag",
]);

const RULES = {
  "native-select": "No <select> or <datalist>. Act directly on the tabletop object or lay choices out as a spread.",
  "native-title":
    "No native title tooltip (a title attribute, or a <title> inside an svg). Use a styled Top Layer hover surface only when non-obvious.",
  "no-autofill":
    "Text-entry <input> elements in table UI must set autocomplete=\"off\" or \"new-password\" so browser autofill never pops over the tabletop.",
  scrollbox:
    "Keep resting tabletop HUD unscrollable. For reference, archive, box, reading, or docked upkeep lists, opt in explicitly with /* lint-design:allow-scroll */ rather than adding pagination.",
  truncation: "No text-overflow ellipsis or line-clamp. Size content cleanly to fit.",
  "raw-color": "No raw color literal. Use a semantic token from apps/ui/src/lib/design/theme.ts (color-mix() over tokens is allowed).",
  "raw-font": "No font-family literal. Use --font-ui, --font-display, or --font-typewriter.",
  "raw-font-size":
    "font-size and --font-size-* aliases must use a semantic --font-size-* role token directly (no raw values, calc(), clamp(), or shorthand font). Display sizes >= 3rem (whole 1/8-rem fractions) may opt out with /* lint-design:allow-display-size */.",
  "semantic-font-size":
    "Use semantic typography role tokens (--font-size-label, --font-size-telemetry, --font-size-control, --font-size-button, --font-size-body, --font-size-card-title, --font-size-sheet-title, --font-size-overlay-title, --font-size-display, --font-size-hero, --font-size-poster) instead of raw scale tokens (--font-size-sm, --font-size-base, text-sm, etc.).",
  "font-scale":
    "Theme --font-size-* tokens must be whole 1/8-rem fractions >= 0.875rem (14px at 16px base) or direct var(--font-size-*) aliases, and every referenced --font-size-* token must be defined.",
  "no-px-size":
    "Never use px for UI sizing, spacing, or inset/offset positioning. Use rem or --space-* / component size tokens so the UI scales with the viewport root font size.",
  "raw-spacing":
    "padding, margin, gap, and --space-* aliases must use var(--space-*), 0, CSS keywords, or negated margin calc(-1 * var(--space-*)).",
  "space-scale":
    "Theme --space-* / component rem tokens must be whole 1/8-rem fractions (or direct aliases), and every referenced --space-* token must be defined.",
  "theme-sync":
    "apps/ui/src/routes/theme.css is generated from apps/ui/src/lib/design/theme.ts. Run `bun run gen:theme`.",
  "raw-z-index":
    "No z-index above 1 outside a --z-* token. 0 and ±1 are allowed for local order inside one component.",
  "raw-easing": "No cubic-bezier() literal. Use --ease-mechanical or add a token to theme.ts.",
  "trapped-tooltip":
    "Tooltips (role=\"tooltip\") must mount in the browser Top Layer (popover=\"manual\" or anchoredTopLayer/centeredTopLayer from #lib/surfaces/portal.ts), use position: fixed (never position: absolute), and declare pointer-events: none for non-interactive states.",
  "no-phone-breakpoint":
    "Laptop viewports only (minimum 1440x932). Remove phone/tablet breakpoints (< 1024px / 64rem, orientation: portrait, sm:/md:).",
  "no-css-gradient":
    "No CSS gradient material fakes in table UI. Render real textures via canvas painters (#lib/surfaces/materials.ts, PaperSheet) or 3D materials.",
  "ambient-animation-gate":
    "Infinite CSS animations must tag animated elements with data-ambient-animation so html[data-window-inactive] pauses them when unfocused.",
  "color-only-region":
    "Region visuals must pair region hue with its geometric pattern via RegionPatternDefs (`patternId` / `region-pattern-*`), never bare region color tokens alone.",
  "no-duplicate-region-tokens":
    "Do not hand-code --region-* token strings in script/TS. Import REGION_TOKENS from #lib/design/tokens.ts.",
  "missing-feedback-tag":
    "Major DOM tabletop components (>= 250 lines) must tag the surface with {@attach feedback(...)} from @stefan.inc/boardgame-engine/feedback.",
  "no-slop-copy":
    "Keep in-world UI free of commercial game branding (Pandemic Legacy / Season 0), bureaucratic era/agency kickers (CIA · 1962, PROLOGUE · 1962, FORM N4245), and resting-table Hide/Clear HUD toggles.",
  "redundant-tooltip":
    "Use InspectSlip strictly for hidden depth (deck odds, Threat memory, refusal reasons). Never wrap readable DeckCard/CityCard artifacts, repeat trigger copy in a popup, or pack > 6 InspectSlips into one component.",
} as const;

type Rule = keyof typeof RULES;
export type Violation = { file: string; line: number; rule: Rule; text: string };

export type DefinedScaleTokens = {
  fontSizes?: ReadonlySet<string>;
  spaces?: ReadonlySet<string>;
};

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
const SPACE_PROP = /^--space-[a-z0-9-]+$/;
const SPACE_VAR = /^var\(\s*(--space-[a-z0-9-]+)\s*\)$/;
const NEG_SPACE_VAR =
  /^calc\(\s*(?:-1\s*\*\s*var\(\s*(--space-[a-z0-9-]+)\s*\)|var\(\s*(--space-[a-z0-9-]+)\s*\)\s*\*\s*-1)\s*\)$/;
const SIZE_SCALE_PROP = /^--(?:icon-size|portrait-width|card-width|token-size)-[a-z0-9-]+$/;
const REM_LITERAL = /^(?:0?\.\d+|\d+(?:\.\d+)?)rem$/;
const PX_VALUE = /(?:^|[^\w])-?(?:\d+(?:\.\d+)?|\.\d+)px\b|\}px\b/i;
const DISPLAY_ALLOW_COMMENT = /\/\*\s*lint-design:allow-display-size\s*\*\//;
const LAYOUT_MATH_ALLOW_COMMENT = /\/\*\s*lint-design:allow-layout-math\s*\*\//;
const SCROLL_ALLOW_COMMENT = /\/\*\s*lint-design:allow-scroll\s*\*\//;
const MIN_FONT_REM = 0.875;
const MIN_BESPOKE_DISPLAY_REM = 3;
const MAX_INSPECT_SLIPS_PER_COMPONENT = 6;

const SPACING_PROPS = new Set([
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
  "gap",
  "row-gap",
  "column-gap",
  "grid-gap",
]);

const NO_PX_PROPS = new Set([
  ...SPACING_PROPS,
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
  "inset",
  "inset-inline",
  "inset-block",
  "inset-inline-start",
  "inset-inline-end",
  "inset-block-start",
  "inset-block-end",
  "top",
  "right",
  "bottom",
  "left",
  "flex-basis",
  "grid-template-columns",
  "grid-template-rows",
  "grid-auto-columns",
  "grid-auto-rows",
]);

const NO_PX_JS_PROPS = new Set([
  "width",
  "height",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "paddingInline",
  "paddingBlock",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "marginInline",
  "marginBlock",
  "gap",
  "rowGap",
  "columnGap",
  "inset",
  "top",
  "right",
  "bottom",
  "left",
  "flexBasis",
]);

function parseWholeRemFraction(value: string): number | null {
  if (!REM_LITERAL.test(value)) return null;
  const n = Number(value.slice(0, -3));
  if (!Number.isFinite(n)) return null;
  // Whole 1/8-rem fractions map to exact 2px steps at the 16px base.
  if (Math.abs(n * 8 - Math.round(n * 8)) > 1e-9) return null;
  return n;
}

function hasInlineOrPrevComment(rawCss: string, index: number, commentPattern: RegExp): boolean {
  const lineStart = rawCss.lastIndexOf("\n", index) + 1;
  const lineEnd = rawCss.indexOf("\n", index);
  const currentLine = rawCss.slice(lineStart, lineEnd === -1 ? rawCss.length : lineEnd);
  if (commentPattern.test(currentLine)) return true;

  let cursor = lineStart - 1;
  while (cursor > 0) {
    const prevStart = rawCss.lastIndexOf("\n", cursor - 1) + 1;
    const prevLine = rawCss.slice(prevStart, cursor).trim();
    if (prevLine.length > 0) return commentPattern.test(prevLine);
    cursor = prevStart - 1;
  }
  return false;
}

function splitTopLevelTokens(value: string): string[] {
  const tokens: string[] = [];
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
    } else if (/\s/.test(ch) && depth === 0) {
      if (current) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

function validateSpacingValue(
  prop: string,
  value: string,
  allowLayoutMath: boolean,
): { rawSpacing: boolean; refs: string[] } {
  const isMargin = prop.startsWith("margin");
  if (allowLayoutMath && isMargin) {
    return { rawSpacing: false, refs: [] };
  }

  const tokens = splitTopLevelTokens(value);
  if (tokens.length === 0) return { rawSpacing: true, refs: [] };
  const refs: string[] = [];
  for (const token of tokens) {
    if (token === "0" || CSS_WIDE.test(token)) continue;
    const direct = SPACE_VAR.exec(token)?.[1];
    if (direct) {
      refs.push(direct);
      continue;
    }
    if (isMargin) {
      const neg = NEG_SPACE_VAR.exec(token);
      const negRef = neg?.[1] ?? neg?.[2];
      if (negRef) {
        refs.push(negRef);
        continue;
      }
    }
    return { rawSpacing: true, refs };
  }
  return { rawSpacing: false, refs };
}

function declarationRules(
  prop: string,
  value: string,
  options: { allowDisplaySize?: boolean; allowLayoutMath?: boolean; allowScroll?: boolean } = {},
): { rules: Rule[]; spaceRefs: string[] } {
  const found = new Set<Rule>();
  const spaceRefs: string[] = [];
  const v = value.trim().replace(/\s*!important$/, "");

  if (
    !options.allowScroll &&
    /^overflow(?:-[xy]|-inline|-block)?$/.test(prop) &&
    /\b(?:auto|scroll|overlay)\b/.test(v)
  ) {
    found.add("scrollbox");
  }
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
      const displayRem = options.allowDisplaySize ? parseWholeRemFraction(v) : null;
      if (displayRem === null || displayRem < MIN_BESPOKE_DISPLAY_REM) {
        found.add("raw-font-size");
      }
    }
  }
  if (FONT_SIZE_PROP.test(prop) && !FONT_SIZE_VAR.test(v)) {
    found.add("raw-font-size");
  }
  if (NO_PX_PROPS.has(prop) && PX_VALUE.test(v)) {
    found.add("no-px-size");
  }
  if (SPACING_PROPS.has(prop)) {
    const check = validateSpacingValue(prop, v, Boolean(options.allowLayoutMath));
    spaceRefs.push(...check.refs);
    if (check.rawSpacing && !found.has("no-px-size")) {
      found.add("raw-spacing");
    }
  }
  if (SPACE_PROP.test(prop)) {
    const ref = SPACE_VAR.exec(v)?.[1];
    if (ref) spaceRefs.push(ref);
    else found.add("raw-spacing");
  }
  if (v.includes("cubic-bezier(")) found.add("raw-easing");
  if (/\b(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(v)) found.add("no-css-gradient");
  if (v.replace(/url\([^)]*\)/g, "").match(HEX_COLOR)) found.add("raw-color");
  for (const m of v.matchAll(COLOR_FUNCTION)) if (!m[1]!.includes("var(")) found.add("raw-color");

  return { rules: [...found], spaceRefs };
}

const DECLARATION = /([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g;
const MEDIA_RULE = /@media\s*([^{]+)/g;
const PHONE_WIDTH_QUERY = /\b(?:max|min)-width\s*:\s*(\d+(?:\.\d+)?)(px|rem|em)\b/gi;
const NON_TEXT_INPUT_TYPES = new Set([
  "file",
  "range",
  "checkbox",
  "radio",
  "hidden",
  "color",
  "button",
  "submit",
  "reset",
  "image",
]);

function scanMediaQueries(css: string, report: (index: number, rule: Rule, text: string) => void, offset = 0) {
  for (const m of css.matchAll(MEDIA_RULE)) {
    const query = m[1]!;
    if (/\borientation\s*:\s*portrait\b/i.test(query)) {
      report(offset + m.index, "no-phone-breakpoint", m[0].trim());
      continue;
    }
    for (const wm of query.matchAll(PHONE_WIDTH_QUERY)) {
      const value = Number(wm[1]);
      const unit = wm[2]!.toLowerCase();
      const px = unit === "px" ? value : value * 16;
      if (Number.isFinite(px) && px < 1024) {
        report(offset + m.index, "no-phone-breakpoint", m[0].trim());
        break;
      }
    }
  }
}

function normalizeDefined(defined?: ReadonlySet<string> | DefinedScaleTokens): DefinedScaleTokens {
  if (!defined) return {};
  if (defined instanceof Set) return { fontSizes: defined };
  return defined as DefinedScaleTokens;
}

function scanCss(
  css: string,
  report: (index: number, rule: Rule, text: string) => void,
  offset = 0,
  defined?: ReadonlySet<string> | DefinedScaleTokens,
  options: { hasAmbientAttr?: boolean; allowRawFontScale?: boolean } = {},
) {
  const scales = normalizeDefined(defined);
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, blank);
  scanMediaQueries(clean, report, offset);
  const localFontSizes = new Set<string>();
  const localSpaces = new Set<string>();
  for (const m of clean.matchAll(DECLARATION)) {
    const prop = m[1]!;
    if (FONT_SIZE_PROP.test(prop)) localFontSizes.add(prop);
    if (SPACE_PROP.test(prop)) localSpaces.add(prop);
  }
  for (const m of clean.matchAll(DECLARATION)) {
    const prop = m[1]!;
    const rawVal = m[2]!;
    const allowDisplaySize = prop === "font-size" && hasInlineOrPrevComment(css, m.index, DISPLAY_ALLOW_COMMENT);
    const allowLayoutMath =
      prop.startsWith("margin") && hasInlineOrPrevComment(css, m.index, LAYOUT_MATH_ALLOW_COMMENT);
    const allowScroll =
      /^overflow(?:-[xy]|-inline|-block)?$/.test(prop) && hasInlineOrPrevComment(css, m.index, SCROLL_ALLOW_COMMENT);
    const { rules, spaceRefs } = declarationRules(prop, rawVal, { allowDisplaySize, allowLayoutMath, allowScroll });
    for (const rule of rules) report(offset + m.index, rule, m[0].trim());

    if (
      (prop === "animation" || prop === "animation-iteration-count") &&
      /\binfinite\b/i.test(rawVal) &&
      !options.hasAmbientAttr
    ) {
      report(offset + m.index, "ambient-animation-gate", m[0].trim());
    }

    if (prop === "font-size" || FONT_SIZE_PROP.test(prop)) {
      const v = rawVal.trim().replace(/\s*!important$/, "");
      const ref = FONT_SIZE_VAR.exec(v)?.[1];
      if (ref) {
        if (scales.fontSizes && !scales.fontSizes.has(ref) && !localFontSizes.has(ref)) {
          report(offset + m.index, "font-scale", m[0].trim());
        } else if (!options.allowRawFontScale && RAW_FONT_SIZE_SCALE_VARS.has(ref)) {
          report(offset + m.index, "semantic-font-size", m[0].trim());
        }
      }
    }
    if (scales.spaces && spaceRefs.length > 0) {
      for (const ref of spaceRefs) {
        if (!scales.spaces.has(ref) && !localSpaces.has(ref)) {
          report(offset + m.index, "space-scale", m[0].trim());
        }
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
  [/(?<![\w:-])text-(?:xs|sm|base|lg|xl|[2-9]xl)(?![\w-])/, "semantic-font-size"],
  [
    /(?<![\w-])(?:min-|max-)?(?:w|h|size|p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|inset|inset-x|inset-y|top|right|bottom|left|basis|space-x|space-y)-\[[^\]]*\dpx[^\]]*\]/,
    "no-px-size",
  ],
  [
    /(?<![\w-])(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y)-\[(?!var\(--space-[a-z0-9-]+\)\])[^\]]+\]/,
    "raw-spacing",
  ],
];

function* styleDirectives(tagRaw: string): Generator<{ prop: string; rawVal: string; index: number; text: string }> {
  const startRe = /\sstyle:([\w-]+)\s*=\s*/g;
  for (let m = startRe.exec(tagRaw); m; m = startRe.exec(tagRaw)) {
    const prop = m[1]!;
    const valStart = startRe.lastIndex;
    const ch = tagRaw[valStart];
    if (ch === '"' || ch === "'") {
      const end = tagRaw.indexOf(ch, valStart + 1);
      if (end !== -1) {
        const rawVal = tagRaw.slice(valStart + 1, end);
        yield { prop, rawVal, index: m.index, text: tagRaw.slice(m.index, end + 1).trim() };
        startRe.lastIndex = end + 1;
      }
    } else if (ch === "{") {
      let depth = 0;
      let i = valStart;
      for (; i < tagRaw.length; i++) {
        if (tagRaw[i] === "{") depth++;
        else if (tagRaw[i] === "}") {
          depth--;
          if (depth === 0) break;
        }
      }
      const rawVal = tagRaw.slice(valStart + 1, i);
      yield { prop, rawVal, index: m.index, text: tagRaw.slice(m.index, i + 1).trim() };
      startRe.lastIndex = i + 1;
    }
  }
}

function scanMarkup(
  markup: string,
  report: (index: number, rule: Rule, text: string) => void,
  defined?: ReadonlySet<string> | DefinedScaleTokens,
  options: { allowRawFontScale?: boolean } = {},
) {
  const scales = normalizeDefined(defined);
  for (const tag of openingTags(markup)) {
    const isElement = /^[a-z]/.test(tag.name) && !tag.name.includes(".") && !tag.name.startsWith("svelte:");
    const head = tag.raw.split("\n")[0]!.trim();

    if (tag.name === "select" || tag.name === "datalist") report(tag.index, "native-select", head);
    if (tag.name === "title") report(tag.index, "native-title", head);
    if (isElement && (/\stitle\s*=/.test(tag.attrs) || /\s\{title\}/.test(tag.raw))) report(tag.index, "native-title", head);

    if (tag.name === "input") {
      const typeMatch = /\stype\s*=\s*["']([^"']+)["']/i.exec(tag.attrs);
      const inputType = typeMatch ? typeMatch[1]!.toLowerCase() : "text";
      if (!NON_TEXT_INPUT_TYPES.has(inputType)) {
        const autoMatch = /\sautocomplete\s*=\s*["']([^"']+)["']/i.exec(tag.attrs);
        const autoVal = autoMatch?.[1]?.toLowerCase();
        if (autoVal !== "off" && autoVal !== "new-password") {
          report(tag.index, "no-autofill", head);
        }
      }
    }

    if (/\brole\s*=\s*["']tooltip["']/.test(tag.attrs)) {
      const usesTopLayer =
        /\bpopover(?:\s*=|\s|$)/.test(tag.attrs) ||
        /\b(?:anchoredTopLayer|centeredTopLayer)\s*\(/.test(tag.raw);
      if (!usesTopLayer) {
        report(tag.index, "trapped-tooltip", head);
      }
    }

    for (const m of tag.attrs.matchAll(/\sclass\s*=\s*["']([^"']*)["']/g)) {
      for (const hit of m[1]!.matchAll(/(?<![\w:-])(?:sm|md):[a-zA-Z0-9-[\]]+/g)) {
        report(tag.index + m.index + hit.index, "no-phone-breakpoint", hit[0]);
      }
    }

    for (const [pattern, rule] of TAILWIND) {
      if (rule === "semantic-font-size" && options.allowRawFontScale) continue;
      for (const hit of tag.raw.matchAll(new RegExp(pattern.source, "g"))) {
        report(tag.index + hit.index, rule, hit[0]);
      }
    }
    for (const m of tag.raw.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)) {
      scanCss(`${m[1]};`, report, tag.index + m.index, scales, { allowRawFontScale: options.allowRawFontScale });
    }
    for (const dir of styleDirectives(tag.raw)) {
      const { rules, spaceRefs } = declarationRules(dir.prop, dir.rawVal);
      for (const rule of rules) report(tag.index + dir.index, rule, dir.text);
      if (dir.prop === "font-size" || FONT_SIZE_PROP.test(dir.prop)) {
        const ref = FONT_SIZE_VAR.exec(dir.rawVal.trim())?.[1];
        if (ref) {
          if (scales.fontSizes && !scales.fontSizes.has(ref)) report(tag.index + dir.index, "font-scale", dir.text);
          else if (!options.allowRawFontScale && RAW_FONT_SIZE_SCALE_VARS.has(ref)) {
            report(tag.index + dir.index, "semantic-font-size", dir.text);
          }
        }
      }
      if (scales.spaces && spaceRefs.length > 0) {
        for (const ref of spaceRefs) {
          if (!scales.spaces.has(ref)) report(tag.index + dir.index, "space-scale", dir.text);
        }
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

function scanScript(
  script: string,
  report: (index: number, rule: Rule, text: string) => void,
  options: { allowRawFontScale?: boolean } = {},
) {
  for (const m of script.matchAll(/(["'`])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\1/gi)) {
    report(m.index, "raw-color", m[0]);
  }
  for (const m of script.matchAll(/\.style\.fontSize\s*=\s*([^;\n]+)/g)) {
    const val = m[1]!.trim();
    const match = /^["'`]var\(\s*(--font-size-[a-z0-9-]+)\s*\)["'`]$/.exec(val);
    if (!match) {
      report(m.index, "raw-font-size", m[0].trim());
    } else if (!options.allowRawFontScale && RAW_FONT_SIZE_SCALE_VARS.has(match[1]!)) {
      report(m.index, "semantic-font-size", m[0].trim());
    }
  }
  for (const m of script.matchAll(/(["'`])(?:var\(\s*)?--region-(?:[a-z0-9-]+|\$\{[^}]+\})(?:\s*\))?\1/g)) {
    report(m.index, "no-duplicate-region-tokens", m[0]);
  }
  for (const m of script.matchAll(/\.style\.([a-zA-Z]+)\s*=\s*([^;\n]+)/g)) {
    const prop = m[1]!;
    const val = m[2]!.trim();
    if (NO_PX_JS_PROPS.has(prop) && /px["'`]/.test(val)) {
      report(m.index, "no-px-size", m[0].trim());
    }
  }
}

const COMMERCIAL_TITLE_PATTERN = /\b(?:Pandemic\s+Legacy|Season\s+0)\b/gi;
const BUREAUCRATIC_KICKER_PATTERNS: readonly RegExp[] = [
  /\b(?:CIA|PROLOGUE|JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|JAN|FEB|MAR|APR|JUN|JUL|AUG|SEP|OCT|NOV|DEC|LANGLEY)\s*[·•—-]\s*1962\b/gi,
  /\bCIA\s*[·•—-]\s*FORM\b/gi,
  /\bFORM\s+N\d+\b/gi,
];
const HIDE_HUD_PATTERN = /\b(?:Restore\s+HUD|hudHidden|onclearhud)\b/g;

function stripJsComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, blank);
}

function scanSlopCopy(
  file: string,
  markup: string,
  script: string,
  report: (index: number, rule: Rule, text: string) => void,
) {
  const allowCommercialTitle = COMMERCIAL_TITLE_ALLOWLIST.test(file);
  const scanText = (text: string) => {
    if (!allowCommercialTitle) {
      for (const m of text.matchAll(COMMERCIAL_TITLE_PATTERN)) {
        report(m.index, "no-slop-copy", m[0]);
      }
    }
    for (const pat of BUREAUCRATIC_KICKER_PATTERNS) {
      for (const m of text.matchAll(new RegExp(pat.source, "gi"))) {
        report(m.index, "no-slop-copy", m[0]);
      }
    }
    for (const m of text.matchAll(HIDE_HUD_PATTERN)) {
      report(m.index, "no-slop-copy", m[0]);
    }
  };

  scanText(markup);
  const cleanScript = stripJsComments(script);
  // Scan quoted string/template literals in script for user-facing slop copy and hide-HUD state identifiers.
  for (const m of cleanScript.matchAll(HIDE_HUD_PATTERN)) {
    report(m.index, "no-slop-copy", m[0]);
  }
  for (const str of cleanScript.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g)) {
    const literal = str[0]!;
    if (!allowCommercialTitle) {
      for (const m of literal.matchAll(COMMERCIAL_TITLE_PATTERN)) {
        report(str.index + m.index, "no-slop-copy", m[0]);
      }
    }
    for (const pat of BUREAUCRATIC_KICKER_PATTERNS) {
      for (const m of literal.matchAll(new RegExp(pat.source, "gi"))) {
        report(str.index + m.index, "no-slop-copy", m[0]);
      }
    }
  }
}

function scanRedundantTooltips(
  markup: string,
  report: (index: number, rule: Rule, text: string) => void,
) {
  const blocks = [...markup.matchAll(/<InspectSlip\b([\s\S]*?)<\/InspectSlip>/g)];
  if (blocks.length > MAX_INSPECT_SLIPS_PER_COMPONENT) {
    report(
      blocks[MAX_INSPECT_SLIPS_PER_COMPONENT]!.index,
      "redundant-tooltip",
      `${blocks.length} InspectSlip instances in one component (max ${MAX_INSPECT_SLIPS_PER_COMPONENT})`,
    );
  }
  for (const block of blocks) {
    const full = block[0]!;
    const startIdx = block.index;
    const cardMatch = /<(?:DeckCard|CityCard)\b/.exec(full);
    if (cardMatch) {
      report(startIdx + cardMatch.index, "redundant-tooltip", `InspectSlip wraps readable ${cardMatch[0].slice(1)}`);
      continue;
    }

    const triggerMatch = /\{#snippet\s+trigger\(\)\}([\s\S]*?)\{\/snippet\}/.exec(full);
    if (!triggerMatch) continue;
    const openEnd = full.indexOf(">");
    const openTag = openEnd === -1 ? "" : full.slice(0, openEnd);
    const body = full.slice(openEnd + 1, triggerMatch.index).trim();
    const trigger = triggerMatch[1]!;

    // Catch tooltips whose body repeats an already-rendered trigger expression without adding depth.
    const bodyExprs = [...body.matchAll(/\{([a-zA-Z_$][\w$.]*)\}/g)].map((m) => m[1]!);
    const triggerExprs = new Set([...trigger.matchAll(/\{([a-zA-Z_$][\w$.]*)\}/g)].map((m) => m[1]!));
    const headlineExpr = /\bheadline\s*=\s*\{([a-zA-Z_$][\w$.]*)\}/.exec(openTag)?.[1];
    if (
      bodyExprs.length > 0 &&
      bodyExprs.every((e) => triggerExprs.has(e)) &&
      (!headlineExpr || triggerExprs.has(headlineExpr))
    ) {
      report(startIdx, "redundant-tooltip", `InspectSlip body repeats trigger expressions (${bodyExprs.join(", ")})`);
    }
  }
}

export function lintThemeFontScale(
  file: string,
  cssText: string,
): { defined: Set<string>; spaces: Set<string>; violations: Violation[] } {
  const violations: Violation[] = [];
  const clean = cssText.replace(/\/\*[\s\S]*?\*\//g, blank);
  const defined = new Set<string>();
  const spaces = new Set<string>();
  const fontAliases: { index: number; prop: string; target: string; raw: string }[] = [];
  const spaceAliases: { index: number; prop: string; target: string; raw: string }[] = [];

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
    if (FONT_SIZE_PROP.test(prop)) {
      defined.add(prop);
      const alias = FONT_SIZE_VAR.exec(v)?.[1];
      if (alias) {
        fontAliases.push({ index: m.index, prop, target: alias, raw: m[0].trim() });
        continue;
      }
      const rem = parseWholeRemFraction(v);
      if (rem === null || rem < MIN_FONT_REM) {
        report(m.index, "font-scale", m[0].trim());
      }
      continue;
    }
    if (SPACE_PROP.test(prop)) {
      spaces.add(prop);
      const alias = SPACE_VAR.exec(v)?.[1];
      if (alias) {
        spaceAliases.push({ index: m.index, prop, target: alias, raw: m[0].trim() });
        continue;
      }
      const rem = parseWholeRemFraction(v);
      if (rem === null || rem < 0) {
        report(m.index, "space-scale", m[0].trim());
      }
      continue;
    }
    if (SIZE_SCALE_PROP.test(prop)) {
      const rem = parseWholeRemFraction(v);
      if (rem === null || rem <= 0) {
        report(m.index, "space-scale", m[0].trim());
      }
    }
  }

  for (const entry of fontAliases) {
    if (!defined.has(entry.target) || entry.target === entry.prop) {
      report(entry.index, "font-scale", entry.raw);
    }
  }
  for (const entry of spaceAliases) {
    if (!spaces.has(entry.target) || entry.target === entry.prop) {
      report(entry.index, "space-scale", entry.raw);
    }
  }

  return { defined, spaces, violations };
}

function isValidRootFontBase(value: string): boolean {
  const v = value.trim();
  if (v === "16px") return true;
  const clampMatch = /^clamp\(\s*(\d+)px\s*,\s*(.+),\s*(\d+)px\s*\)$/.exec(v);
  if (!clampMatch) return false;
  const minPx = Number(clampMatch[1]);
  const maxPx = Number(clampMatch[3]);
  return minPx >= 16 && maxPx >= minPx;
}

export function lintLayoutFontBase(
  file: string,
  cssText: string,
  defined?: ReadonlySet<string> | DefinedScaleTokens,
): Violation[] {
  const scales = normalizeDefined(defined);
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
      if (decl[1] === "font-size" && isValidRootFontBase(decl[2]!)) {
        rootBaseIndexes.add(block.index + block[0].indexOf(block[1]!) + decl.index);
      }
    }
  }

  for (const m of clean.matchAll(DECLARATION)) {
    const prop = m[1]!;
    if (rootBaseIndexes.has(m.index)) continue;
    if (prop !== "font-size" && !FONT_SIZE_PROP.test(prop) && !NO_PX_PROPS.has(prop) && !SPACE_PROP.test(prop)) continue;
    const rawVal = m[2]!;
    const v = rawVal.trim().replace(/\s*!important$/, "");
    const { rules, spaceRefs } = declarationRules(prop, rawVal);
    for (const rule of rules) report(m.index, rule, m[0].trim());
    if (scales.fontSizes && (prop === "font-size" || FONT_SIZE_PROP.test(prop))) {
      const ref = FONT_SIZE_VAR.exec(v)?.[1];
      if (ref && !scales.fontSizes.has(ref)) report(m.index, "font-scale", m[0].trim());
    }
    if (scales.spaces && spaceRefs.length > 0) {
      for (const ref of spaceRefs) {
        if (!scales.spaces.has(ref)) report(m.index, "space-scale", m[0].trim());
      }
    }
  }

  return violations;
}

export function lintSource(
  file: string,
  source: string,
  defined?: ReadonlySet<string> | DefinedScaleTokens,
): Violation[] {
  const scales = normalizeDefined(defined);
  const violations: Violation[] = [];
  const devTooling = DEV_TOOLING.test(file);
  const renderOrAsset = RENDER_OR_ASSET_GEN.test(file);
  const allowRawFontScale = RAW_SCALE_SHOWCASE_ALLOWLIST.test(file);
  const report = (index: number, rule: Rule, text: string) => {
    if (devTooling && TABLE_ONLY_RULES.has(rule)) return;
    if (renderOrAsset && INTERFACE_ONLY_RULES.has(rule)) return;
    const line = source.slice(0, index).split("\n").length;
    violations.push({ file, line, rule, text: text.length > 90 ? `${text.slice(0, 87)}...` : text });
  };

  if (file.endsWith(".svelte")) {
    const { script, style, markup } = splitSvelte(source);
    const hasAmbientAttr = /\bdata-ambient-animation\b/.test(markup);
    scanScript(script, report, { allowRawFontScale });
    scanCss(style, report, 0, scales, { hasAmbientAttr, allowRawFontScale });
    scanMarkup(markup, report, scales, { allowRawFontScale });
    scanSlopCopy(file, markup, script, report);
    scanRedundantTooltips(markup, report);
    if (/\brole\s*=\s*["']tooltip["']/.test(markup)) {
      const absMatch = /position\s*:\s*absolute/.exec(style);
      if (absMatch) report(absMatch.index, "trapped-tooltip", absMatch[0]);
      if (!/pointer-events\s*:\s*none/.test(style)) {
        const tipMatch = /\brole\s*=\s*["']tooltip["']/.exec(markup);
        if (tipMatch) report(tipMatch.index, "trapped-tooltip", 'role="tooltip" missing pointer-events: none');
      }
    }
    const regionRef =
      /--region-[a-z0-9-]+|\bREGION_TOKENS\b/.exec(script) ??
      /--region-[a-z0-9-]+/.exec(style.replace(/\/\*[\s\S]*?\*\//g, blank)) ??
      /--region-[a-z0-9-]+|\bREGION_TOKENS\b/.exec(markup);
    if (regionRef && !/\bRegion(?:PatternDefs|Swatch)\b|region-pattern-|\bpatternId\b/.test(source)) {
      report(regionRef.index, "color-only-region", regionRef[0]);
    }
    const lineCount = source.split("\n").length;
    if (
      lineCount >= 250 &&
      /\/lib\//.test(file) &&
      !NON_INTERACTIVE_STAGE.test(file) &&
      !markup.includes("feedback(")
    ) {
      report(0, "missing-feedback-tag", `${file} (${lineCount} lines) missing {@attach feedback(...)}`);
    }
  } else if (file.endsWith(".css")) {
    scanCss(source, report, 0, scales, { hasAmbientAttr: /\bdata-ambient-animation\b/.test(source), allowRawFontScale });
  } else {
    scanScript(source, report, { allowRawFontScale });
    scanSlopCopy(file, "", source, report);
  }
  return violations.sort((a, b) => a.line - b.line);
}

export async function lintTree(root = ROOT): Promise<Violation[]> {
  const violations: Violation[] = [];
  const themeFile = `${UI_SRC}/routes/theme.css`;
  const themeTsFile = `${UI_SRC}/lib/design/theme.ts`;
  const layoutFile = `${UI_SRC}/routes/layout.css`;
  const themeText = await Bun.file(resolve(root, themeFile)).text();
  const themeCheck = lintThemeFontScale(themeFile, themeText);
  violations.push(...themeCheck.violations);

  const sameThemeSource =
    root === ROOT ||
    (await Bun.file(resolve(root, themeTsFile)).text()) === (await Bun.file(resolve(ROOT, themeTsFile)).text());
  if (sameThemeSource && themeText !== renderThemeCss()) {
    violations.push({
      file: themeFile,
      line: 1,
      rule: "theme-sync",
      text: "theme.css does not match renderThemeCss() from theme.ts",
    });
  }

  const definedScales: DefinedScaleTokens = {
    fontSizes: themeCheck.defined,
    spaces: themeCheck.spaces,
  };

  const layoutText = await Bun.file(resolve(root, layoutFile)).text();
  violations.push(...lintLayoutFontBase(layoutFile, layoutText, definedScales));

  const files = [...new Glob(`${UI_SRC}/**/*.{svelte,css,ts}`).scanSync({ cwd: root })].sort();
  for (const file of files) {
    if (TOKEN_SOURCES.has(file) || /\.(?:test|generated|gen|d)\.ts$/.test(file)) continue;
    violations.push(...lintSource(file, await Bun.file(resolve(root, file)).text(), definedScales));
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
