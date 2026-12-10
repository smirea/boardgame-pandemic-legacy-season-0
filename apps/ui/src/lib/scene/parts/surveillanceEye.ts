import { makeCanvas } from "#lib/board/paint.ts";
import type { Palette } from "../palette.ts";

/**
 * Paints the high-contrast 1962 enamel Surveillance Eye medallion face
 * mounted inside sculpted 3D brass Surveillance Eye tokens.
 */
export function paintSurveillanceEyeFace(palette: Palette): HTMLCanvasElement {
  const size = 192;
  const { canvas, context: paint } = makeCanvas(size, size, 2);
  const cx = size / 2;
  const cy = size / 2;

  // Deep obsidian enamel field
  paint.fillStyle = palette.ink;
  paint.beginPath();
  paint.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  paint.fill();

  // Warm brass inner bezel ring + 12 surveillance reticle ticks
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 3;
  paint.beginPath();
  paint.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  paint.stroke();

  paint.lineWidth = 2.2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = size * (i % 3 === 0 ? 0.35 : 0.385);
    const r1 = size * 0.43;
    paint.beginPath();
    paint.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    paint.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    paint.stroke();
  }

  // Sculpted almond sclera in archival ivory
  const rx = size * 0.34;
  const ry = size * 0.22;
  paint.save();
  paint.beginPath();
  paint.moveTo(cx - rx, cy);
  paint.quadraticCurveTo(cx, cy - ry * 1.38, cx + rx, cy);
  paint.quadraticCurveTo(cx, cy + ry * 1.38, cx - rx, cy);
  paint.closePath();

  const scleraGrad = paint.createRadialGradient(cx, cy - 6, 4, cx, cy, rx);
  scleraGrad.addColorStop(0, palette.margin);
  scleraGrad.addColorStop(0.72, palette.manila);
  scleraGrad.addColorStop(1, palette.manilaDeep);
  paint.fillStyle = scleraGrad;
  paint.fill();

  paint.clip();

  // Crimson espionage iris ring with fine radial shutter striations
  const irisR = size * 0.165;
  const irisGrad = paint.createRadialGradient(cx, cy, irisR * 0.3, cx, cy, irisR);
  irisGrad.addColorStop(0, palette.stamp);
  irisGrad.addColorStop(0.68, palette.stampDeep);
  irisGrad.addColorStop(1, palette.ink);
  paint.fillStyle = irisGrad;
  paint.beginPath();
  paint.arc(cx, cy, irisR, 0, Math.PI * 2);
  paint.fill();

  paint.strokeStyle = palette.foil;
  paint.globalAlpha = 0.38;
  paint.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    paint.beginPath();
    paint.moveTo(cx + Math.cos(a) * (irisR * 0.48), cy + Math.sin(a) * (irisR * 0.48));
    paint.lineTo(cx + Math.cos(a) * (irisR * 0.92), cy + Math.sin(a) * (irisR * 0.92));
    paint.stroke();
  }
  paint.globalAlpha = 1;

  // Obsidian pupil + specular glint
  paint.fillStyle = palette.ink;
  paint.beginPath();
  paint.arc(cx, cy, size * 0.082, 0, Math.PI * 2);
  paint.fill();

  paint.fillStyle = palette.margin;
  paint.beginPath();
  paint.arc(cx - size * 0.045, cy - size * 0.045, size * 0.026, 0, Math.PI * 2);
  paint.fill();

  paint.restore();

  // Crisp metallic brass eyelid rim
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 3.4;
  paint.beginPath();
  paint.moveTo(cx - rx, cy);
  paint.quadraticCurveTo(cx, cy - ry * 1.38, cx + rx, cy);
  paint.quadraticCurveTo(cx, cy + ry * 1.38, cx - rx, cy);
  paint.closePath();
  paint.stroke();

  return canvas;
}
