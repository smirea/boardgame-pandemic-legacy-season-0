<script module lang="ts">
  import { BoxGeometry, CircleGeometry, CylinderGeometry, PlaneGeometry, TorusGeometry } from "three";
  import { STANDEE } from "../layout.ts";

  const feltGeo = new CylinderGeometry(STANDEE.feltRadius, STANDEE.feltRadius, STANDEE.feltHeight, 28);
  const baseGeo = new CylinderGeometry(STANDEE.baseRadiusTop, STANDEE.baseRadiusBottom, STANDEE.baseHeight, 28);
  const collarGeo = new TorusGeometry(STANDEE.baseRadiusTop, 0.00045, 8, 28);
  const clipGeo = new BoxGeometry(0.009, 0.0022, 0.0026);
  const cutoutGeo = new PlaneGeometry(STANDEE.cutoutW, STANDEE.cutoutH);

  const pilotGeoCache = new Map<number, { disc: CircleGeometry; post: CylinderGeometry }>();
  function pilotGeos(radius: number) {
    let entry = pilotGeoCache.get(radius);
    if (!entry) {
      entry = {
        disc: new CircleGeometry(radius, 24),
        post: new CylinderGeometry(radius * 0.22, radius * 0.28, radius * 1.1, 10),
      };
      pilotGeoCache.set(radius, entry);
    }
    return entry;
  }
</script>

