import { makeCanvas, paperGrain, pencilLine, roundedRect, spaced, star } from "#lib/board/paint.ts";
import type { Palette } from "./palette.ts";

/** Paints one physical 3D month chit (JAN–DEC) with archival cardstock grain and its objective star count. */
export function paintMonthTile(palette: Palette, label: string, stars: number): HTMLCanvasElement {
  const width = 108;
  const height = 92;
  const { canvas, context: paint } = makeCanvas(width, height, 3);

  paint.fillStyle = palette.manila;
  paint.fillRect(0, 0, width, height);
  paperGrain(paint, width, height, label.charCodeAt(0) * 13 + label.charCodeAt(2) * 7, 0.28);

  // Subtle cream bevel along the far edge and dark archival rule framing the chit face.
  paint.strokeStyle = palette.margin;
  paint.globalAlpha = 0.65;
  paint.lineWidth = 3;
  paint.strokeRect(2, 2, width - 4, height - 4);

  paint.globalAlpha = 0.58;
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2;
  roundedRect(paint, 5, 5, width - 10, height - 10, 5);
  paint.stroke();

  paint.globalAlpha = 1;
  paint.font = `800 32px ${palette.font.display}`;
  spaced(paint, 1.4);
  paint.textAlign = "center";
  paint.textBaseline = "top";
  paint.fillStyle = palette.ink;
  paint.fillText(label, width / 2 + 0.6, 12);

  const starSpacing = 25;
  const starStart = width / 2 - ((stars - 1) * starSpacing) / 2;
  const starY = height - 25;
  for (let i = 0; i < stars; i++) {
    const sx = starStart + i * starSpacing;
    paint.globalAlpha = 0.44;
    paint.fillStyle = palette.ink;
    paint.beginPath();
    paint.arc(sx, starY, 10.6, 0, Math.PI * 2);
    paint.fill();
    paint.globalAlpha = 1;
    paint.fillStyle = palette.margin;
    star(paint, sx, starY, 5, 8.2, 3.6);
    paint.fill();
  }

  return canvas;
}

/** Shared transparent red grease-pencil cross-off overlay drawn over a completed month chit. */
export function paintMonthCross(palette: Palette): HTMLCanvasElement {
  const width = 108;
  const height = 92;
  const { canvas, context: paint } = makeCanvas(width, height, 3);
  const red = { color: palette.stamp, width: 9 };
  pencilLine(
    paint,
    [
      [18, 16],
      [54, 47],
      [90, 76],
    ],
    { ...red, seed: 71 },
  );
  pencilLine(
    paint,
    [
      [88, 15],
      [53, 46],
      [18, 77],
    ],
    { ...red, seed: 83 },
  );
  return canvas;
}

/** Paints the 3D archival plaque anchoring the left end of the Threat Level track. */
export function paintThreatPlaque(palette: Palette): HTMLCanvasElement {
  const width = 156;
  const height = 88;
  const { canvas, context: paint } = makeCanvas(width, height, 3);

  paint.fillStyle = palette.ink;
  paint.fillRect(0, 0, width, height);
  paperGrain(paint, width, height, 19, 0.16);

  paint.globalAlpha = 0.72;
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 2.4;
  roundedRect(paint, 6, 6, width - 12, height - 12, 5);
  paint.stroke();

  paint.globalAlpha = 1;
  paint.fillStyle = palette.margin;
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.font = `800 28px ${palette.font.display}`;
  spaced(paint, 2.2);
  paint.fillText("THREAT", width / 2 + 1, height / 2 - 14);
  paint.fillStyle = palette.foil;
  paint.font = `700 24px ${palette.font.display}`;
  spaced(paint, 2.6);
  paint.fillText("LEVEL", width / 2 + 1.2, height / 2 + 16);

  return canvas;
}

/** Paints one circular 3D Threat Level rate medallion (2, 2, 2, 3, 3, 4), warming toward crimson at the right end. */
export function paintThreatDisc(palette: Palette, rate: number, index: number, total: number): HTMLCanvasElement {
  const size = 96;
  const center = size / 2;
  const radius = size / 2 - 2;
  const { canvas, context: paint } = makeCanvas(size, size, 3);

  paint.beginPath();
  paint.arc(center, center, radius, 0, Math.PI * 2);
  paint.fillStyle = palette.margin;
  paint.fill();

  paint.globalAlpha = 0.48 + (0.52 * index) / Math.max(1, total - 1);
  paint.beginPath();
  paint.arc(center, center, radius - 7, 0, Math.PI * 2);
  paint.fillStyle = palette.stamp;
  paint.fill();

  paint.globalAlpha = 0.78;
  paint.lineWidth = 3;
  paint.strokeStyle = palette.ink;
  paint.beginPath();
  paint.arc(center, center, radius - 1.5, 0, Math.PI * 2);
  paint.stroke();

  paint.globalAlpha = 1;
  paint.font = `800 48px ${palette.font.display}`;
  spaced(paint, 0);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillStyle = palette.margin;
  paint.fillText(String(rate), center, center + 3);

  return canvas;
}
