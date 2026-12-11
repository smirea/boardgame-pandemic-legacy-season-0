import type { Affiliation, PassportColor, RegionId } from "@repo/game";
import {
  createCssTokenBridge,
  cssVar,
  inkOn,
  verifyCssHasTokens,
} from "@stefan.inc/boardgame-engine";
import type { CssVarName } from "@stefan.inc/boardgame-engine";
import {
  readCssDurationMs,
  readCssNumber,
  readCssToken,
} from "@stefan.inc/boardgame-engine/browser";

/**
 * Typed semantic token registry bridged to `src/routes/theme.css`.
 * Keep raw colors, font families, and z-index values in `theme.css` alone;
 * UI components, SVGs, and canvas layers reference these semantic token names.
 */

export const FONT_TOKENS = {
  ui: "--font-ui",
  display: "--font-display",
  typewriter: "--font-typewriter",
} as const;

export const FONT_SIZE_TOKENS = {
  xs: "--font-size-xs",
  sm: "--font-size-sm",
  base: "--font-size-base",
  lg: "--font-size-lg",
  xl: "--font-size-xl",
  "2xl": "--font-size-2xl",
  "3xl": "--font-size-3xl",
  "4xl": "--font-size-4xl",
  "5xl": "--font-size-5xl",
  "6xl": "--font-size-6xl",
  "7xl": "--font-size-7xl",
  "8xl": "--font-size-8xl",
  "9xl": "--font-size-9xl",
} as const;

export const SURFACE_TOKENS = {
  desk: "--surface-desk",
  chrome: "--surface-chrome",
  panel: "--surface-panel",
  panelSolid: "--surface-panel-solid",
  referenceCard: "--surface-reference-card",
  mapOcean: "--surface-map-ocean",
  mapLand: "--surface-map-land",
  mapMargin: "--surface-map-margin",
  manila: "--surface-manila",
  manilaDeep: "--surface-manila-deep",
  securityPaper: "--surface-security-paper",
  sticker: "--surface-sticker",
  passportPageAllied: "--surface-passport-page-allied",
  passportPageNeutral: "--surface-passport-page-neutral",
  passportPageSoviet: "--surface-passport-page-soviet",
  photoBackdrop: "--surface-photo-backdrop",
  photoBackdropEdge: "--surface-photo-backdrop-edge",
  valiseFelt: "--surface-valise-felt",
  valiseWell: "--surface-valise-well",
  liability: "--surface-liability",
  passportAllied: "--surface-passport-allied",
  passportNeutral: "--surface-passport-neutral",
  passportSoviet: "--surface-passport-soviet",
  passportCover: "--surface-passport-cover",
  coverFoil: "--surface-cover-foil",
  blueprint: "--surface-blueprint",
  blueprintDeep: "--surface-blueprint-deep",
} as const;

export const INK_TOKENS = {
  primary: "--ink-primary",
  muted: "--ink-muted",
  paper: "--ink-paper",
  paperMuted: "--ink-paper-muted",
  liability: "--ink-liability",
  stampAllied: "--ink-stamp-allied",
  stampNeutral: "--ink-stamp-neutral",
  stampSoviet: "--ink-stamp-soviet",
  passportFoil: "--ink-passport-foil",
  blueprint: "--ink-blueprint",
} as const;

export const SIGNAL_TOKENS = {
  espionage: "--signal-espionage",
  espionageDeep: "--signal-espionage-deep",
  classified: "--signal-classified",
  classifiedDeep: "--signal-classified-deep",
  medusa: "--signal-medusa",
  blueprint: "--signal-blueprint",
  attention: "--signal-attention",
  attentionHalo: "--signal-attention-halo",
  positive: "--signal-positive",
  warning: "--signal-warning",
} as const;

export const SCENE_TOKENS = {
  deskWood: "--surface-desk-wood",
  deskWoodGrain: "--surface-desk-wood-grain",
  ceramic: "--surface-ceramic",
  coffee: "--surface-coffee",
  ashtray: "--surface-ashtray",
  cigar: "--surface-cigar",
  cigarBand: "--surface-cigar-band",
  ash: "--surface-ash",
  vapor: "--surface-vapor",
  pencil: "--ink-pencil",
  lamp: "--light-lamp",
  window: "--light-window",
  room: "--light-room",
  ember: "--light-ember",
} as const;

export const MOTION_TOKENS = {
  fast: "--duration-fast",
  standard: "--duration-standard",
  deliberate: "--duration-deliberate",
  easeMechanical: "--ease-mechanical",
} as const;

export const Z_TOKENS = {
  hud: "--z-hud",
  dock: "--z-dock",
  ring: "--z-ring",
  pick: "--z-pick",
  draw: "--z-draw",
  show: "--z-show",
  hover: "--z-hover",
  bar: "--z-bar",
  cover: "--z-cover",
  menu: "--z-menu",
  host: "--z-host",
  flight: "--z-flight",
  tooltip: "--z-tooltip",
  ping: "--z-ping",
} as const;

