import type { Affiliation } from "@repo/game";
import { onDestroy } from "svelte";
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  type CanvasTexture,
  type Material,
  type Object3D,
} from "three";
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

export type MeshPart = {
  geometry: BufferGeometry;
  material: Material;
  localMatrix: Matrix4;
  castShadow: boolean;
  receiveShadow: boolean;
};

export type PieceBlueprint = {
  parts: readonly MeshPart[];
  bounds: Box3;
};

export type GhostBlueprint = {
  meshGeometry: BufferGeometry;
  edgePositions: Float32Array;
  fillMaterial: MeshBasicMaterial;
  edgeMaterial: LineBasicMaterial;
};

/** Concatenates position-only triangles from non-indexed geometries for flat ghost mask/fill instancing. */
function mergePositionGeometries(geometries: readonly BufferGeometry[]): BufferGeometry {
  let totalVerts = 0;
  const nonIndexed: BufferGeometry[] = [];
  for (const geo of geometries) {
    const src = geo.index ? geo.toNonIndexed() : geo;
    nonIndexed.push(src);
    totalVerts += src.getAttribute("position").count;
  }
  const positions = new Float32Array(totalVerts * 3);
  let cursor = 0;
  for (const src of nonIndexed) {
    const pos = src.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      positions[cursor++] = pos.getX(i);
      positions[cursor++] = pos.getY(i);
      positions[cursor++] = pos.getZ(i);
    }
    if (!geometries.includes(src)) src.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute("position", new Float32BufferAttribute(positions, 3));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function extractBlueprint(root: Group): PieceBlueprint {
  root.updateMatrixWorld(true);
  const parts: MeshPart[] = [];
  const bounds = new Box3();
  const tmpBox = new Box3();
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const localMatrix = new Matrix4();
    for (let cur: Object3D = node; cur !== root; cur = cur.parent!) {
      localMatrix.premultiply(cur.matrix);
    }
    const material = Array.isArray(node.material) ? node.material[0]! : node.material;
    parts.push({
      geometry: node.geometry,
      material,
      localMatrix,
      castShadow: node.castShadow,
      receiveShadow: node.receiveShadow,
    });
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    if (node.geometry.boundingBox) {
      tmpBox.copy(node.geometry.boundingBox).applyMatrix4(localMatrix);
      bounds.union(tmpBox);
    }
  });
  return { parts, bounds };
}

