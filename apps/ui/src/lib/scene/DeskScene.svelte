<script lang="ts">
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { restWhenStill } from "@stefan.inc/boardgame-engine/threlte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { interactivity } from "@threlte/extras";
  import { onDestroy, onMount, untrack } from "svelte";
  import { Color, PMREMGenerator, RepeatWrapping, Vector3 } from "three";
  import type { CanvasTexture, Object3D, PerspectiveCamera, SpotLight } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
  import { pack } from "@repo/game";
  import type { Affiliation, CityId, PassportColor, RegionId } from "@repo/game";
  import { agentRoster, builderImageStore } from "#lib/agents/identity.svelte.ts";
  import { CITY_POS, CITY_TILES, type SheetPoint } from "#lib/board/mapData.ts";
  import {
    CITY_NAME_SIZE,
    mapStickerKey,
    paintMap,
    type MapStickerState,
  } from "#lib/board/mapTexture.ts";
  import { paintCardBack, paintCityCard } from "#lib/cards/cityCard.ts";
  import { paintBlinds, paintPassportBearer, paintPassportCover, paintPassportIdentity, paintPassportRelief, paintWood } from "./art.ts";
  import { projectSheetRect, registerSceneFeedback, type Feedback3DTag, type ProjectedTarget } from "./feedback3d.ts";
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
  import BoardPieces, {
    type BoardCityPieces,
    type BoardRiskSpotlight,
    type BoardSatellite,
  } from "./parts/BoardPieces.svelte";
  import Card from "./parts/Card.svelte";
  import CoffeeCup from "./parts/CoffeeCup.svelte";
  import ExplosionBurst, { type ExplosionSpec } from "./parts/ExplosionBurst.svelte";
  import FoldedMap from "./parts/FoldedMap.svelte";
  import GameBox3D from "./parts/GameBox3D.svelte";
  import HoverRing from "./parts/HoverRing.svelte";
  import MonthTrack from "./parts/MonthTrack.svelte";
  import Passport from "./parts/Passport.svelte";
  import Pawn from "./parts/Pawn.svelte";
  import SharedStandBase from "./parts/SharedStandBase.svelte";
  import TensionRing from "./parts/TensionRing.svelte";
  import ThreatTrack from "./parts/ThreatTrack.svelte";
  import { passportActorName, seatPassportAffiliations, TRIAL_CARDS } from "./table.svelte.ts";
  import type { Table } from "./table.svelte.ts";
  import { captureOnRead, pressed, printed } from "./three.ts";
  import { paintMonthCross, paintMonthTile, paintThreatDisc } from "./tracks.ts";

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
    checkpoints?: readonly [CityId, CityId][];
    mapStickers?: MapStickerState;
    legalCities?: ReadonlySet<CityId>;
    riskSpotlights?: readonly BoardRiskSpotlight[];
    explosions?: readonly ExplosionSpec[];
    visibleSeats?: readonly PassportColor[];
    showGameBox?: boolean;
    boxAlert?: boolean;
    openedBoxesCount?: number;
    oncityclick?: (city: CityId) => void;
    oncityhover?: (city: CityId | null, screenPos: { x: number; y: number } | null) => void;
    onpawnclick?: (seat: PassportColor) => void;
    onpassportclick?: (seat: PassportColor, affiliation: Affiliation, stackIndex: number) => void;
    ondeckclick?: () => void;
    ongameboxclick?: () => void;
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
    checkpoints = [],
    mapStickers,
    legalCities,
    riskSpotlights = [],
    explosions = [],
    visibleSeats,
    showGameBox = false,
    boxAlert = false,
    openedBoxesCount = 0,
    oncityclick,
    oncityhover,
    onpawnclick,
    onpassportclick,
    ondeckclick,
    ongameboxclick,
    clockSec,
    cameraShake = [0, 0, 0],
    onready,
  }: Props = $props();

  const MAP_RESOLUTION = 2.5;

  const { renderer, scene, camera, size, dpr } = useThrelte();
  onDestroy(restWhenStill(renderer));
  onDestroy(captureOnRead(renderer, scene, camera));
  onDestroy(
    registerSceneFeedback({
      renderer,
      scene,
      camera,
      extra: (activeCamera, width, height, targets) => {
        const piecesByCity = new Map(effectiveBoardPieces.map((entry) => [entry.city, entry]));
        const seatsByCity = new Map<string, PassportColor[]>();
        for (const seat of activeSeats) {
          const cityId = table.at[seat];
          const list = seatsByCity.get(cityId) ?? [];
          list.push(seat);
          seatsByCity.set(cityId, list);
        }
        const cityTargets: ProjectedTarget[] = [];
        for (const city of pack.cities) {
          const tile = CITY_TILES[city.id];
          const rect = projectSheetRect(
            tile.box.x - 4,
            tile.box.y,
            tile.box.x + tile.box.width + 4,
            Math.max(tile.box.y + tile.box.height, tile.plateTop + CITY_NAME_SIZE + 3),
            activeCamera,
            width,
            height,
          );
          if (!rect) continue;
          const entry = piecesByCity.get(city.id);
          const operatives = seatsByCity.get(city.id) ?? [];
          cityTargets.push({
            name: `City · ${city.name}`,
            source: "src/lib/board/mapTexture.ts:151",
            ...rect,
            data: {
              id: city.id,
              name: city.name,
              region: city.region,
              affiliation: city.affiliation,
              surveillance: entry?.surveillance ?? 0,
              agents: entry?.agents ?? 0,
              cubes: entry?.cubes ?? 0,
              safehouse: entry?.safehouse ?? null,
              vans: entry?.vans ?? [],
              operatives,
            },
          });
        }
        const mapNode = targets.find((node) => node.name === "FoldedMap");
        if (mapNode) {
          mapNode.children = [...(mapNode.children ?? []), ...cityTargets];
        } else {
          targets.push(...cityTargets);
        }
      },
    }),
  );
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
  let wasMoving = false;
  useTask(
    (delta) => {
      if (clockSec !== undefined) return;
      const moving = stage.tick(delta * 1000);
      if (moving || wasMoving) {
        // Fire one final shadow-map refresh on the settling tick so Z Undo / closing sequences never leave stale shadows.
        moved();
      }
      wasMoving = moving;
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

  const { wood, blinds, cardBack, cardFaces, monthFaces, monthCross, threatDiscs } = (() => {
    const wood = print(paintWood(palette));
    wood.wrapS = wood.wrapT = RepeatWrapping;
    return {
      wood,
      blinds: print(paintBlinds()),
      cardBack: print(paintCardBack(palette)),
      cardFaces: TRIAL_CARDS.map((city) => print(paintCityCard(palette, mapBase, city))),
      monthFaces: CAMPAIGN_MONTHS.map((month) => print(paintMonthTile(palette, month.short, month.stars))),
      monthCross: print(paintMonthCross(palette)),
      threatDiscs: THREAT_RATES.map((rate, index) => print(paintThreatDisc(palette, rate, index, THREAT_RATES.length))),
    };
  })();

  // Dynamic map sheet texture: repainted only when campaign stickers actually change.
  const stickerKey = $derived(mapStickerKey(mapStickers));
  let sheet = $state.raw<CanvasTexture>(
    untrack(() => print(paintMap(palette, mapBase, MAP_RESOLUTION))),
  );
  let paintedStickerKey = "";
  $effect(() => {
    const key = stickerKey;
    if (key === paintedStickerKey) return;
    paintedStickerKey = key;
    const prev = sheet;
    sheet = print(paintMap(palette, mapBase, MAP_RESOLUTION, mapStickers));
    prev.dispose();
    invalidate();
  });

  // Dynamic TensionRing cities & satellite regions from live boardPieces (union with dreadPose demo rings).
  const dynamicAgentRings = $derived.by(() => {
    const out = new Map<CityId, number>();
    for (const c of TRACKED_AGENT_CITIES) {
      const v = dreadPose[agentChannel(c)] ?? 0;
      if (v > 0.001) out.set(c, v);
    }
    for (const p of effectiveBoardPieces) {
      if ((p.agents ?? 0) >= 3) out.set(p.city, Math.max(out.get(p.city) ?? 0, 1));
    }
    return [...out.entries()];
  });

  const dynamicMedusaRings = $derived.by(() => {
    const out = new Map<CityId, number>();
    for (const c of TRACKED_MEDUSA_CITIES) {
      const v = dreadPose[medusaChannel(c)] ?? 0;
      if (v > 0.001) out.set(c, v);
    }
    for (const p of effectiveBoardPieces) {
      if ((p.cubes ?? 0) >= 3) out.set(p.city, Math.max(out.get(p.city) ?? 0, 1));
    }
    return [...out.entries()];
  });

  const dynamicSatRings = $derived.by(() => {
    const out = new Map<RegionId, number>();
    for (const r of TRACKED_SAT_REGIONS) {
      const v = dreadPose[satChannel(r)] ?? 0;
      if (v > 0.001) out.set(r, v);
    }
    for (const s of satellites) {
      out.set(s.region, Math.max(out.get(s.region) ?? 0, 1));
    }
    return [...out.entries()];
  });

  // Live stacked passport textures synchronized with `agentRoster` and `table.passportStackCount`
  // so every seat's unlocked affiliation booklets (1, 2, or 3) sit slightly fanned on their side of the map.
  type PassportTextures = {
    key: string;
    seat: PassportColor;
    affiliation: Affiliation;
    owner: string;
    stackIndex: number;
    stackTotal: number;
    actor: string;
    leather: string;
    cover: CanvasTexture;
    relief: CanvasTexture;
    bearer: CanvasTexture;
    identity: CanvasTexture;
  };
  let passports = $state.raw<PassportTextures[]>([]);
  const activeSeats = $derived(visibleSeats ?? SEATS);
  const visiblePassports = $derived(passports.filter((p) => activeSeats.includes(p.seat) && (!ondeckclick || table.open === p.seat)));

  // Default starting 3D Surveillance Eye tokens when a boardPieces snapshot does not specify explicit surveillance counts.
  const DEFAULT_SURVEILLANCE_PIECES: readonly BoardCityPieces[] = pack.cities
    .filter((city) => city.startingSurveillance > 0)
    .map((city) => ({ city: city.id, surveillance: city.startingSurveillance }));

  const effectiveBoardPieces = $derived.by(() => {
    if (boardPieces.length === 0) return DEFAULT_SURVEILLANCE_PIECES;
    if (boardPieces.some((p) => p.surveillance !== undefined)) return boardPieces;
    const byCity = new Map<string, BoardCityPieces>(boardPieces.map((p) => [p.city, { ...p }]));
    for (const def of DEFAULT_SURVEILLANCE_PIECES) {
      const existing = byCity.get(def.city);
      if (existing) existing.surveillance = def.surveillance;
      else byCity.set(def.city, { ...def });
    }
    return [...byCity.values()];
  });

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

  const seatsOnSharedStand = $derived(new Set(sharedCityStands.flatMap((g) => g.seats)));
  function cardFeedbackTag(index: number): Feedback3DTag | undefined {
    const liveMode = Boolean(ondeckclick);
    const cityId = TRIAL_CARDS[index]!;
    const cityName = pack.cityById[cityId].name;
    if (!liveMode && table.held === index) {
      return {
        name: `HeldCard · ${cityName}`,
        source: "src/lib/scene/parts/Card.svelte:29",
        data: () => ({ city: cityId, cityName, location: "held" }),
      };
    }
    if (table.deck.at(-1) === index) {
      return {
        name: "PlayerDeck",
        source: "src/lib/scene/parts/Card.svelte:29",
        data: () => (liveMode ? { location: "deck" } : { count: table.deck.length, topCity: cityId, location: "deck" }),
      };
    }
    if (!liveMode && table.pile.at(-1) === index) {
      return {
        name: "DiscardPile",
        source: "src/lib/scene/parts/Card.svelte:29",
        data: () => ({ count: table.pile.length, topCity: cityId, location: "discard" }),
      };
    }
    return undefined;
  }
  $effect(() => {
    void activeSeats;
    moved();
  });

  $effect(() => {
    void builderImageStore.version;
    const stackTotal = table.passportStackCount;
    const built: PassportTextures[] = [];
    for (const seat of SEATS) {
      const id = agentRoster[seat];
      void id.appearance.baseId;
      void id.appearance.hair;
      void id.appearance.wardrobe;
      void id.appearance.hat;
      void id.appearance.eyewear;
      void id.appearance.facialHair;
      void id.appearance.accessory;
      const affiliations = seatPassportAffiliations(id.affiliation, stackTotal);
      affiliations.forEach((aff, stackIndex) => {
        const alias = id.aliases[aff];
        void alias.appearance.baseId;
        void alias.appearance.hair;
        void alias.appearance.wardrobe;
        void alias.appearance.hat;
        void alias.appearance.eyewear;
        void alias.appearance.facialHair;
        void alias.appearance.accessory;
        const aliasIdentity =
          aff === id.affiliation
            ? id
            : {
                ...id,
                affiliation: aff,
                surname: alias.surname,
                given: alias.given,
                visas: alias.visas,
                summary: alias.summary,
                trade: pack.occupationById[alias.occupationId]?.name ?? id.trade,
                serial: alias.serial,
              };
        const aliasAppearance = aff === id.affiliation ? id.appearance : alias.appearance;
        built.push({
          key: `${seat}-${aff}-${stackIndex}`,
          seat,
          affiliation: aff,
          owner: aliasIdentity.surname,
          stackIndex,
          stackTotal,
          actor: passportActorName(seat, stackIndex, stackTotal),
          leather: palette.affiliation[aff].cover,
          cover: print(paintPassportCover(palette, seat, aliasIdentity)),
          relief: pressed(paintPassportRelief(palette, aliasIdentity), anisotropy),
          bearer: print(paintPassportBearer(palette, seat, models.portraits[seat], alias.disguise, aliasIdentity, aliasAppearance)),
          identity: print(paintPassportIdentity(palette, seat, aliasIdentity)),
        });
      });
    }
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
    sheet.dispose();
    for (const texture of [wood, blinds, cardBack, ...cardFaces, ...monthFaces, monthCross, ...threatDiscs]) {
      texture.dispose();
    }
  });

  let lens = $state<PerspectiveCamera>();
  $effect(()=>{
    const camera=lens;
    if(!camera) return;
    table.project=({x,y,z})=>{
      const v=new Vector3(x,y,z).project(camera);
      return {x:(1+v.x)*$size.width/2,y:(1-v.y)*$size.height/2};
    };
    return ()=>{table.project=undefined;};
  });
  let hoveredSeat = $state<PassportColor | null>(null);
  let hoveredGroupCity = $state<string | null>(null);
  let groupLeaveTimer: ReturnType<typeof setTimeout> | null = null;
  const projectVec = new Vector3();

  // Smooth hover-zoom state for solo standees and fanned co-located player groups (zero idle GPU frames once settled).
  type HoverAnim = { zoom: number; dx: number; dy: number; dz: number };
  let seatHoverAnim = $state<Record<PassportColor, HoverAnim>>({
    black: { zoom: 1, dx: 0, dy: 0, dz: 0 },
    green: { zoom: 1, dx: 0, dy: 0, dz: 0 },
    pink: { zoom: 1, dx: 0, dy: 0, dz: 0 },
    white: { zoom: 1, dx: 0, dy: 0, dz: 0 },
  });
  let groupExpand = $state<Record<string, number>>({});

  function clearGroupTimer() {
    if (groupLeaveTimer) {
      clearTimeout(groupLeaveTimer);
      groupLeaveTimer = null;
    }
  }

  function handleSeatHover(seat: PassportColor, over: boolean) {
    const city = table.at[seat];
    const inShared = seatsOnSharedStand.has(seat);
    if (over) {
      clearGroupTimer();
      hoveredSeat = seat;
      hoveredGroupCity = inShared ? city : null;
      invalidate();
      return;
    }
    if (hoveredSeat === seat) hoveredSeat = null;
    if (inShared && hoveredGroupCity === city) {
      clearGroupTimer();
      groupLeaveTimer = setTimeout(() => {
        if (hoveredSeat === null || table.at[hoveredSeat] !== city) {
          hoveredGroupCity = null;
          invalidate();
        }
      }, 150);
    }
    invalidate();
  }

  function handleSharedStandHover(city: string, over: boolean) {
    if (over) {
      clearGroupTimer();
      hoveredGroupCity = city;
      onhot(true);
      invalidate();
      return;
    }
    onhot(false);
    if (hoveredGroupCity === city) {
      clearGroupTimer();
      groupLeaveTimer = setTimeout(() => {
        if (hoveredSeat === null || table.at[hoveredSeat] !== city) {
          hoveredGroupCity = null;
          invalidate();
        }
      }, 150);
    }
    invalidate();
  }

  onDestroy(clearGroupTimer);

  useTask(
    (delta) => {
      const step = prefersReducedMotion() ? 1 : Math.min(1, delta * 17);
      let dirty = false;
      const nextSeats: Record<PassportColor, HoverAnim> = { ...seatHoverAnim };
      const groupByCity = new Map(sharedCityStands.map((g) => [g.city, g]));

      for (const seat of SEATS) {
        const cur = seatHoverAnim[seat];
        const pose = poses[`pawn-${seat}`];
        const morph = Math.max(pose?.car ?? 0, pose?.ferry ?? 0, pose?.plane ?? 0);
        const city = table.at[seat];
        const group = groupByCity.get(city);
        const inActiveGroup = Boolean(group && hoveredGroupCity === city && morph < 0.08);
        const isSelf = hoveredSeat === seat && morph < 0.08;

        let tZoom = 1;
        let tDx = 0;
        let tDy = 0;
        let tDz = 0;

        if (inActiveGroup && group && pose) {
          // Fan the co-located group northward along a widened multicolor stand so every cutout stays grounded
          // on its enameled seat wedge while clearing the crimson Surveillance Eye arc underneath.
          const count = group.seats.length;
          const idx = Math.max(0, group.seats.indexOf(seat));
          const spanStep = count >= 4 ? 0.0172 : count === 3 ? 0.019 : 0.014;
          const centerOffset = (idx - (count - 1) / 2) * spanStep;
          const archZ = -Math.abs(idx - (count - 1) / 2) * 0.0022;
          const targetWorldX = group.pos[0] + centerOffset;
          const targetWorldZ = group.pos[2] - 0.0095 + archZ + (isSelf ? 0.0022 : 0);
          tDx = targetWorldX - (pose.x ?? group.pos[0]);
          tDz = targetWorldZ - (pose.z ?? group.pos[2]);
          tZoom = isSelf ? 1.46 : 1.28;
          tDy = isSelf ? 0.006 : 0.0028;
        } else if (isSelf) {
          tZoom = 1.36;
          tDy = 0.0042;
          tDz = -0.0042;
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

      const nextExpand: Record<string, number> = {};
      for (const g of sharedCityStands) {
        const cur = groupExpand[g.city] ?? 0;
        const target = hoveredGroupCity === g.city ? 1 : 0;
        const val = Math.abs(target - cur) < 0.004 ? target : cur + (target - cur) * step;
        if (val !== cur) dirty = true;
        if (val > 0.001 || hoveredGroupCity === g.city) nextExpand[g.city] = val;
      }
      if (Object.keys(nextExpand).length !== Object.keys(groupExpand).length) dirty = true;

      if (dirty) {
        seatHoverAnim = nextSeats;
        groupExpand = nextExpand;
        invalidate();
      }
    },
    { autoInvalidate: false },
  );

  $effect(() => {
    const pose = poses.camera!;
    if (!lens) return;
    const [sx, sy, sz] = cameraShake;
    lens.position.set(pose.x! + sx, pose.y! + sy, pose.z! + sz);
    lens.lookAt(pose.tx! + sx * 0.45, pose.ty! + sy * 0.45, pose.tz! + sz * 0.45);
    if (ondeckclick) {
      const {width,height}=$size;
      if(width && height){
        const zoom = Math.min(width / height * 0.557, 0.932);
        lens.zoom=zoom;
        lens.setViewOffset(width,height,-0.054*width,0.048*height,width,height);
      }
    }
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
    // Project zoomed/fanned standee crown in world space into canvas pixel coordinates for crisp world-map readability.
    const h = seatHoverAnim[hoveredSeat];
    projectVec.set(
      (p.x ?? 0) + h.dx,
      (p.y ?? 0) + h.dy + 0.042 * (p.scale ?? 1) * h.zoom,
      (p.z ?? 0) + h.dz - 0.004,
    );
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

<FoldedMap
  {sheet}
  onhover={(city) => {
    table.hover(city);
    if (oncityhover) {
      if (!city || !lens) {
        oncityhover(null, null);
      } else {
        const at = CITY_POS[city];
        const spot = sharedStandSpot(city, 1);
        projectVec.set(spot.x, spot.y + 0.015, spot.z);
        projectVec.project(lens);
        const x = ((projectVec.x + 1) / 2) * $size.width;
        const y = ((1 - projectVec.y) / 2) * $size.height;
        void at;
        oncityhover(city, { x, y });
      }
    }
  }}
  oncity={(city) => (oncityclick ? oncityclick(city) : table.clickCity(city))}
/>
<HoverRing pose={poses.ring!} color={palette.attention} />

{#each dynamicAgentRings as [city, drawn], index (city)}
  <TensionRing center={CITY_POS[city]} color={palette.stamp} kind="city" {drawn} {ambient} phase={index * 1.1} {clockSec} />
{/each}

{#each dynamicMedusaRings as [city, drawn], index (city)}
  <TensionRing center={CITY_POS[city]} color={palette.medusa} kind="city" {drawn} {ambient} phase={index * 1.4 + 0.5} {clockSec} />
{/each}

{#each dynamicSatRings as [region, drawn], index (region)}
  <TensionRing center={SAT_CENTERS[region]} color={palette.blueprint} kind="satellite" {drawn} {ambient} phase={0.3 + index} {clockSec} />
{/each}

{#if effectiveBoardPieces.length > 0 || satellites.length > 0 || checkpoints.length > 0 || (legalCities && legalCities.size > 0) || riskSpotlights.length > 0}
  <BoardPieces
    pieces={effectiveBoardPieces}
    {satellites}
    {checkpoints}
    {legalCities}
    {riskSpotlights}
    {models}
    {palette}
    {onhot}
    {oncityclick}
  />
{/if}

{#if showGameBox}
  <GameBox3D
    {palette}
    alert={boxAlert}
    openedCount={openedBoxesCount}
    onopen={ongameboxclick}
    {onhot}
  />
{/if}

{#each explosions as spec (spec.id)}
  <ExplosionBurst {spec} {palette} />
{/each}

<MonthTrack faces={monthFaces} cross={monthCross} {poses} edge={palette.manilaDeep} ontoggle={(index) => table.toggleMonth(index)} {onhot} />
<ThreatTrack discs={threatDiscs} marker={poses["threat-marker"]!} {palette} onselect={(index) => table.selectThreat(index)} {onhot} />

<CoffeeCup position={[CUP.x, CUP.y, CUP.z]} turn={CUP.turn} model={models.cup} {palette} {ambient} {clockSec} />
<Ashtray position={[ASHTRAY.x, ASHTRAY.y, ASHTRAY.z]} turn={ASHTRAY.turn} model={models.ashtray} {palette} {ambient} {clockSec} />

{#each sharedCityStands as group (group.city)}
  {@const ex = groupExpand[group.city] ?? 0}
  {@const xGain = group.seats.length >= 4 ? 1.02 : group.seats.length === 3 ? 0.72 : 0.48}
  <SharedStandBase
    position={[group.pos[0], group.pos[1], group.pos[2] - ex * 0.0095]}
    seats={group.seats}
    city={group.city}
    {palette}
    scale={[1 + ex * xGain, 1, 1 - ex * 0.08]}
    selected={group.seats.includes(table.inHand)}
    onhoverchange={(over) => handleSharedStandHover(group.city, over)}
  />
{/each}

{#each activeSeats as seat (seat)}
  {@const h = seatHoverAnim[seat]}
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
    city={table.at[seat]}
    selected={table.inHand === seat}
    hovered={hoveredSeat === seat}
    hideBase={seatsOnSharedStand.has(seat)}
    show3dCallout={false}
    hoverScale={h.zoom}
    hoverOffset={[h.dx, h.dy, h.dz]}
    onpick={() => (onpawnclick ? onpawnclick(seat) : table.pickPawn(seat))}
    onhoverchange={(over) => handleSeatHover(seat, over)}
    {onhot}
  />
{/each}

{#each visiblePassports as passport (passport.key)}
  <Passport
    pose={poses[passport.actor]!}
    leather={passport.leather}
    paper={palette.securityPaper}
    cover={passport.cover}
    relief={passport.relief}
    bearer={passport.bearer}
    identity={passport.identity}
    seat={passport.seat}
    owner={passport.owner}
    affiliation={passport.affiliation}
    stackIndex={passport.stackIndex}
    stackTotal={passport.stackTotal}
    onopen={() =>
      onpassportclick
        ? onpassportclick(passport.seat, passport.affiliation, passport.stackIndex)
        : table.togglePassport(passport.seat, passport.stackIndex)}
    {onhot}
  />
{/each}

{#each cardFaces as face, index (index)}
  <Card
    pose={poses[`card-${index}`]!}
    {face}
    back={cardBack}
    edge={palette.margin}
    glow={palette.lamp}
    feedbackTag={cardFeedbackTag(index)}
    onpick={() => (ondeckclick ? ondeckclick() : table.clickCard(index))}
    {onhot}
  />
{/each}
