import {
  DEFAULT_Z_LAYERS,
  defineTokens,
  type CssVarName,
} from "@stefan.inc/boardgame-engine";

export const THEME = defineTokens({
  font: {
    print: '"EB Garamond", serif',
    signature: '"Mrs Saint Delafield", cursive',
    ui: '"Jost", ui-sans-serif, system-ui, sans-serif',
    display: '"Saira Condensed", ui-sans-serif, system-ui, sans-serif',
    typewriter: '"Courier Prime", ui-monospace, monospace',
  },

  fontSize: {
    sm: "0.875rem",
    base: "1rem",
    lg: "1.125rem",
    xl: "1.25rem",
    "2xl": "1.5rem",
    "3xl": "1.875rem",
    "4xl": "2.25rem",
    "5xl": "3rem",
    "6xl": "3.75rem",
    "7xl": "4.5rem",
    "8xl": "6rem",
    "9xl": "8rem",

    // Semantic UI typography roles aliased to the base scale (components use these, never raw steps)
    label: "var(--font-size-sm)",
    telemetry: "var(--font-size-sm)",
    control: "var(--font-size-sm)",
    button: "var(--font-size-base)",
    body: "var(--font-size-base)",
    cardTitle: "var(--font-size-lg)",
    sheetTitle: "var(--font-size-xl)",
    overlayTitle: "var(--font-size-2xl)",
    display: "var(--font-size-3xl)",
    hero: "var(--font-size-4xl)",
    poster: "var(--font-size-5xl)",
  },

  space: {
    "0": "0rem",
    "0-5": "0.125rem",
    "1": "0.25rem",
    "1-5": "0.375rem",
    "2": "0.5rem",
    "2-5": "0.625rem",
    "3": "0.75rem",
    "3-5": "0.875rem",
    "4": "1rem",
    "5": "1.25rem",
    "6": "1.5rem",
    "7": "1.75rem",
    "8": "2rem",
    "9": "2.25rem",
    "10": "2.5rem",
    "11": "2.75rem",
    "12": "3rem",
    "14": "3.5rem",
    "16": "4rem",
    "20": "5rem",
    "24": "6rem",
    "26": "6.5rem",
    "28": "7rem",
    "32": "8rem",
  },

  iconSize: {
    xs: "0.75rem",
    sm: "0.875rem",
    base: "1rem",
    lg: "1.25rem",
    xl: "1.5rem",
    "2xl": "1.75rem",
    "3xl": "2.5rem",
    "4xl": "3.25rem",
    "5xl": "4rem",
    "6xl": "4.5rem",
  },

  portraitWidth: {
    "2xs": "1.875rem",
    xs: "2.5rem",
    sm: "3.25rem",
    md: "4.5rem",
    lg: "11.25rem",
    xl: "13.75rem",
  },

  cardWidth: {
    xs: "4.5rem",
    sm: "7.5rem",
    md: "8.5rem",
    lg: "10.5rem",
    xl: "14rem",
    "2xl": "18rem",
    "3xl": "21.5rem",
    "4xl": "25.5rem",
  },

  tokenSize: {
    sm: "2rem",
    md: "2.375rem",
    lg: "2.75rem",
  },

  surface: {
    desk: "#091c24",
    chrome: "#102934",
    panel: "rgb(16 41 52 / 0.92)",
    panelSolid: "#102934",
    referenceCard: "#2b2f31",
    mapOcean: "#2b596b",
    mapLand: "#cbc4b0",
    mapMargin: "#fff0cc",
    manila: "#ffe9c5",
    manilaDeep: "#d6c8a8",
    securityPaper: "#e3e0cb",
    sticker: "#f2ede1",
    passportPageAllied: "#dde4d5",
    passportPageNeutral: "#e2dfd0",
    passportPageSoviet: "#e6dcd4",
    photoBackdrop: "#314143",
    photoBackdropEdge: "#172022",
    valiseFelt: "#1a2123",
    valiseWell: "#111618",
    liability: "#4d3417",
    passportAllied: "#153e2b",
    passportNeutral: "#1c3350",
    passportSoviet: "#63191d",
    passportCover: "var(--surface-passport-allied)",
    coverFoil: "#a7aeb5",
    blueprint: "#4a769e",
    blueprintDeep: "#365a7b",
    lagoon: "#047c82",
    vermilion: "#d93a22",
    saffron: "#f7b345",
    deskWood: "#782a20",
    deskWoodGrain: "#3d1416",
    ceramic: "#ece5d2",
    coffee: "#2a160c",
    ashtray: "#7d5a2a",
    cigar: "#6b4526",
    cigarBand: "#c9302a",
    ash: "#b9b6ae",
    vapor: "#f3efe6",
    table: "var(--surface-desk)",
    paper: "var(--surface-manila)",
  },

  ink: {
    primary: "#ffe9c5",
    muted: "#939da6",
    paper: "#101d26",
    paperMuted: "#575042",
    liability: "#d8a94e",
    stampAllied: "#1d4e6e",
    stampNeutral: "#2b4a3c",
    stampSoviet: "#96221c",
    passportFoil: "#d9b443",
    blueprint: "#f0f6fb",
    pencil: "#2b2b30",
  },

  border: {
    subtle: "rgb(226 220 200 / 0.12)",
    strong: "rgb(226 220 200 / 0.28)",
    paper: "rgb(28 25 21 / 0.22)",
    blueprint: "rgb(240 246 251 / 0.65)",
  },

  wash: {
    subtle: "rgb(226 220 200 / 0.05)",
  },

  line: {
    mapCrease: "rgb(229 223 208 / 0.48)",
  },

  region: {
    "north-america": "#853a96",
    "north-america-tint": "#ebe5f6",
    "south-america": "#095aa2",
    "south-america-tint": "#dceef5",
    europe: "#ffba13",
    "europe-tint": "#f8efd2",
    africa: "#08734a",
    "africa-tint": "#d9ece0",
    asia: "#f46912",
    "asia-tint": "#f4dfd3",
    "pacific-rim": "#d02331",
    "pacific-rim-tint": "#f6dce0",
  },

  affiliation: {
    medallion: "#1b1f1e",
    allied: "#48a4da",
    neutral: "#c8ccc2",
    soviet: "#df5430",
  },

  seat: {
    black: "#23272a",
    "black-rim": "#cfd4cd",
    green: "#2e7c5a",
    pink: "#c95a70",
    white: "#ede8d8",
    "white-rim": "#5d666e",
  },

  signal: {
    espionage: "#dc3222",
    espionageDeep: "#a82113",
    classified: "#f07d1a",
    classifiedDeep: "#b3540d",
    medusa: "#9cc41e",
    blueprint: "#4f93d1",
    attention: "#ffd84d",
    attentionHalo: "rgb(17 21 24 / 0.9)",
    positive: "#5fd0a0",
    warning: "#f0b23c",
    danger: "var(--signal-espionage)",
    dangerDeep: "var(--signal-espionage-deep)",
    accent: "var(--signal-medusa)",
    info: "var(--signal-blueprint)",
  },

  light: {
    lamp: "#ffe3ba",
    window: "#8fb4d9",
    room: "#2a3340",
    ember: "#ff7a2a",
  },

  shadow: {
    slip: "0 2px 4px rgb(0 0 0 / 0.35), 0 8px 20px rgb(0 0 0 / 0.4)",
    document: "0 24px 56px rgb(0 0 0 / 0.62), inset 0 0 40px rgb(87 72 48 / 0.16)",
    lifted: "0 12px 28px rgb(0 0 0 / 0.55)",
  },

  duration: {
    fast: "160ms",
    standard: "240ms",
    deliberate: "420ms",
  },

  ease: {
    mechanical: "cubic-bezier(0.2, 0.85, 0.25, 1)",
  },

  z: DEFAULT_Z_LAYERS,

  app: {
    bg: "var(--surface-desk)",
    text: "var(--ink-primary)",
    muted: "var(--ink-muted)",
    panel: "var(--surface-chrome)",
    panelText: "var(--ink-primary)",
    border: "var(--border-subtle)",
    accent: "var(--surface-manila)",
    accentInk: "var(--ink-paper)",
    error: "var(--signal-espionage)",
  },
});

