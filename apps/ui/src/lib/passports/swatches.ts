import { bareLook, fittedLook, type Fitting, type Person } from "@repo/game";
import { resolveAppearanceLayers } from "#lib/agents/builderCatalog.ts";
import { garmentImage, loadImageAsset, paintLayeredAppearance, preloadAppearanceAssets } from "#lib/agents/identity.svelte.ts";
import { makeCanvas } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";

type Slot = Fitting["slot"];
const swatches = new Map<string, Promise<HTMLCanvasElement | HTMLImageElement>>();

function trim(image: ImageData, face: Person) {
  const { data, width, height } = image;
  let left = width, right = 0, top = height, bottom = 0;
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3]! < 30) continue;
    const x = (p / 4) % width;
    const y = Math.floor(p / 4 / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (left > right) throw new Error("Missing fitted drawing on " + face);
  const cut = makeCanvas(right - left + 1, bottom - top + 1, 1);
  cut.context.putImageData(image, -left, -top);
  return cut.canvas;
}

async function print(palette: Palette, face: Person, slot: Slot, value: string, loose: boolean) {
  const look = fittedLook({ ...bareLook(face), baseId: face }, { slot, value }, true);
  const layers = resolveAppearanceLayers(look);
  if (loose && slot === "hair" && layers.hair) return loadImageAsset(layers.hair.src);
  switch (slot) {
    case "accessory": return loadImageAsset(layers.pins[0]!.src);
    case "hat": return loadImageAsset(layers.cap!.src);
    case "wardrobe":
      await loadImageAsset(layers.body.src);
      return garmentImage(layers, face);
    case "earrings": return loadImageAsset(layers.earrings!.src);
    case "facialHair": return loadImageAsset(layers.beard!.src);
    case "baseId":
    case "hair":
    case "mouth":
    case "eyewear":
    case "mark": {
      await preloadAppearanceAssets(look);
      const { context, canvas } = makeCanvas(232, 232, 1.5);
      const crop = slot === "mark" ? "cheek" : slot === "hair" || slot === "baseId" ? "face" : "detail";
      paintLayeredAppearance(context, palette, look, 232, 232, { background: "transparent", crop });
      return trim(context.getImageData(0, 0, canvas.width, canvas.height), face);
    }
  }
}

export function swatch(palette: Palette, face: Person, slot: Slot, value: string, loose: boolean) {
  return (canvas: HTMLCanvasElement) => {
    const key = [face, slot, value, loose].join("/");
    if (!swatches.has(key)) swatches.set(key, print(palette, face, slot, value, loose));
    let mounted = true;
    void swatches.get(key)!.then((item) => {
      if (!mounted) return;
      const scale = Math.min(1, 320 / Math.max(item.width, item.height));
      canvas.width = Math.round(item.width * scale);
      canvas.height = Math.round(item.height * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(item, 0, 0, canvas.width, canvas.height);
    });
    return () => { mounted = false; };
  };
}
