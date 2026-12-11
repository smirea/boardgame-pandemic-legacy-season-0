import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
import { loadMapBase } from "#lib/board/mapBase.ts";
import { loadDeskModels, type DeskModels } from "./models.ts";
import { loadPaintFonts, readPalette, type Palette } from "./palette.ts";

export type DeskAssetBundle = {
  palette: Palette;
  models: DeskModels;
  mapBase: HTMLImageElement;
  symptomArt: HTMLImageElement | undefined;
};

let pending: Promise<DeskAssetBundle> | null = null;
let resolved: DeskAssetBundle | null = null;

export function getCachedDeskAssets(): DeskAssetBundle | null {
  return resolved;
}

export function loadDeskAssets(): Promise<DeskAssetBundle> {
  if (resolved) return Promise.resolve(resolved);
  if (!pending) {
    pending = (async () => {
      const palette = readPalette();
      const [models, mapBase, symptomArt] = await Promise.all([
        loadDeskModels(),
        loadMapBase(),
        loadImageAsset("/art/cards/symptom-memory.webp").catch(() => undefined),
        loadPaintFonts(palette),
      ]);
      resolved = { palette, models, mapBase, symptomArt };
      return resolved;
    })().catch((err) => {
      pending = null;
      throw err;
    });
  }
  return pending;
}
