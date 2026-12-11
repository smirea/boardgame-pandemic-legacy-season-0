import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  type MeshStandardMaterialParameters,
} from "three";
import type { CharacterGender } from "../../types.ts";

export const profiles = {
  male: {
    height: 1.78, head: 1.648, skullX: 1.02, skullY: 1, skullZ: 1.04,
    shoulder: 0.179, chest: 1.282, pelvis: 0.933, waist: 1.129, coatHem: 0.817,
    hip: 0.094, elbow: 1.142, wrist: 0.91, knee: 0.493, ankle: 0.075,
    skin: 0xc3886b, flush: 0xb8745b, upperLip: 0x885348, lowerLip: 0xaa6858,
    iris: 0x494e3b, hair: 0x312720, hairSheen: 0x524037,
    cloth: 0x807059, clothDark: 0x655641, seams: 0x9b8669,
    trouser: 0x33373a, foot: 0.99, scarf: 0x702f36, scarfStripe: 0xc78865,
  },
  female: {
    height: 1.68, head: 1.558, skullX: 0.91, skullY: 0.924, skullZ: 0.94,
    shoulder: 0.154, chest: 1.227, pelvis: 0.91, waist: 1.075, coatHem: 0.868,
    hip: 0.083, elbow: 1.096, wrist: 0.883, knee: 0.491, ankle: 0.074,
    skin: 0xac7055, flush: 0xa46550, upperLip: 0x823c3c, lowerLip: 0xa25450,
    iris: 0x674630, hair: 0x332521, hairSheen: 0x614034,
    cloth: 0x37595a, clothDark: 0x294647, seams: 0x587675,
    trouser: 0x2d484a, foot: 0.85, scarf: 0x9f5c3d, scarfStripe: 0xe5bb84,
  },
} satisfies Record<CharacterGender, Record<string, number>>;

export type Profile = (typeof profiles)[CharacterGender];

function wovenBump() {
  const size = 64;
  const bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = Math.sin(x * Math.PI / 2);
      const weft = Math.sin(y * Math.PI / 2 + Math.PI / 2);
      const twill = Math.sin((x - y * 2) * Math.PI / 4);
      const grain = ((x * 37 ^ y * 71 ^ x * y * 13) & 15) - 7.5;
      const height = 128 + 22 * warp + 19 * weft + 29 * twill + grain;
      const offset = (x + y * size) * 4;
      bytes.fill(height, offset, offset + 3);
      bytes[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(bytes, size, size, RGBAFormat);
  texture.name = "Worsted twill";
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(6, 4);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function makeMaterials(profile: Profile) {
  const weave = wovenBump();
  const material = (
    name: string, color: number, roughness: number, properties?: MeshStandardMaterialParameters,
  ) => new MeshStandardMaterial({ name, color, roughness, ...properties });
  const wool = (name: string, color: number, bumpScale = 0.00085) =>
    material(name, color, 0.9, { bumpMap: weave, bumpScale });

  const cloth = {
    coat: wool("Worsted wool", profile.cloth),
    facing: wool("Turned wool facing", profile.clothDark),
    seam: wool("Topstitch thread", profile.seams),
    lower: wool("Press-fold tailoring", profile.trouser),
    scarf: wool("Silk and wool scarf", profile.scarf, 0.0004),
    scarfStripe: material("Woven scarf border", profile.scarfStripe, 0.66),
    shirt: wool("Ivory poplin", 0xd6ccae, 0.00035),
    tie: wool("Printed necktie", 0x562b32, 0.0004),
    hat: wool("Charcoal rabbit felt", 0x47413b, 0.0007),
    beret: wool("Bottle-green wool felt", 0x353c32, 0.0007),
    ribbon: wool("Silk grosgrain", 0x2e2927, 0.00045),
    leather: material("Polished cordovan", 0x332521, 0.33),
    sole: material("Stacked leather sole", 0x241d1b, 0.76),
    lining: material("Pigskin lining", 0x665447, 0.63),
    horn: material("Tortoiseshell horn", 0x48342b, 0.36),
    brass: material("Brushed brass", 0xb99151, 0.37, { metalness: 0.72 }),
    enamel: material("Oxide-red enamel", 0x753b34, 0.3, { metalness: 0.24 }),
    dial: material("Watch dial", 0xe0d1a1, 0.26),
    stocking: material("Smoked nylon", 0x795a4d, 0.85),
  };
  const face = {
    skin: material("Skin", profile.skin, 0.68),
    complexion: material("Face complexion", profile.skin, 0.71, { vertexColors: true }),
    flush: material("Waterline and ear", profile.flush, 0.68),
    upperLip: material("Upper lip", profile.upperLip, 0.66),
    lowerLip: material("Lower lip", profile.lowerLip, 0.62),
    crease: material("Lid, nostril and lip shadow", 0x412b28, 0.78),
    sclera: material("Warm ivory sclera", 0xd2c7b7, 0.38),
    iris: material("Iris", profile.iris, 0.32),
    pupil: material("Pupil", 0x191918, 0.17),
    hair: material("Hair", profile.hair, 0.48),
    hairSheen: material("Combed ridge", profile.hairSheen, 0.56),
  };
  return { ...cloth, ...face, weave };
}

export type Materials = ReturnType<typeof makeMaterials>;
