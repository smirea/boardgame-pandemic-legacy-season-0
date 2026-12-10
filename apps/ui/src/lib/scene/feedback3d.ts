import { feedback } from "@stefan.inc/boardgame-engine/feedback";
import { Box3, Vector3 } from "three";
import type { Camera, Mesh, Object3D, Scene, WebGLRenderer } from "three";
import type { SheetPoint } from "#lib/board/mapData.ts";
import { sheetToDesk } from "./layout.ts";

export type Feedback3DTag = {
  name: string;
  source: string;
  data?: () => unknown;
  minSize?: number;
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
  minSize?: number,
): { feedback: Feedback3DTag } {
  return { feedback: { name, source, data, minSize } };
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

/** Projects 3D world-space points into a clamped canvas-local pixel rectangle. */
export function projectWorldPoints(
  points: readonly { x: number; y: number; z: number }[],
  camera: Camera,
  width: number,
  height: number,
  minSize = 6,
): ScreenRect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let inFront = false;

  for (const point of points) {
    tmpVec.set(point.x, point.y, point.z).project(camera);
    if (!Number.isFinite(tmpVec.x) || !Number.isFinite(tmpVec.y) || !Number.isFinite(tmpVec.z)) continue;
    if (tmpVec.z >= -1 && tmpVec.z <= 1) inFront = true;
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
  return { x, y, width: w, height: h };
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
): ScreenRect | null {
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
): ScreenRect | null {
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
        children: children.length > 0 ? children : undefined,
      });
    } else if (children.length > 0) {
      out.push(...children);
    }
    return;
  }
  for (const child of node.children) collectFromTree(child, camera, width, height, out);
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

    provider.scene.updateMatrixWorld();
    activeCamera.updateMatrixWorld();

    const targets: ProjectedTarget[] = [];
    collectFromTree(provider.scene, activeCamera, canvasRect.width, canvasRect.height, targets);
    provider.extra?.(activeCamera, canvasRect.width, canvasRect.height, targets);
    if (targets.length === 0) continue;

    const overlay = document.createElement("div");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.position = "absolute";
    overlay.style.left = `${(canvasRect.left - hostRect.left).toFixed(1)}px`;
    overlay.style.top = `${(canvasRect.top - hostRect.top).toFixed(1)}px`;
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
