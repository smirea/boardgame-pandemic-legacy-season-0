import { makeCanvas, paperGrain, seeded } from "#lib/board/paint.ts";
import type { Palette } from "./palette.ts";

/** The desk top: one long board, grain running left to right, drawn rather than photographed so it takes the theme's colours. */
export function paintWood(palette: Palette): HTMLCanvasElement {
  const width = 4096;
  const height = 2816;
  const { canvas, context: paint } = makeCanvas(width, height, 1);
  const random = seeded(60);
  paint.fillStyle = palette.deskWood;
  paint.fillRect(0, 0, width, height);
  paint.lineCap = "round";
  for (let i = 0; i < 6000; i++) {
    const y = random() * height;
    const x = random() * width - 200;
    const length = 200 + random() * 900;
    const sway = (random() - 0.5) * 10;
    paint.globalAlpha = 0.03 + random() * 0.08;
    paint.strokeStyle = random() < 0.72 ? palette.deskWoodGrain : palette.ashtray;
    paint.lineWidth = 0.6 + random() * 2.4;
    paint.beginPath();
    paint.moveTo(x, y);
    paint.bezierCurveTo(x + length * 0.3, y + sway, x + length * 0.7, y - sway, x + length, y + sway * 0.4);
    paint.stroke();
  }
  paint.globalAlpha = 0.5;
  paint.strokeStyle = palette.deskWoodGrain;
  paint.lineWidth = 3;
  for (let seam = 1; seam < 5; seam++) {
    const y = (seam * height) / 5 + (random() - 0.5) * 30;
    paint.beginPath();
    paint.moveTo(0, y);
    paint.lineTo(width, y);
    paint.stroke();
  }
  paperGrain(paint, width, height, 17, 0.17);
  return canvas;
}

/** What a spot light is shone through to throw the bars of a window blind across the desk. */
export function paintBlinds(): HTMLCanvasElement {
  const size = 512;
  const slats = 30;
  const pitch = (size - 60) / slats;
  const { canvas, context: paint } = makeCanvas(size, size, 1);
  paint.fillStyle = "black";
  paint.fillRect(0, 0, size, size);
  paint.fillStyle = "white";
  for (let slat = 0; slat < slats; slat++) {
    paint.globalAlpha = 0.5 + 0.5 * Math.sin((slat / (slats - 1)) * Math.PI);
    paint.fillRect(30, 30 + slat * pitch, size - 60, pitch * 0.56);
  }
  return canvas;
}
