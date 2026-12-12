import { pxToRem } from "#lib/design/tokens.ts";
import { feedback } from "@stefan.inc/boardgame-engine/feedback";
import { Box3, Raycaster, Vector2, Vector3 } from "three";
import type { Camera, Mesh, Object3D, Scene, WebGLRenderer } from "three";
import type { SheetPoint } from "#lib/board/mapData.ts";
import { sheetToDesk } from "./layout.ts";

// Projected objects have no Svelte DOM attachment for Vite to locate. Keep file paths stable across edits.
type SceneSource = `src/lib/scene/parts/${string}.svelte` | "src/lib/board/mapTexture.ts";

export type Feedback3DTag = {
  name: string;
  source: SceneSource;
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
  source: SceneSource;
  data?: unknown;
  children?: ProjectedTarget[];
  /** Internal projection depth metadata used for 3D-on-3D occlusion culling during capture. */
  minZ?: number;
  maxZ?: number;
  minSize?: number;
  occludes?: boolean;
  background?: boolean;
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
  source: SceneSource,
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

type ProjectedBox = ScreenRect & { minZ: number; maxZ: number };

/** Projects 3D world-space points into a clamped canvas-local pixel rectangle with NDC depth bounds. */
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
  let inFront = false;

  for (const point of points) {
    tmpVec.set(point.x, point.y, point.z).project(camera);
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
  return { x, y, width: w, height: h, minZ, maxZ };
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
        background: tag.occludes === false,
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

function unionRects(rects: readonly ScreenRect[]): ScreenRect | null {
  if (rects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.width > maxX) maxX = r.x + r.width;
    if (r.y + r.height > maxY) maxY = r.y + r.height;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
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
 * `HeldCard`, open `Passport`, `PlayerDeck`, or `CoffeeCup`) by comparing raycast distances along
 * the exact same camera ray.
 */
function apply3DOcclusion(
  targets: ProjectedTarget[],
  camera: Camera,
  width: number,
  height: number,
): ProjectedTarget[] {
  const meshCache = new WeakMap<Object3D, Object3D[]>();
  const meshesOf = (obj: Object3D | undefined): Object3D[] => {
    if (!obj) return [];
    let cached = meshCache.get(obj);
    if (!cached) {
      cached = collectRaycastMeshes(obj);
      meshCache.set(obj, cached);
    }
    return cached;
  };

  const occluders: { target: ProjectedTarget; meshes: Object3D[]; area: number }[] = [];
  const gather = (list: ProjectedTarget[]) => {
    for (const item of list) {
      if (item.occludes && item.object) {
        const meshes = meshesOf(item.object);
        if (meshes.length > 0) occluders.push({ target: item, meshes, area: item.width * item.height });
      }
      if (item.children) gather(item.children);
    }
  };
  gather(targets);
  if (occluders.length === 0) return targets;

  const rayOccludedAt = (px: number, py: number, occluderMeshes: Object3D[], targetMeshes: Object3D[]): boolean => {
    tmpNdc.set((px / width) * 2 - 1, -(py / height) * 2 + 1);
    raycaster.setFromCamera(tmpNdc, camera);
    const hit = raycaster.intersectObjects(occluderMeshes, false)
      .find(({ object, uv }) => !object.userData.feedbackMask || object.userData.feedbackMask(uv));
    if (!hit) return false;
    if (targetMeshes.length === 0) return true;
    const targetHits = raycaster.intersectObjects(targetMeshes, false);
    return targetHits.length > 0 && hit.distance < targetHits[0]!.distance - 0.0005;
  };

  const trimAgainst3D = (
    rect: ScreenRect,
    item: ProjectedTarget,
    targetMeshes: Object3D[],
    minSize: number,
  ): ScreenRect | null => {
    let cur: ScreenRect | null = rect;
    for (const occ of occluders) {
      if (!cur) break;
      if (occ.target === item) continue;
      if (isAncestorObject(occ.target.object, item.object) || isAncestorObject(item.object, occ.target.object)) {
        continue;
      }
      if (occ.area <= cur.width * cur.height) continue;
      if (occ.target.minZ !== undefined && item.maxZ !== undefined && occ.target.minZ >= item.maxZ) continue;
      if (!rectsOverlap(cur, occ.target)) continue;

      const ox0 = Math.max(cur.x, occ.target.x);
      const oy0 = Math.max(cur.y, occ.target.y);
      const ox1 = Math.min(cur.x + cur.width, occ.target.x + occ.target.width);
      const oy1 = Math.min(cur.y + cur.height, occ.target.y + occ.target.height);
      const samples: [number, number][] = [
        [(ox0 + ox1) / 2, (oy0 + oy1) / 2],
        [ox0 + (ox1 - ox0) * 0.25, oy0 + (oy1 - oy0) * 0.25],
        [ox0 + (ox1 - ox0) * 0.75, oy0 + (oy1 - oy0) * 0.25],
        [ox0 + (ox1 - ox0) * 0.25, oy0 + (oy1 - oy0) * 0.75],
        [ox0 + (ox1 - ox0) * 0.75, oy0 + (oy1 - oy0) * 0.75],
      ];
      if (samples.some(([sx, sy]) => rayOccludedAt(sx, sy, occ.meshes, targetMeshes))) {
        const trimmed = subtractRect(cur, occ.target, minSize);
        // A sleeve can graze a printed sticker while the transparent portrait margin covers its center.
        if (!trimmed && !item.object && occ.meshes.some((mesh) => mesh.userData.feedbackMask) &&
          !rayOccludedAt(cur.x + cur.width / 2, cur.y + cur.height / 2, occ.meshes, targetMeshes)) continue;
        cur = trimmed;
      }
    }
    return cur;
  };

  const filterList = (list: ProjectedTarget[], inheritedMeshes: Object3D[]): ProjectedTarget[] => {
    const kept: ProjectedTarget[] = [];
    for (const item of list) {
      const ownMeshes = meshesOf(item.object);
      const targetMeshes = ownMeshes.length > 0 ? ownMeshes : inheritedMeshes;
      const minSize = item.minSize ?? 6;
      const hasChildren = Boolean(item.children && item.children.length > 0);
      const children = hasChildren ? filterList(item.children!, targetMeshes) : undefined;

      if (hasChildren) {
        if (item.background) {
          // Flat background container (e.g. `FoldedMap`): keep as long as it or any child remains.
          kept.push({ ...item, children: children && children.length > 0 ? children : undefined });
          continue;
        }
        // Track/group container (e.g. `MonthTrack`, `ThreatTrack`): refit to surviving children and trim.
        if (!children || children.length === 0) continue;
        const union = unionRects(children);
        const trimmed = union ? trimAgainst3D(union, item, targetMeshes, minSize) : null;
        if (trimmed) {
          kept.push({ ...item, ...trimmed, children });
        } else {
          kept.push(...children);
        }
        continue;
      }

      const trimmed = trimAgainst3D(
        { x: item.x, y: item.y, width: item.width, height: item.height },
        item,
        targetMeshes,
        minSize,
      );
      if (trimmed) kept.push({ ...item, ...trimmed });
    }
    return kept;
  };

  return filterList(targets, []);
}

function parseColorAlpha(color: string): number {
  if (!color || color === "transparent") return 0;
  const rgba = /^rgba?\(([^)]+)\)$/.exec(color);
  if (rgba) {
    const parts = rgba[1]!.split(/[,\s/]+/).filter(Boolean);
    return parts.length >= 4 ? Number(parts[3]) : 1;
  }
  const colorFn = /^color\([^/]+\/\s*([\d.]+)(%?)\s*\)$/.exec(color);
  if (colorFn) {
    const val = Number(colorFn[1]);
    return colorFn[2] === "%" ? val / 100 : val;
  }
  return 1;
}

function hasOpaqueBackground(style: CSSStyleDeclaration): boolean {
  if (style.display === "none" || style.visibility !== "visible") return false;
  if (Number(style.opacity) <= 0.35 || style.mixBlendMode !== "normal") return false;
  return parseColorAlpha(style.backgroundColor) >= 0.4 || style.backgroundImage !== "none";
}

function toCanvasRect(domRect: DOMRect, canvasRect: DOMRect): ScreenRect {
  return {
    x: domRect.left - canvasRect.left,
    y: domRect.top - canvasRect.top,
    width: domRect.width,
    height: domRect.height,
  };
}

/**
 * Collects opaque `pointer-events: none` DOM overlays painted above `<canvas>` (e.g. `TrailerStage`
 * `.saul-iris` blades, `.super-card`, `.finale-lockup`, `.fade-curtain`) that `elementFromPoint`
 * passes through.
 */
function collectPointerNoneCovers(canvas: HTMLCanvasElement, canvasRect: DOMRect): ScreenRect[] {
  const covers: ScreenRect[] = [];
  const canvasBox: ScreenRect = { x: 0, y: 0, width: canvasRect.width, height: canvasRect.height };

  const scanSubtree = (el: Element) => {
    if (el.hasAttribute("data-feedback-engine")) return;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility !== "visible" || Number(style.opacity) <= 0.35) return;
    const rect = toCanvasRect(el.getBoundingClientRect(), canvasRect);
    if (rect.width > 0 && rect.height > 0 && !rectsOverlap(rect, canvasBox) && style.overflow !== "visible") {
      return;
    }
    if (style.pointerEvents === "none" && hasOpaqueBackground(style) && rect.width >= 4 && rect.height >= 4) {
      if (rectsOverlap(rect, canvasBox)) covers.push(rect);
      return;
    }
    for (const child of el.children) scanSubtree(child);
  };

  let cur: Element | null = canvas;
  while (cur && cur !== document.body && cur.parentElement) {
    let sibling = cur.nextElementSibling;
    while (sibling) {
      scanSubtree(sibling);
      sibling = sibling.nextElementSibling;
    }
    cur = cur.parentElement;
  }
  return covers;
}

