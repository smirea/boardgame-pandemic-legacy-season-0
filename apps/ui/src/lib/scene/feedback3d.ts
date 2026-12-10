import { feedback } from "@stefan.inc/boardgame-engine/feedback";
import { Box3, Raycaster, Vector2, Vector3 } from "three";
import type { Camera, Mesh, Object3D, Scene, WebGLRenderer } from "three";
import type { SheetPoint } from "#lib/board/mapData.ts";
import { sheetToDesk } from "./layout.ts";

export type Feedback3DTag = {
  name: string;
  source: string;
  data?: () => unknown;
  minSize?: number;
  /** Set `false` on flat background surfaces (e.g. `FoldedMap`, `InspectionMat`) that should not occlude foreground pieces. */
  occludes?: boolean;
};

export type ScreenRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ProjectedTarget = ScreenRect & {
  name: string;
  source: string;
  data?: unknown;
  children?: ProjectedTarget[];
  /** Internal projection depth metadata used for 3D-on-3D occlusion culling during capture. */
  minZ?: number;
  maxZ?: number;
  minDist?: number;
  minSize?: number;
  occludes?: boolean;
  object?: Object3D;
};

export type SceneFeedbackProvider = {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: { readonly current: Camera | undefined };
  /** Optional extra projected targets (e.g., painted map cities) merged into the scene's capture tree. */
  extra?: (
    camera: Camera,
    width: number,
    height: number,
    targets: ProjectedTarget[],
  ) => void;
};

const providers = new Set<SceneFeedbackProvider>();
let activeCleanups: (() => void)[] = [];
let teardownQueued = false;

const tmpBox = new Box3();
const tmpVec = new Vector3();
const tmpWorld = new Vector3();
const tmpCamPos = new Vector3();
const tmpNdc = new Vector2();
const raycaster = new Raycaster();

/** Registers a 3D scene to project its objects into Feedback targets strictly during a capture (zero cost at runtime). */
export function registerSceneFeedback(provider: SceneFeedbackProvider): () => void {
  providers.add(provider);
  return () => {
    providers.delete(provider);
  };
}

/** Convenience helper for Threlte `userData` on a `<T.Group>` or `<T.Mesh>`. */
export function tag3D(
  name: string,
  source: string,
  data?: () => unknown,
  options?: { minSize?: number; occludes?: boolean },
): { feedback: Feedback3DTag } {
  return {
    feedback: {
      name,
      source,
      data,
      minSize: options?.minSize,
      occludes: options?.occludes,
    },
  };
}

/** Excludes a non-solid 3D subtree (steam wisps, floating callouts, cones) from parent bounding boxes. */
export const IGNORE_3D_BOUNDS = { feedbackIgnore: true } as const;

function expandBounds(node: Object3D, box: Box3) {
  if (!node.visible || node.userData?.feedbackIgnore) return;
  if ((node as Mesh).isMesh) {
    const mesh = node as Mesh;
    if (mesh.geometry) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        tmpBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        box.union(tmpBox);
      }
    }
  }
  for (const child of node.children) expandBounds(child, box);
}

type ProjectedBox = ScreenRect & { minZ: number; maxZ: number; minDist: number };

