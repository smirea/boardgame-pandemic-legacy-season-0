import type { Affiliation } from "@repo/game";
import { makeCanvas, paintGuilloche, paperGrain, roundedRect, seeded } from "#lib/board/paint.ts";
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
  const url = draw().toDataURL("image/webp", 0.92);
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

    // Softly feathered cool Venetian-blind window light spanning the entire desk with zero hard cutoff edges.
    const blinds = paintBlinds();
    const { canvas: blindLayer, context: bctx } = makeCanvas(width, height, 1);
    bctx.save();
    bctx.translate(width * 0.62, height * 0.36);
    bctx.rotate(-0.34);
    bctx.drawImage(blinds, -width, -height, width * 2.2, height * 2.2);
    bctx.restore();
    bctx.save();
    bctx.globalCompositeOperation = "destination-in";
    const blindMask = bctx.createRadialGradient(
      width * 0.78,
      height * 0.14,
      width * 0.06,
      width * 0.62,
      height * 0.36,
      width * 0.68,
    );
    blindMask.addColorStop(0, palette.margin);
    blindMask.addColorStop(0.55, palette.margin);
    blindMask.addColorStop(1, "transparent");
    bctx.fillStyle = blindMask;
    bctx.fillRect(0, 0, width, height);
    bctx.restore();

    paint.save();
    paint.globalCompositeOperation = "screen";
    paint.globalAlpha = mood === "december" ? 0.045 : 0.085;
    paint.drawImage(blindLayer, 0, 0);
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

/** Grained pebbled 1962 bookbinder leather matching passport covers and folio bindings. */
export function leatherTextureUrl(palette: Palette, affiliation: Affiliation): string {
  return memo(palette, `leather-${affiliation}`, () => {
    const size = 256;
    const { canvas, context: paint } = makeCanvas(size, size, 1);
    paint.fillStyle = palette.affiliation[affiliation].cover;
    paint.fillRect(0, 0, size, size);
    paperGrain(paint, size, size, affiliation.length * 17, 0.5);

    const rand = seeded(affiliation.length * 53 + 11);
    paint.save();
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.1 + rand() * 2.2;
      paint.fillStyle = rand() < 0.55 ? palette.ink : palette.margin;
      paint.globalAlpha = rand() < 0.55 ? 0.14 : 0.06;
      paint.beginPath();
      paint.arc(x, y, r, 0, Math.PI * 2);
      paint.fill();
    }
    paint.restore();

    return canvas;
  });
}