/**
 * Culls or trims projected 3D hit-boxes where DOM overlays (`FieldLogSlip`, `CrisisStage` cards/sheets,
 * `TrailerStage` opaque/iris/title overlays, etc.) sit above `<canvas>` in layer 0.
 * Runs before `capture.ts` scrolls to `(0, 0)`, so `canvasRect` is already in viewport coordinates.
 */
function applyDOMOcclusion(
  targets: ProjectedTarget[],
  canvas: HTMLCanvasElement,
  canvasRect: DOMRect,
): ProjectedTarget[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const staticCovers = collectPointerNoneCovers(canvas, canvasRect);

  const enclosingOverlayRect = (hit: Element): ScreenRect | null => {
    let chosen: Element = hit;
    let cur: Element | null = hit;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur === canvas || cur.contains(canvas)) break;
      const style = getComputedStyle(cur);
      if (hasOpaqueBackground(style)) {
        chosen = cur;
      }
      cur = cur.parentElement;
    }
    const r = chosen.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return toCanvasRect(r, canvasRect);
  };

  const coveringRectAt = (cx: number, cy: number): ScreenRect | null => {
    for (const cover of staticCovers) {
      if (cx >= cover.x && cx <= cover.x + cover.width && cy >= cover.y && cy <= cover.y + cover.height) {
        return cover;
      }
    }
    const vx = canvasRect.left + cx;
    const vy = canvasRect.top + cy;
    if (vx < 0 || vy < 0 || vx >= vw || vy >= vh) return null;
    const hit = document.elementFromPoint(vx, vy);
    if (!hit || hit === canvas) return null;
    return enclosingOverlayRect(hit);
  };

  const trimAgainstDOM = (rect: ScreenRect, minSize: number): ScreenRect | null => {
    let cur: ScreenRect | null = rect;
    for (let pass = 0; pass < 8 && cur; pass++) {
      const probes: [number, number][] = [
        [cur.x + cur.width * 0.5, cur.y + cur.height * 0.5],
        [cur.x + cur.width * 0.18, cur.y + cur.height * 0.18],
        [cur.x + cur.width * 0.82, cur.y + cur.height * 0.18],
        [cur.x + cur.width * 0.18, cur.y + cur.height * 0.82],
        [cur.x + cur.width * 0.82, cur.y + cur.height * 0.82],
      ];
      let cover: ScreenRect | null = null;
      for (const [px, py] of probes) {
        cover = coveringRectAt(px, py);
        if (cover) break;
      }
      if (!cover) break;
      const next = subtractRect(cur, cover, minSize);
      if (next === cur) break;
      cur = next;
    }
    return cur;
  };

  const filterList = (list: ProjectedTarget[]): ProjectedTarget[] => {
    const kept: ProjectedTarget[] = [];
    for (const item of list) {
      const minSize = item.minSize ?? 6;
      const hasChildren = Boolean(item.children && item.children.length > 0);
      // Always filter children first so visible edge children are never dropped if a parent is covered.
      const children = hasChildren ? filterList(item.children!) : undefined;

      if (hasChildren) {
        if (item.background) {
          // Flat background container (e.g. `FoldedMap`): keep if any child survived OR any sample reaches `<canvas>`.
          let hasCanvasSample = Boolean(children && children.length > 0);
          if (!hasCanvasSample) {
            for (const fx of [0.15, 0.5, 0.85]) {
              for (const fy of [0.15, 0.5, 0.85]) {
                if (!coveringRectAt(item.x + item.width * fx, item.y + item.height * fy)) {
                  hasCanvasSample = true;
                  break;
                }
              }
              if (hasCanvasSample) break;
            }
          }
          if (hasCanvasSample) {
            kept.push({ ...item, children: children && children.length > 0 ? children : undefined });
          }
          continue;
        }
        // Non-background container (e.g. `MonthTrack`, `ThreatTrack`): refit to surviving children and trim against DOM overlays.
        if (!children || children.length === 0) continue;
        const union = unionRects(children);
        const trimmed = union ? trimAgainstDOM(union, minSize) : null;
        if (trimmed) {
          kept.push({ ...item, ...trimmed, children });
        } else {
          kept.push(...children);
        }
        continue;
      }

      const trimmed = trimAgainstDOM({ x: item.x, y: item.y, width: item.width, height: item.height }, minSize);
      if (trimmed) kept.push({ ...item, ...trimmed });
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
  el.style.left = pxToRem(target.x - originX);
  el.style.top = pxToRem(target.y - originY);
  el.style.width = pxToRem(target.width);
  el.style.height = pxToRem(target.height);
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
    overlay.style.left = pxToRem(offsetLeft);
    overlay.style.top = pxToRem(offsetTop);
    overlay.style.width = pxToRem(canvasRect.width);
    overlay.style.height = pxToRem(canvasRect.height);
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
