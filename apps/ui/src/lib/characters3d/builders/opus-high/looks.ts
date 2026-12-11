import { Color, DoubleSide, MeshPhysicalMaterial, type Material } from "three";
import type { BuilderExtraControl, CharacterGender } from "../../types.ts";

export const SKIN_TONES = {
  porcelain: { label: "Porcelain", color: 0xe9c6ae },
  olive: { label: "Olive", color: 0xc79a73 },
  bronze: { label: "Bronze", color: 0x9a6846 },
  umber: { label: "Umber", color: 0x5f3e2b },
} as const;

export const HAIR_COLORS = {
  chestnut: { label: "Chestnut", color: 0x4e2c1a },
  espresso: { label: "Espresso", color: 0x1f1510 },
  auburn: { label: "Auburn", color: 0x7a3218 },
  platinum: { label: "Platinum", color: 0xd9c8a2 },
  silver: { label: "Silver fox", color: 0x9d9a95 },
} as const;

type Cloth = { coat: number; trousers: number; scarf: number; scarfSilk: number };

export const OUTFITS: Record<string, { label: string; male: Cloth; female: Cloth }> = {
  charcoal: {
    label: "Charcoal & oxblood",
    male: { coat: 0x3e3f44, trousers: 0x27282d, scarf: 0x7c1d22, scarfSilk: 0x8f2027 },
    female: { coat: 0x46474d, trousers: 0x27282d, scarf: 0x7c1d22, scarfSilk: 0xa3262e },
  },
  camel: {
    label: "Camel & navy",
    male: { coat: 0xa9835a, trousers: 0x3b352f, scarf: 0x253252, scarfSilk: 0x253252 },
    female: { coat: 0xb48c5f, trousers: 0x3b352f, scarf: 0x253252, scarfSilk: 0x2c3b63 },
  },
  navy: {
    label: "Navy & ivory",
    male: { coat: 0x222b3f, trousers: 0x1d2130, scarf: 0xcdbf9d, scarfSilk: 0xd8cbb0 },
    female: { coat: 0x26304a, trousers: 0x1d2130, scarf: 0xcdbf9d, scarfSilk: 0xe2d6bd },
  },
  claret: {
    label: "Claret & cream",
    male: { coat: 0x5e1c25, trousers: 0x2a2326, scarf: 0xd9d0bf, scarfSilk: 0xe6dccb },
    female: { coat: 0x6f1f2b, trousers: 0x2a2326, scarf: 0xd9d0bf, scarfSilk: 0xefe4d0 },
  },
};

export const EYEWEAR = {
  none: { label: "None" },
  browline: { label: "Browline specs" },
  aviators: { label: "Aviator shades" },
} as const;

export type EyewearId = keyof typeof EYEWEAR;

export const EXTRA_CONTROLS: readonly BuilderExtraControl[] = [
  {
    kind: "choice",
    id: "outfit",
    label: "Cloth",
    options: Object.entries(OUTFITS).map(([id, o]) => ({ id, label: o.label })),
    defaultValue: "charcoal",
  },
  {
    kind: "choice",
    id: "skin",
    label: "Skin tone",
    options: Object.entries(SKIN_TONES).map(([id, o]) => ({ id, label: o.label })),
    defaultValue: "porcelain",
  },
  {
    kind: "choice",
    id: "hairColor",
    label: "Hair colour",
    options: Object.entries(HAIR_COLORS).map(([id, o]) => ({ id, label: o.label })),
    defaultValue: "chestnut",
  },
  {
    kind: "choice",
    id: "eyewear",
    label: "Eyewear",
    options: Object.entries(EYEWEAR).map(([id, o]) => ({ id, label: o.label })),
    defaultValue: "none",
  },
  { kind: "toggle", id: "gloves", label: "Leather gloves", defaultValue: false },
];

function pick<T extends Record<string, unknown>>(table: T, value: unknown, fallback: keyof T): T[keyof T] {
  return (typeof value === "string" && value in table ? table[value as keyof T] : table[fallback]) as T[keyof T];
}

/** One physically-based material per Blender slot, retinted live from the wardrobe extras. */
export class Wardrobe {
  readonly mats = new Map<string, MeshPhysicalMaterial>();

