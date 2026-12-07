import mapBaseUrl from "./world-map-base.jpg?url";

let cached: Promise<HTMLImageElement> | null = null;

/** Loads the 16:9 illustrated 1962 cartographic base map once and shares it across the 3D sheet and city cards. */
export function loadMapBase(): Promise<HTMLImageElement> {
  if (!cached) {
    cached = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => {
        cached = null;
        reject(new Error(`Failed to load base map artwork from ${mapBaseUrl}`));
      };
      image.src = mapBaseUrl;
    });
  }
  return cached;
}