/** Canvas-painted 1962 Nagra III field tape-recorder faceplate (spoked twin reels, magnetic tape path, VU meter). */
export function paintNagraPlate(
  palette: Palette,
  reelAngle = 0,
  vuLevel = 0.12,
): HTMLCanvasElement {
  const width = 220;
  const height = 186;
  const { canvas, context: paint } = makeCanvas(width, height, 2);

  paint.fillStyle = palette.referenceCard;
  paint.fillRect(0, 0, width, height);
  paperGrain(paint, width, height, 61, 0.32);

  paint.strokeStyle = palette.steel;
  paint.globalAlpha = 0.14;
  paint.lineWidth = 1;
  for (let y = 3; y < height; y += 3) {
    paint.beginPath();
    paint.moveTo(0, y);
    paint.lineTo(width, y);
    paint.stroke();
  }
  paint.globalAlpha = 1;

  paint.strokeStyle = palette.ink;
  paint.lineWidth = 4;
  paint.strokeRect(2, 2, width - 4, height - 4);
  for (const [sx, sy] of [
    [13, 13],
    [width - 13, 13],
    [13, height - 13],
    [width - 13, height - 13],
  ] as const) {
    paint.beginPath();
    paint.arc(sx, sy, 4.5, 0, Math.PI * 2);
    paint.fillStyle = palette.steel;
    paint.fill();
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 1;
    paint.stroke();
    paint.beginPath();
    paint.moveTo(sx - 3, sy - 1.5);
    paint.lineTo(sx + 3, sy + 1.5);
    paint.stroke();
  }

  const reels = [
    { cx: 60, cy: 66, tapeR: 37 },
    { cx: 160, cy: 66, tapeR: 31 },
  ] as const;

  for (const { cx, cy, tapeR } of reels) {
    paint.beginPath();
    paint.arc(cx, cy, tapeR, 0, Math.PI * 2);
    paint.fillStyle = palette.deskWoodGrain;
    paint.fill();
    paint.save();
    paint.translate(cx, cy);
    paint.rotate(reelAngle);
    paint.beginPath();
    paint.arc(0, 0, 41, 0, Math.PI * 2);
    paint.strokeStyle = palette.steel;
    paint.lineWidth = 3.2;
    paint.stroke();
    paint.strokeStyle = palette.margin;
    paint.globalAlpha = 0.5;
    paint.lineWidth = 4;
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      paint.beginPath();
      paint.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
      paint.lineTo(Math.cos(a) * 39, Math.sin(a) * 39);
      paint.stroke();
    }
    paint.globalAlpha = 1;
    paint.beginPath();
    paint.arc(0, 0, 10, 0, Math.PI * 2);
    paint.fillStyle = palette.foil;
    paint.fill();
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 1.4;
    paint.stroke();
    paint.beginPath();
    paint.arc(0, 0, 3.2, 0, Math.PI * 2);
    paint.fillStyle = palette.ink;
    paint.fill();
    paint.restore();
  }

  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2.4;
  paint.beginPath();
  paint.moveTo(26, 76);
  paint.lineTo(42, 122);
  paint.lineTo(178, 122);
  paint.lineTo(194, 76);
  paint.stroke();

  for (const gx of [42, 110, 178]) {
    paint.beginPath();
    paint.arc(gx, 122, 5.5, 0, Math.PI * 2);
    paint.fillStyle = palette.steel;
    paint.fill();
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 1.3;
    paint.stroke();
  }

  roundedRect(paint, 34, 136, 152, 36, 4);
  paint.fillStyle = palette.manila;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2;
  paint.stroke();

  const meterCx = 110;
  const meterCy = 180;
  paint.beginPath();
  paint.arc(meterCx, meterCy, 34, Math.PI * 1.18, Math.PI * 1.82);
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.4;
  paint.stroke();
  paint.beginPath();
  paint.arc(meterCx, meterCy, 34, Math.PI * 1.66, Math.PI * 1.82);
  paint.strokeStyle = palette.stamp;
  paint.lineWidth = 2.6;
  paint.stroke();

  const needleAngle = Math.PI * (1.2 + Math.min(1, Math.max(0, vuLevel)) * 0.6);
  paint.strokeStyle = palette.stampDeep;
  paint.lineWidth = 1.8;
  paint.beginPath();
  paint.moveTo(meterCx, meterCy - 10);
  paint.lineTo(meterCx + Math.cos(needleAngle) * 35, meterCy + Math.sin(needleAngle) * 35);
  paint.stroke();

  paint.fillStyle = palette.ink;
  paint.font = `700 10.5px ${palette.font.typewriter}`;
  paint.textAlign = "left";
  paint.fillText("NAGRA III", 40, 149);
  paint.textAlign = "right";
  paint.fillStyle = palette.stampDeep;
  paint.fillText("N4245.4", 180, 149);

  return canvas;
}

/**
 * Canvas-painted dark 1962 wool-felt disguise valise interior with woven nap fibers
 * and soft directional upper-left lamp illumination so painted gouache disguise props gleam.
 */
