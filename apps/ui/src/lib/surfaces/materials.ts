import { makeCanvas, paintGuilloche, paperGrain, seeded } from "#lib/board/paint.ts";
import { paintBlinds, paintWood } from "#lib/scene/art.ts";
import type { Palette } from "#lib/scene/palette.ts";

export type PaperStock = "manila" | "manila-deep" | "security" | "margin" | "blueprint" | "reference" | "liability";

const cache = new WeakMap<Palette, Map<string, string>>();

function memo(palette: Palette, key: string, draw: () => HTMLCanvasElement): string {
  let bucket = cache.get(palette);
  if (!bucket) {
    bucket = new Map();
    cache.set(palette, bucket);
  }
  const hit = bucket.get(key);
  if (hit) return hit;
  const url = draw().toDataURL("image/png");
  bucket.set(key, url);
  return url;
}

/**
 * Real canvas-painted walnut desk lit by the same overhead lamp and Venetian-blind window
 * as the 3D scene (`paintWood` + `paintBlinds`), cached once per palette.
 */
export function deskBackdropUrl(palette: Palette, mood: "normal" | "tense" | "december" = "normal"): string {
  return memo(palette, `desk-${mood}`, () => {
    const wood = paintWood(palette);
    const width = 1280;
    const height = 800;
    const { canvas, context: paint } = makeCanvas(width, height, 1);
    paint.drawImage(wood, 0, 0, width, height);

    paint.save();
    paint.globalCompositeOperation = "multiply";
    paint.fillStyle = palette.room;
    paint.globalAlpha = mood === "december" ? 0.62 : mood === "tense" ? 0.44 : 0.28;
    paint.fillRect(0, 0, width, height);
    paint.restore();

    // Overhead warm desk lamp pool from upper-left matching DeskScene's SpotLight.
    paint.save();
    const lamp = paint.createRadialGradient(width * 0.28, height * 0.24, 24, width * 0.34, height * 0.36, width * 0.72);
    lamp.addColorStop(0, palette.lamp);
    lamp.addColorStop(0.55, palette.deskWood);
    lamp.addColorStop(1, palette.deskWoodGrain);
    paint.globalCompositeOperation = "soft-light";
    paint.globalAlpha = mood === "december" ? 0.46 : 0.72;
    paint.fillStyle = lamp;
    paint.fillRect(0, 0, width, height);
    paint.restore();

    // Subtle cool Venetian-blind bars entering from upper-right.
    const blinds = paintBlinds();
    paint.save();
    paint.translate(width * 0.74, height * 0.14);
    paint.rotate(-0.34);
    paint.globalCompositeOperation = "screen";
    paint.globalAlpha = mood === "december" ? 0.05 : 0.09;
    paint.drawImage(blinds, -360, -240, 760, 560);
    paint.restore();

    // Edge vignette so paper objects pop cleanly against walnut.
    paint.save();
    const vig = paint.createRadialGradient(width * 0.5, height * 0.48, width * 0.24, width * 0.5, height * 0.5, width * 0.74);
    vig.addColorStop(0, "transparent");
    vig.addColorStop(1, palette.deskWoodGrain);
    paint.globalAlpha = mood === "december" ? 0.84 : mood === "tense" ? 0.72 : 0.58;
    paint.fillStyle = vig;
    paint.fillRect(0, 0, width, height);
    paint.restore();

    return canvas;
  });
}

/**
 * Real canvas-painted paper stock with physical paper fibers, optional guilloché lines,
 * subtle fold crease, or coffee stain — zero CSS linear-gradient fakes.
 */