export type FontSizeName = keyof typeof THEME.value.fontSize;
export type SpaceName = keyof typeof THEME.value.space;
export type IconSizeName = keyof typeof THEME.value.iconSize;
export type PortraitSize = keyof typeof THEME.value.portraitWidth;
export type CardSize = keyof typeof THEME.value.cardWidth;
export type TokenSizeName = keyof typeof THEME.value.tokenSize;

function parseRemMap<K extends string>(
  values: Readonly<Record<K, string>>,
  names: Readonly<Record<K, CssVarName>>,
): Record<K, number> {
  const byVar = new Map<string, string>(
    (Object.keys(values) as K[]).map((k) => [names[k], values[k]]),
  );
  const resolveRem = (raw: string, seen = new Set<string>()): number => {
    const alias = /^var\(\s*(--[a-z0-9-]+)\s*\)$/.exec(raw.trim())?.[1];
    if (alias) {
      if (seen.has(alias)) throw new Error(`Cyclic design token alias: ${alias}`);
      const target = byVar.get(alias);
      if (target === undefined) throw new Error(`Unknown design token alias: ${alias}`);
      seen.add(alias);
      return resolveRem(target, seen);
    }
    const parsed = Number(raw.replace(/rem$/, ""));
    if (!Number.isFinite(parsed)) throw new Error(`Expected rem value, got: ${raw}`);
    return parsed;
  };
  return Object.fromEntries(
    (Object.keys(values) as K[]).map((k) => [k, resolveRem(values[k])]),
  ) as Record<K, number>;
}