export function valiseFeltTextureUrl(palette: Palette): string {
  return memo(palette, "valise-felt", () => {
    const width = 512;
    const height = 512;
    const { canvas, context: paint } = makeCanvas(width, height, 1);

    paint.fillStyle = palette.valiseFelt;
    paint.fillRect(0, 0, width, height);

    const random = seeded(809);
    paint.save();
    for (let i = 0; i < 2400; i++) {
      const x = random() * width;
      const y = random() * height;
      const len = 2.5 + random() * 6.5;
      const ang = random() * Math.PI;
      paint.strokeStyle = i % 3 === 0 ? palette.margin : palette.valiseWell;
      paint.globalAlpha = i % 3 === 0 ? 0.06 + random() * 0.05 : 0.2 + random() * 0.2;
      paint.lineWidth = 1.05;
      paint.beginPath();
      paint.moveTo(x, y);
      paint.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      paint.stroke();
    }
    paint.restore();

    // Subtle upper-left lamp pool across the felt baize.
    paint.save();
    const glow = paint.createRadialGradient(width * 0.22, height * 0.16, 12, width * 0.32, height * 0.28, width * 0.8);
    glow.addColorStop(0, palette.lamp);
    glow.addColorStop(0.55, "transparent");
    glow.addColorStop(1, palette.ink);
    paint.globalAlpha = 0.12;
    paint.fillStyle = glow;
    paint.fillRect(0, 0, width, height);
    paint.restore();

    return canvas;
  });
}

/**
 * Paints a sculpted wool-felt deboss imprint matching a worn disguise prop's exact silhouette:
 * textured recessed felt masked to the item alpha, top-lip inner shadow, subtle embossed interior
 * contour, and a thin warm gold-foil catchlight along the lower rim so worn items read as pressed
 * velvet/felt cradles rather than black voids.
 */
export function paintFeltDeboss(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  palette: Palette,
  width: number,
  height: number,
  seed = 101,
): void {
  ctx.clearRect(0, 0, width, height);
  if (!img.naturalWidth || !img.naturalHeight) return;

  const pad = Math.round(Math.min(width, height) * 0.1);
  const availW = Math.max(16, width - pad * 2);
  const availH = Math.max(16, height - pad * 2);
  const scale = Math.min(availW / img.naturalWidth, availH / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = (width - dw) / 2;
  const dy = (height - dh) / 2;

  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const octx = off.getContext("2d");
  if (!octx) return;

  // 1. Paint recessed felt texture masked cleanly to the prop silhouette.
  octx.drawImage(img, dx, dy, dw, dh);
  octx.globalCompositeOperation = "source-in";
  octx.fillStyle = palette.valiseWell;
  octx.fillRect(0, 0, width, height);

  // Layer fine wool-nap fibers inside the recessed cutout so it matches the surrounding felt baize.
  const rand = seeded(seed);
  octx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 420; i++) {
    const fx = rand() * width;
    const fy = rand() * height;
    const len = 2 + rand() * 5.5;
    const ang = rand() * Math.PI;
    octx.strokeStyle = i % 3 === 0 ? palette.margin : palette.valiseFelt;
    octx.globalAlpha = i % 3 === 0 ? 0.09 : 0.34;
    octx.lineWidth = 1;
    octx.beginPath();
    octx.moveTo(fx, fy);
    octx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    octx.stroke();
  }

  // Softly blend faint desaturated interior relief so geometric pins/props read as molded cradles.
  octx.save();
  octx.globalCompositeOperation = "source-atop";
  octx.globalAlpha = 0.2;
  octx.filter = "grayscale(1) brightness(0.95) contrast(1.15)";
  octx.drawImage(img, dx, dy, dw, dh);
  octx.restore();

  // 2. Real inner top-edge bevel shadow cast downward into the pressed cavity.
  const inv = document.createElement("canvas");
  inv.width = width;
  inv.height = height;
  const ictx = inv.getContext("2d");
  if (ictx) {
    ictx.fillStyle = palette.ink;
    ictx.fillRect(0, 0, width, height);
    ictx.globalCompositeOperation = "destination-out";
    ictx.drawImage(img, dx, dy + 3.2, dw, dh);

    octx.save();
    octx.globalCompositeOperation = "source-atop";
    octx.globalAlpha = 0.62;
    octx.filter = "blur(2.4px)";
    octx.drawImage(inv, 0, 0);
    octx.restore();

    // Subtle interior warm bottom catchlight right inside the recessed rim.
    ictx.globalCompositeOperation = "source-over";
    ictx.clearRect(0, 0, width, height);
    ictx.fillStyle = palette.foil;
    ictx.fillRect(0, 0, width, height);
    ictx.globalCompositeOperation = "destination-out";
    ictx.drawImage(img, dx, dy - 1.8, dw, dh);

    octx.save();
    octx.globalCompositeOperation = "source-atop";
    octx.globalAlpha = 0.22;
    octx.filter = "blur(1.2px)";
    octx.drawImage(ictx.canvas, 0, 0);
    octx.restore();
  }

  // 3. Thin warm gold-foil outer catchlight along the bottom lip catching the overhead desk lamp.
  const rim = document.createElement("canvas");
  rim.width = width;
  rim.height = height;
  const rctx = rim.getContext("2d");
  if (rctx) {
    rctx.drawImage(img, dx, dy + 1.8, dw, dh);
    rctx.globalCompositeOperation = "source-in";
    rctx.fillStyle = palette.foil;
    rctx.fillRect(0, 0, width, height);
    rctx.globalCompositeOperation = "destination-out";
    rctx.drawImage(img, dx, dy, dw, dh);

    ctx.save();
    ctx.globalAlpha = 0.44;
    ctx.drawImage(rim, 0, 0);
    ctx.restore();
  }

  // Subtle dark outer lip along the upper rim so the cavity steps down cleanly from the felt plane.
  const topLip = document.createElement("canvas");
  topLip.width = width;
  topLip.height = height;
  const tctx = topLip.getContext("2d");
  if (tctx) {
    tctx.drawImage(img, dx, dy - 1.4, dw, dh);
    tctx.globalCompositeOperation = "source-in";
    tctx.fillStyle = palette.ink;
    tctx.fillRect(0, 0, width, height);
    tctx.globalCompositeOperation = "destination-out";
    tctx.drawImage(img, dx, dy, dw, dh);

    ctx.save();
    ctx.globalAlpha = 0.58;
    ctx.drawImage(topLip, 0, 0);
    ctx.restore();
  }

  ctx.drawImage(off, 0, 0);
}

