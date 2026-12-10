import { makeCanvas } from "#lib/board/paint.ts";
import type { Palette } from "../palette.ts";

/**
 * Paints the crimson-red 1962 enamel Surveillance Eye token face matching the printed Season 0 board.
 */
export function paintSurveillanceEyeFace(palette: Palette): HTMLCanvasElement {
  const size = 192;
  const { canvas, context: paint } = makeCanvas(size, size, 2);
  const cx = size / 2;
  const cy = size / 2;

  // Crimson espionage enamel disc matching printed board red surveillance eyes
  const discGrad = paint.createRadialGradient(cx - 10, cy - 12, 8, cx, cy, size * 0.5);
  discGrad.addColorStop(0, palette.stamp);
  discGrad.addColorStop(0.78, palette.stamp);
  discGrad.addColorStop(1, palette.stampDeep);
  paint.fillStyle = discGrad;
  paint.beginPath();
  paint.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  paint.fill();

  // Subtle cream inner ring framing the crimson disc
  paint.strokeStyle = palette.margin;
  paint.globalAlpha = 0.85;
  paint.lineWidth = 4;
  paint.beginPath();
  paint.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  paint.stroke();
  paint.globalAlpha = 1;

  // Bold almond sclera in crisp archival ivory
  const rx = size * 0.34;
  const ry = size * 0.21;
  paint.save();
  paint.beginPath();
  paint.moveTo(cx - rx, cy);
  paint.quadraticCurveTo(cx, cy - ry * 1.4, cx + rx, cy);
  paint.quadraticCurveTo(cx, cy + ry * 1.4, cx - rx, cy);
  paint.closePath();

  paint.fillStyle = palette.margin;
  paint.fill();
  paint.clip();

  // Bright crimson iris ring
  const irisR = size * 0.165;
  paint.fillStyle = palette.stamp;
  paint.beginPath();
  paint.arc(cx, cy, irisR, 0, Math.PI * 2);
  paint.fill();

  // Dark deep-crimson iris outer contour
  paint.strokeStyle = palette.stampDeep;
  paint.lineWidth = 3;
  paint.stroke();

  // Dark pupil + crisp specular glint
  paint.fillStyle = palette.ink;
  paint.beginPath();
  paint.arc(cx, cy, size * 0.082, 0, Math.PI * 2);
  paint.fill();

  paint.fillStyle = palette.margin;
  paint.beginPath();
  paint.arc(cx - size * 0.042, cy - size * 0.042, size * 0.028, 0, Math.PI * 2);
  paint.fill();

  paint.restore();

  // Clean dark-crimson eyelid outline for sharp contrast at map zoom
  paint.strokeStyle = palette.stampDeep;
  paint.lineWidth = 3.6;
  paint.beginPath();
  paint.moveTo(cx - rx, cy);
  paint.quadraticCurveTo(cx, cy - ry * 1.4, cx + rx, cy);
  paint.quadraticCurveTo(cx, cy + ry * 1.4, cx - rx, cy);
  paint.closePath();
  paint.stroke();

  return canvas;
}