export const SEMANTIC_FONT_SIZE_ROLES = [
  "label",
  "telemetry",
  "control",
  "button",
  "body",
  "cardTitle",
  "sheetTitle",
  "overlayTitle",
  "display",
  "hero",
  "poster",
] as const satisfies readonly FontSizeName[];

export type SemanticFontSizeRole = (typeof SEMANTIC_FONT_SIZE_ROLES)[number];

export const SEMANTIC_FONT_SIZE_VARS: ReadonlySet<string> = new Set(
  SEMANTIC_FONT_SIZE_ROLES.map((role) => THEME.name.fontSize[role]),
);

export const RAW_FONT_SIZE_SCALE_VARS: ReadonlySet<string> = new Set(
  (Object.keys(THEME.name.fontSize) as FontSizeName[])
    .filter((key) => !(SEMANTIC_FONT_SIZE_ROLES as readonly string[]).includes(key))
    .map((key) => THEME.name.fontSize[key]),
);

export const FONT_SIZE_REM: Readonly<Record<FontSizeName, number>> = parseRemMap(
  THEME.value.fontSize,
  THEME.name.fontSize,
);
export const SPACE_REM: Readonly<Record<SpaceName, number>> = parseRemMap(
  THEME.value.space,
  THEME.name.space,
);
export const ICON_SIZE_REM: Readonly<Record<IconSizeName, number>> = parseRemMap(
  THEME.value.iconSize,
  THEME.name.iconSize,
);
export const PORTRAIT_WIDTH_REM: Readonly<Record<PortraitSize, number>> = parseRemMap(
  THEME.value.portraitWidth,
  THEME.name.portraitWidth,
);
export const CARD_WIDTH_REM: Readonly<Record<CardSize, number>> = parseRemMap(
  THEME.value.cardWidth,
  THEME.name.cardWidth,
);
export const TOKEN_SIZE_REM: Readonly<Record<TokenSizeName, number>> = parseRemMap(
  THEME.value.tokenSize,
  THEME.name.tokenSize,
);