/** Rich saddle-brown pebbled 1962 attaché suitcase leather for the disguise valise exterior rim. */
export function valiseLeatherTextureUrl(palette: Palette): string {
  return memo(palette, "valise-leather", () => {
    const size = 256;
    const { canvas, context: paint } = makeCanvas(size, size, 1);
    paint.fillStyle = palette.liability;
    paint.fillRect(0, 0, size, size);
    paperGrain(paint, size, size, 97, 0.56);

    const rand = seeded(613);
    paint.save();
    for (let i = 0; i < 520; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.1 + rand() * 2.4;
      paint.fillStyle = rand() < 0.56 ? palette.ink : palette.manilaDeep;
      paint.globalAlpha = rand() < 0.56 ? 0.18 : 0.08;
      paint.beginPath();
      paint.arc(x, y, r, 0, Math.PI * 2);
      paint.fill();
    }
    paint.restore();

    return canvas;
  });
}

/**
 * Affiliation-tinted 1962 passport security paper (pale sage Allied, archival ivory Neutral,
 * faint rose-parchment Soviet) with delicate low-contrast security lattice and archival paper speckle.
 */
export function passportPageTextureUrl(palette: Palette, affiliation: Affiliation, seed = 19): string {
  return memo(palette, `passport-page-${affiliation}-${seed}`, () => {
    const width = 560;
    const height = 680;
    const { canvas, context: paint } = makeCanvas(width, height, 1);

    paint.fillStyle = palette.passportPage[affiliation];
    paint.fillRect(0, 0, width, height);

    const primaryWave =
      affiliation === "allied"
        ? palette.affiliation.allied.cover
        : affiliation === "soviet"
          ? palette.stampDeep
          : palette.stampBlue;

    // Fine, ultra-delicate security diamond lattice (~5.5% ink) so typography reads effortlessly over it.
    paint.save();
    paint.strokeStyle = primaryWave;
    paint.globalAlpha = 0.048;
    paint.lineWidth = 0.85;
    const step = 18;
    for (let x = -height; x < width + height; x += step) {
      paint.beginPath();
      paint.moveTo(x, 0);
      paint.lineTo(x + height, height);
      paint.stroke();
      paint.beginPath();
      paint.moveTo(x, height);
      paint.lineTo(x + height, 0);
      paint.stroke();
    }
    paint.restore();

    // Subtle central security rosette watermark in lower-middle paper field (never heavy contour lines).
    paint.save();
    paint.translate(width * 0.54, height * 0.6);
    paint.strokeStyle = primaryWave;
    paint.globalAlpha = 0.065;
    paint.lineWidth = 0.9;
    for (let r = 28; r <= 92; r += 16) {
      paint.beginPath();
      paint.arc(0, 0, r, 0, Math.PI * 2);
      paint.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      paint.beginPath();
      paint.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
      paint.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
      paint.stroke();
    }
    paint.restore();

    // Printed archival speckle & subtle paper fiber grain matching the original passport scans.
    paperGrain(paint, width, height, seed, 0.2);

    // Subtle warm edge patina so bound pages read as tactile archival paper.
    paint.save();
    const edge = paint.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.36,
      width * 0.5,
      height * 0.5,
      height * 0.68,
    );
    edge.addColorStop(0, "transparent");
    edge.addColorStop(1, palette.manilaDeep);
    paint.globalCompositeOperation = "multiply";
    paint.globalAlpha = 0.2;
    paint.fillStyle = edge;
    paint.fillRect(0, 0, width, height);
    paint.restore();

    return canvas;
  });
}

