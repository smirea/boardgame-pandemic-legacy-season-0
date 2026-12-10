<script lang="ts">
  import { restWhenStill } from "@stefan.inc/boardgame-engine/threlte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { interactivity } from "@threlte/extras";
  import { onDestroy, onMount } from "svelte";
  import { Color, PMREMGenerator, RepeatWrapping, Vector3 } from "three";
  import type { CanvasTexture, Object3D, PerspectiveCamera, SpotLight } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
  import { pack } from "@repo/game";
  import type { PassportColor, RegionId } from "@repo/game";
  import { agentRoster, builderImageStore } from "#lib/agents/identity.svelte.ts";
  import { CITY_POS, type SheetPoint } from "#lib/board/mapData.ts";
  import { paintMap } from "#lib/board/mapTexture.ts";
  import { paintCardBack, paintCityCard } from "#lib/cards/cityCard.ts";
  import { paintBlinds, paintPassportBearer, paintPassportCover, paintPassportIdentity, paintPassportRelief, paintWood } from "./art.ts";
  import {
    agentChannel,
    medusaChannel,
    satChannel,
    TRACKED_AGENT_CITIES,
    TRACKED_MEDUSA_CITIES,
    TRACKED_SAT_REGIONS,
  } from "./dread.ts";
  import { ASHTRAY, CAMERA, CAMPAIGN_MONTHS, CUP, DESK, SEATS, sharedStandSpot, THREAT_RATES } from "./layout.ts";
  import type { DeskModels } from "./models.ts";
  import type { Palette } from "./palette.ts";
  import Ashtray from "./parts/Ashtray.svelte";
  import BoardPieces, { type BoardCityPieces, type BoardSatellite } from "./parts/BoardPieces.svelte";
  import Card from "./parts/Card.svelte";
  import CoffeeCup from "./parts/CoffeeCup.svelte";
  import ExplosionBurst, { type ExplosionSpec } from "./parts/ExplosionBurst.svelte";
  import FoldedMap from "./parts/FoldedMap.svelte";
  import HoverRing from "./parts/HoverRing.svelte";
  import MonthTrack from "./parts/MonthTrack.svelte";
  import Passport from "./parts/Passport.svelte";
  import Pawn from "./parts/Pawn.svelte";
  import SharedStandBase from "./parts/SharedStandBase.svelte";
  import TensionRing from "./parts/TensionRing.svelte";
  import ThreatTrack from "./parts/ThreatTrack.svelte";
  import { TRIAL_CARDS } from "./table.svelte.ts";
  import type { Table } from "./table.svelte.ts";
  import { pressed, printed } from "./three.ts";
  import { paintMonthCross, paintMonthTile, paintThreatDisc, paintThreatPlaque } from "./tracks.ts";

  type Props = {
    table: Table;
    palette: Palette;
    models: DeskModels;
    mapBase: HTMLImageElement;
    /** Whether the smoke, the steam and the ember move. Off, an untouched desk draws nothing at all. */
    ambient: boolean;
    onhot: (hot: boolean) => void;
    onhovercallout?: (callout: { seat: PassportColor; x: number; y: number } | null) => void;
    boardPieces?: readonly BoardCityPieces[];
    satellites?: readonly BoardSatellite[];
    explosions?: readonly ExplosionSpec[];
    visibleSeats?: readonly PassportColor[];
    clockSec?: number;
    cameraShake?: readonly [number, number, number];
    onready?: (handle: { renderNow: () => void }) => void;
  };
  let {
    table,
    palette,
    models,
    mapBase,
    ambient,
    onhot,
    onhovercallout,
    boardPieces = [],
    satellites = [],
    explosions = [],
    visibleSeats,
    clockSec,
    cameraShake = [0, 0, 0],
    onready,
  }: Props = $props();

  const MAP_RESOLUTION = 2.5;

  const { renderer, scene, size, dpr } = useThrelte();
  onDestroy(restWhenStill(renderer));
  // Destructure `invalidate` after `restWhenStill` wraps the scheduler so `moved()` wakes a sleeping renderer.
  const { invalidate } = useThrelte();
  interactivity();

  // svelte-ignore state_referenced_locally
  const stage = table.stage;
  const poses = stage.poses;

  // Nothing but the pieces casts a moving shadow, so the shadow maps are redrawn only on frames where a piece moved.
  renderer.shadowMap.autoUpdate = false;
  const moved = () => {
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  };
  stage.onwake = moved;
  onDestroy(() => {
    stage.onwake = null;
    renderer.shadowMap.autoUpdate = true;
  });
  useTask(
    (delta) => {
      if (clockSec === undefined && stage.tick(delta * 1000)) moved();
    },
    { autoInvalidate: false },
  );
  $effect(() => {
    void $size;
    void $dpr;
    moved();
  });

  // Painted once, when the desk is laid: static board, cards, and tracks.
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const print = (canvas: HTMLCanvasElement) => printed(canvas, anisotropy);

  const { sheet, wood, blinds, cardBack, cardFaces, monthFaces, monthCross, threatPlaque, threatDiscs } = (() => {
    const wood = print(paintWood(palette));
    wood.wrapS = wood.wrapT = RepeatWrapping;
    return {
      sheet: print(paintMap(palette, mapBase, MAP_RESOLUTION)),
      wood,
      blinds: print(paintBlinds()),
      cardBack: print(paintCardBack(palette)),
      cardFaces: TRIAL_CARDS.map((city) => print(paintCityCard(palette, mapBase, city))),
      monthFaces: CAMPAIGN_MONTHS.map((month) => print(paintMonthTile(palette, month.short, month.stars))),
      monthCross: print(paintMonthCross(palette)),
      threatPlaque: print(paintThreatPlaque(palette)),
      threatDiscs: THREAT_RATES.map((rate, index) => print(paintThreatDisc(palette, rate, index, THREAT_RATES.length))),
    };
  })();

  // Live passport textures synchronized with `agentRoster` so changing a disguise or alias updates open passports & standees together.
  type PassportTextures = {
    seat: PassportColor;
    leather: string;
    cover: CanvasTexture;
    relief: CanvasTexture;
    bearer: CanvasTexture;
    identity: CanvasTexture;
  };
  let passports = $state.raw<PassportTextures[]>([]);
  const activeSeats = $derived(visibleSeats ?? SEATS);
  const visiblePassports = $derived(passports.filter((p) => activeSeats.includes(p.seat)));

  // Default starting 3D Surveillance Eye tokens when no explicit boardPieces list overrides the board.
  const DEFAULT_SURVEILLANCE_PIECES: readonly BoardCityPieces[] = pack.cities
    .filter((city) => city.startingSurveillance > 0)
    .map((city) => ({ city: city.id, surveillance: city.startingSurveillance }));

  const effectiveBoardPieces = $derived(boardPieces.length > 0 ? boardPieces : DEFAULT_SURVEILLANCE_PIECES);

  // Co-located standing operatives share ONE unified multicolor stand base.
  const sharedCityStands = $derived.by(() => {
    const byCity = new Map<string, PassportColor[]>();
    for (const seat of activeSeats) {
      const pose = poses[`pawn-${seat}`];
      const morph = Math.max(pose?.car ?? 0, pose?.ferry ?? 0, pose?.plane ?? 0);
      if (morph > 0.25) continue;
      const city = table.at[seat];
      const list = byCity.get(city) ?? [];
      list.push(seat);
      byCity.set(city, list);
    }
    const groups: { city: (typeof pack.cities)[number]["id"]; seats: PassportColor[]; pos: [number, number, number] }[] = [];
    for (const [city, seats] of byCity) {
      if (seats.length < 2) continue;
      const cid = city as (typeof pack.cities)[number]["id"];
      const spot = sharedStandSpot(cid, seats.length);
      groups.push({ city: cid, seats, pos: [spot.x, spot.y, spot.z] });
    }
    return groups;
  });

  const sharedStandCounts = $derived(
    Object.fromEntries(sharedCityStands.map((g) => [g.city, g.seats.length])) as Readonly<Record<string, number>>,
  );

  const seatsOnSharedStand = $derived(new Set(sharedCityStands.flatMap((g) => g.seats)));
  $effect(() => {
    void activeSeats;
    moved();
  });

  $effect(() => {
    void builderImageStore.version;
    const built: PassportTextures[] = SEATS.map((seat) => {
      const id = agentRoster[seat];
      void id.appearance.baseId;
      void id.appearance.wardrobe;
      void id.appearance.hat;
      void id.appearance.eyewear;
      void id.appearance.facialHair;
      void id.appearance.accessory;
      return {
        seat,
        leather: palette.affiliation[id.affiliation].cover,
        cover: print(paintPassportCover(palette, seat, id)),
        relief: pressed(paintPassportRelief(palette, id), anisotropy),
        bearer: print(paintPassportBearer(palette, seat, models.portraits[seat], id.disguise, id)),
        identity: print(paintPassportIdentity(palette, seat, id)),
      };
    });
    passports = built;
    invalidate();
    return () => {
      for (const passport of built) {
        passport.cover.dispose();
        passport.relief.dispose();
        passport.bearer.dispose();
        passport.identity.dispose();
      }
    };
  });

  const pmrem = new PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  scene.environment = room.texture;
  scene.environmentIntensity = 0.07;

  onDestroy(() => {
    scene.environment = null;
    room.dispose();
    for (const texture of [sheet, wood, blinds, cardBack, ...cardFaces, ...monthFaces, monthCross, threatPlaque, ...threatDiscs]) {
      texture.dispose();
    }
  });

  let lens = $state<PerspectiveCamera>();
  let hoveredSeat = $state<PassportColor | null>(null);
  const projectVec = new Vector3();

  $effect(() => {
    const pose = poses.camera!;
    if (!lens) return;
    const [sx, sy, sz] = cameraShake;
    lens.position.set(pose.x! + sx, pose.y! + sy, pose.z! + sz);
    lens.lookAt(pose.tx! + sx * 0.45, pose.ty! + sy * 0.45, pose.tz! + sz * 0.45);
    lens.updateMatrixWorld();
    invalidate();
  });

  $effect(() => {
    if (!onhovercallout) return;
    if (!hoveredSeat || !lens) {
      onhovercallout(null);
      return;
    }
    const p = poses[`pawn-${hoveredSeat}`];
    if (!p) {
      onhovercallout(null);
      return;
    }
    const morph = Math.max(p.car ?? 0, p.ferry ?? 0, p.plane ?? 0);
    if (morph >= 0.25) {
      onhovercallout(null);
      return;
    }
    // Project standee crown in world space into canvas pixel coordinates for crisp world-map readability.
    projectVec.set(p.x ?? 0, (p.y ?? 0) + 0.042 * (p.scale ?? 1), (p.z ?? 0) - 0.004);
    projectVec.project(lens);
    const x = ((projectVec.x + 1) / 2) * $size.width;
    const y = ((1 - projectVec.y) / 2) * $size.height;
    onhovercallout({ seat: hoveredSeat, x, y });
  });

  $effect(() => {
    if (!lens || !onready) return;
    const activeLens = lens;
    onready({
      renderNow: () => {
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, activeLens);
      },
    });
  });

  $effect(() => {
    if (clockSec === undefined) return;
    moved();
  });

  const aim = (light: SpotLight, target: Object3D | undefined) => {
    if (target) light.target = target;
  };
  let lampTarget = $state<Object3D>();
  let windowTarget = $state<Object3D>();

  // Dread channels come directly from Stage poses so every light & ring shift interpolates smoothly.
  const dreadPose = $derived(poses.dread!);
  const lampIntensity = $derived(dreadPose.lampIntensity!);
  const lampAngle = $derived(dreadPose.lampAngle!);
  const windowIntensity = $derived(dreadPose.windowIntensity!);
  const hemiIntensity = $derived(dreadPose.hemiIntensity!);
  const hemiSky = $derived.by(() => {
    const base = new Color(palette.window);
    const cast = Math.min(1, Math.max(0, dreadPose.medusaCast ?? 0));
    if (cast > 0.001) base.lerp(new Color(palette.medusa), cast * 0.55);
    return `#${base.getHexString()}`;
  });

  function regionCenter(region: RegionId): SheetPoint {
    const regionCities = pack.cities.filter((c) => c.region === region);
    let sx = 0;
    let sy = 0;
    for (const c of regionCities) {
      sx += CITY_POS[c.id].x;
      sy += CITY_POS[c.id].y;
    }
    return { x: sx / regionCities.length, y: sy / regionCities.length };
  }

  const SAT_CENTERS: Record<RegionId, SheetPoint> = {
    "north-america": regionCenter("north-america"),
    "south-america": regionCenter("south-america"),
    europe: regionCenter("europe"),
    africa: regionCenter("africa"),
    asia: regionCenter("asia"),
    "pacific-rim": regionCenter("pacific-rim"),
  };

  onMount(() => {
    let frames = renderer.info.render.frame;
    let at = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const drawn = renderer.info.render.frame - frames;
      table.stats = {
        fps: Math.round((drawn * 1000) / (now - at)),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      };
      frames = renderer.info.render.frame;
      at = now;
    }, 500);
    return () => clearInterval(timer);
  });
