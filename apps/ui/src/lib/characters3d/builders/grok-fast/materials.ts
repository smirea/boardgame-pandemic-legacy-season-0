import {
  CanvasTexture,
  DoubleSide,
  FrontSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  type Material,
  type Side,
} from "three";
import { makeCanvas, seeded } from "#lib/board/paint.ts";
import { printed } from "#lib/scene/three.ts";
import type { Palette } from "#lib/scene/palette.ts";

export const SKIN_TONES = {
  fair: 0xc9896e,
  olive: 0xa8744e,
  deep: 0x7a4e34,
  cool: 0xd4a58c,
} as const;

export const COAT_COLORS = {
  charcoal: 0x2c323a,
  navy: 0x1b2844,
  camel: 0x8d6a42,
  black: 0x16181c,
} as const;

export const HAIR_COLORS = {
  jet: 0x1c1612,
  chestnut: 0x4a2e24,
  auburn: 0x7a3b26,
  silver: 0xb5b0aa,
  blonde: 0xc6a56c,
} as const;

export const IRIS_COLORS = {
  hazel: 0x6d6a3c,
  grey: 0x7e868e,
  brown: 0x5c3c2a,
} as const;

export type SkinTone = keyof typeof SKIN_TONES;
export type CoatColor = keyof typeof COAT_COLORS;
export type HairColor = keyof typeof HAIR_COLORS;
export type IrisColor = keyof typeof IRIS_COLORS;

export type MatLib = {
  skin: MeshPhysicalMaterial;
  sclera: MeshPhysicalMaterial;
  iris: MeshStandardMaterial;
  pupil: MeshStandardMaterial;
  catch: MeshStandardMaterial;
  lash: MeshStandardMaterial;
  hair: MeshStandardMaterial;
  coat: MeshStandardMaterial;
  shirt: MeshStandardMaterial;
  tie: MeshStandardMaterial;
  trouser: MeshStandardMaterial;
  stocking: MeshStandardMaterial;
  shoe: MeshPhysicalMaterial;
  sole: MeshStandardMaterial;
  belt: MeshStandardMaterial;
  metal: MeshStandardMaterial;
  gold: MeshStandardMaterial;
  scarf: MeshStandardMaterial;
  hat: MeshStandardMaterial;
  hatBand: MeshStandardMaterial;
  fur: MeshStandardMaterial;
  strap: MeshStandardMaterial;
  nail: MeshStandardMaterial;
  lens: MeshStandardMaterial;
  shade: MeshStandardMaterial;
  watchFace: MeshStandardMaterial;
  all: Material[];
};

const css = (hex: number) => {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgb(${r}, ${g}, ${b})`;
};

function weave(base: number, thread: number): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const { canvas, context } = makeCanvas(size, size, 1);
  const random = seeded(base);
  context.fillStyle = css(base);
  context.fillRect(0, 0, size, size);
  context.strokeStyle = css(thread);
  for (let i = 0; i < size; i += 4) {
    context.globalAlpha = 0.18 + random() * 0.2;
    context.beginPath();
    context.moveTo(0, i);
    context.lineTo(size, i + (random() - 0.5) * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(i, 0);
    context.lineTo(i + (random() - 0.5) * 2, size);
    context.stroke();
  }
  context.globalAlpha = 1;
  const tex = printed(canvas, 4);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function grain(base: number): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const { canvas, context } = makeCanvas(size, size, 1);
  const random = seeded(base + 17);
  context.fillStyle = css(base);
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const shade = random() > 0.5 ? 255 : 0;
    context.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${0.03 + random() * 0.05})`;
    context.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
  }
  const tex = printed(canvas, 4);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function standard(
  color: number,
  roughness: number,
  metalness: number,
  map: CanvasTexture | null,
  side: Side = FrontSide,
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...(map ? { map } : {}),
    vertexColors: true,
    side,
  });
}