/**
 * Canvas-painted open-book center gutter valley shadow with page-bow shading, mottled paper crease,
 * and 4 stitched linen binding threads.
 */
export function bookGutterTextureUrl(palette: Palette): string {
  return memo(palette, "book-gutter-v2", () => {
    const width = 56;
    const height = 560;
    const { canvas, context: paint } = makeCanvas(width, height, 1);

    const drawStrip = (x: number, w: number, color: string, alpha: number) => {
      paint.save();
      paint.globalAlpha = alpha;
      paint.fillStyle = color;
      paint.fillRect(x, 0, w, height);
      paint.restore();
    };

    // Asymmetric open-book bowing shadow (deeper left valley curve, soft right specular catch-light).
    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const dist = Math.abs(u - 0.5) * 2;
      const curve = u < 0.5 ? Math.pow(1 - dist, 1.9) * 0.44 : Math.pow(1 - dist, 2.5) * 0.34;
      if (curve > 0.008) drawStrip(x, 1, palette.ink, curve);
    }
    drawStrip(width * 0.5 - 1.2, 2.4, palette.ink, 0.42);
    drawStrip(width * 0.5 + 2.2, 4, palette.margin, 0.24);

    // Subtle mottled crease fibers along the fold seam.
    const rand = seeded(409);
    paint.save();
    for (let i = 0; i < 160; i++) {
      const x = width * 0.5 + (rand() - 0.5) * 14;
      const y = rand() * height;
      paint.fillStyle = rand() < 0.6 ? palette.ink : palette.margin;
      paint.globalAlpha = 0.07 + rand() * 0.08;
      paint.fillRect(x, y, 1 + rand() * 2, 2 + rand() * 5);
    }
    paint.restore();

    // 4 stitched linen binding thread marks with tiny needle puncture dots along the spine.
    for (const y of [82, 212, 348, 478]) {
      paint.save();
      paint.fillStyle = palette.ink;
      paint.globalAlpha = 0.58;
      paint.beginPath();
      paint.arc(width / 2, y - 15, 1.6, 0, Math.PI * 2);
      paint.arc(width / 2, y + 15, 1.6, 0, Math.PI * 2);
      paint.fill();
      paint.strokeStyle = palette.margin;
      paint.globalAlpha = 0.78;
      paint.lineWidth = 1.8;
      paint.beginPath();
      paint.moveTo(width / 2, y - 14);
      paint.lineTo(width / 2, y + 14);
      paint.stroke();
      paint.restore();
    }

    return canvas;
  });
}

