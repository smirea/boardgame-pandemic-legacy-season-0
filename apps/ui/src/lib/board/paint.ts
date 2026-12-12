import { TRACED_ICONS, type TracedIconId } from "#lib/symbols/tracedIcons.generated.ts";
import type { AffiliationIconKind, RegionPatternKind } from "#lib/design/tokens.ts";

export type Paint = CanvasRenderingContext2D;

const tracedPathCache = new Map<TracedIconId, Path2D>();

export function paintTracedIcon(
  ctx: CanvasRenderingContext2D,
  id: TracedIconId,
  cx: number,
  cy: number,
  drawSize: number,
  color: string,
) {
  const icon = TRACED_ICONS[id];
  if (!icon) throw new Error("Unknown traced symbol " + id);
  let path = tracedPathCache.get(id);
  if (!path) {
    path = new Path2D(icon.d);
    tracedPathCache.set(id, path);
  }
  ctx.save();
  ctx.translate(cx - drawSize / 2, cy - drawSize / 2);
  const scale = drawSize / 512;
  ctx.scale(scale, scale);
  ctx.translate(0, 512);
  ctx.scale(0.1, -0.1);
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.restore();
}

// Keep printed faces on the canvas. Encoding a PNG mid-deal synchronously drains the WebGL queue.
export function printFace(source: HTMLCanvasElement) {
  return (canvas: HTMLCanvasElement) => {
    canvas.width = source.width;
    canvas.height = source.height;
    const paint = canvas.getContext("2d");
    if (!paint) throw new Error("Cannot print a tabletop piece");
    paint.drawImage(source, 0, 0);
  };
}

/** A canvas drawn in its own units and rasterised `resolution` times finer, so text stays sharp when the camera leans in. */
export function makeCanvas(width: number, height: number, resolution: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * resolution);
  canvas.height = Math.round(height * resolution);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser gave no 2D canvas context.");
  context.scale(resolution, resolution);
  return { canvas, context };
}

/** Repeatable randomness, so a painted sheet looks the same on every load. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundedRect(paint: Paint, x: number, y: number, width: number, height: number, radius: number) {
  paint.beginPath();
  paint.roundRect(x, y, width, height, radius);
}

const TILE_RESOLUTION = 4;

const PATTERN_TILES: Record<RegionPatternKind, { width: number; height: number; draw: (paint: Paint, color: string, tint: string) => void }> = {
  stripes: {
    // Bold 1962 diagonal twill stripes (North America)
    width: 16,
    height: 16,
    draw(paint, color, tint) {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 16, 16);
      paint.strokeStyle = tint;
      paint.lineWidth = 4.2;
      paint.beginPath();
      paint.moveTo(-4, 12);
      paint.lineTo(12, -4);
      paint.moveTo(0, 20);
      paint.lineTo(20, 0);
      paint.stroke();
    },
  },
  chevrons: {
    // Crisp architectural herringbone chevrons (South America)
    width: 18,
    height: 12,
    draw(paint, color, tint) {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 18, 12);
      paint.strokeStyle = tint;
      paint.lineWidth = 2.8;
      paint.lineJoin = "miter";
      for (const dy of [-12, 0, 12]) {
        paint.beginPath();
        paint.moveTo(-4, 12 + dy);
        paint.lineTo(0, 9.2 + dy);
        paint.lineTo(9, 2.8 + dy);
        paint.lineTo(18, 9.2 + dy);
        paint.lineTo(22, 12 + dy);
        paint.stroke();
      }
    },
  },
  diamonds: {
    // Mid-century harlequin lozenges (Europe)
    width: 16,
    height: 18,
    draw(paint, color, tint) {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 16, 18);
      paint.fillStyle = tint;
      paint.beginPath();
      paint.moveTo(8, 2);
      paint.lineTo(14.2, 9);
      paint.lineTo(8, 16);
      paint.lineTo(1.8, 9);
      paint.closePath();
      paint.fill();
    },
  },
  crosses: {
    // Clean Swiss architectural plus-grid (Africa)
    width: 16,
    height: 16,
    draw(paint, color, tint) {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 16, 16);
      paint.strokeStyle = tint;
      paint.lineWidth = 2.4;
      paint.lineCap = "square";
      for (const [cx, cy] of [
        [4, 4],
        [12, 12],
      ] as const) {
        paint.beginPath();
        paint.moveTo(cx, cy - 3.2);
        paint.lineTo(cx, cy + 3.2);
        paint.moveTo(cx - 3.2, cy);
        paint.lineTo(cx + 3.2, cy);
        paint.stroke();
      }
    },
  },
  scallops: {
    // Bold mid-century terracotta arch fans (Asia)
    width: 18,
    height: 12,
    draw(paint, color, tint) {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 18, 12);
      paint.strokeStyle = tint;
      paint.lineWidth = 2.6;
      for (const [cx, cy] of [
        [9, 12],
        [0, 6],
        [18, 6],
        [9, 0],
      ] as const) {
        paint.beginPath();
        paint.arc(cx, cy, 8.8, Math.PI, 0);
        paint.stroke();
      }
    },
  },
  waves: {
    // Crisp Pacific lacquer sine ripples (Pacific Rim)
    width: 22,
    height: 12,
    draw(paint, color, tint) {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 22, 12);
      paint.strokeStyle = tint;
      paint.lineWidth = 2.9;
      paint.beginPath();
      paint.moveTo(-11, 6);
      paint.quadraticCurveTo(-5.5, 10.5, 0, 6);
      paint.quadraticCurveTo(5.5, 1.5, 11, 6);
      paint.quadraticCurveTo(16.5, 10.5, 22, 6);
      paint.quadraticCurveTo(27.5, 1.5, 33, 6);
      paint.stroke();
    },
  },
};

/** The fill that says which region something belongs to: colour for the quick read, pattern for anyone who cannot tell the colours apart. */
export function regionPattern(paint: Paint, kind: RegionPatternKind, color: string, tint: string): CanvasPattern {
  const tile = PATTERN_TILES[kind];
  const { canvas, context } = makeCanvas(tile.width, tile.height, TILE_RESOLUTION);
  tile.draw(context, color, tint);
  const pattern = paint.createPattern(canvas, "repeat");
  if (!pattern) throw new Error(`Could not build the ${kind} pattern.`);
  pattern.setTransform(new DOMMatrix().scale(1 / TILE_RESOLUTION));
  return pattern;
}

