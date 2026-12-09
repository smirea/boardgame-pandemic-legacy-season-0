<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { T, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { DoubleSide, type CanvasTexture } from "three";
  import { paintPilotMedallion, paintStandeeFace, type DisguiseId } from "#lib/agents/identity.svelte.ts";
  import type { Channels } from "#lib/motion/sequence.ts";
  import { cloneTintedModel, type DeskModels, type VehicleKey } from "../models.ts";
  import type { Palette } from "../palette.ts";
  import { printed, rad } from "../three.ts";

  type Props = {
    pose: Channels;
    seat: PassportColor;
    palette: Palette;
    models: DeskModels;
    portrait?: HTMLImageElement | null;
    disguise: DisguiseId;
    label: string;
    selected?: boolean;
    onpick: () => void;
    onhot: (hot: boolean) => void;
  };
  let { pose, seat, palette, models, portrait = null, disguise, label, selected = false, onpick, onhot }: Props = $props();

  const { renderer, invalidate } = useThrelte();
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  // Standee physical dimensions in metres (calibrated for the 0.99 m folded world map).
  const STAND = {
    feltRadius: 0.0086,
    feltHeight: 0.001,
    baseRadiusTop: 0.0074,
    baseRadiusBottom: 0.0084,
    baseHeight: 0.0036,
    cardW: 0.0205,
    cardH: 0.0258,
    cardThick: 0.0014,
    cardTilt: -0.44,
  };

  // Pilot/driver/skipper portrait medallion sockets inside each normalized 3D vehicle (metres, +X forward, +Y up).
  const PILOT_SOCKET: Record<VehicleKey, { pos: [number, number, number]; radius: number; tilt: number }> = {
    car: { pos: [-0.001, 0.0155, 0], radius: 0.0068, tilt: -0.44 },
    ferry: { pos: [0.003, 0.0235, 0], radius: 0.0072, tilt: -0.42 },
    plane: { pos: [0.009, 0.0195, 0], radius: 0.0072, tilt: -0.44 },
  };

  let standeeTex = $state.raw<CanvasTexture>();
  let pilotTex = $state.raw<CanvasTexture>();

  $effect(() => {
    const nextStandee = printed(paintStandeeFace(palette, seat, portrait, disguise, label), anisotropy);
    const nextPilot = printed(paintPilotMedallion(palette, seat, portrait, disguise), anisotropy);
    standeeTex = nextStandee;
    pilotTex = nextPilot;
    invalidate();
    return () => {
      nextStandee.dispose();
      nextPilot.dispose();
    };
  });

  // Clone each seat's three tinted travel vehicles once per seat color so vehicle morphs stay zero-allocation.
  const seatColor = $derived(palette.seat[seat].color);
  const carClone = $derived(cloneTintedModel(models.vehicles.car, seatColor));
  const ferryClone = $derived(cloneTintedModel(models.vehicles.ferry, seatColor));
  const planeClone = $derived(cloneTintedModel(models.vehicles.plane, seatColor));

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

  onDestroy(() => {
    standeeTex?.dispose();
    pilotTex?.dispose();
  });

  const carMorph = $derived(Math.max(0, Math.min(1, pose.car ?? 0)));
  const ferryMorph = $derived(Math.max(0, Math.min(1, pose.ferry ?? 0)));
  const planeMorph = $derived(Math.max(0, Math.min(1, pose.plane ?? 0)));
  const morph = $derived(Math.max(carMorph, ferryMorph, planeMorph));
  const fanScale = $derived(pose.scale ?? 1);
  const standeeScale = $derived(Math.max(0.001, 1 - morph) * fanScale);

  const activeVehicle = $derived.by((): { key: VehicleKey; scale: number; object: ReturnType<typeof cloneTintedModel>["object"] } | null => {
    if (planeMorph > 0.01) return { key: "plane", scale: planeMorph, object: planeClone.object };
    if (ferryMorph > 0.01) return { key: "ferry", scale: ferryMorph, object: ferryClone.object };
    if (carMorph > 0.01) return { key: "car", scale: carMorph, object: carClone.object };
    return null;
  });
</script>

<T.Group
  position={[pose.x!, pose.y!, pose.z!]}
  onclick={(event) => {
    event.stopPropagation();
    onpick();
  }}
  onpointerenter={() => onhot(true)}
  onpointerleave={() => onhot(false)}
>
  <!-- Weighted seat-colored Passport-Disguise Standee -->
  {#if morph < 0.99}
    <T.Group rotation={[rad(pose.rx ?? 0), rad(pose.ry ?? 0), rad(pose.rz ?? 0)]} scale={standeeScale}>
      <!-- Dark felt foot pad so pale seat colors keep a crisp dark edge against light map paper -->
      <T.Mesh position.y={STAND.feltHeight / 2} castShadow receiveShadow>
        <T.CylinderGeometry args={[STAND.feltRadius, STAND.feltRadius, STAND.feltHeight, 28]} />
        <T.MeshStandardMaterial color={palette.medallion} roughness={1} />
      </T.Mesh>

      <!-- Weighted enameled seat-color circular plinth -->
      <T.Mesh position.y={STAND.feltHeight + STAND.baseHeight / 2} castShadow receiveShadow>
        <T.CylinderGeometry args={[STAND.baseRadiusTop, STAND.baseRadiusBottom, STAND.baseHeight, 28]} />
        <T.MeshStandardMaterial color={seatColor} roughness={0.34} metalness={0.08} />
      </T.Mesh>

      <!-- Slotted clip grip holding the laminated passport card -->
      <T.Mesh position.y={STAND.feltHeight + STAND.baseHeight + 0.0012} castShadow>
        <T.BoxGeometry args={[STAND.cardW * 0.72, 0.0028, 0.0036]} />
        <T.MeshStandardMaterial color={seatColor} roughness={0.38} metalness={0.12} />
      </T.Mesh>

      <!-- Subtle active-seat ring around the base -->
      {#if selected}
        <T.Mesh position.y={0.0008} rotation.x={-Math.PI / 2}>
          <T.RingGeometry args={[STAND.feltRadius + 0.0014, STAND.feltRadius + 0.0032, 32]} />
          <T.MeshBasicMaterial color={palette.attention} transparent opacity={0.9} depthWrite={false} />
        </T.Mesh>
      {/if}

      <!-- Upright laminated Passport-Disguise portrait card tilted subtly toward the camera -->
      <T.Group
        position.y={STAND.feltHeight + STAND.baseHeight + 0.0018}
        rotation.x={STAND.cardTilt}
      >
        <!-- Card core & cream edge thickness -->
        <T.Mesh position.y={STAND.cardH / 2} castShadow receiveShadow>
          <T.BoxGeometry args={[STAND.cardW, STAND.cardH, STAND.cardThick]} />
          <T.MeshStandardMaterial color={palette.margin} roughness={0.62} />
        </T.Mesh>
        {#if standeeTex}
          <!-- Front portrait face -->
          <T.Mesh position={[0, STAND.cardH / 2, STAND.cardThick / 2 + 0.00015]}>
            <T.PlaneGeometry args={[STAND.cardW - 0.0005, STAND.cardH - 0.0005]} />
            <T.MeshStandardMaterial map={standeeTex} roughness={0.42} metalness={0.02} />
          </T.Mesh>
          <!-- Back portrait face -->
          <T.Mesh position={[0, STAND.cardH / 2, -(STAND.cardThick / 2 + 0.00015)]} rotation.y={Math.PI}>
            <T.PlaneGeometry args={[STAND.cardW - 0.0005, STAND.cardH - 0.0005]} />
            <T.MeshStandardMaterial map={standeeTex} roughness={0.42} metalness={0.02} />
          </T.Mesh>
        {/if}
      </T.Group>
    </T.Group>
  {/if}

  <!-- Morphed 3D Travel Vehicle (Roadster / Coastal Launch / Twin-Prop Airliner) with live driver/pilot face -->
  {#if activeVehicle}
    {@const socket = PILOT_SOCKET[activeVehicle.key]}
    <T.Group rotation.y={rad(pose.vehRy ?? 0)} scale={Math.max(0.001, activeVehicle.scale)}>
      <T.Group rotation={[rad(pose.vehRoll ?? 0), 0, rad(pose.vehPitch ?? 0)]}>
        <T is={activeVehicle.object} dispose={false} />

        <!-- Live passport-disguise face mounted cleanly in the cockpit / wheelhouse, counter-rotated so the face always reads upright toward the seat -->
        {#if pilotTex}
          <T.Group position={socket.pos} rotation.y={-rad(pose.vehRy ?? 0)}>
            <T.Mesh rotation.x={socket.tilt} castShadow>
              <T.CircleGeometry args={[socket.radius, 24]} />
              <T.MeshStandardMaterial map={pilotTex} side={DoubleSide} roughness={0.38} />
            </T.Mesh>
            <T.Mesh position.y={-0.002} rotation.x={socket.tilt}>
              <T.CylinderGeometry args={[socket.radius * 0.22, socket.radius * 0.28, 0.0045, 10]} />
              <T.MeshStandardMaterial color={seatColor} roughness={0.4} />
            </T.Mesh>
          </T.Group>
        {/if}
      </T.Group>
    </T.Group>
  {/if}
</T.Group>
