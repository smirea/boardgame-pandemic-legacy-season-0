import { Box3, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import type { Material, Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import ashtrayUrl from "./models/cigar-ashtray.glb?url";
import cupUrl from "./models/coffee-cup.glb?url";

export type Point = [x: number, y: number, z: number];

/** A model set down at the origin of its own group, in metres, with the places the scene hangs effects from. */
export type DeskModels = {
  cup: { object: Group; steamFrom: Point };
  ashtray: { object: Group; litEnd: Point };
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

/** Scales `root` so `measure` is `across` metres wide, centres `measure` over the origin and rests the whole model on y = 0. */
function setDown(root: Object3D, measure: Object3D, across: number): Group {
  root.updateMatrixWorld(true);
  const size = new Box3().setFromObject(measure).getSize(new Vector3());
  root.scale.multiplyScalar(across / size.x);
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

const point = (vector: Vector3): Point => [vector.x, vector.y, vector.z];

/** What the scene needs from its own palette to finish a model. */
export type ModelColors = { cigarBand: string };

export async function loadDeskModels(colors: ModelColors): Promise<DeskModels> {
  const loader = new GLTFLoader();
  const [cupFile, ashtrayFile] = await Promise.all([loader.loadAsync(cupUrl), loader.loadAsync(ashtrayUrl)]);

  // The file's materials were converted from another shading model and came out as polished metal. China and
  // coffee are neither, so each keeps its painted colour and gets a plain glaze.
  for (const mesh of meshes(cupFile.scene)) {
    const painted = mesh.material as MeshStandardMaterial;
    mesh.material = new MeshStandardMaterial({ name: painted.name, map: painted.map, metalness: 0, roughness: made(mesh, "Coffee_Baked") ? 0.08 : 0.24 });
    painted.dispose();
  }

  const saucer = need(
    meshes(cupFile.scene).find((mesh) => made(mesh, "Plate_Baked")),
    "saucer",
  );
  const cup = setDown(cupFile.scene, saucer, 0.136);
  const coffee = new Box3().setFromObject(
    need(
      meshes(cup).find((mesh) => made(mesh, "Coffee_Baked")),
      "coffee",
    ),
  );
  const surface = coffee.getCenter(new Vector3());
  surface.y = coffee.max.y;

  // The cigar bands carry a real country's coat of arms. Ours are plain.
  const band = new MeshStandardMaterial({ color: colors.cigarBand, roughness: 0.45 });
  for (const mesh of meshes(ashtrayFile.scene)) {
    if (mesh.name.startsWith("Label") || mesh.parent?.name.startsWith("Label")) mesh.material = band;
  }

  const dish = need(ashtrayFile.scene.getObjectByName("Ashtray_Ashtray1_0"), "dish");
  const ashtray = setDown(ashtrayFile.scene, dish, 0.128);
  const ash = new Box3().setFromObject(need(ashtray.getObjectByName("Ashes2_Cigar1_0"), "ash on the cigar")).getCenter(new Vector3());

  return {
    cup: { object: cup, steamFrom: point(surface) },
    ashtray: { object: ashtray, litEnd: point(ash) },
  };
}