export function star(paint: Paint, cx: number, cy: number, points: number, outer: number, inner: number) {
  paint.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    paint.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  paint.closePath();
}

export function affiliationGlyph(paint: Paint, icon: AffiliationIconKind, cx: number, cy: number, radius: number, color: string) {
  paint.fillStyle = color;
  paint.strokeStyle = color;
  if (icon === "compass-star") {
    star(paint, cx, cy, 4, radius, radius * 0.24);
    paint.fill();
  } else if (icon === "hammer-sickle") {
    paint.save();
    paint.translate(cx, cy);
    const s = radius / 10;
    paint.scale(s, s);
    paint.lineCap = "round";
    paint.lineJoin = "round";
    // Sickle crescent blade & grip
    paint.beginPath();
    paint.arc(0.4, -0.4, 6.2, -Math.PI * 0.42, Math.PI * 0.82);
    paint.lineWidth = 2.05;
    paint.stroke();
    paint.beginPath();
    paint.moveTo(-4.1, 3.8);
    paint.lineTo(-6.8, 6.5);
    paint.lineWidth = 2.5;
    paint.stroke();
    // Diagonal hammer handle & rectangular head
    paint.beginPath();
    paint.moveTo(5.8, 6.2);
    paint.lineTo(-2.6, -2.2);
    paint.lineWidth = 2.1;
    paint.stroke();
    paint.save();
    paint.translate(-3.4, -3.0);
    paint.rotate(-Math.PI / 4);
    paint.fillRect(-3.2, -2.0, 6.4, 3.8);
    paint.restore();
    paint.restore();
  } else {
    paint.lineWidth = radius * 0.22;
    paint.beginPath();
    paint.arc(cx, cy, radius * 0.86, 0, Math.PI * 2);
    paint.moveTo(cx - radius * 0.86, cy);
    paint.lineTo(cx + radius * 0.86, cy);
    paint.stroke();
    paint.beginPath();
    paint.ellipse(cx, cy, radius * 0.4, radius * 0.86, 0, 0, Math.PI * 2);
    paint.stroke();
  }
}

