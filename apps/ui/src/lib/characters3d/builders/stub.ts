import {
  Bone,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  type Object3D,
} from "three";
import type { BuilderBuildMeta, BuilderCatalog, CharacterBuilderEntry, WardrobeState } from "../types.ts";

const DEFAULT_STUB_CATALOG: BuilderCatalog = {
  genders: {
    male: { label: "Male Operative", description: "Awaiting delegate build" },
    female: { label: "Female Operative", description: "Awaiting delegate build" },
  },
  hairstyles: {
    male: [
      { id: "hair-1", label: "Style A (Pending)" },
      { id: "hair-2", label: "Style B (Pending)" },
    ],
    female: [
      { id: "hair-1", label: "Style A (Pending)" },
      { id: "hair-2", label: "Style B (Pending)" },
    ],
  },
  hats: [
    { id: "hat-1", label: "Hat A (Pending)" },
    { id: "hat-2", label: "Hat B (Pending)" },
  ],
  jewelry: [
    { id: "jewelry-1", label: "Jewelry A (Pending)" },
    { id: "jewelry-2", label: "Jewelry B (Pending)" },
  ],
  scarf: { label: "Scarf (Pending)" },
  poses: [{ id: "idle", label: "Idle Stand" }],
};

/** Lightweight wireframe-style mannequin stand-in displayed while a delegate is still building. */
export function createStubBuilderEntry(spec: {
  id: string;
  shortName: string;
  title: string;
  meta: BuilderBuildMeta;
}): CharacterBuilderEntry {
  return {
    id: spec.id,
    shortName: spec.shortName,
    title: spec.title,
    status: "stub",
    meta: spec.meta,
    catalog: DEFAULT_STUB_CATALOG,
    create({ palette, initialState }) {
      const root = new Group();
      root.name = `StubMannequin_${spec.id}`;

      const bodyMat = new MeshStandardMaterial({
        color: palette.manilaDeep,
        roughness: 0.72,
        metalness: 0.1,
      });
      const accentMat = new MeshStandardMaterial({
        color: palette.foil,
        roughness: 0.35,
        metalness: 0.65,
      });

      const hips = new Bone();
      hips.name = "bone_hips";
      hips.position.set(0, 0.92, 0);
      root.add(hips);

      const spine = new Bone();
      spine.name = "bone_spine";
      spine.position.set(0, 0.32, 0);
      hips.add(spine);

      const head = new Bone();
      head.name = "bone_head";
      head.position.set(0, 0.34, 0);
      spine.add(head);

      const hatSocket = new Group();
      hatSocket.name = "socket_hat";
      hatSocket.userData.socket = "hat";
      hatSocket.position.set(0, 0.14, 0);
      head.add(hatSocket);

      const pedestalGeo = new CylinderGeometry(0.14, 0.18, 0.88, 16);
      const torsoGeo = new CylinderGeometry(0.18, 0.13, 0.56, 16);
      const headGeo = new SphereGeometry(0.125, 18, 14);
      const collarGeo = new TorusGeometry(0.11, 0.025, 10, 20);

      const pedestal = new Mesh(pedestalGeo, bodyMat);
      pedestal.position.y = -0.46;
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;
      hips.add(pedestal);

      const torso = new Mesh(torsoGeo, bodyMat);
      torso.position.y = 0.02;
      torso.castShadow = true;
      torso.receiveShadow = true;
      spine.add(torso);

      const headMesh = new Mesh(headGeo, bodyMat);
      headMesh.castShadow = true;
      headMesh.receiveShadow = true;
      head.add(headMesh);

      const collar = new Mesh(collarGeo, accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = -0.14;
      collar.castShadow = true;
      head.add(collar);

      const rigNodes: Object3D[] = [hips, spine, head, hatSocket];

      const applyState = (state: WardrobeState) => {
        const female = state.gender === "female";
        root.scale.set(female ? 0.92 : 1, female ? 0.95 : 1, female ? 0.92 : 1);
        collar.visible = state.scarf;
      };

      applyState(initialState);

      return {
        root,
        applyState,
        update(_deltaSec, elapsedSec) {
          spine.rotation.y = Math.sin(elapsedSec * 0.8) * 0.08;
          return true;
        },
        getRigNodes: () => rigNodes,
        dispose() {
          pedestalGeo.dispose();
          torsoGeo.dispose();
          headGeo.dispose();
          collarGeo.dispose();
          bodyMat.dispose();
          accentMat.dispose();
        },
      };
    },
  };
}
