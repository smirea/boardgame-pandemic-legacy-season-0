import type { Affiliation, PassportColor, RegionId } from "@repo/game";
import { cssVar, inkOn, type CssVarName } from "@stefan.inc/boardgame-engine";
import {
  readCssDurationMs,
  readCssNumber,
  readCssToken,
} from "@stefan.inc/boardgame-engine/browser";
import {
  CARD_WIDTH_REM,
  FONT_SIZE_REM,
  ICON_SIZE_REM,
  PORTRAIT_ASPECT_RATIO,
  PORTRAIT_WIDTH_REM,
  renderThemeCss,
  SPACE_REM,
  TAILWIND_THEME,
  THEME,
  TOKEN_SIZE_REM,
  type CardSize,
  type FontSizeName,
  type IconSizeName,
  type PortraitSize,
  type SpaceName,
  type TokenSizeName,
} from "./theme.ts";

export const FONT_TOKENS = THEME.name.font;
export const FONT_SIZE_TOKENS = THEME.name.fontSize;
export const FONT_SIZE_VARS = THEME.var.fontSize;
export const SPACE_TOKENS = THEME.name.space;
export const SPACE_VARS = THEME.var.space;
export const ICON_SIZE_TOKENS = THEME.name.iconSize;
export const ICON_SIZE_VARS = THEME.var.iconSize;
export const PORTRAIT_WIDTH_TOKENS = THEME.name.portraitWidth;
export const PORTRAIT_WIDTH_VARS = THEME.var.portraitWidth;
export const CARD_WIDTH_TOKENS = THEME.name.cardWidth;
export const CARD_WIDTH_VARS = THEME.var.cardWidth;
export const TOKEN_SIZE_TOKENS = THEME.name.tokenSize;
export const TOKEN_SIZE_VARS = THEME.var.tokenSize;
export const SURFACE_TOKENS = THEME.name.surface;
export const INK_TOKENS = THEME.name.ink;
export const SIGNAL_TOKENS = THEME.name.signal;
export const Z_TOKENS = THEME.name.z;

export const SCENE_TOKENS = {
  deskWood: THEME.name.surface.deskWood,
  deskWoodGrain: THEME.name.surface.deskWoodGrain,
  ceramic: THEME.name.surface.ceramic,
  coffee: THEME.name.surface.coffee,
  ashtray: THEME.name.surface.ashtray,
  cigar: THEME.name.surface.cigar,
  cigarBand: THEME.name.surface.cigarBand,
  ash: THEME.name.surface.ash,
  vapor: THEME.name.surface.vapor,
  pencil: THEME.name.ink.pencil,
  lamp: THEME.name.light.lamp,
  window: THEME.name.light.window,
  room: THEME.name.light.room,
  ember: THEME.name.light.ember,
} as const;

export const MOTION_TOKENS = {
  fast: THEME.name.duration.fast,
  standard: THEME.name.duration.standard,
  deliberate: THEME.name.duration.deliberate,
  easeMechanical: THEME.name.ease.mechanical,
} as const;

export const THEME_TOKENS = THEME;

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
    colorToken: THEME.name.region["north-america"],
    tintToken: THEME.name.region["north-america-tint"],
    patternId: "region-pattern-north-america",
    patternKind: "stripes",
  },
  "south-america": {
    label: "South America",
    colorToken: THEME.name.region["south-america"],
    tintToken: THEME.name.region["south-america-tint"],
    patternId: "region-pattern-south-america",
    patternKind: "chevrons",
  },
  europe: {
    label: "Europe",
    colorToken: THEME.name.region.europe,
    tintToken: THEME.name.region["europe-tint"],
    patternId: "region-pattern-europe",
    patternKind: "diamonds",
  },
  africa: {
    label: "Africa",
    colorToken: THEME.name.region.africa,
    tintToken: THEME.name.region["africa-tint"],
    patternId: "region-pattern-africa",
    patternKind: "crosses",
  },
  asia: {
    label: "Asia",
    colorToken: THEME.name.region.asia,
    tintToken: THEME.name.region["asia-tint"],
    patternId: "region-pattern-asia",
    patternKind: "scallops",
  },
  "pacific-rim": {
    label: "Pacific Rim",
    colorToken: THEME.name.region["pacific-rim"],
    tintToken: THEME.name.region["pacific-rim-tint"],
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
    colorToken: THEME.name.affiliation.allied,
    medallionToken: THEME.name.affiliation.medallion,
    passportCoverToken: THEME.name.surface.passportAllied,
    icon: "compass-star",
  },
  neutral: {
    label: "Neutral",
    colorToken: THEME.name.affiliation.neutral,
    medallionToken: THEME.name.affiliation.medallion,
    passportCoverToken: THEME.name.surface.passportNeutral,
    icon: "globe",
  },
  soviet: {
    label: "Soviet",
    colorToken: THEME.name.affiliation.soviet,
    medallionToken: THEME.name.affiliation.medallion,
    passportCoverToken: THEME.name.surface.passportSoviet,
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
    colorToken: THEME.name.seat.black,
    rimToken: THEME.name.seat["black-rim"],
  },
  green: {
    label: "Green",
    colorToken: THEME.name.seat.green,
    rimToken: null,
  },
  pink: {
    label: "Pink",
    colorToken: THEME.name.seat.pink,
    rimToken: null,
  },
  white: {
    label: "White",
    colorToken: THEME.name.seat.white,
    rimToken: THEME.name.seat["white-rim"],
  },
};

export type CssTokenName = CssVarName;

export function allThemeTokenNames(): CssTokenName[] {
  return THEME.entries.map((entry) => entry.name);
}

export function verifyThemeCss(cssText: string): CssTokenName[] {
  return THEME.verifyCss(cssText) as CssTokenName[];
}

export function rootFontSizePx(): number {
  if (typeof window === "undefined" || typeof document === "undefined") return 16;
  const parsed = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 16;
}

export function spacePx(name: SpaceName): number {
  return SPACE_REM[name] * rootFontSizePx();
}

export function remToPx(rem: number): number {
  return rem * rootFontSizePx();
}

export function pxToRem(px: number): string {
  return `${px / rootFontSizePx()}rem`;
}

export {
  CARD_WIDTH_REM,
  cssVar,
  FONT_SIZE_REM,
  ICON_SIZE_REM,
  inkOn,
  PORTRAIT_ASPECT_RATIO,
  PORTRAIT_WIDTH_REM,
  readCssDurationMs,
  readCssNumber,
  readCssToken,
  renderThemeCss,
  SPACE_REM,
  TAILWIND_THEME,
  THEME,
  TOKEN_SIZE_REM,
  type CardSize,
  type FontSizeName,
  type IconSizeName,
  type PortraitSize,
  type SpaceName,
  type TokenSizeName,
};