/** Projects 3D world-space points into a clamped canvas-local pixel rectangle with NDC/distance depth bounds. */
export function projectWorldPoints(
  points: readonly { x: number; y: number; z: number }[],
  camera: Camera,
  width: number,
  height: number,
  minSize = 6,
): ProjectedBox | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minDist = Infinity;
  let inFront = false;

  camera.getWorldPosition(tmpCamPos);

  for (const point of points) {
    tmpWorld.set(point.x, point.y, point.z);
    const dist = tmpCamPos.distanceTo(tmpWorld);
    if (dist < minDist) minDist = dist;
    tmpVec.copy(tmpWorld).project(camera);
    if (!Number.isFinite(tmpVec.x) || !Number.isFinite(tmpVec.y) || !Number.isFinite(tmpVec.z)) continue;
    if (tmpVec.z >= -1 && tmpVec.z <= 1) inFront = true;
    if (tmpVec.z < minZ) minZ = tmpVec.z;
    if (tmpVec.z > maxZ) maxZ = tmpVec.z;
    const sx = ((tmpVec.x + 1) / 2) * width;
    const sy = ((1 - tmpVec.y) / 2) * height;
    if (sx < minX) minX = sx;
    if (sy < minY) minY = sy;
    if (sx > maxX) maxX = sx;
    if (sy > maxY) maxY = sy;
  }

  if (!inFront) return null;
  const x = Math.max(0, minX);
  const y = Math.max(0, minY);
  const right = Math.min(width, maxX);
  const bottom = Math.min(height, maxY);
  const w = right - x;
  const h = bottom - y;
  if (w < minSize || h < minSize) return null;
  return { x, y, width: w, height: h, minZ, maxZ, minDist };
}

/** Projects a folded-sheet rectangle (in map sheet units) onto canvas-local CSS pixels. */
export function projectSheetRect(
  left: number,
  top: number,
  right: number,
  bottom: number,
  camera: Camera,
  width: number,
  height: number,
  minSize = 6,
): ProjectedBox | null {
  const corners: SheetPoint[] = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
    { x: (left + right) / 2, y: (top + bottom) / 2 },
  ];
  return projectWorldPoints(
    corners.map((point) => sheetToDesk(point)),
    camera,
    width,
    height,
    minSize,
  );
}

function projectObjectBounds(
  object: Object3D,
  camera: Camera,
  width: number,
  height: number,
  minSize = 6,
): ProjectedBox | null {
  const box = new Box3();
  expandBounds(object, box);
  if (box.isEmpty()) return null;
  const { min, max } = box;
  const corners = [
    { x: min.x, y: min.y, z: min.z },
    { x: min.x, y: min.y, z: max.z },
    { x: min.x, y: max.y, z: min.z },
    { x: min.x, y: max.y, z: max.z },
    { x: max.x, y: min.y, z: min.z },
    { x: max.x, y: min.y, z: max.z },
    { x: max.x, y: max.y, z: min.z },
    { x: max.x, y: max.y, z: max.z },
  ];
  return projectWorldPoints(corners, camera, width, height, minSize);
}

function collectFromTree(
  node: Object3D,
  camera: Camera,
  width: number,
  height: number,
  out: ProjectedTarget[],
) {
  if (!node.visible || node.userData?.feedbackIgnore) return;
  const tag = node.userData?.feedback as Feedback3DTag | undefined;
  if (tag) {
    const children: ProjectedTarget[] = [];
    for (const child of node.children) collectFromTree(child, camera, width, height, children);
    const rect = projectObjectBounds(node, camera, width, height, tag.minSize);
    if (rect) {
      out.push({
        name: tag.name,
        source: tag.source,
        ...rect,
        data: tag.data?.(),
        minSize: tag.minSize,
        occludes: tag.occludes ?? children.length === 0,
        object: node,
        children: children.length > 0 ? children : undefined,
      });
    } else if (children.length > 0) {
      out.push(...children);
    }
    return;
  }
  for (const child of node.children) collectFromTree(child, camera, width, height, out);
}