export function createMaterials(palette: Palette): MatLib {
  const wool = weave(0x8a8680, 0x3a3834);
  const leather = grain(0x6a5a48);
  const skinPore = grain(0xc8a090);
  const skin = new MeshPhysicalMaterial({
    color: SKIN_TONES.fair,
    roughness: 0.58,
    metalness: 0,
    ...(skinPore ? { map: skinPore } : {}),
    vertexColors: true,
    sheen: 0.35,
    sheenRoughness: 0.55,
    sheenColor: 0xffc2b4,
    clearcoat: 0.08,
    clearcoatRoughness: 0.6,
  });
  const shoe = new MeshPhysicalMaterial({
    color: 0x2a211c,
    roughness: 0.42,
    metalness: 0.08,
    ...(leather ? { map: leather } : {}),
    vertexColors: true,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
  });
  const sclera = new MeshPhysicalMaterial({
    color: 0xe7e2da,
    roughness: 0.22,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.15,
    vertexColors: true,
  });
  const mats: MatLib = {
    skin,
    sclera,
    iris: standard(IRIS_COLORS.hazel, 0.28, 0.02, null),
    pupil: standard(0x0c0c0e, 0.3, 0, null),
    catch: standard(0xfff8f0, 0.15, 0, null),
    lash: standard(0x1a1410, 0.6, 0, null),
    hair: standard(HAIR_COLORS.jet, 0.55, 0.04, grain(0x2a241e), DoubleSide),
    coat: standard(COAT_COLORS.charcoal, 0.86, 0.02, wool, DoubleSide),
    shirt: standard(0xe4ddd0, 0.78, 0, weave(0xd8d2c6, 0xeee8dc)),
    tie: standard(0x6a2030, 0.7, 0.04, weave(0x5a1828, 0x8a3040)),
    trouser: standard(0x23272e, 0.88, 0.02, wool),
    stocking: standard(0xc49a84, 0.5, 0.02, skinPore),
    shoe,
    sole: standard(0x171412, 0.9, 0, null),
    belt: standard(0x2a221c, 0.55, 0.06, leather),
    metal: standard(0xc5c8ce, 0.22, 0.86, null),
    gold: standard(0xd9b443, 0.28, 0.82, null),
    scarf: standard(0x6e2432, 0.84, 0.02, wool, DoubleSide),
    hat: standard(0x3c342c, 0.8, 0.03, grain(0x4a4036), DoubleSide),
    hatBand: standard(0x1c1e22, 0.5, 0.1, null),
    fur: standard(0x6e665c, 0.92, 0, grain(0x8a8074), DoubleSide),
    strap: standard(0x4a3428, 0.62, 0.05, leather),
    nail: standard(0xe6c4b4, 0.35, 0.04, null),
    lens: standard(0xc5d0d8, 0.05, 0.04, null),
    shade: standard(0x1a1c20, 0.12, 0.4, null),
    watchFace: standard(0xefeae2, 0.25, 0.1, null),
    all: [],
  };
  mats.gold.color.set(palette.foil);
  mats.metal.color.set(palette.steel);
  mats.lens.transparent = true;
  mats.lens.opacity = 0.28;
  mats.shade.transparent = true;
  mats.shade.opacity = 0.78;
  const all: Material[] = [];
  for (const value of Object.values(mats)) {
    if (value instanceof MeshStandardMaterial) all.push(value);
  }
  mats.all = all;
  return mats;
}

export function applySkinTone(mats: MatLib, tone: SkinTone) {
  mats.skin.color.setHex(SKIN_TONES[tone]);
  const stocking = tone === "deep" ? 0x6a4030 : tone === "olive" ? 0xb48468 : tone === "cool" ? 0xd2b09a : 0xc49886;
  mats.stocking.color.setHex(stocking);
}

export function applyCoatColor(mats: MatLib, color: CoatColor) {
  mats.coat.color.setHex(COAT_COLORS[color]);
}

export function applyHairColor(mats: MatLib, color: HairColor) {
  mats.hair.color.setHex(HAIR_COLORS[color]);
  mats.lash.color.setHex(HAIR_COLORS[color]);
}

export function applyIris(mats: MatLib, color: IrisColor) {
  mats.iris.color.setHex(IRIS_COLORS[color]);
}

export function disposeMaterials(mats: MatLib) {
  const textures = new Set<CanvasTexture>();
  for (const material of mats.all) {
    const mapped = material as MeshStandardMaterial;
    if (mapped.map) textures.add(mapped.map as CanvasTexture);
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
}
