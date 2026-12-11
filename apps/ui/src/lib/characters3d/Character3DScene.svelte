<script lang="ts">
  import { restWhenStill } from "@stefan.inc/boardgame-engine/threlte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { onDestroy, untrack } from "svelte";
  import {
    Color,
    Fog,
    Group,
    PMREMGenerator,
    RepeatWrapping,
    type PerspectiveCamera,
    type SpotLight,
  } from "three";
  import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
  import { paintWood } from "#lib/scene/art.ts";
  import { registerSceneFeedback, tag3D } from "#lib/scene/feedback3d.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { captureOnRead, printed } from "#lib/scene/three.ts";
  import {
    collectRigStats,
    createRigOverlay,
    setWireframeMode,
    type RigOverlayHandle,
  } from "./inspect.ts";
  import type {
    CharacterBuilderEntry,
    CharacterRigInstance,
    LiveRigStats,
    WardrobeState,
  } from "./types.ts";

  export type CameraPreset = "full" | "bust" | "profile" | "back";
  export type LightMood = "studio" | "noir";

  type Props = {
    palette: Palette;
    entry: CharacterBuilderEntry;
    wardrobe: WardrobeState;
    cameraPreset: CameraPreset;
    cameraTrigger: number;
    lightMood: LightMood;
    turntable: boolean;
    animate: boolean;
    showSkeleton: boolean;
    wireframe: boolean;
    ambient: boolean;
    onstats?: (stats: LiveRigStats | null) => void;
    onloadstate?: (state: { loading: boolean; error: string | null }) => void;
  };

  let {
    palette,
    entry,
    wardrobe,
    cameraPreset,
    cameraTrigger,
    lightMood,
    turntable,
    animate,
    showSkeleton,
    wireframe,
    ambient,
    onstats,
    onloadstate,
  }: Props = $props();

  const { renderer, scene, camera } = useThrelte();
  onDestroy(restWhenStill(renderer));
  onDestroy(captureOnRead(renderer, scene, camera));
  onDestroy(registerSceneFeedback({ renderer, scene, camera }));
  const { invalidate } = useThrelte();

  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const woodTex = (() => {
    const tex = printed(paintWood(palette), anisotropy);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  })();

  const pmrem = new PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  scene.environment = roomEnv.texture;

  $effect(() => {
    const bg = new Color(lightMood === "noir" ? palette.room : palette.window).lerp(
      new Color(palette.room),
      lightMood === "noir" ? 0.55 : 0.78,
    );
    scene.background = bg;
    scene.fog = new Fog(bg, 6.5, 14);
    scene.environmentIntensity = lightMood === "noir" ? 0.24 : 0.48;
    invalidate();
  });

  onDestroy(() => {
    scene.environment = null;
    scene.background = null;
    scene.fog = null;
    roomEnv.dispose();
    woodTex.dispose();
  });

  let lens = $state<PerspectiveCamera>();
  let controls: OrbitControls | null = null;
  let turntableGroup = $state<Group>();
  let rigHost = $state<Group>();
  let keyTarget = $state<Group>();

  const CAMERA_PRESETS: Record<
    CameraPreset,
    { pos: readonly [number, number, number]; target: readonly [number, number, number] }
  > = {
    full: { pos: [0.22, 1.12, 3.05], target: [0, 0.92, 0] },
    bust: { pos: [0.14, 1.48, 1.18], target: [0, 1.44, 0] },
    profile: { pos: [2.55, 1.08, 0.72], target: [0, 0.92, 0] },
    back: { pos: [-0.22, 1.12, -3.05], target: [0, 0.92, 0] },
  };

  function applyCameraPreset(preset: CameraPreset) {
    if (!lens) return;
    const spec = CAMERA_PRESETS[preset];
    lens.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    if (controls) {
      controls.target.set(spec.target[0], spec.target[1], spec.target[2]);
      controls.update();
    } else {
      lens.lookAt(spec.target[0], spec.target[1], spec.target[2]);
    }
    invalidate();
  }

  $effect(() => {
    if (!lens) return;
    const ctrl = new OrbitControls(lens, renderer.domElement);
    ctrl.enableDamping = true;
    ctrl.dampingFactor = 0.08;
    ctrl.minDistance = 0.55;
    ctrl.maxDistance = 6.5;
    ctrl.maxPolarAngle = Math.PI * 0.495;
    ctrl.minPolarAngle = 0.08;
    const onChange = () => invalidate();
    ctrl.addEventListener("change", onChange);
    controls = ctrl;
    applyCameraPreset(untrack(() => cameraPreset));
    return () => {
      ctrl.removeEventListener("change", onChange);
      ctrl.dispose();
      if (controls === ctrl) controls = null;
    };
  });

  $effect(() => {
    void cameraTrigger;
    applyCameraPreset(cameraPreset);
  });

  let activeInstance: CharacterRigInstance | null = null;
  let activeOverlay: RigOverlayHandle | null = null;
  let activeLoadTimeMs = 0;
  let loadSeq = 0;
  let applySeq = 0;
  let spinRad = 0;
  let elapsedSec = 0;

  function clearActiveRig() {
    if (activeOverlay) {
      rigHost?.remove(activeOverlay.group);
      activeOverlay.dispose();
      activeOverlay = null;
    }
    if (activeInstance) {
      rigHost?.remove(activeInstance.root);
      try {
        activeInstance.dispose();
      } catch {
        // Ignore cleanup errors on partial failures
      }
      activeInstance = null;
    }
  }

  function syncOverlayVisibility() {
    if (!activeInstance || !rigHost) return;
    if (showSkeleton) {
      if (!activeOverlay) {
        activeOverlay = createRigOverlay(activeInstance, {
          bone: palette.attention,
          socket: palette.medusa,
        });
        rigHost.add(activeOverlay.group);
      }
      activeOverlay.sync();
      activeOverlay.group.visible = true;
    } else if (activeOverlay) {
      activeOverlay.group.visible = false;
    }
    invalidate();
  }

  function rebuildOverlay() {
    if (activeOverlay) {
      rigHost?.remove(activeOverlay.group);
      activeOverlay.dispose();
      activeOverlay = null;
    }
    syncOverlayVisibility();
  }

  // Recreate character rig when switching builder entries.
  $effect(() => {
    const currentEntry = entry;
    const host = rigHost;
    if (!host) return;
    const mySeq = ++loadSeq;
    const initial = untrack(() => wardrobe);
    const currentWireframe = untrack(() => wireframe);

    clearActiveRig();
    spinRad = 0;
    if (turntableGroup) turntableGroup.rotation.y = 0;
    elapsedSec = 0;
    onstats?.(null);
    onloadstate?.({ loading: true, error: null });
    invalidate();

    const start = performance.now();
    Promise.resolve()
      .then(() => currentEntry.create({ palette, initialState: initial }))
      .then((instance) => {
        if (mySeq !== loadSeq) {
          instance.dispose();
          return;
        }
        activeInstance = instance;
        activeLoadTimeMs = performance.now() - start;
        host.add(instance.root);
        setWireframeMode(instance.root, currentWireframe);
        rebuildOverlay();
        const stats = collectRigStats(instance, { loadTimeMs: activeLoadTimeMs, applyTimeMs: 0 });
        onstats?.(stats);
        onloadstate?.({ loading: false, error: null });
        invalidate();
      })
      .catch((err) => {
        if (mySeq !== loadSeq) return;
        const message = err instanceof Error ? err.message : String(err);
        onloadstate?.({ loading: false, error: message });
        onstats?.(null);
        invalidate();
      });

    return () => {
      if (mySeq === loadSeq) {
        loadSeq++;
        clearActiveRig();
      }
    };
  });

  // Apply wardrobe/gender/pose/extra updates onto the active rig.
  $effect(() => {
    const nextState = wardrobe;
    const instance = activeInstance;
    if (!instance) return;
    const myApply = ++applySeq;
    const start = performance.now();
    Promise.resolve()
      .then(() => instance.applyState(nextState))
      .then(() => {
        if (myApply !== applySeq || activeInstance !== instance) return;
        const applyTimeMs = performance.now() - start;
        setWireframeMode(instance.root, untrack(() => wireframe));
        rebuildOverlay();
        const stats = collectRigStats(instance, {
          loadTimeMs: activeLoadTimeMs,
          applyTimeMs,
        });
        onstats?.(stats);
        invalidate();
      })
      .catch((err) => {
        if (myApply !== applySeq) return;
        const message = err instanceof Error ? err.message : String(err);
        onloadstate?.({ loading: false, error: message });
        invalidate();
      });
  });

  $effect(() => {
    void showSkeleton;
    syncOverlayVisibility();
  });

  $effect(() => {
    const wf = wireframe;
    if (!activeInstance) return;
    setWireframeMode(activeInstance.root, wf);
    invalidate();
  });

  const aimLight = (light: SpotLight, target: Group | undefined) => {
    if (target) light.target = target;
  };

  useTask(
    (delta) => {
      const clamped = Math.min(delta, 0.1);
      let dirty = false;

      if (controls) {
        const beforeX = lens?.position.x ?? 0;
        const beforeY = lens?.position.y ?? 0;
        const beforeZ = lens?.position.z ?? 0;
        controls.update();
        if (
          lens &&
          (Math.abs(lens.position.x - beforeX) > 1e-5 ||
            Math.abs(lens.position.y - beforeY) > 1e-5 ||
            Math.abs(lens.position.z - beforeZ) > 1e-5)
        ) {
          dirty = true;
        }
      }

      if (turntable && ambient && turntableGroup) {
        spinRad += clamped * 0.55;
        turntableGroup.rotation.y = spinRad;
        dirty = true;
      }

      if (animate && ambient && activeInstance?.update) {
        elapsedSec += clamped;
        const moved = activeInstance.update(clamped, elapsedSec, wardrobe);
        if (moved) {
          if (showSkeleton && activeOverlay) activeOverlay.sync();
          dirty = true;
        }
      }

      if (dirty) invalidate();
    },
    { autoInvalidate: false },
  );
