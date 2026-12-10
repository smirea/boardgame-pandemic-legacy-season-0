<script lang="ts">
  import type { Affiliation, PassportColor, RegionId } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { restWhenStill } from "@stefan.inc/boardgame-engine/threlte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { interactivity } from "@threlte/extras";
  import { onDestroy } from "svelte";
  import { DoubleSide, PMREMGenerator, RepeatWrapping, type CanvasTexture } from "three";
  import type { Object3D, PerspectiveCamera, SpotLight } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
  import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { makeCanvas, medallion, paperGrain, regionPattern, roundedRect, spaced } from "#lib/board/paint.ts";
  import type { Channels } from "#lib/motion/sequence.ts";
  import { paintBlinds, paintWood } from "#lib/scene/art.ts";
  import { registerSceneFeedback, tag3D } from "#lib/scene/feedback3d.ts";
  import { cloneEnemyAgentModel, cloneTintedModel, type DeskModels } from "#lib/scene/models.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import Pawn from "#lib/scene/parts/Pawn.svelte";
  import SharedStandBase from "#lib/scene/parts/SharedStandBase.svelte";
  import { paintSurveillanceEyeFace } from "#lib/scene/parts/surveillanceEye.ts";
  import SurveillanceEyeToken from "#lib/scene/parts/SurveillanceEyeToken.svelte";
  import { captureOnRead, printed } from "#lib/scene/three.ts";

  export type MatBackdrop = RegionId | "ocean" | "blueprint";
  export type MorphPreview = "standee" | "car" | "ferry" | "plane";

  type Props = {
    palette: Palette;
    models: DeskModels;
    backdrop: MatBackdrop;
    fanCount: 1 | 2 | 3 | 4;
    morphMode: MorphPreview;
    highlighted: boolean;
    turntable: boolean;
    ambient: boolean;
    activeSeat: PassportColor;
    onselectseat: (seat: PassportColor) => void;
  };
  let {
    palette,
    models,
    backdrop,
    fanCount,
    morphMode,
    highlighted,
    turntable,
    ambient,
    activeSeat,
    onselectseat,
  }: Props = $props();

  const { renderer, scene, camera } = useThrelte();
  onDestroy(restWhenStill(renderer));
  onDestroy(captureOnRead(renderer, scene, camera));
  onDestroy(registerSceneFeedback({ renderer, scene, camera }));
  // Read `invalidate` after `restWhenStill` wraps the scheduler so prop/effect changes wake a sleeping renderer.
  const { invalidate } = useThrelte();
  interactivity();
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const print = (c: HTMLCanvasElement) => printed(c, anisotropy);

  const { wood, blinds, vanBadges, tokenFaces, eyeFace } = (() => {
    const wood = print(paintWood(palette));
    wood.wrapS = wood.wrapT = RepeatWrapping;
    const blinds = print(paintBlinds());

    const paintBadge = (aff: Affiliation): CanvasTexture => {
      const { canvas, context: paint } = makeCanvas(96, 96, 2);
      const spec = palette.affiliation[aff];
      medallion(paint, spec.icon, 48, 48, 42, { disc: palette.medallion, glyph: spec.color, rim: palette.margin });
      return print(canvas);
    };

    const paintTokenFace = (kind: "incident" | "outbreak" | "pursuit" | "checkpoint" | "objective"): CanvasTexture => {
      const { canvas, context: paint } = makeCanvas(128, 128, 2);
      const cx = 64;
      const cy = 64;
      const bg =
        kind === "incident"
          ? palette.ink
          : kind === "outbreak"
            ? palette.medusa
            : kind === "pursuit"
              ? palette.stamp
              : kind === "checkpoint"
                ? palette.classified
                : palette.stampBlue;
      paint.fillStyle = bg;
      paint.fillRect(0, 0, 128, 128);
      paint.strokeStyle = palette.margin;
      paint.lineWidth = 5;
      paint.beginPath();
      paint.arc(cx, cy, 55, 0, Math.PI * 2);
      paint.stroke();

      paint.fillStyle = kind === "outbreak" || kind === "checkpoint" ? palette.ink : palette.margin;
      if (kind === "incident") {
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
        paint.font = `800 32px ${palette.font.display}`;
        paint.textAlign = "center";
        paint.textBaseline = "middle";
        paint.fillText("BIO", cx, cy + 2);
      } else if (kind === "pursuit") {
        // Bold classified-orange double-chevron pursuit tracker (distinct from the crimson Surveillance Eye)
        paint.fillStyle = palette.classified;
        paint.beginPath();
        paint.arc(cx, cy, 52, 0, Math.PI * 2);
        paint.fill();
        paint.strokeStyle = palette.ink;
        paint.lineWidth = 8;
        paint.lineCap = "round";
        paint.lineJoin = "round";
        for (const ox of [-14, 10]) {
          paint.beginPath();
          paint.moveTo(cx + ox - 14, cy - 22);
          paint.lineTo(cx + ox + 10, cy);
          paint.lineTo(cx + ox - 14, cy + 22);
          paint.stroke();
        }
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
        paint.fillText("OBJ", cx, cy + 2);
      }
      paperGrain(paint, 128, 128, 31, 0.16);
      return print(canvas);
    };

    return {
      wood,
      blinds,
      vanBadges: {
        allied: paintBadge("allied"),
        neutral: paintBadge("neutral"),
        soviet: paintBadge("soviet"),
      },
      tokenFaces: {
        incident: paintTokenFace("incident"),
        outbreak: paintTokenFace("outbreak"),
        pursuit: paintTokenFace("pursuit"),
        checkpoint: paintTokenFace("checkpoint"),
        objective: paintTokenFace("objective"),
      },
      eyeFace: print(paintSurveillanceEyeFace(palette)),
    };
  })();

  // Paint the selectable surface inspection mat (region paper, ocean, or cyanotype blueprint).
  let matTex = $state.raw<CanvasTexture>();
  $effect(() => {
    const { canvas, context: paint } = makeCanvas(768, 384, 1);
    if (backdrop === "ocean") {
      paint.fillStyle = palette.ocean;
      paint.fillRect(0, 0, 768, 384);
      paint.strokeStyle = palette.margin;
      paint.globalAlpha = 0.22;
      paint.lineWidth = 1.2;
      for (let x = 32; x < 768; x += 64) {
        paint.beginPath();
        paint.moveTo(x, 0);
        paint.lineTo(x, 384);
        paint.stroke();
      }
      for (let y = 32; y < 384; y += 64) {
        paint.beginPath();
        paint.moveTo(0, y);
        paint.lineTo(768, y);
        paint.stroke();
      }
      paint.globalAlpha = 1;
    } else if (backdrop === "blueprint") {
      paint.fillStyle = palette.blueprintSurface;
      paint.fillRect(0, 0, 768, 384);
      paint.strokeStyle = palette.blueprintInk;
      paint.globalAlpha = 0.16;
      paint.lineWidth = 1;
      for (let x = 24; x < 768; x += 32) {
        paint.beginPath();
        paint.moveTo(x, 0);
        paint.lineTo(x, 384);
        paint.stroke();
      }
      for (let y = 24; y < 384; y += 32) {
        paint.beginPath();
        paint.moveTo(0, y);
        paint.lineTo(768, y);
        paint.stroke();
      }
      paint.globalAlpha = 0.65;
      paint.setLineDash([10, 6]);
      paint.lineWidth = 2;
      paint.strokeRect(12, 12, 744, 360);
      paint.setLineDash([]);
      paint.globalAlpha = 1;
    } else {
      const region = palette.region[backdrop];
      paint.fillStyle = palette.land;
      paint.fillRect(0, 0, 768, 384);
      paint.fillStyle = regionPattern(paint, region.pattern, region.color, region.tint);
      paint.globalAlpha = 0.36;
      paint.fillRect(0, 0, 768, 384);
      paint.globalAlpha = 1;
      paint.strokeStyle = region.color;
      paint.lineWidth = 5;
      paint.strokeRect(12, 12, 744, 360);
    }

    // Generous city tile silhouette on the left half keeping all 4 fanned standees cleanly inside its border.
    roundedRect(paint, 34, 88, 260, 198, 12);
    paint.fillStyle = palette.margin;
    paint.globalAlpha = 0.42;
    paint.fill();
    paint.globalAlpha = 0.85;
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 2.4;
    paint.stroke();
    paint.fillStyle = palette.ink;
    paint.fillRect(34, 244, 260, 42);
    paint.fillStyle = palette.margin;
    paint.font = `800 22px ${palette.font.display}`;
    spaced(paint, 2.4);
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText("BERLIN · CITY TILE", 164, 266);

    paperGrain(paint, 768, 384, 59, 0.2);
    const next = print(canvas);
    matTex = next;
    invalidate();
    return () => next.dispose();
  });

  // Tinted miniature clones (highlight uses the unified --signal-attention ground reticle ring, never muddy mesh washes).
  const vanAllied = $derived(cloneTintedModel(models.pieces.van, palette.affiliation.allied.color));
  const vanNeutral = $derived(cloneTintedModel(models.pieces.van, palette.affiliation.neutral.color));
  const vanSoviet = $derived(cloneTintedModel(models.pieces.van, palette.affiliation.soviet.color));
  const enemyAgent = $derived(cloneEnemyAgentModel(models.pieces.agent, palette));
  const safePerm = $derived(cloneTintedModel(models.pieces.safehouse, palette.margin));
  const safeTemp = $derived(cloneTintedModel(models.pieces.safehouse, palette.blueprint, { opacity: 0.62 }));
  const satellite = $derived(cloneTintedModel(models.pieces.satellite, palette.blueprint));

  $effect(() => {
    const list = [vanAllied, vanNeutral, vanSoviet, enemyAgent, safePerm, safeTemp, satellite];
    invalidate();
    return () => {
      for (const item of list) item.dispose();
    };
  });

  const medusaCubeGeo = new RoundedBoxGeometry(0.0155, 0.0155, 0.0155, 3, 0.0022);

  const pmrem = new PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  scene.environment = room.texture;
  scene.environmentIntensity = 0.14;

  onDestroy(() => {
    scene.environment = null;
    room.dispose();
    medusaCubeGeo.dispose();
    wood.dispose();
    blinds.dispose();
    vanBadges.allied.dispose();
    vanBadges.neutral.dispose();
    vanBadges.soviet.dispose();
    eyeFace.dispose();
    for (const tex of Object.values(tokenFaces)) tex.dispose();
  });

  let lens = $state<PerspectiveCamera>();
  $effect(() => {
    if (!lens) return;
    lens.position.set(0, 0.25, 0.34);
    lens.lookAt(0, 0.016, 0.01);
    invalidate();
  });

  let spin = $state(0);
  let accum = 0;
  useTask(
    (delta) => {
      accum += delta;
      if (accum < 1 / 30) return;
      spin += accum * 0.42;
      accum = 0;
      invalidate();
    },
    { autoInvalidate: false, running: () => turntable && ambient },
  );

  let lampTarget = $state<Object3D>();
  const aim = (light: SpotLight, target: Object3D | undefined) => {
    if (target) light.target = target;
  };

  const SEATS: readonly PassportColor[] = ["black", "green", "pink", "white"];

  // Fan-out poses seated cleanly inside ONE unified multicolor shared stand centered at (-0.115, -0.004).
  const FAN_LAYOUT: readonly (readonly { x: number; z: number; ry: number; rz: number; scale: number }[])[] = [
    [{ x: -0.115, z: -0.005, ry: 0, rz: 0, scale: 1.55 }],
    [
      { x: -0.124, z: -0.004, ry: -13, rz: 9, scale: 1.46 },
      { x: -0.106, z: -0.004, ry: 13, rz: -9, scale: 1.46 },
    ],
    [
      { x: -0.128, z: -0.001, ry: -18, rz: 13, scale: 1.38 },
      { x: -0.115, z: -0.009, ry: 0, rz: 0, scale: 1.38 },
      { x: -0.102, z: -0.001, ry: 18, rz: -13, scale: 1.38 },
    ],
    [
      { x: -0.1305, z: -0.001, ry: -18, rz: 13, scale: 1.3 },
      { x: -0.1215, z: -0.011, ry: -8, rz: 5, scale: 1.3 },
      { x: -0.1085, z: -0.011, ry: 8, rz: -5, scale: 1.3 },
      { x: -0.0995, z: -0.001, ry: 18, rz: -13, scale: 1.3 },
    ],
  ];

  // Always include `activeSeat` first so reducing `fanCount` or switching travel morphs never leaves the city blank.
  const visibleSeats = $derived([activeSeat, ...SEATS.filter((s) => s !== activeSeat)].slice(0, fanCount));
  const useSharedStand = $derived(morphMode === "standee" && visibleSeats.length > 1);

  // Smooth hover-zoom & grounded co-located group fan-out matching DeskScene.svelte (zero idle redraws once settled).
  type HoverAnim = { zoom: number; dx: number; dy: number; dz: number };
  let hoveredSeat = $state<PassportColor | null>(null);
  let hoveredGroup = $state(false);
  let hoveredToken = $state<string | null>(null);
  let groupLeaveTimer: ReturnType<typeof setTimeout> | null = null;
  let seatHoverAnim = $state<Record<PassportColor, HoverAnim>>({
    black: { zoom: 1, dx: 0, dy: 0, dz: 0 },
    green: { zoom: 1, dx: 0, dy: 0, dz: 0 },
    pink: { zoom: 1, dx: 0, dy: 0, dz: 0 },
    white: { zoom: 1, dx: 0, dy: 0, dz: 0 },
  });
  let groupExpand = $state(0);
  let tokenScaleAnim = $state<Record<string, number>>({});

  function clearGroupTimer() {
    if (groupLeaveTimer) {
      clearTimeout(groupLeaveTimer);
      groupLeaveTimer = null;
    }
  }
  onDestroy(clearGroupTimer);

  function handleSeatHover(seat: PassportColor, over: boolean) {
    if (over) {
      clearGroupTimer();
      hoveredSeat = seat;
      hoveredGroup = useSharedStand;
      invalidate();
      return;
    }
    if (hoveredSeat === seat) hoveredSeat = null;
    if (useSharedStand && hoveredGroup) {
      clearGroupTimer();
      groupLeaveTimer = setTimeout(() => {
        if (hoveredSeat === null) {
          hoveredGroup = false;
          invalidate();
        }
      }, 150);
    }
    invalidate();
  }

  function handleSharedStandHover(over: boolean) {
    if (over) {
      clearGroupTimer();
      hoveredGroup = true;
      invalidate();
      return;
    }
    clearGroupTimer();
    groupLeaveTimer = setTimeout(() => {
      if (hoveredSeat === null) {
        hoveredGroup = false;
        invalidate();
      }
    }, 150);
    invalidate();
  }

  function setTokenHover(key: string, over: boolean) {
    if (over) {
      hoveredToken = key;
    } else if (hoveredToken === key) {
      hoveredToken = null;
    }
    invalidate();
  }

  const HOVERABLE_TOKENS = [
    "van-allied",
    "van-neutral",
    "van-soviet",
    "enemy-agent",
    "medusa-cube",
    "safe-perm",
    "safe-temp",
    "satellite",
    "eye",
    "tok-incident",
    "tok-outbreak",
    "tok-pursuit",
    "tok-checkpoint",
    "tok-objective",
  ] as const;

  useTask(
    (delta) => {
      const step = prefersReducedMotion() ? 1 : Math.min(1, delta * 17);
      let dirty = false;
      const nextSeats: Record<PassportColor, HoverAnim> = { ...seatHoverAnim };
      const count = visibleSeats.length;

      for (const seat of SEATS) {
        const cur = seatHoverAnim[seat];
        const idx = visibleSeats.indexOf(seat);
        const isSelf = hoveredSeat === seat && morphMode === "standee";
        const inGroup = idx >= 0 && useSharedStand && hoveredGroup;

        let tZoom = 1;
        let tDx = 0;
        let tDy = 0;
        let tDz = 0;

        if (inGroup) {
          const slot = FAN_LAYOUT[count - 1]![idx]!;
          const spanStep = count >= 4 ? 0.025 : count === 3 ? 0.027 : 0.024;
          const targetX = -0.115 + (idx - (count - 1) / 2) * spanStep;
          const archZ = -Math.abs(idx - (count - 1) / 2) * 0.003;
          const targetZ = -0.007 + archZ + (isSelf ? 0.003 : 0);
          tDx = targetX - slot.x;
          tDz = targetZ - slot.z;
          tZoom = isSelf ? 1.32 : 1.18;
          tDy = isSelf ? 0.0065 : 0.003;
        } else if (isSelf) {
          tZoom = 1.28;
          tDy = 0.0055;
        }

        const lerp = (c: number, t: number) => (Math.abs(t - c) < 0.0008 ? t : c + (t - c) * step);
        const nz = lerp(cur.zoom, tZoom);
        const ndx = lerp(cur.dx, tDx);
        const ndy = lerp(cur.dy, tDy);
        const ndz = lerp(cur.dz, tDz);
        if (nz !== cur.zoom || ndx !== cur.dx || ndy !== cur.dy || ndz !== cur.dz) {
          nextSeats[seat] = { zoom: nz, dx: ndx, dy: ndy, dz: ndz };
          dirty = true;
        }
      }

      const tExp = useSharedStand && hoveredGroup ? 1 : 0;
      const nextExp = Math.abs(tExp - groupExpand) < 0.004 ? tExp : groupExpand + (tExp - groupExpand) * step;
      if (nextExp !== groupExpand) dirty = true;

      const nextToks: Record<string, number> = {};
      for (const key of HOVERABLE_TOKENS) {
        const cur = tokenScaleAnim[key] ?? 0;
        const target = hoveredToken === key ? 1 : 0;
        const val = Math.abs(target - cur) < 0.004 ? target : cur + (target - cur) * step;
        if (val !== cur) dirty = true;
        if (val > 0.001 || target > 0) nextToks[key] = val;
      }
      if (Object.keys(nextToks).length !== Object.keys(tokenScaleAnim).length) dirty = true;

      if (dirty) {
        seatHoverAnim = nextSeats;
        groupExpand = nextExp;
        tokenScaleAnim = nextToks;
        invalidate();
      }
    },
    { autoInvalidate: false },
  );

  function tokenHover(key: string): number {
    return tokenScaleAnim[key] ?? 0;
  }

  const agentH = $derived(tokenHover("enemy-agent"));
  const cubeH = $derived(tokenHover("medusa-cube"));
  const safePermH = $derived(tokenHover("safe-perm"));
  const safeTempH = $derived(tokenHover("safe-temp"));
  const satH = $derived(tokenHover("satellite"));
  const eyeH = $derived(tokenHover("eye"));

  function poseForSeat(seat: PassportColor, index: number): Channels {
    const slot = FAN_LAYOUT[fanCount - 1]![index]!;
    const isMorphed = morphMode !== "standee" && seat === activeSeat;
    return {
      x: isMorphed ? -0.115 : slot.x,
      y: 0.002 + (isMorphed && morphMode === "plane" ? 0.024 : 0),
      z: isMorphed ? 0.018 : slot.z,
      rx: 0,
      ry: slot.ry,
      rz: slot.rz,
      scale: slot.scale,
      vehRy: (spin * 180) / Math.PI - 22,
      vehPitch: morphMode === "plane" ? 8 : 0,
      vehRoll: morphMode === "ferry" ? 4 : 0,
      car: isMorphed && morphMode === "car" ? 1.55 : 0,
      ferry: isMorphed && morphMode === "ferry" ? 1.55 : 0,
      plane: isMorphed && morphMode === "plane" ? 1.55 : 0,
    };
  }