export function createPieceKit(palette: Palette, models: DeskModels, anisotropy: number) {
  const print = (canvas: HTMLCanvasElement) => printed(canvas, anisotropy);
  const ownedGeometries: BufferGeometry[] = [];
  const ownedMaterials: Material[] = [];
  const trackGeo = <T extends BufferGeometry>(geo: T): T => {
    ownedGeometries.push(geo);
    return geo;
  };
  const trackMat = <T extends Material>(mat: T): T => {
    ownedMaterials.push(mat);
    return mat;
  };

  const medusaCubeGeo = trackGeo(new RoundedBoxGeometry(cubeWidth, cubeWidth, cubeWidth, 3, cubeBevel));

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

  const discs = {
    incident: paintTokenFace("incident"),
    outbreak: paintTokenFace("outbreak"),
    pursuit: paintTokenFace("pursuit"),
    checkpoint: paintTokenFace("checkpoint"),
    tracker: paintTokenFace("tracker"),
    objective: paintTokenFace("objective"),
    action: paintTokenFace("action"),
  };

  // Canonical shared sub-part blueprints for GPU-instanced rendering across BoardPieces and SupplyShelf.
  const satelliteConeGeo = trackGeo(new ConeGeometry(0.044, 0.112, 28, 1, true));
  const satelliteConeMat = trackMat(new MeshBasicMaterial({
    color: palette.blueprint,
    transparent: true,
    opacity: 0.14,
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));

  const cubeBodyMat = trackMat(new MeshStandardMaterial({
    color: palette.medusa,
    emissive: palette.medusa,
    emissiveIntensity: 0.12,
    roughness: 0.22,
    metalness: 0.08,
  }));
  const cubeFacePlainGeo = trackGeo(new PlaneGeometry(CUBE_FACE_WIDTH, CUBE_FACE_WIDTH));
  const cubeFaceBadgeGeo = trackGeo(new PlaneGeometry(CUBE_BADGE_WIDTH, CUBE_BADGE_WIDTH));
  const cubeBodyPart: MeshPart = {
    geometry: medusaCubeGeo,
    material: cubeBodyMat,
    localMatrix: new Matrix4().makeTranslation(0, miniatures.cube.height, 0),
    castShadow: true,
    receiveShadow: true,
  };
  const cubeFaceParts: MeshPart[] = [0, 1, 2, 3].map((n) => ({
    geometry: n ? cubeFaceBadgeGeo : cubeFacePlainGeo,
    material: trackMat(new MeshBasicMaterial({
      map: cubeFaces[n],
      alphaTest: 0.5,
      polygonOffset: true,
      polygonOffsetUnits: -2,
      toneMapped: false,
    })),
    localMatrix: new Matrix4()
      .makeTranslation(0, miniatures.cube.height * 2 + (n ? 0.0007 : 0), 0)
      .multiply(new Matrix4().makeRotationX(-Math.PI / 2)),
    castShadow: false,
    receiveShadow: false,
  }));

  const blueprints = new Map<MiniatureId, PieceBlueprint>();

  // Agent
  {
    const root = new Group();
    const inner = new Group();
    inner.scale.setScalar(0.85);
    inner.rotation.y = -0.2;
    const plinth = new Mesh(
      trackGeo(new CylinderGeometry(0.0068, 0.0072, 0.001, 24)),
      trackMat(new MeshStandardMaterial({ color: palette.stampDeep, roughness: 0.42 })),
    );
    plinth.position.y = 0.0005;
    plinth.castShadow = plinth.receiveShadow = true;
    const collar = new Mesh(
      trackGeo(new TorusGeometry(0.0067, 0.00045, 8, 24)),
      trackMat(new MeshStandardMaterial({ color: palette.foil, roughness: 0.26, metalness: 0.78 })),
    );
    collar.position.y = 0.0011;
    collar.rotation.x = Math.PI / 2;
    inner.add(plinth, collar, templates.agent.object.clone(true));
    root.add(inner);
    blueprints.set("agent", extractBlueprint(root));
  }

  // Vans
  {
    const badgeGeo = trackGeo(new CircleGeometry(0.0075, 28));
    for (const aff of ["allied", "neutral", "soviet"] as const) {
      const root = new Group();
      const inner = new Group();
      inner.scale.setScalar(1.06);
      const badge = new Mesh(
        badgeGeo,
        trackMat(new MeshBasicMaterial({ map: vanBadges[aff], toneMapped: false })),
      );
      badge.position.set(-0.002, 0.0199, 0);
      badge.rotation.x = -Math.PI / 2;
      inner.add(templates.van[aff].object.clone(true), badge);
      root.add(inner);
      blueprints.set(`van-${aff}`, extractBlueprint(root));
    }
  }

  // Safehouses
  for (const [id, tpl] of [["safehouse", templates.safePerm], ["temporary", templates.safeTemp]] as const) {
    const root = new Group();
    const inner = new Group();
    inner.rotation.y = -0.45;
    inner.scale.setScalar(1.07);
    inner.add(tpl.object.clone(true));
    root.add(inner);
    blueprints.set(id, extractBlueprint(root));
  }

  // Satellite
  {
    const root = new Group();
    const inner = new Group();
    inner.rotation.set(0.24, 0, -0.18);
    inner.scale.setScalar(1.15);
    inner.add(templates.satellite.object.clone(true));
    root.add(inner);
    blueprints.set("satellite", extractBlueprint(root));
  }

  // Surveillance eye (5 meshes matching SurveillanceEyeToken.svelte)
  {
    const root = new Group();
    const inner = new Group();
    inner.scale.setScalar(0.9);
    const pad = new Mesh(
      trackGeo(new CylinderGeometry(0.0067, 0.007, 0.0008, 28)),
      trackMat(new MeshStandardMaterial({ color: palette.medallion, roughness: 1 })),
    );
    pad.position.y = 0.0004;
    pad.castShadow = pad.receiveShadow = true;
    const bezel = new Mesh(
      trackGeo(new CylinderGeometry(0.0061, 0.0066, 0.0022, 28)),
      trackMat(new MeshStandardMaterial({ color: palette.stampDeep, roughness: 0.34, metalness: 0.14 })),
    );
    bezel.position.y = 0.0019;
    bezel.castShadow = bezel.receiveShadow = true;
    const face = new Mesh(
      trackGeo(new CircleGeometry(0.00565, 28)),
      trackMat(new MeshStandardMaterial({ map: eyeFace, roughness: 0.22, metalness: 0.05 })),
    );
    face.position.y = 0.00315;
    face.rotation.x = -Math.PI / 2;
    const rim = new Mesh(
      trackGeo(new TorusGeometry(0.00575, 0.00042, 10, 28)),
      trackMat(new MeshStandardMaterial({ color: palette.stamp, roughness: 0.28, metalness: 0.18 })),
    );
    rim.position.y = 0.0031;
    rim.rotation.x = Math.PI / 2;
    const pupil = new Mesh(
      trackGeo(new SphereGeometry(0.00135, 16, 12)),
      trackMat(new MeshStandardMaterial({ color: palette.ink, roughness: 0.08, metalness: 0.18 })),
    );
    pupil.position.y = 0.0032;
    pupil.scale.set(1, 0.45, 1);
    inner.add(pad, bezel, face, rim, pupil);
    root.add(inner);
    blueprints.set("surveillance", extractBlueprint(root));
  }

  // Cube (default count 0; count 1..3 swaps the top face part in partsFor)
  {
    const bounds = new Box3();
    medusaCubeGeo.computeBoundingBox();
    bounds.copy(medusaCubeGeo.boundingBox!).applyMatrix4(cubeBodyPart.localMatrix);
    blueprints.set("cube", { parts: [cubeBodyPart, cubeFaceParts[0]!], bounds });
  }

  // Control center & bugged center
  {
    const baseGeo = trackGeo(new CylinderGeometry(0.006, 0.0095, 0.009, 6));
    const baseMat = trackMat(new MeshStandardMaterial({ color: palette.stampDeep, roughness: 0.42, metalness: 0.28 }));
    const bugGeo = trackGeo(new CylinderGeometry(0.004, 0.004, 0.0022, 16));
    const bugMat = trackMat(new MeshStandardMaterial({
      color: palette.foil,
      emissive: palette.attention,
      emissiveIntensity: 0.38,
      metalness: 0.82,
      roughness: 0.2,
    }));
    const centerRoot = new Group();
    const cBase = new Mesh(baseGeo, baseMat);
    cBase.position.y = 0.0045;
    cBase.castShadow = cBase.receiveShadow = true;
    centerRoot.add(cBase);
    blueprints.set("center", extractBlueprint(centerRoot));

    const buggedRoot = new Group();
    const bBase = new Mesh(baseGeo, baseMat);
    bBase.position.y = 0.0045;
    bBase.castShadow = bBase.receiveShadow = true;
    const bug = new Mesh(bugGeo, bugMat);
    bug.position.y = 0.0101;
    bug.castShadow = true;
    buggedRoot.add(bBase, bug);
    blueprints.set("bugged", extractBlueprint(buggedRoot));
  }

  // Symptom
  {
    const root = new Group();
    const card = new Mesh(
      trackGeo(new BoxGeometry(0.015, 0.002, 0.02)),
      trackMat(new MeshStandardMaterial({ color: palette.margin })),
    );
    card.position.y = miniatures.symptom.height;
    card.castShadow = card.receiveShadow = true;
    const face = new Mesh(
      trackGeo(new PlaneGeometry(0.014, 0.019)),
      trackMat(new MeshBasicMaterial({ map: symptomFace, toneMapped: false })),
    );
    face.position.y = 0.00205;
    face.rotation.x = -Math.PI / 2;
    root.add(card, face);
    blueprints.set("symptom", extractBlueprint(root));
  }

  // Checkpoint
  {
    const root = new Group();
    const bar = new Mesh(
      trackGeo(new BoxGeometry(0.022, 0.007, 0.0055)),
      trackMat(new MeshStandardMaterial({ color: palette.steel, metalness: 0.62, roughness: 0.34 })),
    );
    bar.position.y = 0.0035;
    bar.castShadow = bar.receiveShadow = true;
    const stripe = new Mesh(
      trackGeo(new BoxGeometry(0.018, 0.0018, 0.0058)),
      trackMat(new MeshStandardMaterial({ color: palette.stamp, roughness: 0.4 })),
    );
    stripe.position.y = 0.0073;
    const cap = new Mesh(
      trackGeo(new CircleGeometry(0.005, 28)),
      trackMat(new MeshStandardMaterial({ map: discs.checkpoint })),
    );
    cap.position.y = 0.00824;
    cap.rotation.x = -Math.PI / 2;
    root.add(bar, stripe, cap);
    blueprints.set("checkpoint", extractBlueprint(root));
  }

  // Disc tokens (incident, outbreak, pursuit, tracker, objective, action)
  for (const id of ["incident", "outbreak", "pursuit", "tracker", "objective", "action"] as const) {
    const size = id === "pursuit" ? 1.32 : 1;
    const sides = id === "outbreak" ? 8 : 28;
    const color = id === "incident" ? palette.stamp : id === "outbreak" ? palette.medusa : palette.foil;
    const root = new Group();
    const body = new Mesh(
      trackGeo(new CylinderGeometry(0.0076 * size, 0.008 * size, 0.003, sides)),
      trackMat(new MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.22 })),
    );
    body.position.y = 0.0015;
    body.castShadow = body.receiveShadow = true;
    const faceMat = id === "outbreak" || id === "pursuit"
      ? trackMat(new MeshBasicMaterial({ map: discs[id], toneMapped: false }))
      : trackMat(new MeshStandardMaterial({ map: discs[id], roughness: 0.46 }));
    const face = new Mesh(trackGeo(new CircleGeometry(0.0075 * size, sides)), faceMat);
    face.position.y = 0.00305;
    face.rotation.x = -Math.PI / 2;
    root.add(body, face);
    blueprints.set(id, extractBlueprint(root));
  }

  const cubeVariants: readonly (readonly MeshPart[])[] = [0, 1, 2, 3].map((n) => [cubeBodyPart, cubeFaceParts[n]!]);
  function partsFor(id: MiniatureId, cubeCount = 0): readonly MeshPart[] {
    if (id === "cube") return cubeVariants[cubeCount] ?? cubeVariants[0]!;
    const bp = blueprints.get(id);
    if (!bp) throw new Error(`No instanced blueprint for miniature ${id}`);
    return bp.parts;
  }

  function boundsFor(id: MiniatureId): Box3 {
    const bp = blueprints.get(id);
    if (!bp) throw new Error(`No bounds blueprint for miniature ${id}`);
    return bp.bounds;
  }

  // Ghost outlines (shared depth material, merged mesh & edges per MiniatureId).
  const outlines = new Map<MiniatureId, Group>();
  const ghostBlueprints = new Map<MiniatureId, GhostBlueprint>();
  const depthMaterial = new MeshBasicMaterial({
    colorWrite: false,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const materials = new Set<MeshBasicMaterial | LineBasicMaterial>([depthMaterial]);

  function ghostFor(id: MiniatureId): GhostBlueprint {
    let ghost = ghostBlueprints.get(id);
    if (ghost) return ghost;
    const bp = blueprints.get(id);
    if (!bp) throw new Error(`No ghost blueprint for miniature ${id}`);
    const piece = miniatures[id];
    const color = piece.kind === "van" ? palette.affiliation[piece.affiliation].color
      : id === "symptom" || id === "cube" ? palette.medusa
      : id === "temporary" || id === "satellite" ? palette.blueprint : palette.ink;
    const fillMaterial = new MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false });
    const edgeMaterial = new LineBasicMaterial({
      color: piece.kind === "van" ? palette.stampInk[piece.affiliation] : palette.ink,
      transparent: true,
      opacity: id === "temporary" ? 0.2 : 0.46,
      depthWrite: false,
    });
    materials.add(fillMaterial).add(edgeMaterial);

    const meshGeos: BufferGeometry[] = [];
    const edgeChunks: Float32Array[] = [];
    let totalEdgeFloats = 0;

    for (const part of bp.parts) {
      if (part.geometry.type === "RingGeometry") continue;
      if (piece.kind === "cube" && part.geometry.type === "PlaneGeometry") continue;
      // The window frames and sills merge into a solid ink block at shelf scale.
      if (id === "temporary" && part.material.name === "WindowInk") continue;
      const transformed = part.geometry.clone().applyMatrix4(part.localMatrix);
      meshGeos.push(transformed);
      const edgeSource = part.geometry === medusaCubeGeo
        ? new BoxGeometry(cubeWidth, cubeWidth, cubeWidth).applyMatrix4(part.localMatrix)
        : transformed;
      const edges = new EdgesGeometry(edgeSource, 26);
      const pos = edges.getAttribute("position");
      const copy = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        copy[i * 3] = pos.getX(i);
        copy[i * 3 + 1] = pos.getY(i);
        copy[i * 3 + 2] = pos.getZ(i);
      }
      edgeChunks.push(copy);
      totalEdgeFloats += copy.length;
      edges.dispose();
      if (edgeSource !== transformed) edgeSource.dispose();
    }

    const meshGeometry = mergePositionGeometries(meshGeos);
    for (const g of meshGeos) g.dispose();
    const edgePositions = new Float32Array(totalEdgeFloats);
    let offset = 0;
    for (const chunk of edgeChunks) {
      edgePositions.set(chunk, offset);
      offset += chunk.length;
    }

    ghost = { meshGeometry, edgePositions, fillMaterial, edgeMaterial };
    ghostBlueprints.set(id, ghost);
    return ghost;
  }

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
        const mask = new Mesh(geometry, depthMaterial);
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
    for (const geo of ownedGeometries) geo.dispose();
    for (const mat of ownedMaterials) mat.dispose();
    for (const material of materials) material.dispose();
    for (const ghost of ghostBlueprints.values()) ghost.meshGeometry.dispose();
    for (const group of outlines.values()) {
      for (const part of group.children) {
        if (part instanceof LineSegments || (part instanceof Mesh && part.material !== depthMaterial)) part.geometry.dispose();
      }
    }
  });

  return {
    palette,
    outlineTemplate,
    partsFor,
    boundsFor,
    ghostFor,
    depthMaterial,
    satelliteConeGeo,
    satelliteConeMat,
    symptomFace,
    medusaCubeGeo,
    cubeFaces,
    templates,
    vanBadges,
    eyeFace,
    discs,
  };
}