</script>

<T.PerspectiveCamera bind:ref={lens} makeDefault fov={CAMERA.fov} near={0.05} far={12} />

<T.HemisphereLight color={hemiSky} groundColor={palette.room} intensity={hemiIntensity} />

<T.Object3D bind:ref={lampTarget} position={[0.04, 0, 0.02]} />
{#if lampTarget}
  <T.SpotLight
    position={[-0.62, 1.2, 0.34]}
    color={palette.lamp}
    intensity={lampIntensity}
    angle={lampAngle}
    penumbra={1}
    castShadow
    shadow.mapSize={[2048, 2048]}
    shadow.bias={-0.0004}
    shadow.normalBias={0.004}
    shadow.camera.near={0.4}
    shadow.camera.far={3}
    oncreate={(light) => aim(light, lampTarget)}
  />
{/if}

<T.Object3D bind:ref={windowTarget} position={[0.1, 0, -0.1]} />
{#if windowTarget}
  <!-- three only shines a spot light through a texture when the light also casts shadows. -->
  <T.SpotLight
    position={[2.1, 1.3, -1.1]}
    color={palette.window}
    intensity={windowIntensity}
    angle={0.36}
    penumbra={0.25}
    map={blinds}
    castShadow
    shadow.mapSize={[1024, 1024]}
    shadow.bias={-0.0006}
    shadow.camera.near={0.6}
    shadow.camera.far={5}
    oncreate={(light) => aim(light, windowTarget)}
  />
{/if}

<T.Mesh rotation.x={-Math.PI / 2} receiveShadow>
  <T.PlaneGeometry args={[DESK.width, DESK.depth]} />
  <T.MeshStandardMaterial map={wood} roughness={0.5} />
</T.Mesh>

<FoldedMap {sheet} onhover={(city) => table.hover(city)} oncity={(city) => table.clickCity(city)} />
<HoverRing pose={poses.ring!} color={palette.attention} />

{#each TRACKED_AGENT_CITIES as city, index (city)}
  <TensionRing center={CITY_POS[city]} color={palette.stamp} kind="city" drawn={dreadPose[agentChannel(city)] ?? 0} {ambient} phase={index * 1.1} {clockSec} />
{/each}

{#each TRACKED_MEDUSA_CITIES as city, index (city)}
  <TensionRing center={CITY_POS[city]} color={palette.medusa} kind="city" drawn={dreadPose[medusaChannel(city)] ?? 0} {ambient} phase={index * 1.4 + 0.5} {clockSec} />
{/each}

{#each TRACKED_SAT_REGIONS as region, index (region)}
  <TensionRing center={SAT_CENTERS[region]} color={palette.blueprint} kind="satellite" drawn={dreadPose[satChannel(region)] ?? 0} {ambient} phase={0.3 + index} {clockSec} />
{/each}

{#if effectiveBoardPieces.length > 0 || satellites.length > 0}
  <BoardPieces pieces={effectiveBoardPieces} {satellites} {sharedStandCounts} {models} {palette} />
{/if}

{#each explosions as spec (spec.id)}
  <ExplosionBurst {spec} {palette} />
{/each}

<MonthTrack faces={monthFaces} cross={monthCross} {poses} edge={palette.manilaDeep} ontoggle={(index) => table.toggleMonth(index)} {onhot} />
<ThreatTrack plaque={threatPlaque} discs={threatDiscs} marker={poses["threat-marker"]!} {palette} onselect={(index) => table.selectThreat(index)} {onhot} />

<CoffeeCup position={[CUP.x, CUP.y, CUP.z]} turn={CUP.turn} model={models.cup} {palette} {ambient} {clockSec} />
<Ashtray position={[ASHTRAY.x, ASHTRAY.y, ASHTRAY.z]} turn={ASHTRAY.turn} model={models.ashtray} {palette} {ambient} {clockSec} />

{#each sharedCityStands as group (group.city)}
  <SharedStandBase
    position={group.pos}
    seats={group.seats}
    {palette}
    selected={group.seats.includes(table.inHand)}
  />
{/each}

{#each activeSeats as seat (seat)}
  <Pawn
    pose={poses[`pawn-${seat}`]!}
    {seat}
    affiliation={agentRoster[seat].affiliation}
    {palette}
    {models}
    portrait={models.portraits[seat]}
    cutout={models.cutouts[seat]}
    disguise={agentRoster[seat].disguise}
    label={agentRoster[seat].surname}
    selected={table.inHand === seat}
    hideBase={seatsOnSharedStand.has(seat)}
    show3dCallout={false}
    onpick={() => table.pickPawn(seat)}
    onhoverchange={(h) => (hoveredSeat = h ? seat : hoveredSeat === seat ? null : hoveredSeat)}
    {onhot}
  />
{/each}

{#each visiblePassports as passport (passport.seat)}
  <Passport
    pose={poses[`passport-${passport.seat}`]!}
    leather={passport.leather}
    paper={palette.securityPaper}
    cover={passport.cover}
    relief={passport.relief}
    bearer={passport.bearer}
    identity={passport.identity}
    onopen={() => table.togglePassport(passport.seat)}
    {onhot}
  />
{/each}

{#each cardFaces as face, index (index)}
  <Card pose={poses[`card-${index}`]!} {face} back={cardBack} edge={palette.margin} glow={palette.lamp} onpick={() => table.clickCard(index)} {onhot} />
{/each}
