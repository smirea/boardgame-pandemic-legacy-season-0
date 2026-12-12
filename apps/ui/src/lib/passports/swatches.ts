import { bareLook, type AgentAppearance, type Fitting, type Person } from "@repo/game";
import { resolveAppearanceLayers } from "#lib/agents/builderCatalog.ts";
import { loadImageAsset, paintLayeredAppearance, preloadAppearanceAssets } from "#lib/agents/identity.svelte.ts";
import { makeCanvas } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";

type Slot = Fitting["slot"];
const swatches = new Map<string, Promise<HTMLCanvasElement | HTMLImageElement>>();

function render(palette: Palette, appearance: AgentAppearance) {
  const { context } = makeCanvas(328, 366, 2);
  paintLayeredAppearance(context, palette, appearance, 328, 366, { background: "transparent" });
  return context;
}

// Lens and moustache paths belong to the painter. A comparison with the clean portrait
// finds their actual bounds on every face without a second set of facial anchors.
async function detail(palette: Palette, look: AgentAppearance) {
  const clean = { ...bareLook(), baseId: look.baseId };
  await Promise.all([preloadAppearanceAssets(look), preloadAppearanceAssets(clean)]);
  const paint = render(palette, look);
  const { width, height } = paint.canvas;
  const plain = render(palette, clean).getImageData(0, 0, width, height).data;
  const image = paint.getImageData(0, 0, width, height);
  const data = image.data;
  let left = width, right = 0, top = height, bottom = 0;
  for (let p = 0; p < data.length; p += 4) {
    const difference = Math.max(
      Math.abs(data[p]! - plain[p]!),
      Math.abs(data[p + 1]! - plain[p + 1]!),
      Math.abs(data[p + 2]! - plain[p + 2]!),
    );
    data[p + 3] = Math.min(data[p + 3]!, difference * 6);
    if (difference < 5) continue;
    const x = (p / 4) % width;
    const y = Math.floor(p / 4 / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (left > right) throw new Error("Missing fitted drawing on " + look.baseId);
  const cut = makeCanvas(right - left + 1, bottom - top + 1, 1);
  cut.context.putImageData(image, -left, -top);
  return cut.canvas;
}

function print(palette: Palette, face: Person, slot: Slot, value: string) {
  const look: AgentAppearance = { ...bareLook(), baseId: face };
  if (slot === "hair") look.hair = Number(value);
  else if (slot !== "baseId") look[slot] = value;
  const layers = resolveAppearanceLayers(look);
  switch (slot) {
    case "baseId":
    case "hair": return loadImageAsset(layers.hair.src);
    case "accessory": return loadImageAsset(layers.brooch!.src);
    case "hat": return loadImageAsset(layers.cap!.src);
    case "wardrobe": return loadImageAsset(layers.body.src);
    case "eyewear":
    case "facialHair": return detail(palette, look);
  }
}

export function swatch(palette: Palette, face: Person, slot: Slot, value: string) {
  return (canvas: HTMLCanvasElement) => {
    const key = [face, slot, value].join("/");
    if (!swatches.has(key)) swatches.set(key, print(palette, face, slot, value));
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
