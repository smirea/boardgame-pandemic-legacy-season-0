import { bareLook, fittedLook, gearById, type Fitting, type Person } from "@repo/game";
import { loadDrawing } from "#lib/agents/AgentPortrait.svelte";
import { loosePiece, resolveAppearanceLayers } from "#lib/agents/builderCatalog.ts";
import { garmentImage, loadImageAsset, paintLayeredAppearance, preloadAppearanceAssets, reportWarmupFailure } from "#lib/agents/identity.svelte.ts";
import { makeCanvas } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";
import type { Choice } from "./cabinet.ts";

type Slot = Fitting["slot"];
type Drawing = HTMLCanvasElement | HTMLImageElement;
const swatches = new Map<string, Drawing | Promise<Drawing>>();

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
  if (loose) return loadImageAsset(loosePiece(gearById(value)).src);
  const look = fittedLook({ ...bareLook(face), baseId: face }, { slot, value });
  const layers = resolveAppearanceLayers(look);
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

function drawing(palette: Palette, face: Person, slot: Slot, value: string, loose: boolean) {
  const key = [face, slot, value, loose].join("/");
  const cached = swatches.get(key);
  if (cached) return cached;
  const request = print(palette, face, slot, value, loose).then(item => {
    swatches.set(key, item);
    return item;
  }, error => {
    swatches.delete(key);
    throw error;
  });
  swatches.set(key, request);
  return request;
}

export function warmSwatch(palette: Palette, { face, slot, value }: Choice) {
  const item = drawing(palette, face, slot, value, false);
  if (item instanceof Promise) void item.catch(reportWarmupFailure);
}

export function swatch(palette: Palette, face: Person, slot: Slot, value: string, loose: boolean) {
  return (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d")!;
    function paint(item: Drawing) {
      const scale = Math.min(1, 320 / Math.max(item.width, item.height));
      canvas.width = Math.round(item.width * scale);
      canvas.height = Math.round(item.height * scale);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(item, 0, 0, canvas.width, canvas.height);
    }
    const load = () => drawing(palette, face, slot, value, loose);
    const item = load();
    if (!(item instanceof Promise)) return paint(item);

    // A keyed tile can survive a change of face. Never leave the former fitting on it.
    canvas.width = canvas.height = 48;
    ctx.fillStyle = palette.ink;
    for (const x of [14, 24, 34]) {
      ctx.beginPath();
      ctx.arc(x, 24, 2, 0, 2 * Math.PI);
      ctx.fill();
    }
    canvas.dataset.swatch = "waiting";
    let mounted = true;
    const stop = loadDrawing(canvas, palette, async () => {
      try {
        return await load();
      } catch (error) {
        if (mounted) delete canvas.dataset.swatch;
        throw error;
      }
    }, image => {
      paint(image);
      canvas.dataset.swatch = "arrived";
    });
    return () => {
      mounted = false;
      delete canvas.dataset.swatch;
      stop();
    };
  };
}