/** Opaque matte-gloss 1962 adhesive sticker stock with archival paper grain and faint top corner sheen. */
export function stickerPaperTextureUrl(palette: Palette, seed = 31): string {
  return memo(palette, `sticker-paper-${seed}`, () => {
    const width = 360;
    const height = 140;
    const { canvas, context: paint } = makeCanvas(width, height, 1);

    paint.fillStyle = palette.sticker;
    paint.fillRect(0, 0, width, height);
    paperGrain(paint, width, height, seed, 0.22);

    // Subtle satin adhesive sheen catching the overhead desk lamp near the upper-left corner.
    paint.save();
    const sheen = paint.createLinearGradient(0, 0, width * 0.65, height * 0.9);
    sheen.addColorStop(0, palette.margin);
    sheen.addColorStop(0.45, "transparent");
    sheen.addColorStop(1, palette.manilaDeep);
    paint.globalAlpha = 0.16;
    paint.fillStyle = sheen;
    paint.fillRect(0, 0, width, height);
    paint.restore();

    return canvas;
  });
}

/** Waxy translucent 1962 glassine sticker release backing sheet for die-cut occupation stickers. */
export function glassineSheetTextureUrl(palette: Palette, seed = 59): string {
  return memo(palette, `glassine-sheet-${seed}`, () => {
    const width = 320;
    const height = 180;
    const { canvas, context: paint } = makeCanvas(width, height, 1);

    paint.fillStyle = palette.manilaDeep;
    paint.fillRect(0, 0, width, height);
    paperGrain(paint, width, height, seed, 0.26);

    // Diagonal waxy satin glaze lines across the backing sheet.
    paint.save();
    const glaze = paint.createLinearGradient(0, 0, width, height);
    glaze.addColorStop(0, palette.margin);
    glaze.addColorStop(0.35, "transparent");
    glaze.addColorStop(0.55, palette.margin);
    glaze.addColorStop(1, "transparent");
    paint.globalAlpha = 0.22;
    paint.fillStyle = glaze;
    paint.fillRect(0, 0, width, height);
    paint.restore();

    return canvas;
  });
}

const prewarmed = new WeakSet<Palette>();

/** Warms commonly opened paper, leather, and passport sheet textures one per idle frame so first hover/open never stalls. */
export function prewarmMaterials(palette: Palette): () => void {
  if (typeof window === "undefined" || prewarmed.has(palette)) return () => {};
  prewarmed.add(palette);
  const steps: (() => void)[] = [
    () => paperTextureUrl(palette, "manila"),
    () => paperTextureUrl(palette, "manila-deep"),
    () => paperTextureUrl(palette, "margin"),
    () => paperTextureUrl(palette, "security"),
    () => paperTextureUrl(palette, "reference"),
    () => bookGutterTextureUrl(palette),
    () => leatherTextureUrl(palette, "allied"),
    () => leatherTextureUrl(palette, "neutral"),
    () => leatherTextureUrl(palette, "soviet"),
    () => passportPageTextureUrl(palette, "allied"),
    () => passportPageTextureUrl(palette, "neutral"),
    () => passportPageTextureUrl(palette, "soviet"),
  ];
  let cancelled = false;
  let handle: number | ReturnType<typeof setTimeout> | undefined;
  const runNext = () => {
    handle = undefined;
    if (cancelled) return;
    const step = steps.shift();
    if (!step) return;
    step();
    schedule();
  };
  const schedule = () => {
    if (cancelled || !steps.length) return;
    handle = typeof requestIdleCallback === "function"
      ? requestIdleCallback(runNext, { timeout: 2500 })
      : setTimeout(runNext, 60);
  };
  schedule();
  return () => {
    cancelled = true;
    if (handle !== undefined) {
      if (typeof cancelIdleCallback === "function" && typeof handle === "number") cancelIdleCallback(handle);
      else clearTimeout(handle);
    }
  };
}
