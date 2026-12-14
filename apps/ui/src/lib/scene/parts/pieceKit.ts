import type { Affiliation } from "@repo/game";
import { onDestroy } from "svelte";
import { BoxGeometry, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, type CanvasTexture, type Object3D } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { makeCanvas, medallion, paintTracedIcon, paperGrain, roundedRect, spaced } from "#lib/board/paint.ts";
import { miniatures, type MiniatureId } from "#lib/pieces/inventory.ts";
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

  // The elevated model casts a second silhouette several cities away. Its cone marks the region.
  templates.satellite.object.traverse(part => { part.castShadow = false; });

  const paintTokenFace = (
    kind: "incident" | "outbreak" | "pursuit" | "checkpoint" | "tracker" | "objective" | "action",
  ): CanvasTexture => {
    const { canvas, context: paint } = makeCanvas(128, 128, 2);
    const cx = 64;
    const cy = 64;
    const bg =
      kind === "incident" || kind === "outbreak" || kind === "pursuit"
        ? palette.ink
        : kind === "checkpoint" ? palette.classified : palette.stampBlue;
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
      paint.fillStyle = palette.classified;
      paint.beginPath();
      paint.arc(cx, cy, 50, 0, Math.PI * 2);
      paint.fill();
      paintTracedIcon(paint, "pursuit", cx, cy, 110, palette.ink);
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

  const symptom = makeCanvas(96, 128, 2);
  symptom.context.fillStyle = palette.medusa;
  symptom.context.fillRect(0, 0, 96, 128);
  paintTracedIcon(symptom.context, "chronic-infection", 48, 64, 84, palette.ink);
  const symptomFace = print(symptom.canvas);

  // Capture the assembled miniature once, including procedural meshes and model-local transforms.
  const outlines = new Map<MiniatureId, Group>();
  const depth = new MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const materials = new Set<MeshBasicMaterial | LineBasicMaterial>([depth]);
  function outlineTemplate(id: MiniatureId, source: Group) {
    let template = outlines.get(id);
    if (!template) {
      const piece = miniatures[id];
      const color = piece.kind === "van" ? palette.affiliation[piece.affiliation].color
        : id === "symptom" || id === "cube" ? palette.medusa
        : id === "temporary" || id === "satellite" ? palette.blueprint : palette.ink;
      const fill = new MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false });
      const ink = new LineBasicMaterial({
        color: piece.kind === "van" ? palette.stampInk[piece.affiliation] : palette.ink,
        transparent: true, opacity: id === "temporary" ? 0.2 : 0.46, depthWrite: false,
      });
      materials.add(ink).add(fill);
      const group = new Group();
      source.updateWorldMatrix(false, true);
      source.traverse(mesh => {
        if (!(mesh instanceof Mesh) || mesh.geometry.type === "RingGeometry") return;
        if (piece.kind === "cube" && mesh.geometry.type === "PlaneGeometry") return;
        // The window frames and sills merge into a solid ink block at shelf scale.
        if (id === "temporary" && mesh.material.name === "WindowInk") return;
        const transform = new Matrix4();
        for (let node: Object3D = mesh; node !== source; node = node.parent!) {
          transform.premultiply(node.matrix);
        }
        const geometry = mesh.geometry.clone().applyMatrix4(transform);
        const mask = new Mesh(geometry, depth);
        mask.renderOrder = -1;
        // RoundedBoxGeometry's 10° bevel steps fall below the 26° edge crease threshold; trace a crisp cube frame instead.
        const edgeSource = mesh.geometry === medusaCubeGeo
          ? new BoxGeometry(cubeWidth, cubeWidth, cubeWidth).applyMatrix4(transform)
          : geometry;
        const edges = new EdgesGeometry(edgeSource, 26);
        if (edgeSource !== geometry) edgeSource.dispose();
        group.add(mask, new Mesh(geometry, fill), new LineSegments(edges, ink));
      });
      template = group;
      outlines.set(id, group);
    }
    return template;
  }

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
      ...Object.values(vanBadges),
      ...Object.values(discs),
    ])
      texture.dispose();
    symptomFace.dispose();
    for (const material of materials) material.dispose();
    for (const group of outlines.values()) {
      for (const part of group.children) {
        if (part instanceof LineSegments || (part instanceof Mesh && part.material !== depth)) part.geometry.dispose();
      }
    }
    medusaCubeGeo.dispose();
  });

  return { palette, outlineTemplate, symptomFace, medusaCubeGeo, cubeFaces, templates, vanBadges, eyeFace, discs };
}
