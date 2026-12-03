import { CanvasTexture, NoColorSpace, SRGBColorSpace } from "three";

export const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** A painted canvas as a colour texture, filtered so print stays legible at the shallow angle a desk is seen from. */
export function printed(canvas: HTMLCanvasElement, anisotropy: number): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/** A painted canvas read as height, not colour, for a bump map. */
export function pressed(canvas: HTMLCanvasElement, anisotropy: number): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}
