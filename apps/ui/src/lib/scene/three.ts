import { CanvasTexture, NoColorSpace, SRGBColorSpace } from "three";
import type { Camera, Scene, WebGLRenderer } from "three";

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

/**
 * Redraws a WebGL canvas synchronously right before `toDataURL` / `toBlob` reads it so
 * `preserveDrawingBuffer: false` keeps full runtime speed while Feedback Engine and other
 * DOM captures never read a cleared blank buffer.
 */
export function captureOnRead(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: { readonly current: Camera | undefined },
): () => void {
  const canvas = renderer.domElement;
  const hadOwnToDataURL = Object.prototype.hasOwnProperty.call(canvas, "toDataURL");
  const hadOwnToBlob = Object.prototype.hasOwnProperty.call(canvas, "toBlob");
  const prevToDataURL = canvas.toDataURL;
  const prevToBlob = canvas.toBlob;
  const readDataURL = prevToDataURL.bind(canvas);
  const readBlob = prevToBlob.bind(canvas);

  const drawForRead = () => {
    const activeCamera = camera.current;
    if (!activeCamera || canvas.width === 0 || canvas.height === 0 || renderer.getContext().isContextLost()) {
      return;
    }
    if (renderer.shadowMap.enabled && !renderer.shadowMap.autoUpdate) {
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, activeCamera);
  };

  canvas.toDataURL = (...args) => {
    drawForRead();
    return readDataURL(...args);
  };

  canvas.toBlob = (...args) => {
    drawForRead();
    readBlob(...args);
  };

  return () => {
    if (hadOwnToDataURL) canvas.toDataURL = prevToDataURL;
    else delete (canvas as { toDataURL?: HTMLCanvasElement["toDataURL"] }).toDataURL;
    if (hadOwnToBlob) canvas.toBlob = prevToBlob;
    else delete (canvas as { toBlob?: HTMLCanvasElement["toBlob"] }).toBlob;
  };
}