function rectsOverlap(a: ScreenRect, b: ScreenRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Returns the largest axis-aligned strip of `target` outside `cover`, or `null` if nothing >= `minSize` remains. */
function subtractRect(target: ScreenRect, cover: ScreenRect, minSize = 6): ScreenRect | null {
  if (!rectsOverlap(target, cover)) return target;
  const right = target.x + target.width;
  const bottom = target.y + target.height;
  const coverRight = cover.x + cover.width;
  const coverBottom = cover.y + cover.height;
  const candidates: ScreenRect[] = [
    { x: target.x, y: target.y, width: cover.x - target.x, height: target.height },
    { x: coverRight, y: target.y, width: right - coverRight, height: target.height },
    { x: target.x, y: target.y, width: target.width, height: cover.y - target.y },
    { x: target.x, y: coverBottom, width: target.width, height: bottom - coverBottom },
  ];
  let best: ScreenRect | null = null;
  let bestArea = 0;
  for (const c of candidates) {
    if (c.width < minSize || c.height < minSize) continue;
    const area = c.width * c.height;
    if (area > bestArea) {
      bestArea = area;
      best = c;
    }
  }
  return best;
}

function collectRaycastMeshes(root: Object3D, out: Object3D[] = []): Object3D[] {
  if (!root.visible || root.userData?.feedbackIgnore) return out;
  if ((root as Mesh).isMesh) out.push(root);
  for (const child of root.children) collectRaycastMeshes(child, out);
  return out;
}

function isAncestorObject(ancestor: Object3D | undefined, node: Object3D | undefined): boolean {
  if (!ancestor || !node) return false;
  let cur: Object3D | null = node;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Culls or trims background 3D targets occluded by closer, larger solid 3D objects (e.g. a lifted
 * `HeldCard` or open `Passport`) so Feedback Engine's smallest-area `hitTest()` never selects a
 * hidden city or token behind a foreground 3D object.
 */
function apply3DOcclusion(
  targets: ProjectedTarget[],
  camera: Camera,
  width: number,
  height: number,
): ProjectedTarget[] {
  const occluders: { target: ProjectedTarget; meshes: Object3D[]; area: number }[] = [];
  const gather = (list: ProjectedTarget[]) => {
    for (const item of list) {
      if (item.occludes && item.object) {
        const meshes = collectRaycastMeshes(item.object);
        if (meshes.length > 0) occluders.push({ target: item, meshes, area: item.width * item.height });
      }
      if (item.children) gather(item.children);
    }
  };
  gather(targets);
  if (occluders.length === 0) return targets;

  const rayHitsCloser = (px: number, py: number, occluderMeshes: Object3D[], targetMinDist: number): boolean => {
    tmpNdc.set((px / width) * 2 - 1, -(py / height) * 2 + 1);
    raycaster.setFromCamera(tmpNdc, camera);
    const hits = raycaster.intersectObjects(occluderMeshes, false);
    return hits.length > 0 && hits[0]!.distance < targetMinDist - 0.003;
  };

  const filterList = (list: ProjectedTarget[]): ProjectedTarget[] => {
    const kept: ProjectedTarget[] = [];
    for (const item of list) {
      let rect: ScreenRect | null = { x: item.x, y: item.y, width: item.width, height: item.height };
      const minSize = item.minSize ?? 6;
      const isContainer = Boolean(item.children && item.children.length > 0);

      if (!isContainer && item.minZ !== undefined && item.maxZ !== undefined && item.minDist !== undefined) {
        for (const occ of occluders) {
          if (!rect) break;
          if (occ.target === item) continue;
          if (isAncestorObject(occ.target.object, item.object) || isAncestorObject(item.object, occ.target.object)) {
            continue;
          }
          const curArea = rect.width * rect.height;
          if (occ.area <= curArea) continue;
          if (occ.target.minZ !== undefined && occ.target.minZ >= item.maxZ) continue;
          if (!rectsOverlap(rect, occ.target)) continue;

          // Verify with a real 3D raycast inside the overlap region that the occluder is physically in front.
          const ox0 = Math.max(rect.x, occ.target.x);
          const oy0 = Math.max(rect.y, occ.target.y);
          const ox1 = Math.min(rect.x + rect.width, occ.target.x + occ.target.width);
          const oy1 = Math.min(rect.y + rect.height, occ.target.y + occ.target.height);
          const samples: [number, number][] = [
            [(ox0 + ox1) / 2, (oy0 + oy1) / 2],
            [ox0 + (ox1 - ox0) * 0.25, oy0 + (oy1 - oy0) * 0.25],
            [ox0 + (ox1 - ox0) * 0.75, oy0 + (oy1 - oy0) * 0.75],
          ];
          const occluded = samples.some(([sx, sy]) => rayHitsCloser(sx, sy, occ.meshes, item.minDist!));
          if (occluded) {
            rect = subtractRect(rect, occ.target, minSize);
          }
        }
      }

      if (!rect) continue;
      const children = item.children ? filterList(item.children) : undefined;
      kept.push({
        ...item,
        ...rect,
        children: children && children.length > 0 ? children : undefined,
      });
    }
    return kept;
  };

  return filterList(targets);
}

/**
 * Culls or trims projected 3D hit-boxes where opaque/interactive DOM overlays (e.g. `FieldLogSlip`,
 * `CrisisStage` cards/sheets, `TrailerStage` full-screen overlays) sit above `<canvas>` in layer 0.
 * Runs before `capture.ts` scrolls to `(0, 0)`, so `canvasRect` is already in viewport coordinates.
 */
function applyDOMOcclusion(
  targets: ProjectedTarget[],
  canvas: HTMLCanvasElement,
  canvasRect: DOMRect,
): ProjectedTarget[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const coveringRectAt = (cx: number, cy: number): ScreenRect | null => {
    const vx = canvasRect.left + cx;
    const vy = canvasRect.top + cy;
    if (vx < 0 || vy < 0 || vx >= vw || vy >= vh) return null;
    const hit = document.elementFromPoint(vx, vy);
    if (!hit || hit === canvas) return null;
    const r = hit.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return {
      x: r.left - canvasRect.left,
      y: r.top - canvasRect.top,
      width: r.width,
      height: r.height,
    };
  };

  const filterList = (list: ProjectedTarget[]): ProjectedTarget[] => {
    const kept: ProjectedTarget[] = [];
    for (const item of list) {
      let rect: ScreenRect | null = { x: item.x, y: item.y, width: item.width, height: item.height };
      const minSize = item.minSize ?? 6;
      const isContainer = Boolean(item.children && item.children.length > 0);

      if (isContainer) {
        // Keep a container (such as `FoldedMap` or `MonthTrack`) as long as at least one point reaches `<canvas>`.
        let inViewport = 0;
        let visible = 0;
        for (const fx of [0.15, 0.5, 0.85]) {
          for (const fy of [0.15, 0.5, 0.85]) {
            const cx = rect.x + rect.width * fx;
            const cy = rect.y + rect.height * fy;
            const vx = canvasRect.left + cx;
            const vy = canvasRect.top + cy;
            if (vx < 0 || vy < 0 || vx >= vw || vy >= vh) continue;
            inViewport += 1;
            const hit = document.elementFromPoint(vx, vy);
            if (!hit || hit === canvas) visible += 1;
          }
        }
        if (inViewport > 0 && visible === 0) continue;
      } else {
        for (let pass = 0; pass < 6 && rect; pass++) {
          const probes: [number, number][] = [
            [rect.x + rect.width * 0.5, rect.y + rect.height * 0.5],
            [rect.x + rect.width * 0.2, rect.y + rect.height * 0.2],
            [rect.x + rect.width * 0.8, rect.y + rect.height * 0.2],
            [rect.x + rect.width * 0.2, rect.y + rect.height * 0.8],
            [rect.x + rect.width * 0.8, rect.y + rect.height * 0.8],
          ];
          let cover: ScreenRect | null = null;
          for (const [px, py] of probes) {
            cover = coveringRectAt(px, py);
            if (cover) break;
          }
          if (!cover) break;
          const next = subtractRect(rect, cover, minSize);
          if (next === rect) break;
          rect = next;
        }
      }

      if (!rect) continue;
      const children = item.children ? filterList(item.children) : undefined;
      kept.push({
        ...item,
        ...rect,
        children: children && children.length > 0 ? children : undefined,
      });
    }
    return kept;
  };

  return filterList(targets);
}

function mountTarget(
  target: ProjectedTarget,
  parentEl: HTMLElement,
  originX: number,
  originY: number,
  cleanups: (() => void)[],
): number {
  const el = document.createElement("div");
  el.style.position = "absolute";
  el.style.left = `${(target.x - originX).toFixed(1)}px`;
  el.style.top = `${(target.y - originY).toFixed(1)}px`;
  el.style.width = `${target.width.toFixed(1)}px`;
  el.style.height = `${target.height.toFixed(1)}px`;
  el.style.pointerEvents = "none";
  const dataFn = target.data !== undefined ? () => target.data : undefined;
  const detach = feedback.at(target.source, target.name, dataFn)()(el);
  if (typeof detach === "function") cleanups.push(detach);
  parentEl.append(el);
  let count = 1;
  if (target.children) {
    for (const child of target.children) {
      count += mountTarget(child, el, target.x, target.y, cleanups);
    }
  }
  return count;
}

/**
 * Projects every active 3D scene's tagged objects into temporary DOM hit-boxes right before Feedback
 * Engine's `readScene()` walks the page. Call `teardownSceneFeedbackOverlays()` right after `readScene()`.
 */
export function prepareSceneFeedbackOverlays(): { scenes: number; targets: number } | null {
  teardownSceneFeedbackOverlays();
  if (providers.size === 0) return null;

  let sceneCount = 0;
  let targetCount = 0;

  for (const provider of providers) {
    const activeCamera = provider.camera.current;
    const canvas = provider.renderer.domElement;
    if (!activeCamera || !canvas.isConnected) continue;
    let host: HTMLElement | null = canvas.parentElement;
    while (host && host !== document.body && getComputedStyle(host).position === "static") {
      host = host.parentElement;
    }
    if (!host) continue;

    const canvasRect = canvas.getBoundingClientRect();
    if (canvasRect.width < 4 || canvasRect.height < 4) continue;
    const hostRect = host.getBoundingClientRect();
    const hostStyle = getComputedStyle(host);
    const hostIsInitial = host === document.body && hostStyle.position === "static";
    const offsetLeft = hostIsInitial
      ? canvasRect.left + window.scrollX
      : canvasRect.left - hostRect.left - host.clientLeft + host.scrollLeft;
    const offsetTop = hostIsInitial
      ? canvasRect.top + window.scrollY
      : canvasRect.top - hostRect.top - host.clientTop + host.scrollTop;

    provider.scene.updateMatrixWorld();
    activeCamera.updateMatrixWorld();

    let targets: ProjectedTarget[] = [];
    collectFromTree(provider.scene, activeCamera, canvasRect.width, canvasRect.height, targets);
    provider.extra?.(activeCamera, canvasRect.width, canvasRect.height, targets);
    targets = apply3DOcclusion(targets, activeCamera, canvasRect.width, canvasRect.height);
    targets = applyDOMOcclusion(targets, canvas, canvasRect);
    if (targets.length === 0) continue;

    const overlay = document.createElement("div");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.position = "absolute";
    overlay.style.left = `${offsetLeft.toFixed(1)}px`;
    overlay.style.top = `${offsetTop.toFixed(1)}px`;
    overlay.style.width = `${canvasRect.width.toFixed(1)}px`;
    overlay.style.height = `${canvasRect.height.toFixed(1)}px`;
    overlay.style.pointerEvents = "none";
    overlay.style.overflow = "hidden";

    const cleanups: (() => void)[] = [];
    for (const target of targets) {
      targetCount += mountTarget(target, overlay, 0, 0, cleanups);
    }
    host.append(overlay);
    sceneCount += 1;
    activeCleanups.push(() => {
      for (const cleanup of cleanups) cleanup();
      overlay.remove();
    });
  }

  if (activeCleanups.length > 0 && !teardownQueued) {
    teardownQueued = true;
    queueMicrotask(() => {
      teardownQueued = false;
      teardownSceneFeedbackOverlays();
    });
  }

  return sceneCount > 0 ? { scenes: sceneCount, targets: targetCount } : null;
}

/** Removes temporary 3D Feedback overlays immediately after `readScene()` and before screenshot capture. */
export function teardownSceneFeedbackOverlays(): void {
  if (activeCleanups.length === 0) return;
  const pending = activeCleanups;
  activeCleanups = [];
  for (const cleanup of pending) cleanup();
}