export const PORTRAIT_ASPECT_RATIO = 5 / 6;

export const TAILWIND_THEME: Readonly<Record<string, CssVarName>> = {
  "--font-sans": THEME.name.font.ui,
  "--font-display": THEME.name.font.display,
  "--font-mono": THEME.name.font.typewriter,

  "--text-sm": THEME.name.fontSize.sm,
  "--text-base": THEME.name.fontSize.base,
  "--text-lg": THEME.name.fontSize.lg,
  "--text-xl": THEME.name.fontSize.xl,
  "--text-2xl": THEME.name.fontSize["2xl"],
  "--text-3xl": THEME.name.fontSize["3xl"],
  "--text-4xl": THEME.name.fontSize["4xl"],
  "--text-5xl": THEME.name.fontSize["5xl"],
  "--text-6xl": THEME.name.fontSize["6xl"],
  "--text-7xl": THEME.name.fontSize["7xl"],
  "--text-8xl": THEME.name.fontSize["8xl"],
  "--text-9xl": THEME.name.fontSize["9xl"],
  "--text-label": THEME.name.fontSize.label,
  "--text-telemetry": THEME.name.fontSize.telemetry,
  "--text-control": THEME.name.fontSize.control,
  "--text-button": THEME.name.fontSize.button,
  "--text-body": THEME.name.fontSize.body,
  "--text-card-title": THEME.name.fontSize.cardTitle,
  "--text-sheet-title": THEME.name.fontSize.sheetTitle,
  "--text-overlay-title": THEME.name.fontSize.overlayTitle,
  "--text-display": THEME.name.fontSize.display,
  "--text-hero": THEME.name.fontSize.hero,
  "--text-poster": THEME.name.fontSize.poster,

  "--color-desk": THEME.name.surface.desk,
  "--color-chrome": THEME.name.surface.chrome,
  "--color-panel": THEME.name.surface.panelSolid,
  "--color-manila": THEME.name.surface.manila,
  "--color-manila-deep": THEME.name.surface.manilaDeep,
  "--color-passport": THEME.name.surface.passportCover,
  "--color-passport-allied": THEME.name.surface.passportAllied,
  "--color-passport-neutral": THEME.name.surface.passportNeutral,
  "--color-passport-soviet": THEME.name.surface.passportSoviet,
  "--color-blueprint": THEME.name.surface.blueprint,

  "--color-ink": THEME.name.ink.primary,
  "--color-muted": THEME.name.ink.muted,
  "--color-paper-ink": THEME.name.ink.paper,
  "--color-paper-muted": THEME.name.ink.paperMuted,
  "--color-foil": THEME.name.ink.passportFoil,

  "--color-border": THEME.name.border.subtle,
  "--color-border-strong": THEME.name.border.strong,

  "--color-espionage": THEME.name.signal.espionage,
  "--color-classified": THEME.name.signal.classified,
  "--color-medusa": THEME.name.signal.medusa,
  "--color-attention": THEME.name.signal.attention,
  "--color-positive": THEME.name.signal.positive,
  "--color-warning": THEME.name.signal.warning,

  "--color-app": THEME.name.app.bg,
  "--color-app-ink": THEME.name.app.text,
  "--color-panel-ink": THEME.name.app.panelText,
  "--color-accent": THEME.name.app.accent,
  "--color-accent-ink": THEME.name.app.accentInk,
  "--color-error": THEME.name.app.error,
};

const GENERATED_HEADER = `/*
 * GENERATED FILE — DO NOT EDIT DIRECTLY.
 * Source of truth: apps/ui/src/lib/design/theme.ts
 * Regenerate with: bun run gen:theme
 */
`;

export function renderThemeCss(): string {
  return (
    GENERATED_HEADER +
    THEME.toCss({
      selector: "html[data-theme]",
      colorScheme: "dark",
      tailwindTheme: TAILWIND_THEME,
    })
  );
}
