import type { Affiliation } from "@repo/game";
import { onDestroy } from "svelte";
import type { CanvasTexture } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { makeCanvas, medallion, paintTracedIcon, paperGrain, roundedRect, spaced } from "#lib/board/paint.ts";
import { miniatures } from "#lib/pieces/inventory.ts";
import { cloneEnemyAgentModel, cloneTintedModel, type DeskModels } from "../models.ts";
import type { Palette } from "../palette.ts";
import { printed } from "../three.ts";
import { paintSurveillanceEyeFace } from "./surveillanceEye.ts";

export type PieceKit = ReturnType<typeof createPieceKit>;
export const CUBE_BADGE_WIDTH = 0.0156;
const cubeWidth = miniatures.cube.height * 2;
const cubeBevel = 0.0018;
export const CUBE_FACE_WIDTH = cubeWidth - 2 * cubeBevel;

export function createPieceKit(palette: Palette, models: DeskModels, anisotropy: number) {
  const print = (canvas: HTMLCanvasElement) => printed(canvas, anisotropy);

  const medusaCubeGeo = new RoundedBoxGeometry(cubeWidth, cubeWidth, cubeWidth, 3, cubeBevel);

  const cubeFaces = [0, 1, 2, 3].map((n) => {
    const { canvas, context } = makeCanvas(96, 96, 2);
    roundedRect(context, 0, 0, 96, 96, 12);
    context.fillStyle = palette.ink;
    context.fill();
    roundedRect(context, 8, 8, 80, 80, 7);
    context.fillStyle = palette.medusa;
    context.fill();
    if (n) {
      context.fillStyle = palette.ink;
      context.font = `800 94px ${palette.font.display}`;
      context.textAlign = "center";
      context.textBaseline = "alphabetic";
      const { actualBoundingBoxAscent, actualBoundingBoxDescent } = context.measureText(String(n));
      context.fillText(String(n), 48, 48 + (actualBoundingBoxAscent - actualBoundingBoxDescent) / 2);
    }
    return print(canvas);
  });

  const agentCounts = [1, 2, 3].map((n) => {
    const { canvas, context } = makeCanvas(96, 96, 2);
    context.fillStyle = n === 3 ? palette.stampDeep : palette.ink;
    context.fillRect(0, 0, 96, 96);
    context.strokeStyle = n === 3 ? palette.margin : palette.foil;
    context.lineWidth = 6;
    context.beginPath();
    context.arc(48, 48, 44, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = palette.margin;
    context.font = `800 87px ${palette.font.display}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(String(n), 48, 53);
    return print(canvas);
  });

  const { vanBadges, eyeFace } = (() => {
    const paintBadge = (aff: Affiliation) => {
      const { canvas, context: paint } = makeCanvas(96, 96, 2);
      const spec = palette.affiliation[aff];
      medallion(paint, spec.icon, 48, 48, 42, {
        disc: palette.medallion,
        glyph: spec.color,
        rim: palette.margin,
      });
      return print(canvas);
    };
    return {
      vanBadges: {
        allied: paintBadge("allied"),
        neutral: paintBadge("neutral"),
        soviet: paintBadge("soviet"),
      },
      eyeFace: print(paintSurveillanceEyeFace(palette)),
    };
  })();

  const templates = {
    agent: cloneEnemyAgentModel(models.pieces.agent, palette),
    safePerm: cloneTintedModel(models.pieces.safehouse, palette.margin),
    safeTemp: cloneTintedModel(models.pieces.safehouse, palette.blueprint, { roof: palette.stampBlue, opacity: 0.87 }),
    satellite: cloneTintedModel(models.pieces.satellite, palette.blueprint),
    van: {
      allied: cloneTintedModel(models.pieces.van, palette.affiliation.allied.color, { roof: palette.stampInk.allied }),
      neutral: cloneTintedModel(models.pieces.van, palette.affiliation.neutral.color, { roof: palette.stampInk.neutral }),
      soviet: cloneTintedModel(models.pieces.van, palette.affiliation.soviet.color, { roof: palette.stampInk.soviet }),
    },
  };

  const paintTokenFace = (
    kind: "incident" | "outbreak" | "pursuit" | "checkpoint" | "tracker" | "objective" | "action",
  ): CanvasTexture => {
    const { canvas, context: paint } = makeCanvas(128, 128, 2);
    const cx = 64;
    const cy = 64;
    const bg =
      kind === "incident" || kind === "outbreak"
        ? palette.ink
        : kind === "pursuit"
          ? palette.stamp
          : kind === "checkpoint"
            ? palette.classified
            : palette.stampBlue;
    paint.fillStyle = bg;
    paint.fillRect(0, 0, 128, 128);
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 5;
    paint.beginPath();
    paint.arc(cx, cy, 55, 0, Math.PI * 2);
    paint.stroke();

    paint.fillStyle = kind === "checkpoint" ? palette.ink : palette.margin;
    if (kind === "tracker") {
      paint.fillStyle = palette.margin;
      paint.fillRect(0, 0, 128, 128);
      paint.strokeStyle = palette.stamp;
      paint.lineWidth = 7;
      for (const radius of [17, 33, 49]) {
        paint.beginPath();
        paint.arc(cx, cy, radius, 0, Math.PI * 2);
        paint.stroke();
      }
      paint.fillStyle = palette.stamp;
      paint.beginPath();
      paint.arc(cx, cy, 12, 0, Math.PI * 2);
      paint.fill();
    } else if (kind === "objective") {
      paint.fillStyle = palette.margin;
      paint.fillRect(0, 0, 128, 128);
      paint.fillStyle = palette.ink;
      paint.beginPath();
      for (let i = 0; i < 10; i++) {
        const theta = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 ? 22 : 53;
        paint.lineTo(cx + Math.cos(theta) * r, cy + Math.sin(theta) * r);
      }
      paint.fill();
    } else if (kind === "incident") {
      paint.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = i % 2 === 0 ? 42 : 18;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) paint.moveTo(x, y);
        else paint.lineTo(x, y);
      }
      paint.closePath();
      paint.fillStyle = palette.classified;
      paint.fill();
      paint.fillStyle = palette.ink;
      paint.beginPath();
      paint.arc(cx, cy, 11, 0, Math.PI * 2);
      paint.fill();
    } else if (kind === "outbreak") {
      paintTracedIcon(paint, "outbreak", cx, cy, 120, palette.medusa);
    } else if (kind === "pursuit") {
      // Bold classified-orange double-chevron pursuit tracker (distinct from the crimson Surveillance Eye)
      paint.fillStyle = palette.classified;
      paint.beginPath();
      paint.arc(cx, cy, 52, 0, Math.PI * 2);
      paint.fill();
      paint.strokeStyle = palette.ink;
      paint.lineWidth = 8;
      paint.lineCap = "round";
      paint.lineJoin = "round";
      for (const ox of [-14, 10]) {
        paint.beginPath();
        paint.moveTo(cx + ox - 14, cy - 22);
        paint.lineTo(cx + ox + 10, cy);
        paint.lineTo(cx + ox - 14, cy + 22);
        paint.stroke();
      }
    } else if (kind === "checkpoint") {
      // Bold high-contrast Cold War barrier stripes + crisp gate bar readable at tabletop distance.
      paint.save();
      paint.beginPath();
      paint.arc(cx, cy, 52, 0, Math.PI * 2);
      paint.clip();
      paint.fillStyle = palette.classified;
      paint.fillRect(0, 0, 128, 128);
      paint.fillStyle = palette.ink;
      for (let s = -128; s < 256; s += 28) {
        paint.beginPath();
        paint.moveTo(s, 0);
        paint.lineTo(s + 13, 0);
        paint.lineTo(s - 35, 128);
        paint.lineTo(s - 48, 128);
        paint.closePath();
        paint.fill();
      }
      paint.restore();
      // Horizontal white-rimmed checkpoint gate beam
      roundedRect(paint, 18, 46, 92, 36, 6);
      paint.fillStyle = palette.ink;
      paint.fill();
      paint.lineWidth = 4;
      paint.strokeStyle = palette.margin;
      paint.stroke();
      paint.fillStyle = palette.margin;
      paint.font = `800 22px ${palette.font.display}`;
      spaced(paint, 2);
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.fillText("GATE", cx, cy + 2);
    } else {
      paint.font = `800 26px ${palette.font.display}`;
      spaced(paint, 1.5);
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.fillText("+1", cx, cy + 2);
    }
    paperGrain(paint, 128, 128, 31, 0.16);
    return print(canvas);
  };

  const discs = {
    incident: paintTokenFace("incident"),
    outbreak: paintTokenFace("outbreak"),
    pursuit: paintTokenFace("pursuit"),
    checkpoint: paintTokenFace("checkpoint"),
    tracker: paintTokenFace("tracker"),
    objective: paintTokenFace("objective"),
    action: paintTokenFace("action"),
  };
  onDestroy(() => {
    for (const object of [
      templates.agent,
      templates.safePerm,
      templates.safeTemp,
      templates.satellite,
      ...Object.values(templates.van),
    ])
      object.dispose();
    for (const texture of [
      eyeFace,
      ...cubeFaces,
      ...agentCounts,
      ...Object.values(vanBadges),
      ...Object.values(discs),
    ])
      texture.dispose();
    medusaCubeGeo.dispose();
  });

  return { palette, medusaCubeGeo, cubeFaces, templates, agentCounts, vanBadges, eyeFace, discs };
}