export function paperTextureUrl(
  palette: Palette,
  stock: PaperStock,
  options: { crease?: boolean; seed?: number } = {},
): string {
  const key = `paper-${stock}-${options.crease ? 1 : 0}-${options.seed ?? 11}`;
  return memo(palette, key, () => {
    const width = 640;
    const height = 640;
    const { canvas, context: paint } = makeCanvas(width, height, 1);

    const baseFill: Record<PaperStock, string> = {
      manila: palette.manila,
      "manila-deep": palette.manilaDeep,
      security: palette.securityPaper,
      margin: palette.margin,
      blueprint: palette.stampBlue,
      reference: palette.referenceCard,
      liability: palette.liability,
    };

    paint.fillStyle = baseFill[stock];
    paint.fillRect(0, 0, width, height);

    if (stock === "security") {
      paintGuilloche(paint, width, height, palette.stampBlue, palette.stamp, {
        rings: 34,
        step: 10,
        scaleX: 1,
        scaleY: 1,
      });
    }

    if (stock === "blueprint") {
      paint.save();
      paint.strokeStyle = palette.margin;
      paint.globalAlpha = 0.085;
      paint.lineWidth = 0.75;
      for (let x = 0; x < width; x += 28) {
        paint.beginPath();
        paint.moveTo(x, 0);
        paint.lineTo(x, height);
        paint.stroke();
      }
      for (let y = 0; y < height; y += 28) {
        paint.beginPath();
        paint.moveTo(0, y);
        paint.lineTo(width, y);
        paint.stroke();
      }
      paint.restore();
    }

    const grainStrength = stock === "reference" ? 0.34 : stock === "blueprint" ? 0.24 : 0.18;
    paperGrain(paint, width, height, options.seed ?? 11, grainStrength);

    // Subtle organic paper flecks so flat areas read as rag/pulped 1962 stock.
    const random = seeded((options.seed ?? 11) + 41);
    paint.save();
    paint.fillStyle = stock === "blueprint" || stock === "reference" ? palette.margin : palette.inkMuted;
    for (let i = 0; i < 180; i++) {
      paint.globalAlpha = 0.03 + random() * 0.07;
      const x = random() * width;
      const y = random() * height;
      const len = 1.5 + random() * 5;
      paint.fillRect(x, y, len, 1);
    }
    paint.restore();

    // Subtle warm age darkening along the four cut edges of the sheet.
    paint.save();
    const edge = paint.createRadialGradient(width * 0.5, height * 0.5, Math.min(width, height) * 0.35, width * 0.5, height * 0.5, Math.max(width, height) * 0.68);
    edge.addColorStop(0, "transparent");
    edge.addColorStop(1, stock === "blueprint" || stock === "reference" ? palette.ink : palette.manilaDeep);
    paint.globalCompositeOperation = "multiply";
    paint.globalAlpha = stock === "blueprint" ? 0.25 : 0.34;
    paint.fillStyle = edge;
    paint.fillRect(0, 0, width, height);
    paint.restore();

    if (options.crease) {
      paint.save();
      paint.strokeStyle = palette.ink;
      paint.globalAlpha = 0.085;
      paint.lineWidth = 2;
      paint.beginPath();
      paint.moveTo(0, height * 0.5);
      paint.lineTo(width, height * 0.5);
      paint.stroke();
      paint.strokeStyle = palette.margin;
      paint.globalAlpha = 0.28;
      paint.lineWidth = 1.2;
      paint.beginPath();
      paint.moveTo(0, height * 0.5 + 1.8);
      paint.lineTo(width, height * 0.5 + 1.8);
      paint.stroke();
      paint.restore();
    }

    return canvas;
  });
}

/** Unstretched 1:1 circular coffee-cup ring stamp painted at true circular aspect for paper corners. */
export function coffeeRingUrl(palette: Palette, seed = 17): string {
  return memo(palette, `coffee-ring-${seed}`, () => {
    const size = 160;
    const { canvas, context: paint } = makeCanvas(size, size, 1);
    const stainRand = seeded(seed + 91);
    const cx = size / 2;
    const cy = size / 2;
    paint.strokeStyle = palette.coffee;
    paint.lineCap = "round";
    const arcs: readonly [number, number, number, number, number][] = [
      [56, 0.08, 2.7, 0.11, 5.6],
      [58, 2.4, 5.95, 0.13, 2.6],
      [54.5, 0.85, 4.95, 0.07, 1.9],
      [60, 3.8, 6.25, 0.08, 1.5],
      [57, 1.5, 3.4, 0.06, 3.2],
    ];
    for (const [r, start, end, alpha, lw] of arcs) {
      paint.globalAlpha = alpha;
      paint.lineWidth = lw;
      paint.beginPath();
      paint.arc(cx + (stainRand() - 0.5) * 3, cy + (stainRand() - 0.5) * 3, r, start, end);
      paint.stroke();
    }
    return canvas;
  });
}