  constructor() {
    const make = (name: string, params: ConstructorParameters<typeof MeshPhysicalMaterial>[0]) => {
      const m = new MeshPhysicalMaterial(params);
      m.name = name;
      this.mats.set(name, m);
    };
    make("skin", { roughness: 0.52, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new Color(0xffc4a8), specularIntensity: 0.42, vertexColors: true });
    make("hands", { roughness: 0.55, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new Color(0xffc4a8), specularIntensity: 0.4, vertexColors: true });
    make("eye", { roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, vertexColors: true });
    make("brow", { roughness: 0.7 });
    make("hair", { roughness: 0.36, sheen: 0.55, sheenRoughness: 0.35, specularIntensity: 0.55 });
    make("coat", { roughness: 0.9, sheen: 0.75, sheenRoughness: 0.55 });
    make("button", { color: 0x2a1d16, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    make("shirt", { color: 0xf0ebe0, roughness: 0.72, sheen: 0.3 });
    make("tie", { roughness: 0.45, sheen: 0.5, sheenRoughness: 0.3, vertexColors: true });
    make("trousers", { roughness: 0.86, sheen: 0.5, sheenRoughness: 0.6 });
    make("stocking", { roughness: 0.42, sheen: 0.8, sheenRoughness: 0.32, specularIntensity: 0.6 });
    make("shoe", { color: 0x0f0d0d, roughness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.12 });
    make("scarf", { roughness: 0.88, sheen: 0.8, sheenRoughness: 0.5 });
    make("felt", { color: 0x4a3c31, roughness: 0.82, sheen: 0.9, sheenRoughness: 0.6, sheenColor: new Color(0x8a7462) });
    make("hatband", { color: 0x161314, roughness: 0.5, sheen: 0.6, sheenRoughness: 0.3 });
    make("karakul", { color: 0x2b2522, roughness: 0.95, sheen: 1, sheenRoughness: 0.7, sheenColor: new Color(0x6d625a) });
    make("gold", { color: 0xd8b064, roughness: 0.24, metalness: 1 });
    make("watch_strap", { color: 0x3a2214, roughness: 0.55, clearcoat: 0.3 });
    make("watch_dial", { color: 0xf1e8d2, roughness: 0.38 });
    make("watch_hands", { color: 0x111216, roughness: 0.3, metalness: 0.6 });
    make("enamel", { color: 0x9c1520, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
    make("pearl", { color: 0xf2ece0, roughness: 0.22, sheen: 1, sheenColor: new Color(0xd8e4ff), iridescence: 0.6, clearcoat: 0.6 });
    make("frame_acetate", { color: 0x141012, roughness: 0.25, clearcoat: 0.8 });
    make("frame_metal", { color: 0xcaa767, roughness: 0.22, metalness: 1 });
    make("lens_clear", { color: 0xf4f8ff, roughness: 0.04, transmission: 0, transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide });
    make("lens_shade", { color: 0x1e2a22, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.82, depthWrite: false, side: DoubleSide });
  }

  material(name: string): MeshPhysicalMaterial {
    const m = this.mats.get(name);
    if (!m) throw new Error(`opus-high: no wardrobe material for slot "${name}"`);
    return m;
  }

  apply(gender: CharacterGender, extras: Record<string, string | boolean>): void {
    const skin = new Color(pick(SKIN_TONES, extras.skin, "porcelain").color);
    const hair = new Color(pick(HAIR_COLORS, extras.hairColor, "chestnut").color);
    const cloth = pick(OUTFITS, extras.outfit, "charcoal")[gender];
    this.material("skin").color.copy(skin);
    const hands = this.material("hands");
    if (extras.gloves === true) {
      hands.color.setHex(0x1a1513);
      hands.roughness = 0.42;
      hands.sheen = 0.2;
      hands.clearcoat = 0.35;
    } else {
      hands.color.copy(skin);
      hands.roughness = 0.55;
      hands.sheen = 0.3;
      hands.clearcoat = 0;
    }
    this.material("hair").color.copy(hair);
    this.material("hair").sheenColor.copy(hair).lerp(new Color(0xffffff), 0.35);
    this.material("brow").color.copy(hair).multiplyScalar(0.8);
    const coat = this.material("coat");
    coat.color.setHex(cloth.coat);
    coat.sheenColor.setHex(cloth.coat).lerp(new Color(0xffffff), 0.3);
    const trousers = this.material("trousers");
    trousers.color.setHex(cloth.trousers);
    trousers.sheenColor.setHex(cloth.trousers).lerp(new Color(0xffffff), 0.25);
    const scarf = this.material("scarf");
    const scarfHex = gender === "female" ? cloth.scarfSilk : cloth.scarf;
    scarf.color.setHex(scarfHex);
    scarf.sheenColor.setHex(scarfHex).lerp(new Color(0xffffff), 0.4);
    scarf.roughness = gender === "female" ? 0.4 : 0.9;
    const stocking = this.material("stocking");
    stocking.color.copy(skin).lerp(new Color(0x6e4c38), 0.28);
    stocking.sheenColor.copy(skin).lerp(new Color(0xffffff), 0.5);
  }

  dispose(): void {
    for (const m of this.mats.values()) m.dispose();
  }

  all(): Material[] {
    return [...this.mats.values()];
  }
}
