import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

export type ProceduralTextureSet = {
  coatWeaveMap: CanvasTexture;
  coatWeaveBump: CanvasTexture;
  scarfWeaveMap: CanvasTexture;
  scarfWeaveBump: CanvasTexture;
  hairStrandBump: CanvasTexture;
  furBump: CanvasTexture;
  feltBump: CanvasTexture;
  leatherBump: CanvasTexture;
  irisMap: CanvasTexture;
  watchDialMap: CanvasTexture;
  dispose: () => void;
};

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to allocate 2D canvas context for character textures.");
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options: { repeatX?: number; repeatY?: number; srgb?: boolean } = {},
): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  if (options.repeatX !== undefined && options.repeatY !== undefined) {
    tex.repeat.set(options.repeatX, options.repeatY);
  }
  if (options.srgb) {
    tex.colorSpace = SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Fine 1962 Savile Row herringbone wool twill color + bump maps (neutral albedo so material tint works cleanly). */
function paintHerringboneWeave(
  size: number,
  seed: number,
  contrast: number,
): { map: CanvasTexture; bump: CanvasTexture } {
  const rand = seededRand(seed);
  const colorC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const cImg = colorC.ctx.createImageData(size, size);
  const bImg = bumpC.ctx.createImageData(size, size);

  const period = 16;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const col = Math.floor(x / (period / 2));
      const diag = (col % 2 === 0 ? x + y : x - y + size) % 4;
      const rib = diag < 2 ? 1 : -1;
      const grain = (rand() - 0.5) * 0.45;
      const val = 0.92 + (rib * contrast + grain * contrast * 0.5);
      const lum = Math.max(185, Math.min(255, Math.round(val * 255)));
      const bVal = Math.max(0, Math.min(255, Math.round((0.5 + rib * 0.28 + grain * 0.22) * 255)));

      const idx = (y * size + x) * 4;
      cImg.data[idx] = lum;
      cImg.data[idx + 1] = lum;
      cImg.data[idx + 2] = Math.min(255, lum + 2);
      cImg.data[idx + 3] = 255;

      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }
  colorC.ctx.putImageData(cImg, 0, 0);
  bumpC.ctx.putImageData(bImg, 0, 0);

  return {
    map: finalizeTexture(colorC.canvas, { repeatX: 6, repeatY: 6, srgb: true }),
    bump: finalizeTexture(bumpC.canvas, { repeatX: 6, repeatY: 6 }),
  };
}

/** Tactile woven cashmere scarf plaid/herringbone albedo + bump. */
function paintScarfWeave(size: number): { map: CanvasTexture; bump: CanvasTexture } {
  const rand = seededRand(419);
  const colorC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const cImg = colorC.ctx.createImageData(size, size);
  const bImg = bumpC.ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = Math.sin((x / size) * Math.PI * 32) * 0.5 + 0.5;
      const weft = Math.sin((y / size) * Math.PI * 32) * 0.5 + 0.5;
      const knit = ((x + y) % 6 < 3 ? warp : weft) - 0.5;
      const fineStripe = x % 32 < 2 || y % 32 < 2 ? -0.14 : 0;
      const fuzz = (rand() - 0.5) * 0.10;
      const cLum = Math.max(150, Math.min(255, Math.round((0.92 + knit * 0.10 + fineStripe + fuzz) * 255)));
      const bLum = Math.max(0, Math.min(255, Math.round((0.5 + knit * 0.42 + fuzz * 1.6) * 255)));

      const idx = (y * size + x) * 4;
      cImg.data[idx] = cLum;
      cImg.data[idx + 1] = Math.max(135, cLum - 4);
      cImg.data[idx + 2] = Math.max(135, cLum - 4);
      cImg.data[idx + 3] = 255;

      bImg.data[idx] = bLum;
      bImg.data[idx + 1] = bLum;
      bImg.data[idx + 2] = bLum;
      bImg.data[idx + 3] = 255;
    }
  }
  colorC.ctx.putImageData(cImg, 0, 0);
  bumpC.ctx.putImageData(bImg, 0, 0);

  return {
    map: finalizeTexture(colorC.canvas, { repeatX: 4, repeatY: 4, srgb: true }),
    bump: finalizeTexture(bumpC.canvas, { repeatX: 4, repeatY: 4 }),
  };
}

/** Directional combed hair-strand normal/bump relief for silky light falloff. */
function paintHairStrandBump(size: number): CanvasTexture {
  const rand = seededRand(1962);
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = "rgb(128, 128, 128)";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const w = 0.8 + rand() * 1.9;
    const shade = Math.round(75 + rand() * 115);
    ctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, 0.55)`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const sway = (rand() - 0.5) * 10;
    ctx.bezierCurveTo(x + sway, size * 0.33, x - sway, size * 0.66, x, size);
    ctx.stroke();
  }
  return finalizeTexture(canvas, { repeatX: 3, repeatY: 2 });
}

/** Organic tufted fur bump for Moscow Ushanka. */
function paintFurBump(size: number): CanvasTexture {
  const rand = seededRand(707);
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = "rgb(112, 112, 112)";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 6 + rand() * 14;
    const ang = Math.PI * 0.5 + (rand() - 0.5) * 0.9;
    const shade = Math.round(45 + rand() * 180);
    ctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, 0.62)`;
    ctx.lineWidth = 1.2 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  return finalizeTexture(canvas, { repeatX: 3, repeatY: 2 });
}