</script>

<T.PerspectiveCamera makeDefault bind:ref={lens} fov={34} near={0.05} far={40} />

<!-- Calibrated 3-point photography / Situation Room lighting -->
<T.AmbientLight
  color={lightMood === "noir" ? palette.window : palette.margin}
  intensity={lightMood === "noir" ? 0.35 : 0.72}
/>
<T.HemisphereLight
  args={[palette.margin, palette.room, lightMood === "noir" ? 0.32 : 0.58]}
/>

<T.Group bind:ref={keyTarget} position={[0, 1.0, 0]} />
<T.SpotLight
  position={[2.4, 3.6, 2.8]}
  color={lightMood === "noir" ? palette.lamp : palette.margin}
  intensity={lightMood === "noir" ? 26 : 30}
  angle={0.72}
  penumbra={0.55}
  decay={1.4}
  castShadow
  shadow.mapSize.width={1024}
  shadow.mapSize.height={1024}
  shadow.bias={-0.0004}
  shadow.camera.near={0.6}
  shadow.camera.far={10}
  oncreate={(light) => aimLight(light, keyTarget)}
/>

<!-- Cool fill from camera-left -->
<T.DirectionalLight
  position={[-2.6, 2.1, 1.8]}
  color={palette.window}
  intensity={lightMood === "noir" ? 0.85 : 1.35}