</script>

<T.PerspectiveCamera bind:ref={lens} makeDefault fov={30} near={0.02} far={6} />
<T.HemisphereLight color={palette.window} groundColor={palette.room} intensity={0.78} />

<T.Object3D bind:ref={lampTarget} position={[0, 0.01, 0]} />
{#if lampTarget}
  <T.SpotLight
    position={[-0.28, 0.56, 0.24]}
    color={palette.lamp}
    intensity={3.6}
    angle={0.78}
    penumbra={0.9}
    castShadow
    shadow.mapSize={[2048, 2048]}
    shadow.bias={-0.0003}
    shadow.normalBias={0.003}
    oncreate={(light) => aim(light, lampTarget)}
  />
{/if}
<T.DirectionalLight position={[0.45, 0.35, -0.25]} color={palette.window} intensity={0.95} />

<!-- Walnut Desk Tabletop -->
<T.Mesh rotation.x={-Math.PI / 2} receiveShadow>
  <T.PlaneGeometry args={[1.6, 1.1]} />
  <T.MeshStandardMaterial map={wood} roughness={0.5} />
</T.Mesh>

<!-- Selectable Surface Inspection Mat -->
{#if matTex}
  <T.Mesh
    position={[0, 0.0014, 0.005]}
    rotation.x={-Math.PI / 2}
    receiveShadow
    userData={tag3D("InspectionMat", "src/lib/pieces/PieceTrayScene.svelte:587", () => ({ backdrop }), { occludes: false })}
  >
    <T.PlaneGeometry args={[0.39, 0.195]} />
    <T.MeshStandardMaterial map={matTex} roughness={0.82} />
  </T.Mesh>
{/if}

<!-- Left Half: Transparent Character Silhouette Standees fanning from ONE unified multicolor stand (or 3D Vehicle Morph) -->
{#if useSharedStand}
  {@const xGain = visibleSeats.length >= 4 ? 0.88 : visibleSeats.length === 3 ? 0.64 : 0.44}
  <SharedStandBase
    position={[-0.115, 0.002, -0.004 - groupExpand * 0.003]}
    seats={visibleSeats}
    {palette}
    scale={[1.48 * (1 + groupExpand * xGain), 1.48, 1.48 * (1 - groupExpand * 0.06)]}
    selected={true}
    onhoverchange={handleSharedStandHover}
  />
{/if}

{#each visibleSeats as seat, index (seat)}
  {#if morphMode === "standee" || seat === activeSeat}
    {@const h = seatHoverAnim[seat]}
    <Pawn
      pose={poseForSeat(seat, index)}
      {seat}
      affiliation={agentRoster[seat].affiliation}
      {palette}
      {models}
      portrait={models.portraits[seat]}
      cutout={models.cutouts[seat]}
      disguise={agentRoster[seat].disguise}
      label={agentRoster[seat].surname}
      selected={seat === activeSeat}
      hovered={hoveredSeat === seat || (highlighted && seat === activeSeat)}
      hideBase={useSharedStand}
      hoverScale={h.zoom}
      hoverOffset={[h.dx, h.dy, h.dz]}
      onpick={() => onselectseat(seat)}
      onhot={() => {}}
      onhoverchange={(over) => handleSeatHover(seat, over)}
    />
  {/if}
{/each}

<!-- Right Half, Back Row: 3 Affiliation Team Vans with embossed side medallions -->
{#each [
  { key: "allied", x: 0.018, z: -0.048, clone: vanAllied, badge: vanBadges.allied },
  { key: "neutral", x: 0.078, z: -0.048, clone: vanNeutral, badge: vanBadges.neutral },
  { key: "soviet", x: 0.138, z: -0.048, clone: vanSoviet, badge: vanBadges.soviet },
] as van (van.key)}
  {@const th = tokenHover(`van-${van.key}`)}
  <T.Group
    position={[van.x, 0.0018 + th * 0.004, van.z]}
    rotation.y={-0.36 + spin * 0.65}
    scale={1.32 * (1 + th * 0.24)}
    userData={tag3D(`TeamVan · ${van.key}`, "src/lib/pieces/PieceTrayScene.svelte:645", () => ({ affiliation: van.key }))}
    onpointerenter={(e) => {
      e.stopPropagation();
      setTokenHover(`van-${van.key}`, true);
    }}
    onpointerleave={() => setTokenHover(`van-${van.key}`, false)}
  >
    <T is={van.clone.object} dispose={false} />
    <!-- Circular affiliation badge mounted on both flat cargo sides -->
    <T.Mesh position={[-0.002, 0.0095, 0.0079]}>
      <T.CircleGeometry args={[0.0038, 24]} />
      <T.MeshStandardMaterial map={van.badge} roughness={0.4} side={DoubleSide} />
    </T.Mesh>
    <T.Mesh position={[-0.002, 0.0095, -0.0079]} rotation.y={Math.PI}>
      <T.CircleGeometry args={[0.0038, 24]} />
      <T.MeshStandardMaterial map={van.badge} roughness={0.4} side={DoubleSide} />
    </T.Mesh>
  </T.Group>
  {#if highlighted}
    <T.Mesh position={[van.x, 0.0022, van.z]} rotation.x={-Math.PI / 2}>
      <T.RingGeometry args={[0.021, 0.0245, 36]} />
      <T.MeshBasicMaterial color={palette.attention} transparent opacity={0.94} depthWrite={false} />
    </T.Mesh>
  {/if}
{/each}

<!-- Right Half, Middle Row: Legible Noir Enemy Spy Agent, Translucent MEDUSA Cube, Permanent & Temporary Safehouses, Recon Satellite -->
<T.Group
  position={[0.002, 0.0018 + agentH * 0.004, 0.012]}
  rotation.y={0.28 + spin * 0.75}
  scale={1.55 * (1 + agentH * 0.26)}
  userData={tag3D("EnemyAgent", "src/lib/pieces/PieceTrayScene.svelte:675")}
  onpointerenter={(e) => {
    e.stopPropagation();
    setTokenHover("enemy-agent", true);
  }}
  onpointerleave={() => setTokenHover("enemy-agent", false)}
>
  <T.Mesh position.y={0.0005} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.0072, 0.0076, 0.001, 24]} />
    <T.MeshStandardMaterial color={palette.stampDeep} roughness={0.42} />
  </T.Mesh>
  <T.Mesh position.y={0.0011} rotation.x={Math.PI / 2}>
    <T.TorusGeometry args={[0.0071, 0.00045, 8, 24]} />
    <T.MeshStandardMaterial color={palette.foil} roughness={0.26} metalness={0.78} />
  </T.Mesh>
  <T is={enemyAgent.object} dispose={false} />
</T.Group>

<T.Mesh
  position={[0.042, 0.0018 + 0.0095 + cubeH * 0.0045, 0.014]}
  rotation.y={0.48 + spin * 0.75}
  scale={1 + cubeH * 0.28}
  userData={tag3D("MedusaCube", "src/lib/pieces/PieceTrayScene.svelte:697")}
  castShadow
  receiveShadow
  onpointerenter={(e) => {
    e.stopPropagation();
    setTokenHover("medusa-cube", true);
  }}
  onpointerleave={() => setTokenHover("medusa-cube", false)}
>
  <T is={medusaCubeGeo} dispose={false} />
  <T.MeshStandardMaterial
    color={palette.medusa}
    emissive={palette.medusa}
    emissiveIntensity={0.22}
    roughness={0.22}
    metalness={0.08}
    transparent
    opacity={0.86}
  />
</T.Mesh>

<T.Group
  position={[0.084, 0.0018 + safePermH * 0.004, 0.012]}
  rotation.y={-0.32 + spin * 0.55}
  scale={1.42 * (1 + safePermH * 0.24)}
  userData={tag3D("Safehouse · Permanent", "src/lib/pieces/PieceTrayScene.svelte:722", () => ({ kind: "permanent" }))}
  onpointerenter={(e) => {
    e.stopPropagation();
    setTokenHover("safe-perm", true);
  }}
  onpointerleave={() => setTokenHover("safe-perm", false)}
>
  <T is={safePerm.object} dispose={false} />
</T.Group>

<T.Group
  position={[0.124, 0.0018 + safeTempH * 0.004, 0.012]}
  rotation.y={-0.32 + spin * 0.55}
  scale={1.42 * (1 + safeTempH * 0.24)}
  userData={tag3D("Safehouse · Temporary", "src/lib/pieces/PieceTrayScene.svelte:736", () => ({ kind: "temporary" }))}
  onpointerenter={(e) => {
    e.stopPropagation();
    setTokenHover("safe-temp", true);
  }}
  onpointerleave={() => setTokenHover("safe-temp", false)}
>
  <T is={safeTemp.object} dispose={false} />
</T.Group>

<T.Group
  position={[0.166, 0.0018 + satH * 0.0045, 0.012]}
  rotation.y={-0.5 + spin * 0.8}
  scale={1.32 * (1 + satH * 0.24)}
  userData={tag3D("ReconSatellite", "src/lib/pieces/PieceTrayScene.svelte:750")}
  onpointerenter={(e) => {
    e.stopPropagation();
    setTokenHover("satellite", true);
  }}
  onpointerleave={() => setTokenHover("satellite", false)}
>
  <T is={satellite.object} dispose={false} />
</T.Group>

{#if highlighted}
  {#each [
    { x: 0.002, r: 0.0145 },
    { x: 0.042, r: 0.0145 },
    { x: 0.084, r: 0.0175 },
    { x: 0.124, r: 0.0175 },
    { x: 0.166, r: 0.017 },
  ] as ring (ring.x)}
    <T.Mesh position={[ring.x, 0.0022, 0.012]} rotation.x={-Math.PI / 2}>
      <T.RingGeometry args={[ring.r, ring.r + 0.0032, 36]} />
      <T.MeshBasicMaterial color={palette.attention} transparent opacity={0.94} depthWrite={false} />
    </T.Mesh>
  {/each}
{/if}

<!-- Front Strip: Sculpted 3D Surveillance Eye Medallion + Physical Tabletop Tokens -->
<SurveillanceEyeToken
  position={[-0.006, 0.0018 + eyeH * 0.004, 0.068]}
  face={eyeFace}
  {palette}
  scale={1.85 * (1 + eyeH * 0.28)}
  rotationY={spin * 0.5}
  highlighted={highlighted || hoveredToken === "eye"}
  onhoverchange={(over) => setTokenHover("eye", over)}
/>

{#each [
  { key: "incident", x: 0.028, tex: tokenFaces.incident, edge: palette.ink },
  { key: "outbreak", x: 0.062, tex: tokenFaces.outbreak, edge: palette.medusa },
  { key: "pursuit", x: 0.096, tex: tokenFaces.pursuit, edge: palette.stamp },
  { key: "checkpoint", x: 0.13, tex: tokenFaces.checkpoint, edge: palette.classified },
  { key: "objective", x: 0.164, tex: tokenFaces.objective, edge: palette.stampBlue },
] as tok (tok.key)}
  {@const th = tokenHover(`tok-${tok.key}`)}
  <T.Group
    position={[tok.x, 0.0018 + th * 0.0038, 0.068]}
    scale={1 + th * 0.28}
    userData={tag3D(`Token · ${tok.key}`, "src/lib/pieces/PieceTrayScene.svelte:800", () => ({ kind: tok.key }))}
    onpointerenter={(e) => {
      e.stopPropagation();
      setTokenHover(`tok-${tok.key}`, true);
    }}
    onpointerleave={() => setTokenHover(`tok-${tok.key}`, false)}
  >
    <T.Mesh position.y={0.0026} castShadow receiveShadow>
      <T.CylinderGeometry args={[0.0122, 0.0122, 0.0052, 28]} />
      <T.MeshStandardMaterial color={tok.edge} roughness={0.62} />
    </T.Mesh>
    <T.Mesh position.y={0.0053} rotation.x={-Math.PI / 2}>
      <T.CircleGeometry args={[0.0118, 28]} />
      <T.MeshStandardMaterial map={tok.tex} roughness={0.48} />
    </T.Mesh>
    {#if highlighted || hoveredToken === `tok-${tok.key}`}
      <T.Mesh position.y={0.0005} rotation.x={-Math.PI / 2}>
        <T.RingGeometry args={[0.0138, 0.0168, 36]} />
        <T.MeshBasicMaterial color={palette.attention} transparent opacity={0.94} depthWrite={false} />
      </T.Mesh>
    {/if}
  </T.Group>
{/each}
