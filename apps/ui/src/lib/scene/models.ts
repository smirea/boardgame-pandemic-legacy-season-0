import type { VehicleKey } from "#lib/pieces/inventory.ts";
import { Box3, Color, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import type { Material, Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { preloadAllSeatsAppearances } from "#lib/agents/identity.svelte.ts";
import type { Palette } from "./palette.ts";
import ashtrayUrl from "./models/cigar-ashtray.glb?url";
import cupUrl from "./models/coffee-cup.glb?url";
import pieceAgentUrl from "./models/piece-agent.glb?url";
import pieceSafehouseUrl from "./models/piece-safehouse.glb?url";
import pieceSatelliteUrl from "./models/piece-satellite.glb?url";
import pieceVanUrl from "./models/piece-van.glb?url";
import vehicleCarUrl from "./models/vehicle-car.glb?url";
import vehicleFerryUrl from "./models/vehicle-ferry.glb?url";
import vehiclePlaneUrl from "./models/vehicle-plane.glb?url";

export type Point = [x: number, y: number, z: number];

export type { VehicleKey } from "#lib/pieces/inventory.ts";
export type PieceModelKey = "van" | "agent" | "safehouse" | "satellite";

/** Desk props, 3D travel vehicles, tabletop miniatures, and live agent portraits preloaded once per scene. */
export type DeskModels = {
  cup: { object: Group; steamFrom: Point };
  ashtray: { object: Group; litEnd: Point };
  vehicles: Record<VehicleKey, Group>;
  pieces: Record<PieceModelKey, Group>;
};

const meshes = (root: Object3D) => {
  const found: Mesh[] = [];
  root.traverse((child) => {
    if (child instanceof Mesh) found.push(child);
  });
  return found;
};

function need<Found>(found: Found | undefined, what: string): Found {
  if (!found) throw new Error(`The model has no ${what}: it was replaced without updating models.ts.`);
  return found;
}

const made = (mesh: Mesh, material: string) => (mesh.material as Material).name === material;

/** Scales `root` so `measure` is `across` metres wide along X, centres X/Z over the origin and rests on y = 0. */
function setDown(root: Object3D, measure: Object3D, across: number): Group {
  root.updateMatrixWorld(true);
  const size = new Box3().setFromObject(measure).getSize(new Vector3());
  const span = Math.max(size.x, 1e-4);
  root.scale.multiplyScalar(across / span);
  root.updateMatrixWorld(true);
  const centre = new Box3().setFromObject(measure).getCenter(new Vector3());
  const floor = new Box3().setFromObject(root).min.y;
  root.position.set(-centre.x, -floor, -centre.z);
  const holder = new Group();
  holder.add(root);
  holder.updateMatrixWorld(true);
  for (const mesh of meshes(holder)) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return holder;
}

/** Normalizes a tabletop piece or vehicle by its dominant dimension (`span` metres) resting cleanly on y = 0. */
function normalizePiece(root: Object3D, spanMetres: number, axis: "x" | "y" | "max" = "x"): Group {
  root.updateMatrixWorld(true);
  const size = new Box3().setFromObject(root).getSize(new Vector3());
  const ref = axis === "x" ? size.x : axis === "y" ? size.y : Math.max(size.x, size.y, size.z);
  root.scale.multiplyScalar(spanMetres / Math.max(ref, 1e-4));
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root);
  const centre = box.getCenter(new Vector3());
  root.position.set(-centre.x, -box.min.y, -centre.z);
  const holder = new Group();
  holder.add(root);
  holder.updateMatrixWorld(true);
  for (const mesh of meshes(holder)) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return holder;
}

/**
 * Clones a normalized `.glb` Group with isolated materials so seat/affiliation tinting, temporary translucency,
 * or attention highlights never leak across instances.
 */
export function cloneTintedModel(
  template: Group,
  primaryColor?: string,
  options: { roof?: string; emissive?: string; emissiveIntensity?: number; opacity?: number } = {},
): { object: Group; dispose: () => void } {
  const object = template.clone(true);
  const clonedMaterials: Material[] = [];
  const primary = primaryColor ? new Color(primaryColor) : null;
  const emissive = options.emissive ? new Color(options.emissive) : null;

  for (const mesh of meshes(object)) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = mats.map((mat) => {
      const copy = mat.clone();
      clonedMaterials.push(copy);
      if (copy instanceof MeshStandardMaterial) {
        if (primary && copy.name.startsWith("PrimaryBody")) {
          copy.color.copy(primary);
        }
        if (options.roof && (copy.name === "RoofCream" || copy.name === "RoofSlate")) {
          copy.color.set(options.roof);
        }
        if (emissive && options.emissiveIntensity !== undefined) {
          copy.emissive.copy(emissive);
          copy.emissiveIntensity = options.emissiveIntensity;
        }
        if (options.opacity !== undefined && options.opacity < 0.999) {
          copy.transparent = true;
          copy.opacity = Math.min(copy.opacity, options.opacity);
        }
      }
      return copy;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0]!;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  return {
    object,
    dispose: () => {
      for (const m of clonedMaterials) m.dispose();
    },
  };
}

/**
 * Clones the noir Enemy Agent miniature with calibrated charcoal-slate coat readability,
 * crimson hatband, crisp ivory collar, and bright brass plinth rim so black spies stay
 * unmistakable in dark shadows and across all six region colors.
 */
export function cloneEnemyAgentModel(template: Group, palette: Palette): { object: Group; dispose: () => void } {
  const object = template.clone(true);
  const clonedMaterials: Material[] = [];
  const coatColor = new Color(palette.seat.black.color).lerp(new Color(palette.margin), 0.035);
  const coatEmissive = new Color(palette.window);
  const crimson = new Color(palette.stamp);
  const brass = new Color(palette.foil);
  const collar = new Color(palette.margin);

  for (const mesh of meshes(object)) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = mats.map((mat) => {
      const copy = mat.clone();
      clonedMaterials.push(copy);
      if (copy instanceof MeshStandardMaterial) {
        if (copy.name === "PrimaryBody") {
          copy.color.copy(coatColor);
          copy.roughness = 0.34;
          copy.metalness = 0.24;
          copy.emissive.copy(coatEmissive);
          copy.emissiveIntensity = 0.045;
        } else if (copy.name === "HatBand") {
          copy.color.copy(crimson);
          copy.emissive.copy(crimson);
          copy.emissiveIntensity = 0.28;
          copy.roughness = 0.32;
        } else if (copy.name === "PlinthRim") {
          copy.color.copy(brass);
          copy.metalness = 0.82;
          copy.roughness = 0.2;
        } else if (copy.name === "ShirtCollar") {
          copy.color.copy(collar);
          copy.emissive.copy(collar);
          copy.emissiveIntensity = 0.14;
        }
      }
      return copy;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0]!;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  return {
    object,
    dispose: () => {
      for (const m of clonedMaterials) m.dispose();
    },
  };
}

const point = (vector: Vector3): Point => [vector.x, vector.y, vector.z];

function shared<T>(load: () => Promise<T>) {
  let cached: Promise<T> | undefined;
  return () => cached ??= load().catch((error) => {
    cached = undefined;
    throw error;
  });
}

const loader = new GLTFLoader();

// Prepare each template once. A sibling can fail while this file is still loading.
function model<T>(url: string, prepare: (root: Group) => T) {
  return shared(async () => {
    try {
      const file = await loader.loadAsync(url);
      return prepare(file.scene);
    } catch (cause) {
      if (cause instanceof Error && cause.message.includes(url)) throw cause;
      throw new Error(`Could not load model ${url} · ${String(cause)}`, { cause });
    }
  });
}

const loadCup = model(cupUrl, (root) => {
  for (const mesh of meshes(root)) {
    const painted = mesh.material as MeshStandardMaterial;
    mesh.material = new MeshStandardMaterial({
      name: painted.name,
      map: painted.map,
      metalness: 0,
      roughness: made(mesh, "Coffee_Baked") ? 0.08 : 0.24,
    });
    painted.dispose();
  }

  const saucer = need(
    meshes(root).find((mesh) => made(mesh, "Plate_Baked")),
    "saucer",
  );
  const cup = setDown(root, saucer, 0.136);
  const coffee = new Box3().setFromObject(
    need(
      meshes(cup).find((mesh) => made(mesh, "Coffee_Baked")),
      "coffee",
    ),
  );
  const surface = coffee.getCenter(new Vector3());
  surface.y = coffee.max.y;
  return { object: cup, steamFrom: point(surface) };
});

const loadAshtray = model(ashtrayUrl, (root) => {
  const dish = need(root.getObjectByName("Ashtray_Ashtray1_0"), "dish");
  const ashtray = setDown(root, dish, 0.128);
  const ash = new Box3()
    .setFromObject(need(ashtray.getObjectByName("Ashes2_Cigar1_0"), "ash on the cigar"))
    .getCenter(new Vector3());
  return { object: ashtray, litEnd: point(ash) };
});

const loadCar = model(vehicleCarUrl, (root) => normalizePiece(root, 0.046));
const loadFerry = model(vehicleFerryUrl, (root) => normalizePiece(root, 0.052));
const loadPlane = model(vehiclePlaneUrl, (root) => normalizePiece(root, 0.056, "max"));
const loadVan = model(pieceVanUrl, (root) => normalizePiece(root, 0.032));
const loadAgent = model(pieceAgentUrl, (root) => normalizePiece(root, 0.025, "y"));
const loadSafehouse = model(pieceSafehouseUrl, (root) => normalizePiece(root, 0.024, "y"));
const loadSatellite = model(pieceSatelliteUrl, (root) => normalizePiece(root, 0.036, "y"));

export const loadDeskModels = shared(async (): Promise<DeskModels> => {
  const [cup, ashtray, car, ferry, plane, van, agent, safehouse, satellite] = await Promise.all([
    loadCup(),
    loadAshtray(),
    loadCar(),
    loadFerry(),
    loadPlane(),
    loadVan(),
    loadAgent(),
    loadSafehouse(),
    loadSatellite(),
    preloadAllSeatsAppearances(),
  ]);
  return { cup, ashtray, vehicles: { car, ferry, plane }, pieces: { van, agent, safehouse, satellite } };
});