/>

<!-- Warm rim light behind operative for crisp silhouette separation -->
<T.DirectionalLight
  position={[-1.4, 2.4, -2.8]}
  color={palette.lamp}
  intensity={lightMood === "noir" ? 1.8 : 1.1}
/>

<!-- Walnut studio floor -->
<T.Mesh rotation.x={-Math.PI / 2} position.y={-0.06} receiveShadow>
  <T.CircleGeometry args={[9, 48]} />
  <T.MeshStandardMaterial map={woodTex} roughness={0.82} metalness={0.04} />
</T.Mesh>

<!-- Turntable plinth + mounted character rig -->
<T.Group
  bind:ref={turntableGroup}
  userData={tag3D("CharacterTurntable", "src/lib/characters3d/Character3DScene.svelte:397", () => ({
    builder: entry.id,
    gender: wardrobe.gender,
  }))}
>
  <!-- Dark slate-walnut dais top (y = 0 at character feet) -->
  <T.Mesh position.y={-0.03} receiveShadow castShadow>
    <T.CylinderGeometry args={[0.72, 0.78, 0.06, 48]} />
    <T.MeshStandardMaterial color={palette.room} roughness={0.62} metalness={0.12} />
  </T.Mesh>

  <!-- Brushed brass rim -->
  <T.Mesh position.y={-0.002} rotation.x={-Math.PI / 2} receiveShadow>
    <T.RingGeometry args={[0.68, 0.72, 48]} />
    <T.MeshStandardMaterial color={palette.foil} roughness={0.28} metalness={0.76} />
  </T.Mesh>

  <!-- Forward orientation tick at +Z edge of plinth -->
  <T.Mesh position={[0, 0.001, 0.65]} rotation.x={-Math.PI / 2}>
    <T.PlaneGeometry args={[0.045, 0.08]} />
    <T.MeshStandardMaterial color={palette.attention} roughness={0.4} metalness={0.2} />
  </T.Mesh>

  <T.Group bind:ref={rigHost} />
</T.Group>