<script lang="ts">
  import PieceBeacon from "./PieceBeacon.svelte";
  import type { Affiliation, PassportColor } from "@repo/game";
  import { T, useThrelte } from "@threlte/core";
  import { onDestroy, onMount } from "svelte";
  import { DoubleSide, MeshDepthMaterial, RGBADepthPacking, type CanvasTexture } from "three";
  import {
    agentRoster,
    paintPilotMedallion,
    paintStandeeCutout,
    appearanceLabel,
  } from "#lib/agents/identity.svelte.ts";
  import { makeCanvas } from "#lib/board/paint.ts";
  import type { Channels } from "#lib/motion/sequence.ts";
  import { tag3D } from "../feedback3d.ts";
  import { cloneTintedModel, type DeskModels, type VehicleKey } from "../models.ts";
  import type { Palette } from "../palette.ts";
  import { printed, rad } from "../three.ts";

  type Props = {
    pose: Channels;
    traveling?: boolean;
    seat: PassportColor;
    affiliation: Affiliation;
    palette: Palette;
    models: DeskModels;
    label: string;
    city?: string;
    selected?: boolean;
    hovered?: boolean;
    hideBase?: boolean;
    hoverScale?: number;
    hoverOffset?: readonly [number, number, number];
    upright?: number;
    onpick: () => void;
    onhot: (hot: boolean) => void;
    onhoverchange?: (hovered: boolean) => void;
  };
  let {
    pose,
    traveling = false,
    seat,
    affiliation,
    palette,
    models,
    label,
    city,
    selected = false,
    hovered = false,
    hideBase = false,
    hoverScale = 1,
    hoverOffset = [0, 0, 0],
    upright = 0,
    onpick,
    onhot,
    onhoverchange,
  }: Props = $props();

  const { renderer, camera, scene, invalidate } = useThrelte();
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  let localHover = $state(false);
  const isHovered = $derived(hovered || (!onhoverchange && localHover));

  // Pilot/driver/skipper portrait medallion sockets inside each normalized 3D vehicle (metres, +X forward, +Y up).
  const PILOT_SOCKET: Record<VehicleKey, { pos: [number, number, number]; radius: number; tilt: number }> = {
    car: { pos: [-0.001, 0.0155, 0], radius: 0.0068, tilt: -0.44 },
    ferry: { pos: [0.003, 0.0235, 0], radius: 0.0072, tilt: -0.42 },
    plane: { pos: [0.009, 0.0195, 0], radius: 0.0072, tilt: -0.44 },
  };

  type StandeeCacheEntry = { tex: CanvasTexture; mask: ImageData };
  const standeeCache = new Map<string, StandeeCacheEntry>();
  let standeeCachePalette: Palette | null = null;
  let standeeTex = $state.raw<CanvasTexture>();
  let portraitMask = $state.raw<ImageData>();

  function coversPortrait(uv?: { x: number; y: number }) {
    if (!uv || !portraitMask) return false;
    const { width, height, data } = portraitMask;
    const x = Math.min(width - 1, Math.floor(uv.x * width));
    const y = Math.min(height - 1, Math.floor((1 - uv.y) * height));
    return data[(y * width + x) * 4 + 3]! >= 0.12 * 255;
  }
  const depthMat = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
    alphaTest: 0.42,
    side: DoubleSide,
  });
  onDestroy(() => {
    depthMat.dispose();
    for (const entry of standeeCache.values()) entry.tex.dispose();
    standeeCache.clear();
  });
  let pilotTex = $state.raw<CanvasTexture>();

  $effect(() => {
    const currentPalette = palette;
    if (standeeCachePalette && standeeCachePalette !== currentPalette) {
      for (const entry of standeeCache.values()) entry.tex.dispose();
      standeeCache.clear();
    }
    standeeCachePalette = currentPalette;
    const appearance = { ...agentRoster[seat].appearance };
    const key = `${seat}|${isHovered ? 1 : 0}|${selected ? 1 : 0}|${hideBase ? 1 : 0}|${JSON.stringify(appearance)}`;
    let entry = standeeCache.get(key);
    if (!entry) {
      const tex = printed(
        paintStandeeCutout(currentPalette, seat, { hovered: isHovered, selected, tapered: hideBase, appearance }),
        anisotropy,
      );
      const { context } = makeCanvas(32, 40, 1);
      context.drawImage(tex.image, 0, 0, 32, 40);
      entry = { tex, mask: context.getImageData(0, 0, 32, 40) };
      if (standeeCache.size >= 8) {
        const oldestKey = standeeCache.keys().next().value;
        if (oldestKey !== undefined) {
          standeeCache.get(oldestKey)?.tex.dispose();
          standeeCache.delete(oldestKey);
        }
      }
      standeeCache.set(key, entry);
    }
    depthMat.map = entry.tex;
    standeeTex = entry.tex;
    portraitMask = entry.mask;
    invalidate();
  });

  $effect(() => {
    const appearance = { ...agentRoster[seat].appearance };
    const nextPilot = printed(paintPilotMedallion(palette, seat, appearance), anisotropy);
    pilotTex = nextPilot;
    invalidate();
    return () => nextPilot.dispose();
  });

  // Clone each seat's three tinted travel vehicles once per seat color so vehicle morphs stay zero-allocation.
  const seatColor = $derived(palette.seat[seat].color);
  const carClone = $derived(cloneTintedModel(models.vehicles.car, seatColor));
  const ferryClone = $derived(cloneTintedModel(models.vehicles.ferry, seatColor));
  const planeClone = $derived(cloneTintedModel(models.vehicles.plane, seatColor));

  onMount(() => {
    // Three defers shader reflection until the first draw. Prepare the vehicle materials
    // before they replace a standee in the middle of a move.
    for (const vehicle of [carClone, ferryClone, planeClone]) renderer.compile(vehicle.object, camera.current, scene);
    for (const program of renderer.info.programs ?? []) program.getUniforms();
  });

  $effect(() => {
    const c = carClone;
    const f = ferryClone;
    const p = planeClone;
    return () => {
      c.dispose();
      f.dispose();
      p.dispose();
    };
  });

  const carMorph = $derived(Math.max(0, Math.min(1, pose.car ?? 0)));
  const ferryMorph = $derived(Math.max(0, Math.min(1, pose.ferry ?? 0)));
  const planeMorph = $derived(Math.max(0, Math.min(1, pose.plane ?? 0)));
  const morph = $derived(Math.max(carMorph, ferryMorph, planeMorph));
  const fanScale = $derived(pose.scale ?? 1);
  const activeHoverScale = $derived(1 + (hoverScale - 1) * (1 - morph));
  const uprightBlend = $derived(upright * (1 - morph));
  const standeeRy = $derived((pose.ry ?? 0) * (1 - uprightBlend));
  const standeeRz = $derived((pose.rz ?? 0) * (1 - uprightBlend));
  const standeeScale = $derived(Math.max(0.001, 1 - morph) * fanScale * activeHoverScale);
  const groupPos = $derived<[number, number, number]>([
    (pose.x ?? 0) + hoverOffset[0] * (1 - morph),
    (pose.y ?? 0) + hoverOffset[1] * (1 - morph),
    (pose.z ?? 0) + hoverOffset[2] * (1 - morph),
  ]);

  const activeVehicle = $derived.by(
    (): { key: VehicleKey; scale: number; object: ReturnType<typeof cloneTintedModel>["object"] } | null => {
      if (planeMorph > 0.01) return { key: "plane", scale: planeMorph, object: planeClone.object };
      if (ferryMorph > 0.01) return { key: "ferry", scale: ferryMorph, object: ferryClone.object };
      if (carMorph > 0.01) return { key: "car", scale: carMorph, object: carClone.object };
      return null;
    },
  );
</script>

<T.Group
  position={groupPos}
  userData={{ traveling, ...tag3D(`Pawn · ${label}`, "src/lib/scene/parts/Pawn.svelte", () => ({
    seat,
    surname: label,
    affiliation,
    disguise: appearanceLabel(seat),
    city: city ?? null,
    selected,
    hovered: isHovered,
    vehicle: activeVehicle?.key ?? null,
  })) }}
  onclick={(event) => {
    event.stopPropagation();
    onpick();
  }}
  onpointerenter={(event) => {
    event.stopPropagation();
    localHover = true;
    onhot(true);
    onhoverchange?.(true);
  }}
  onpointerleave={() => {
    localHover = false;
    onhot(false);
    onhoverchange?.(false);
  }}
