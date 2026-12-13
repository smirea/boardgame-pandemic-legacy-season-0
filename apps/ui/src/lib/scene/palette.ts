import type { Affiliation, PassportColor, RegionId } from "@repo/game";
import {
  AFFILIATION_TOKENS,
  FONT_TOKENS,
  INK_TOKENS,
  readCssToken,
  REGION_TOKENS,
  SCENE_TOKENS,
  SEAT_TOKENS,
  SIGNAL_TOKENS,
  SURFACE_TOKENS,
} from "#lib/design/tokens.ts";

const each = <Key extends string, Value>(keys: readonly Key[], read: (key: Key) => Value) =>
  Object.fromEntries(keys.map((key) => [key, read(key)])) as Record<Key, Value>;

/**
 * Canvas painters and three.js materials cannot read `var(--token)`, so the scene resolves every colour and
 * font it uses once, here, from the same tokens the DOM uses.
 */
export function readPalette() {
  const regions = Object.keys(REGION_TOKENS) as RegionId[];
  const affiliations = Object.keys(AFFILIATION_TOKENS) as Affiliation[];
  const seats = Object.keys(SEAT_TOKENS) as PassportColor[];
  const scene = each(Object.keys(SCENE_TOKENS) as (keyof typeof SCENE_TOKENS)[], (name) =>
    readCssToken(SCENE_TOKENS[name]),
  );
  return {
    ...scene,
    ocean: readCssToken(SURFACE_TOKENS.mapOcean),
    land: readCssToken(SURFACE_TOKENS.mapLand),
    margin: readCssToken(SURFACE_TOKENS.mapMargin),
    manila: readCssToken(SURFACE_TOKENS.manila),
    manilaDeep: readCssToken(SURFACE_TOKENS.manilaDeep),
    securityPaper: readCssToken(SURFACE_TOKENS.securityPaper),
    sticker: readCssToken(SURFACE_TOKENS.sticker),
    passportPage: {
      allied: readCssToken(SURFACE_TOKENS.passportPageAllied),
      neutral: readCssToken(SURFACE_TOKENS.passportPageNeutral),
      soviet: readCssToken(SURFACE_TOKENS.passportPageSoviet),
    },
    photoBackdrop: readCssToken(SURFACE_TOKENS.photoBackdrop),
    photoBackdropEdge: readCssToken(SURFACE_TOKENS.photoBackdropEdge),
    valiseFelt: readCssToken(SURFACE_TOKENS.valiseFelt),
    valiseWell: readCssToken(SURFACE_TOKENS.valiseWell),
    stampInk: {
      allied: readCssToken(INK_TOKENS.stampAllied),
      neutral: readCssToken(INK_TOKENS.stampNeutral),
      soviet: readCssToken(INK_TOKENS.stampSoviet),
    },
    ink: readCssToken(INK_TOKENS.paper),
    inkMuted: readCssToken(INK_TOKENS.paperMuted),
    foil: readCssToken(INK_TOKENS.passportFoil),
    steel: readCssToken(SURFACE_TOKENS.coverFoil),
    stampBlue: readCssToken(SURFACE_TOKENS.blueprintDeep),
    blueprint: readCssToken(SIGNAL_TOKENS.blueprint),
    blueprintSurface: readCssToken(SURFACE_TOKENS.blueprint),
    blueprintInk: readCssToken(INK_TOKENS.blueprint),
    stamp: readCssToken(SIGNAL_TOKENS.espionage),
    stampDeep: readCssToken(SIGNAL_TOKENS.espionageDeep),
    classified: readCssToken(SIGNAL_TOKENS.classified),
    classifiedDeep: readCssToken(SIGNAL_TOKENS.classifiedDeep),
    medusa: readCssToken(SIGNAL_TOKENS.medusa),
    attention: readCssToken(SIGNAL_TOKENS.attention),
    positive: readCssToken(SIGNAL_TOKENS.positive),
    warning: readCssToken(SIGNAL_TOKENS.warning),
    liability: readCssToken(SURFACE_TOKENS.liability),
    liabilityInk: readCssToken(INK_TOKENS.liability),
    referenceCard: readCssToken(SURFACE_TOKENS.referenceCard),
    medallion: readCssToken(AFFILIATION_TOKENS.allied.medallionToken),
    region: each(regions, (id) => ({
      color: readCssToken(REGION_TOKENS[id].colorToken),
      tint: readCssToken(REGION_TOKENS[id].tintToken),
      pattern: REGION_TOKENS[id].patternKind,
      label: REGION_TOKENS[id].label,
    })),
    affiliation: each(affiliations, (id) => ({
      color: readCssToken(AFFILIATION_TOKENS[id].colorToken),
      cover: readCssToken(AFFILIATION_TOKENS[id].passportCoverToken),
      icon: AFFILIATION_TOKENS[id].icon,
      label: AFFILIATION_TOKENS[id].label,
    })),
    seat: each(seats, (id) => ({
      color: readCssToken(SEAT_TOKENS[id].colorToken),
      rim: SEAT_TOKENS[id].rimToken ? readCssToken(SEAT_TOKENS[id].rimToken) : null,
      label: SEAT_TOKENS[id].label,
    })),
    font: {
      display: readCssToken(FONT_TOKENS.display),
      typewriter: readCssToken(FONT_TOKENS.typewriter),
      ui: readCssToken(FONT_TOKENS.ui),
    },
  };
}

export type Palette = ReturnType<typeof readPalette>;

/** Canvas text silently falls back to a system face when the webfont has not loaded, so wait for every weight a painter uses. */
export async function loadPaintFonts(palette: Palette): Promise<void> {
  const faces = [
    `600 20px ${palette.font.display}`,
    `700 20px ${palette.font.display}`,
    `800 20px ${palette.font.display}`,
    `400 20px ${palette.font.typewriter}`,
    `700 20px ${palette.font.typewriter}`,
    `500 20px ${palette.font.ui}`,
  ];
  await Promise.all(faces.map((face) => document.fonts.load(face)));
}