export function medallion(
  paint: Paint,
  icon: AffiliationIconKind,
  cx: number,
  cy: number,
  radius: number,
  colors: { disc: string; glyph: string; rim: string },
) {
  paint.beginPath();
  paint.arc(cx, cy, radius, 0, Math.PI * 2);
  paint.fillStyle = colors.disc;
  paint.fill();
  paint.lineWidth = radius * 0.16;
  paint.strokeStyle = colors.rim;
  paint.stroke();
  affiliationGlyph(paint, icon, cx, cy, radius * 0.62, colors.glyph);
}

type Stroke = { color: string; width: number; seed: number; wobble?: number };

/** A line someone drew by hand with a soft wax pencil: two uneven passes that do not quite agree. */
export function pencilLine(paint: Paint, points: readonly (readonly [number, number])[], stroke: Stroke) {
  const random = seeded(stroke.seed);
  const wobble = stroke.wobble ?? 1.6;
  paint.save();
  paint.lineCap = "round";
  paint.lineJoin = "round";
  paint.strokeStyle = stroke.color;
  for (let pass = 0; pass < 2; pass++) {
    paint.globalAlpha = pass === 0 ? 0.62 : 0.4;
    paint.lineWidth = stroke.width * (pass === 0 ? 1 : 0.55);
    paint.beginPath();
    points.forEach(([x, y], index) => {
      const px = x + (random() - 0.5) * wobble;
      const py = y + (random() - 0.5) * wobble;
      if (index === 0) paint.moveTo(px, py);
      else paint.lineTo(px, py);
    });
    paint.stroke();
  }
  paint.restore();
}

export function pencilLoop(paint: Paint, cx: number, cy: number, rx: number, ry: number, stroke: Stroke & { tilt?: number }) {
  const random = seeded(stroke.seed + 7);
  const tilt = stroke.tilt ?? -0.12;
  const start = random() * Math.PI * 2;
  const points: [number, number][] = [];
  const steps = 44;
  // It overshoots where it began, the way a quick circle does.
  for (let i = 0; i <= steps + 5; i++) {
    const angle = start + (i / steps) * Math.PI * 2;
    const grow = 1 + (i / steps) * 0.05;
    const x = Math.cos(angle) * rx * grow;
    const y = Math.sin(angle) * ry * grow;
    points.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  pencilLine(paint, points, stroke);
}

/** Uneven fibre and age, multiplied over whatever is already painted. */
export function paperGrain(paint: Paint, width: number, height: number, seed: number, strength: number) {
  const size = 192;
  const { canvas, context } = makeCanvas(size, size, 1);
  const random = seeded(seed);
  const image = context.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const shade = 255 - Math.floor(random() * random() * 120);
    image.data[i] = shade;
    image.data[i + 1] = shade;
    image.data[i + 2] = shade;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const pattern = paint.createPattern(canvas, "repeat");
  if (!pattern) return;
  pattern.setTransform(new DOMMatrix().scale(0.5));
  paint.save();
  paint.globalCompositeOperation = "multiply";
  paint.globalAlpha = strength;
  paint.fillStyle = pattern;
  paint.fillRect(0, 0, width, height);
  paint.restore();
}

export function spaced(paint: Paint, spacing: number) {
  paint.letterSpacing = `${spacing}px`;
}

/** Two-ink interference rosette printed under security paper (passports, slips, field sheets). */
export function paintGuilloche(
  paint: Paint,
  width: number,
  height: number,
  primary: string,
  secondary: string,
  options: { rings?: number; step?: number; scaleX?: number; scaleY?: number } = {},
) {
  const rings = options.rings ?? 26;
  const ringStep = options.step ?? 5;
  const scaleX = options.scaleX ?? 1;
  const scaleY = options.scaleY ?? 1.25;
  paint.save();
  paint.lineWidth = 0.65;
  for (const [color, turns, alpha] of [
    [primary, 9, 0.15],
    [secondary, 7, 0.09],
  ] as const) {
    paint.globalAlpha = alpha;
    paint.strokeStyle = color;
    for (let ring = 0; ring < rings; ring++) {
      paint.beginPath();
      for (let step = 0; step <= 120; step++) {
        const angle = (step / 120) * Math.PI * 2;
        const radius = 30 + ring * ringStep + Math.sin(angle * turns + ring * 0.5) * 7;
        const x = width / 2 + Math.cos(angle) * radius * scaleX;
        const y = height / 2 + Math.sin(angle) * radius * scaleY;
        if (step === 0) paint.moveTo(x, y);
        else paint.lineTo(x, y);
      }
      paint.stroke();
    }
  }
  paint.restore();
}