>
  <!-- Background-free Character Silhouette Cutout Standee -->
  {#if morph < 0.99}
    <T.Group rotation={[rad(pose.rx ?? 0), rad(standeeRy), rad(standeeRz)]} scale={standeeScale}>
      {#if !hideBase}
        <!-- Dark felt foot pad so pale seat colors keep a crisp dark edge against light map paper -->
        <T.Mesh position.y={STANDEE.feltHeight / 2} castShadow receiveShadow>
          <T is={feltGeo} dispose={false} />
          <T.MeshStandardMaterial color={palette.medallion} roughness={1} />
        </T.Mesh>

        <!-- Weighted enameled seat-color circular plinth -->
        <T.Mesh position.y={STANDEE.feltHeight + STANDEE.baseHeight / 2} castShadow receiveShadow>
          <T is={baseGeo} dispose={false} />
          <T.MeshStandardMaterial color={seatColor} roughness={0.34} metalness={0.08} />
        </T.Mesh>

        <!-- Slim turned brass collar accent on the stand rim -->
        <T.Mesh position.y={STANDEE.feltHeight + STANDEE.baseHeight} rotation.x={Math.PI / 2}>
          <T is={collarGeo} dispose={false} />
          <T.MeshStandardMaterial color={palette.foil} roughness={0.28} metalness={0.74} />
        </T.Mesh>

        {#if selected}<PieceBeacon radius={STANDEE.feltRadius} base />{/if}

        <!-- Compact slot clip anchoring a solo cutout silhouette into its individual plinth -->
        <T.Mesh position.y={STANDEE.feltHeight + STANDEE.baseHeight + 0.0008} castShadow>
          <T is={clipGeo} dispose={false} />
          <T.MeshStandardMaterial color={seatColor} roughness={0.36} metalness={0.14} />
        </T.Mesh>
      {/if}

      <!-- Transparent-background character silhouette plane seated cleanly above the plinth & brass collar -->
      <T.Group
        position.y={hideBase ? STANDEE.feltHeight + STANDEE.baseHeight + 0.0018 : STANDEE.feltHeight + STANDEE.baseHeight + 0.001}
        rotation.x={STANDEE.cutoutTilt}
      >
        {#if standeeTex}
          <T.Mesh
            userData={{ standeeCity: city, feedbackMask: coversPortrait }}
            position.y={hideBase ? STANDEE.cutoutH / 2 : STANDEE.cutoutH / 2 - 0.0012}
            renderOrder={isHovered ? 8 : 5}
            castShadow
            customDepthMaterial={depthMat}
          >
            <T is={cutoutGeo} dispose={false} />
            <T.MeshStandardMaterial
              map={standeeTex}
              transparent
              alphaTest={0.12}
              side={DoubleSide}
              roughness={0.78}
              metalness={0}
            />
          </T.Mesh>
        {/if}
      </T.Group>
    </T.Group>
  {/if}

  <!-- Morphed 3D Travel Vehicle (Roadster / Coastal Launch / Twin-Prop Airliner) with live driver/pilot face -->
  {#if activeVehicle}
    {const socket = $derived(PILOT_SOCKET[activeVehicle.key])}
    {const pGeos = $derived(pilotGeos(socket.radius))}
    <T.Group rotation.y={rad(pose.vehRy ?? 0)} scale={Math.max(0.001, activeVehicle.scale)}>
      <T.Group rotation={[rad(pose.vehRoll ?? 0), 0, rad(pose.vehPitch ?? 0)]}>
        <T is={activeVehicle.object} dispose={false} />

        <!-- Live passport-disguise face mounted cleanly in the cockpit / wheelhouse, counter-rotated so the face always reads upright toward the seat -->
        {#if pilotTex}
          <T.Group position={socket.pos} rotation={[socket.tilt, -rad(pose.vehRy ?? 0), 0, "YXZ"]}>
            <T.Mesh castShadow>
              <T is={pGeos.disc} dispose={false} />
              <T.MeshStandardMaterial map={pilotTex} side={DoubleSide} roughness={0.38} />
            </T.Mesh>
            <T.Mesh position={[0, -socket.radius * 0.55, -socket.radius * 0.32]}>
              <T is={pGeos.post} dispose={false} />
              <T.MeshStandardMaterial color={seatColor} roughness={0.4} />
            </T.Mesh>
          </T.Group>
        {/if}
      </T.Group>
    </T.Group>
  {/if}
</T.Group>