/** Fine brushed felt / leather micro-grain bump texture. */
function paintMicroGrainBump(size: number, seed: number, contrast: number, repeat: number): CanvasTexture {
  const rand = seededRand(seed);
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round((0.5 + (rand() - 0.5) * contrast) * 255)));
    const idx = i * 4;
    img.data[idx] = v;
    img.data[idx + 1] = v;
    img.data[idx + 2] = v;
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { repeatX: repeat, repeatY: repeat });
}

/** Radial sculpted eye iris texture (limbal ring, starburst iris fibers, subtle upper-lid AO). */
function paintIrisMap(size: number): CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  const grad = ctx.createRadialGradient(cx, cy, r * 0.18, cx, cy, r);
  grad.addColorStop(0.0, "rgb(18, 22, 26)");
  grad.addColorStop(0.32, "rgb(142, 168, 178)");
  grad.addColorStop(0.68, "rgb(190, 212, 218)");
  grad.addColorStop(0.86, "rgb(82, 98, 108)");
  grad.addColorStop(1.0, "rgb(28, 34, 40)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(88);
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2 + (rand() - 0.5) * 0.04;
    const bright = rand() > 0.45;
    ctx.strokeStyle = bright ? "rgba(235, 244, 248, 0.34)" : "rgba(35, 48, 56, 0.32)";
    ctx.lineWidth = 1.2 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.34, cy + Math.sin(a) * r * 0.34);
    ctx.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
    ctx.stroke();
  }

  // Subtle upper-eyelid ambient shadow + crisp studio catchlight
  const lidShadow = ctx.createLinearGradient(0, 0, 0, size * 0.42);
  lidShadow.addColorStop(0, "rgba(18, 20, 24, 0.48)");
  lidShadow.addColorStop(1, "rgba(18, 20, 24, 0)");
  ctx.fillStyle = lidShadow;
  ctx.fillRect(0, 0, size, size * 0.42);

  ctx.fillStyle = "rgba(255, 252, 244, 0.82)";
  ctx.beginPath();
  ctx.arc(cx + r * 0.28, cy - r * 0.24, r * 0.11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 1962 Swiss gold dress chronograph analog watch dial texture (UV [0..1]). */
function paintWatchDialMap(size: number): CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.47;

  const bg = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  bg.addColorStop(0, "rgb(248, 243, 228)");
  bg.addColorStop(0.84, "rgb(232, 223, 198)");
  bg.addColorStop(1, "rgb(198, 185, 152)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Outer minute track ring
  ctx.strokeStyle = "rgb(52, 46, 38)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.90, 0, Math.PI * 2);
  ctx.stroke();

  // 12 gold & ink hour baton indices
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI * 0.5;
    const major = i % 5 === 0;
    const inner = major ? r * 0.74 : r * 0.84;
    const outer = r * 0.90;
    ctx.strokeStyle = major ? "rgb(168, 128, 46)" : "rgb(70, 62, 52)";
    ctx.lineWidth = major ? (i % 15 === 0 ? 4.5 : 3.0) : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }

  // Twin recessed chronograph sub-dials
  for (const offset of [-r * 0.36, r * 0.36]) {
    ctx.strokeStyle = "rgba(86, 76, 62, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx + offset, cy, r * 0.18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Classic 10:10 watchmaker hands + crimson sweep second hand
  const drawHand = (angleRad: number, length: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(angleRad) * length * 0.16, cy - Math.sin(angleRad) * length * 0.16);
    ctx.lineTo(cx + Math.cos(angleRad) * length, cy + Math.sin(angleRad) * length);
    ctx.stroke();
  };
  drawHand((-150 * Math.PI) / 180, r * 0.52, 5.0, "rgb(42, 34, 24)");
  drawHand((-30 * Math.PI) / 180, r * 0.74, 3.6, "rgb(42, 34, 24)");
  drawHand((48 * Math.PI) / 180, r * 0.82, 1.8, "rgb(176, 36, 38)");

  // Gold center pinion
  ctx.fillStyle = "rgb(206, 162, 66)";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.065, 0, Math.PI * 2);
  ctx.fill();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(): ProceduralTextureSet {
  const coat = paintHerringboneWeave(128, 101, 0.075);
  const scarf = paintScarfWeave(128);
  const hairStrandBump = paintHairStrandBump(128);
  const furBump = paintFurBump(128);
  const feltBump = paintMicroGrainBump(128, 303, 0.42, 5);
  const leatherBump = paintMicroGrainBump(128, 505, 0.30, 6);
  const irisMap = paintIrisMap(128);
  const watchDialMap = paintWatchDialMap(192);

  const all: CanvasTexture[] = [
    coat.map,
    coat.bump,
    scarf.map,
    scarf.bump,
    hairStrandBump,
    furBump,
    feltBump,
    leatherBump,
    irisMap,
    watchDialMap,
  ];

  return {
    coatWeaveMap: coat.map,
    coatWeaveBump: coat.bump,
    scarfWeaveMap: scarf.map,
    scarfWeaveBump: scarf.bump,
    hairStrandBump,
    furBump,
    feltBump,
    leatherBump,
    irisMap,
    watchDialMap,
    dispose() {
      for (const tex of all) tex.dispose();
    },
  };
}