export const THEME_TOKENS = createCssTokenBridge({
  font: FONT_TOKENS,
  fontSize: FONT_SIZE_TOKENS,
  surface: SURFACE_TOKENS,
  ink: INK_TOKENS,
  signal: SIGNAL_TOKENS,
  scene: SCENE_TOKENS,
  motion: MOTION_TOKENS,
  z: Z_TOKENS,
});

export type RegionPatternKind = "stripes" | "chevrons" | "diamonds" | "crosses" | "scallops" | "waves";

export type RegionVisualToken = {
  label: string;
  colorToken: `--region-${RegionId}`;
  tintToken: `--region-${RegionId}-tint`;
  patternId: `region-pattern-${RegionId}`;
  patternKind: RegionPatternKind;
};

export const REGION_TOKENS: Record<RegionId, RegionVisualToken> = {
  "north-america": {
    label: "North America",
    colorToken: "--region-north-america",
    tintToken: "--region-north-america-tint",
    patternId: "region-pattern-north-america",
    patternKind: "stripes",
  },
  "south-america": {
    label: "South America",
    colorToken: "--region-south-america",
    tintToken: "--region-south-america-tint",
    patternId: "region-pattern-south-america",
    patternKind: "chevrons",
  },
  europe: {
    label: "Europe",
    colorToken: "--region-europe",
    tintToken: "--region-europe-tint",
    patternId: "region-pattern-europe",
    patternKind: "diamonds",
  },
  africa: {
    label: "Africa",
    colorToken: "--region-africa",
    tintToken: "--region-africa-tint",
    patternId: "region-pattern-africa",
    patternKind: "crosses",
  },
  asia: {
    label: "Asia",
    colorToken: "--region-asia",
    tintToken: "--region-asia-tint",
    patternId: "region-pattern-asia",
    patternKind: "scallops",
  },
  "pacific-rim": {
    label: "Pacific Rim",
    colorToken: "--region-pacific-rim",
    tintToken: "--region-pacific-rim-tint",
    patternId: "region-pattern-pacific-rim",
    patternKind: "waves",
  },
};

export type AffiliationIconKind = "compass-star" | "globe" | "hammer-sickle";

export type AffiliationVisualToken = {
  label: string;
  colorToken: `--affiliation-${Affiliation}`;
  medallionToken: "--affiliation-medallion";
  passportCoverToken: `--surface-passport-${Affiliation}`;
  icon: AffiliationIconKind;
};

export const AFFILIATION_TOKENS: Record<Affiliation, AffiliationVisualToken> = {
  allied: {
    label: "Allied",
    colorToken: "--affiliation-allied",
    medallionToken: "--affiliation-medallion",
    passportCoverToken: "--surface-passport-allied",
    icon: "compass-star",
  },
  neutral: {
    label: "Neutral",
    colorToken: "--affiliation-neutral",
    medallionToken: "--affiliation-medallion",
    passportCoverToken: "--surface-passport-neutral",
    icon: "globe",
  },
  soviet: {
    label: "Soviet",
    colorToken: "--affiliation-soviet",
    medallionToken: "--affiliation-medallion",
    passportCoverToken: "--surface-passport-soviet",
    icon: "hammer-sickle",
  },
};

export type SeatVisualToken = {
  label: string;
  colorToken: `--seat-${PassportColor}`;
  rimToken: `--seat-${PassportColor}-rim` | null;
};

export const SEAT_TOKENS: Record<PassportColor, SeatVisualToken> = {
  black: {
    label: "Black",
    colorToken: "--seat-black",
    rimToken: "--seat-black-rim",
  },
  green: {
    label: "Green",
    colorToken: "--seat-green",
    rimToken: null,
  },
  pink: {
    label: "Pink",
    colorToken: "--seat-pink",
    rimToken: null,
  },
  white: {
    label: "White",
    colorToken: "--seat-white",
    rimToken: "--seat-white-rim",
  },
};

export type CssTokenName = CssVarName;

export function allThemeTokenNames(): CssTokenName[] {
  const names = new Set<CssTokenName>(THEME_TOKENS.allNames);
  for (const region of Object.values(REGION_TOKENS)) {
    names.add(region.colorToken);
    names.add(region.tintToken);
  }
  for (const affiliation of Object.values(AFFILIATION_TOKENS)) {
    names.add(affiliation.colorToken);
    names.add(affiliation.medallionToken);
    names.add(affiliation.passportCoverToken);
  }
  for (const seat of Object.values(SEAT_TOKENS)) {
    names.add(seat.colorToken);
    if (seat.rimToken) names.add(seat.rimToken);
  }
  return [...names];
}

export function verifyThemeCss(cssText: string): CssTokenName[] {
  return verifyCssHasTokens(allThemeTokenNames(), cssText);
}

export { cssVar, inkOn, readCssDurationMs, readCssNumber, readCssToken };
