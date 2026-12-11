<script lang="ts">
  import { pack } from "@repo/game";
  import type {
    CardId,
    CityId,
    InfiltrationSiteId,
    PassportColor,
    PearlDoorNumber,
    PlayerView,
    RoomId,
    SecuritySymbol,
  } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { CITY_POS, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import { paintMap } from "#lib/board/mapTexture.ts";
  import { makeCanvas, paperGrain } from "#lib/board/paint.ts";
  import CityCard from "#lib/cards/CityCard.svelte";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import SecurityToken from "#lib/pieces/SecurityToken.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import {
    buildPearlDoorGroups,
    corridorGeometry,
    createInfiltrationOracle,
    describeSecurityToken,
    SAMPLE_INFILTRATION_HAND,
    securityTokensForEdge,
    SITE_LAYOUTS,
    type PearlDoorGroup,
    type RoomBox,
  } from "./blueprintLayout.ts";

  export type InfiltrationStagePreset = "fresh" | "mid-raid" | "revealed";

  export type InfiltrationLiveProps = {
    view: PlayerView;
    session: SessionView;
    onclose: () => void;
  };

  type Props = {
    palette: Palette;
    mapBase: HTMLImageElement;
    siteId?: InfiltrationSiteId;
    stagePreset?: InfiltrationStagePreset;
    door41Slammed?: boolean;
    portableComputer?: boolean;
    showAsideTab?: boolean;
    controlledOpenedDoors?: number;
    controlledPawnRoom?: RoomId;
    controlledRevealedTokens?: Record<string, boolean>;
    controlledTunnels?: Record<string, boolean>;
    controlledHandIndex?: number;
    live?: InfiltrationLiveProps;
  };

  let {
    palette,
    mapBase,
    siteId = "pearl",
    stagePreset = "fresh",
    door41Slammed = false,
    portableComputer = false,
    showAsideTab = true,
    controlledOpenedDoors,
    controlledPawnRoom,
    controlledRevealedTokens,
    controlledTunnels,
    controlledHandIndex,
    live,
  }: Props = $props();

  const site = $derived(pack.sites[siteId]);
  const layout = $derived(SITE_LAYOUTS[siteId]);
  const roomDefById = $derived(Object.fromEntries(site.rooms.map((r) => [r.id, r])));
  const boxById = $derived(Object.fromEntries(layout.rooms.map((r) => [r.id, r])) as Record<RoomId, RoomBox>);
  const pearlDoorGroups = $derived(siteId === "pearl" ? buildPearlDoorGroups(layout) : []);

  let stepAside = $state(false);
  let selectedCardIndices = $state<number[]>([0]);
  let pawnRoom = $state<RoomId>("pearl-entrance");
  let openedPearlDoors = $state<number[]>([1]);
  let peelingDoors = $state<number[]>([]);
  let revealedTokens = $state<Record<string, boolean>>({});
  let tokenOverrides = $state<Record<string, SecuritySymbol>>({});
  let tunnels = $state<Record<string, boolean>>({});
  let peekCharges = $state(0);
  let swapPendingKey = $state<string | null>(null);
  let swapCharges = $state(0);
  let peelTimers: ReturnType<typeof setTimeout>[] = [];

  // Shared Stage/Sequence motion engine driving Step-Aside sheet slide, continuous pawn corridor travel, and perforated door peeling.
  const sheetStage = new Stage();
  sheetStage.add("blueprint", { tx: 0, rot: 0, scale: 1, mapFade: 0 });
  sheetStage.add("pawn", { x: 10, y: 65, lift: 0 });
  for (let d = 1; d <= 14; d++) {
    sheetStage.add(`door-${d}`, { peel: 0 });
  }
  const detachStage = attachStageRaf(sheetStage);

  onDestroy(() => {
    detachStage();
    for (const id of peelTimers) clearTimeout(id);
    peelTimers = [];
  });

  function pawnAnchorPct(roomId: RoomId): { x: number; y: number } {
    const box = SITE_LAYOUTS[siteId].rooms.find((r) => r.id === roomId) ?? SITE_LAYOUTS[siteId].rooms[0]!;
    return {
      x: ((box.x + box.w - 34) / SITE_LAYOUTS[siteId].viewW) * 100,
      y: ((box.y + box.h - 26) / SITE_LAYOUTS[siteId].viewH) * 100,
    };
  }

  function snapPawnToRoom(roomId: RoomId) {
    const pt = pawnAnchorPct(roomId);
    const p = sheetStage.poses.pawn;
    if (p) {
      p.x = pt.x;
      p.y = pt.y;
      p.lift = 0;
    }
  }

  function toggleStepAside() {
    stepAside = !stepAside;
    sheetStage.play({
      name: stepAside ? "Slide blueprint aside to inspect World Map" : "Draw blueprint back over desk",
      steps: [
        {
          move: "blueprint",
          to: stepAside ? { tx: 118, rot: 1.2, scale: 0.96, mapFade: 1 } : { tx: 0, rot: 0, scale: 1, mapFade: 0 },
          ms: 340,
          ease: "glide",
          as: stepAside ? "slides off right edge revealing full World Map" : "centers back over the table",
        },
      ],
    });
  }

  const sheetPose = $derived(sheetStage.poses.blueprint!);
  const pawnPose = $derived(sheetStage.poses.pawn!);

  function tokenKey(edgeId: string, index: number) {
    return `${siteId}:${edgeId}:${index}`;
  }

  function revealTokensTouchingRooms(rooms: readonly RoomId[], base: Record<string, boolean>): Record<string, boolean> {
    const next = { ...base };
    for (const edge of site.edges) {
      if (edge.hatchway) continue;
      if (!rooms.includes(edge.a) && !rooms.includes(edge.b)) continue;
      for (let i = 0; i < edge.securitySlots; i++) {
        next[tokenKey(edge.id, i)] = true;
      }
    }
    return next;
  }

  const FALLBACK_FACEDOWN_SYM: SecuritySymbol = { kind: "keypad", value: 0 };

  const liveGame = $derived(live?.view.game ?? null);
  const liveCampaign = $derived(live?.view.campaign ?? null);
  const liveOptions = $derived(live?.view.options ?? []);
  const liveActiveSeat = $derived(liveGame?.active ?? null);
  const liveActivePlayer = $derived(liveActiveSeat && liveGame ? liveGame.players[liveActiveSeat] : null);
  const liveActivePassport = $derived<PassportColor>(
    live && liveActiveSeat ? passportForSeat(live.view, liveActiveSeat) : "green",
  );
  const liveSiteState = $derived(liveGame?.infiltrationSites[siteId] ?? null);

  const livePortableComputer = $derived.by(() => {
    if (!live || !liveCampaign || !liveActivePlayer?.passport || !liveActivePlayer.activeAlias) {
      return portableComputer;
    }
    const al = liveCampaign.passports[liveActivePlayer.passport]?.aliases[liveActivePlayer.activeAlias];
    return Boolean(al?.assets.some((a) => !a.dead && a.id === "portable-computing-device"));
  });

  // Live city cards held by the active operative (used for Rule R corridor matching, Rule U hatchways, and objective completion).
  const liveHandCityCards = $derived.by<{ cardId: CardId; cityId: CityId; name: string; keypad: number }[]>(() => {
    if (!liveActivePlayer) return [];
    const out: { cardId: CardId; cityId: CityId; name: string; keypad: number }[] = [];
    for (const entry of liveActivePlayer.hand) {
      if (entry.card.kind !== "city") continue;
      const def = pack.cityById[entry.card.city];
      out.push({ cardId: entry.id, cityId: entry.card.city, name: def.name, keypad: def.keypad });
    }
    return out;
  });

  let liveSelectedCardIds = $state<CardId[]>([]);
  $effect(() => {
    if (!live) return;
    const valid = new Set(liveHandCityCards.map((c) => c.cardId));
    const filtered = liveSelectedCardIds.filter((id) => valid.has(id));
    if (filtered.length !== liveSelectedCardIds.length) {
      liveSelectedCardIds = filtered;
    }
  });

  // Live token matching against selected CityCards in hand (supports Rule R region/affiliation/keypad + Portable Computer ±1).
  function liveMatchesToken(sym: SecuritySymbol): boolean {
    if (liveSelectedCardIds.length === 0) return false;
    for (const cardId of liveSelectedCardIds) {
      const entry = liveHandCityCards.find((c) => c.cardId === cardId);
      if (!entry) continue;
      const city = pack.cityById[entry.cityId];
      if (sym.kind === "region" && city.region === sym.region) return true;
      if (sym.kind === "affiliation" && city.affiliation === sym.affiliation) return true;
      if (
        sym.kind === "keypad" &&
        (city.keypad === sym.value || (livePortableComputer && Math.abs(city.keypad - sym.value) === 1))
      ) {
        return true;
      }
    }
    return false;
  }

  function cleanObjectiveButtonLabel(raw: string): string {
    return raw.replace(/;\s*or\s+['"][^)]*$/i, "").replace(/\s*\(or\s+['"][^)]*\)?/gi, "").trim();
  }

  // All operatives currently standing inside this infiltration site.
  const livePawnsInSite = $derived.by<{ seat: PassportColor; room: RoomId; active: boolean; name: string }[]>(() => {
    if (!live || !liveGame) return [];
    const list: { seat: PassportColor; room: RoomId; active: boolean; name: string }[] = [];
    for (const pl of Object.values(liveGame.players)) {
      if (pl.infiltration?.site !== siteId) continue;
      const pColor = passportForSeat(live.view, pl.seat);
      list.push({
        seat: pColor,
        room: pl.infiltration.room,
        active: pl.seat === liveGame.active,
        name: agentRoster[pColor].surname,
      });
    }
    return list;
  });

  const liveActiveRoom = $derived<RoomId | null>(
    liveActivePlayer?.infiltration?.site === siteId ? liveActivePlayer.infiltration.room : null,
  );

  // Sync Stage pawn glide and newly peeled PEARL doors when live state updates.
  let prevLiveRoom: RoomId | null = null;
  let prevLiveDoors: readonly number[] = [];
  $effect(() => {
    if (!live) return;
    const curRoom = liveActiveRoom;
    const curDoors = liveCampaign?.pearlOpenedDoors ?? [];
    untrack(() => {
      let openedNow: PearlDoorNumber | null = null;
      if (siteId === "pearl" && prevLiveDoors.length > 0) {
        const newly = curDoors.find((d) => !prevLiveDoors.includes(d));
        if (newly) openedNow = newly as PearlDoorNumber;
      }
      prevLiveDoors = [...curDoors];
      if (curRoom && curRoom !== prevLiveRoom) {
        if (prevLiveRoom === null) {
          snapPawnToRoom(curRoom);
        } else {
          animateInfiltrationStep(curRoom, openedNow);
        }
        prevLiveRoom = curRoom;
      } else if (!curRoom) {
        prevLiveRoom = null;
      }
    });
  });

  const liveEnterOpt = $derived(
    liveOptions.find(
      (o) => o.command.type === "ACTION" && o.command.action.a === "enter-infiltration" && o.command.action.site === siteId,
    ) ?? null,
  );
  const liveExitOpt = $derived(
    liveActiveRoom === site.entrance
      ? (liveOptions.find((o) => o.command.type === "ACTION" && o.command.action.a === "exit-infiltration") ?? null)
      : null,
  );
  const liveCompleteObjOpts = $derived(
    liveOptions.filter((o) => o.command.type === "ACTION" && o.command.action.a === "complete-infiltration-objective"),
  );
  const liveRevealTokenOpts = $derived(
    liveOptions.filter((o) => o.command.type === "DECIDE" && o.command.answer.t === "reveal-pearl-tokens"),
  );

  function liveInfiltrateOption(targetRoom: RoomId) {
    return (
      liveOptions.find(
        (o) => o.command.type === "ACTION" && o.command.action.a === "infiltrate" && o.command.action.to === targetRoom,
      ) ?? null
    );
  }

  function liveHatchwayOption(edgeId: string) {
    return (
      liveOptions.find(
        (o) =>
          o.command.type === "ACTION" &&
          o.command.action.a === "unlock-hatchway" &&
          o.command.action.edgeId === edgeId,
      ) ?? null
    );
  }

  function liveTokensForEdge(edgeId: string, slots: number) {
    if (!liveSiteState) return [];
    const matched = liveSiteState.tokens
      .filter((t) => t.edgeId === edgeId)
      .toSorted((a, b) => a.slotIndex - b.slotIndex);
    if (matched.length > 0) return matched;
    return Array.from({ length: slots }, (_, slotIndex) => ({
      id: `${edgeId}:${slotIndex}`,
      edgeId,
      slotIndex,
      revealed: false,
      symbol: null as SecuritySymbol | null,
    }));
  }

  function toggleLiveCard(cardId: CardId) {
    if (liveSelectedCardIds.includes(cardId)) {
      liveSelectedCardIds = liveSelectedCardIds.filter((id) => id !== cardId);
    } else {
      liveSelectedCardIds = [...liveSelectedCardIds, cardId];
    }
    soundscape.playFoley("paper-slide");
  }

  // Re-initialize strictly legal hidden-vs-revealed state whenever the site or stage preset changes (debug bench only).
  $effect(() => {
    if (live) return;
    const curSite = site;
    const preset = stagePreset;
    peekCharges = 0;
    swapCharges = 0;
    swapPendingKey = null;
    tokenOverrides = {};
    tunnels = {};
    peelingDoors = [];
    for (let d = 1; d <= 14; d++) {
      const p = sheetStage.poses[`door-${d}`];
      if (p) p.peel = 0;
    }

    let nextRoom: RoomId;
    if (curSite.id === "pearl") {
      if (preset === "fresh") {
        nextRoom = "pearl-entrance";
        openedPearlDoors = [1];
        revealedTokens = revealTokensTouchingRooms(["pearl-entrance"], {});
      } else if (preset === "mid-raid") {
        nextRoom = "pearl-monitoring-room";
        openedPearlDoors = [1, 2, 3, 6, 7, 8];
        revealedTokens = revealTokensTouchingRooms(
          ["pearl-entrance", "pearl-gatehouse", "pearl-loading-dock", "pearl-courtyard", "pearl-monitoring-room"],
          {},
        );
        peekCharges = 2;
      } else {
        nextRoom = "pearl-directors-office";
        openedPearlDoors = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
        const allRevealed: Record<string, boolean> = {};
        for (const edge of curSite.edges) {
          for (let i = 0; i < edge.securitySlots; i++) {
            allRevealed[tokenKey(edge.id, i)] = true;
          }
        }
        revealedTokens = allRevealed;
        tunnels = { [`${curSite.id}:p-h1`]: true };
      }
    } else {
      nextRoom = curSite.entrance;
      openedPearlDoors = [1];
      if (preset === "revealed") {
        const allRevealed: Record<string, boolean> = {};
        for (const edge of curSite.edges) {
          for (let i = 0; i < edge.securitySlots; i++) {
            allRevealed[tokenKey(edge.id, i)] = true;
          }
        }
        revealedTokens = allRevealed;
      } else {
        revealedTokens = revealTokensTouchingRooms([curSite.entrance], {});
      }
    }

    if (controlledOpenedDoors !== undefined) {
      openedPearlDoors = Array.from({ length: controlledOpenedDoors }, (_, i) => i + 1);
    }
    if (controlledPawnRoom !== undefined) nextRoom = controlledPawnRoom;
    if (controlledRevealedTokens !== undefined) revealedTokens = controlledRevealedTokens;
    if (controlledTunnels !== undefined) tunnels = controlledTunnels;
    if (controlledHandIndex !== undefined) selectedCardIndices = [controlledHandIndex];

    pawnRoom = nextRoom;
    untrack(() => snapPawnToRoom(nextRoom));
  });

  const oracle = $derived(
    createInfiltrationOracle({
      siteId,
      pawnRoom,
      revealedTokens,
      tokenOverrides,
      tunnels,
      portableComputer,
    }),
  );

  function toggleHandCard(idx: number) {
    if (selectedCardIndices.includes(idx)) {
      selectedCardIndices =
        selectedCardIndices.length > 1 ? selectedCardIndices.filter((i) => i !== idx) : selectedCardIndices;
    } else {
      selectedCardIndices = [...selectedCardIndices, idx].toSorted((a, b) => a - b);
    }
  }

  function isDoorOpened(door: PearlDoorNumber): boolean {
    if (live) return Boolean(liveCampaign?.pearlOpenedDoors.includes(door));
    return openedPearlDoors.includes(door);
  }

  function isRoomUnlocked(roomId: RoomId): boolean {
    if (siteId !== "pearl") return true;
    const def = roomDefById[roomId];
    return !def?.pearlDoor || isDoorOpened(def.pearlDoor);
  }

  function isTunnelOpen(edgeId: string): boolean {
    if (live) return Boolean(liveCampaign?.pearlTunnels.includes(edgeId));
    return Boolean(tunnels[`${siteId}:${edgeId}`]);
  }

  function tokensForEdge(edgeId: string, slots: number): SecuritySymbol[] {
    const base = securityTokensForEdge(edgeId, slots, siteId);
    return base.map((sym, i) => tokenOverrides[tokenKey(edgeId, i)] ?? sym);
  }

  /** Queries `@repo/game`'s single legality oracle (`optionsFor` in live play, `reject()` in debug bench). */
  function infiltrateRefusal(targetRoom: RoomId): string | null {
    if (live) {
      if (!liveActiveRoom) {
        return `Enter ${site.name} from ${pack.cityById[site.city].name} first.`;
      }
      if (targetRoom === liveActiveRoom) return "Operative is currently inside this room.";
      if (liveInfiltrateOption(targetRoom)) return null;
      const adjacent = site.edges.some(
        (e) => (e.a === liveActiveRoom && e.b === targetRoom) || (e.b === liveActiveRoom && e.a === targetRoom),
      );
      if (!adjacent) return "Move through an adjoining security corridor.";
      return "Hand does not currently satisfy the security tokens on this corridor.";
    }
    if (targetRoom === pawnRoom) return "Operative is currently inside this room.";
    return oracle.checkInfiltrate(targetRoom, selectedCardIndices);
  }

  /** Queries `@repo/game`'s legality oracle for every Rule U hatchway unlock. */
  function hatchwayRefusal(edgeId: string): string | null {
    if (live) {
      if (!liveActiveRoom) return "Enter PEARL Compound first.";
      if (liveHatchwayOption(edgeId)) return null;
      return "Stand adjacent to this hatchway with City cards summing to at least 10 keypad.";
    }
    return oracle.checkUnlockHatchway(edgeId, selectedCardIndices);
  }

  /** For a unified sealed PEARL door covering 1–2 rooms, finds any legally reachable room inside that door. */
  function doorEntryStatus(group: PearlDoorGroup): {
    targetRoom: RoomId | null;
    refusal: string;
    frontier: boolean;
  } {
    const frontier = group.rooms.some((box) =>
      site.edges.some((e) => (e.a === box.id && isRoomUnlocked(e.b)) || (e.b === box.id && isRoomUnlocked(e.a))),
    );
    let firstReason = "Sealed PEARL area — infiltrate through an adjoining corridor first.";
    const curRoom = live ? liveActiveRoom : pawnRoom;
    for (const box of group.rooms) {
      const refusal = infiltrateRefusal(box.id);
      if (refusal === null) {
        return { targetRoom: box.id, refusal: "", frontier };
      }
      if (curRoom && site.edges.some((e) => (e.a === curRoom && e.b === box.id) || (e.b === curRoom && e.a === box.id))) {
        firstReason = refusal;
      }
    }
    return { targetRoom: null, refusal: firstReason, frontier };
  }

  function animateInfiltrationStep(toRoom: RoomId, openedDoor: PearlDoorNumber | null) {
    const dest = pawnAnchorPct(toRoom);
    if (typeof window !== "undefined" && prefersReducedMotion()) {
      snapPawnToRoom(toRoom);
      return;
    }
    const curX = pawnPose.x ?? dest.x;
    const curY = pawnPose.y ?? dest.y;
    const midX = (curX + dest.x) / 2;
    const midY = (curY + dest.y) / 2;

    const steps: Parameters<Stage["play"]>[0]["steps"] = [];
    if (openedDoor !== null) {
      const actor = `door-${openedDoor}`;
      const p = sheetStage.poses[actor];
      if (p) p.peel = 0;
      peelingDoors = [...peelingDoors.filter((d) => d !== openedDoor), openedDoor];
      steps.push({
        move: actor,
        to: { peel: 1 },
        ms: 240,
        ease: "toss",
        as: `peels perforated Door ${openedDoor} open`,
      });
      const tid = setTimeout(() => {
        peelTimers = peelTimers.filter((t) => t !== tid);
        peelingDoors = peelingDoors.filter((d) => d !== openedDoor);
      }, 270);
      peelTimers.push(tid);
    }
    steps.push(
      { move: "pawn", to: { x: midX, y: midY, lift: 10 }, ms: 120, ease: "glide" },
      { move: "pawn", to: { x: dest.x, y: dest.y, lift: 0 }, ms: 140, ease: "settle" },
    );

    sheetStage.play({
      name:
        openedDoor !== null
          ? `Peel Door ${openedDoor} and move operative into ${roomDefById[toRoom]?.name ?? toRoom}`
          : `Move operative into ${roomDefById[toRoom]?.name ?? toRoom}`,
      steps,
    });
  }

  function attemptInfiltrate(targetRoom: RoomId) {
    if (live) {
      const opt = liveInfiltrateOption(targetRoom);
      if (!opt) {
        soundscape.playFoley("ui-reject");
        return;
      }
      if (liveSelectedCardIds.length > 0) {
        const customErr = live.session.sendAsActive((player) => ({
          type: "ACTION",
          player,
          action: { a: "infiltrate", to: targetRoom, revealCards: [...liveSelectedCardIds] },
        }));
        if (!customErr) {
          soundscape.playFoley("door-peel");
          liveSelectedCardIds = [];
          return;
        }
      }
      const err = live.session.send(opt.command);
      if (!err) {
        soundscape.playFoley("door-peel");
        liveSelectedCardIds = [];
      } else {
        soundscape.playFoley("ui-reject");
      }
      return;
    }
    if (infiltrateRefusal(targetRoom) !== null) return;
    const def = roomDefById[targetRoom]!;
    let newlyOpened: PearlDoorNumber | null = null;
    if (siteId === "pearl" && def.pearlDoor && !openedPearlDoors.includes(def.pearlDoor)) {
      openedPearlDoors = [...openedPearlDoors, def.pearlDoor];
      newlyOpened = def.pearlDoor;
    }

    pawnRoom = targetRoom;
    animateInfiltrationStep(targetRoom, newlyOpened);
    revealedTokens = revealTokensTouchingRooms([targetRoom], revealedTokens);

    if (targetRoom === "pearl-monitoring-room") {
      peekCharges = 2;
    } else if (targetRoom === "pearl-access-panel") {
      swapCharges = 1;
      swapPendingKey = null;
    }
  }

  function handleHatchwayClick(edgeId: string, a: RoomId, b: RoomId) {
    if (live) {
      if (isTunnelOpen(edgeId)) {
        const dest = liveActiveRoom === a ? b : liveActiveRoom === b ? a : null;
        if (dest) attemptInfiltrate(dest);
        return;
      }
      const opt = liveHatchwayOption(edgeId);
      if (!opt) {
        soundscape.playFoley("ui-reject");
        return;
      }
      if (liveSelectedCardIds.length > 0) {
        const customErr = live.session.sendAsActive((player) => ({
          type: "ACTION",
          player,
          action: { a: "unlock-hatchway", edgeId, cards: [...liveSelectedCardIds] },
        }));
        if (!customErr) {
          soundscape.playFoley("hatchway-unlock");
          liveSelectedCardIds = [];
          return;
        }
      }
      const err = live.session.send(opt.command);
      if (!err) {
        soundscape.playFoley("hatchway-unlock");
        liveSelectedCardIds = [];
      } else {
        soundscape.playFoley("ui-reject");
      }
      return;
    }
    const key = `${siteId}:${edgeId}`;
    if (tunnels[key]) {
      const dest = pawnRoom === a ? b : pawnRoom === b ? a : null;
      if (dest) attemptInfiltrate(dest);
      return;
    }
    if (hatchwayRefusal(edgeId) !== null) return;
    tunnels = { ...tunnels, [key]: true };
  }

  function handleLiveTokenClick(tokenId: string) {
    if (!live) return;
    const opt = liveRevealTokenOpts.find(
      (o) => o.command.type === "DECIDE" && o.command.answer.t === "reveal-pearl-tokens" && o.command.answer.tokenId === tokenId,
    );
    if (opt) {
      soundscape.playFoley("security-token-flip");
      live.session.send(opt.command);
    }
  }

  function handleTokenClick(edgeId: string, idx: number, sym: SecuritySymbol) {
    const key = tokenKey(edgeId, idx);
    const isRevealed = Boolean(revealedTokens[key]);

    if (!isRevealed) {
      if (peekCharges > 0) {
        revealedTokens = { ...revealedTokens, [key]: true };
        peekCharges -= 1;
      }
      return;
    }

    if (swapCharges > 0) {
      if (!swapPendingKey) {
        swapPendingKey = key;
      } else if (swapPendingKey === key) {
        swapPendingKey = null;
      } else {
        const prevKey = swapPendingKey;
        const [, prevEdgeId, prevIdxStr] = prevKey.split(":");
        const prevIdx = Number(prevIdxStr);
        const prevEdge = site.edges.find((e) => e.id === prevEdgeId);
        if (prevEdge) {
          const prevSym = tokensForEdge(prevEdge.id, prevEdge.securitySlots)[prevIdx]!;
          tokenOverrides = { ...tokenOverrides, [prevKey]: sym, [key]: prevSym };
          swapPendingKey = null;
          swapCharges -= 1;
        }
      }
    }
  }

  // Per printed PEARL setup rules, all Security corridor slots hold facedown Security tokens from the start
  // so Monitoring Room's 2-token peek can inspect any 2 unrevealed tokens across the compound.
  function isEdgeVisible(edge: (typeof site.edges)[number]): boolean {
    if (siteId !== "pearl") return true;
    if (!edge.hatchway) return true;
    return isRoomUnlocked(edge.a) || isRoomUnlocked(edge.b);
  }

  const paintedWorldMapUrl = $derived.by(() => {
    const canvas = paintMap(palette, mapBase, 1);
    return canvas.toDataURL("image/jpeg", 0.9);
  });

  const hostPinPct = $derived.by(() => {
    const pos = CITY_POS[site.city];
    return { x: (pos.x / SHEET_W) * 100, y: (pos.y / SHEET_H) * 100 };
  });

  const blueprintBackdrop = $derived.by(() => {
    const w = layout.viewW;
    const h = layout.viewH;
    const { canvas, context: paint } = makeCanvas(w, h, 1);

    paint.fillStyle = palette.blueprintSurface;
    paint.fillRect(0, 0, w, h);

    paint.fillStyle = palette.stampBlue;
    paint.globalAlpha = 0.4;
    paint.fillRect(0, 0, w, 18);
    paint.fillRect(0, h - 18, w, 18);
    paint.fillRect(0, 0, 18, h);
    paint.fillRect(w - 18, 0, 18, h);
    paint.globalAlpha = 1;

    paint.strokeStyle = palette.blueprintInk;
    paint.globalAlpha = 0.13;
    paint.lineWidth = 0.8;
    for (let x = 20; x < w - 20; x += 26) {
      paint.beginPath();
      paint.moveTo(x, 20);
      paint.lineTo(x, h - 20);
      paint.stroke();
    }
    for (let y = 20; y < h - 20; y += 26) {
      paint.beginPath();
      paint.moveTo(20, y);
      paint.lineTo(w - 20, y);
      paint.stroke();
    }

    paint.globalAlpha = 0.35;
    paint.strokeStyle = palette.blueprintInk;
    paint.lineWidth = 1.2;
    paint.beginPath();
    paint.moveTo(22, 60);
    paint.lineTo(w - 22, 60);
    paint.stroke();

    paint.globalAlpha = 0.18;
    paint.lineWidth = 2;
    paint.strokeStyle = palette.ink;
    paint.beginPath();
    paint.moveTo(w * 0.5, 0);
    paint.lineTo(w * 0.5, h);
    paint.moveTo(0, h * 0.5);
    paint.lineTo(w, h * 0.5);
    paint.stroke();
    paint.globalAlpha = 0.32;
    paint.lineWidth = 1.1;
    paint.strokeStyle = palette.blueprintInk;
    paint.beginPath();
    paint.moveTo(w * 0.5 + 1.8, 0);
    paint.lineTo(w * 0.5 + 1.8, h);
    paint.moveTo(0, h * 0.5 + 1.8);
    paint.lineTo(w, h * 0.5 + 1.8);
    paint.stroke();

    paint.globalAlpha = 0.72;
    paint.strokeStyle = palette.blueprintInk;
    paint.lineWidth = 2;
    paint.setLineDash([12, 6]);
    paint.strokeRect(12, 12, w - 24, h - 24);
    paint.setLineDash([]);

    const { x: cx, y: cy } = layout.compass;
    paint.globalAlpha = 0.82;
    paint.strokeStyle = palette.blueprintInk;
    paint.lineWidth = 1.4;
    paint.beginPath();
    paint.arc(cx, cy, 24, 0, Math.PI * 2);
    paint.stroke();
    paint.fillStyle = palette.blueprintInk;
    paint.beginPath();
    paint.moveTo(cx, cy - 20);
    paint.lineTo(cx + 8, cy + 8);
    paint.lineTo(cx, cy + 2);
    paint.lineTo(cx - 8, cy + 8);
    paint.closePath();
    paint.fill();
    paint.font = `800 13px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText("N", cx, cy + 16);

    paperGrain(paint, w, h, 211, 0.22);
    return canvas.toDataURL("image/png");
  });

  // Canvas-painted perforated cyanotype cardstock texture for sealed PEARL door flaps (no flat CSS tint boxes).
  const doorFlapTexture = $derived.by(() => {
    const w = 220;
    const h = 132;
    const { canvas, context: paint } = makeCanvas(w, h, 2);
    paint.fillStyle = palette.blueprintSurface;
    paint.fillRect(0, 0, w, h);
    paint.fillStyle = palette.ink;
    paint.globalAlpha = 0.24;
    paint.fillRect(0, 0, w, h);
    paint.globalAlpha = 1;

    // Subtle cardstock cross-grain and drafted blueprint hatching
    paint.strokeStyle = palette.blueprintInk;
    paint.globalAlpha = 0.09;
    paint.lineWidth = 0.8;
    for (let x = 14; x < w; x += 22) {
      paint.beginPath();
      paint.moveTo(x, 0);
      paint.lineTo(x, h);
      paint.stroke();
    }
    for (let y = 14; y < h; y += 22) {
      paint.beginPath();
      paint.moveTo(0, y);
      paint.lineTo(w, y);
      paint.stroke();
    }

    // Perforated punch-out tear seam along the top hinge edge & subtle recessed border
    paint.globalAlpha = 0.65;
    paint.fillStyle = palette.ink;
    for (let x = 10; x <= w - 10; x += 12) {
      paint.beginPath();
      paint.arc(x, 6, 1.6, 0, Math.PI * 2);
      paint.fill();
    }
    paint.globalAlpha = 0.34;
    paint.strokeStyle = palette.blueprintInk;
    paint.lineWidth = 1.2;
    paint.strokeRect(7, 11, w - 14, h - 18);

    paint.globalAlpha = 1;
    paperGrain(paint, w, h, 313, 0.32);
    return canvas.toDataURL("image/png");
  });

  const tokenSize = $derived<"blueprint-compact" | "blueprint">(
    siteId === "pearl" ? "blueprint-compact" : "blueprint",
  );
  const tokenBox = $derived<"0003" | "0006">(siteId === "pearl" ? "0003" : "0006");
  const door41Allowed = $derived(
    siteId === "pearl" &&
      (live ? Boolean(liveCampaign?.pearlDoor41Placed) : door41Slammed) &&
      isDoorOpened(8 as PearlDoorNumber),
  );
</script>

<DeskSurface {palette} transparent={Boolean(live)}>
  <div
    class="stage"
    {@attach feedback("InfiltrationStage", () => ({
      siteId,
      live: Boolean(live),
      stagePreset,
      openedPearlDoors: live ? (liveCampaign?.pearlOpenedDoors ?? []) : openedPearlDoors,
      door41Allowed,
      stepAside,
      pawnRoom: live ? liveActiveRoom : pawnRoom,
      peekCharges,
      swapCharges,
    }))}
  >
    <div class="viewport-frame">
      {#if !live}
        <!-- Real painted cartographic World Map resting underneath the cyanotype blueprint (debug specimen) -->
        <div class="under-map" style:opacity={sheetPose.mapFade} aria-hidden={!stepAside}>
          <div class="map-plate" style:aspect-ratio={`${SHEET_W} / ${SHEET_H}`}>
            <img src={paintedWorldMapUrl} alt="Cartographic World Map underneath blueprint" />
            <div class="host-pin" style:left={`${hostPinPct.x}%`} style:top={`${hostPinPct.y}%`}>
              <span class="pin-ring"></span>
            </div>
            <div class="host-callout">
              <InlineSymbol id={site.requiredAffiliation} size="base" />
              <span>HOST: <strong>{site.city.replace("-", " ").toUpperCase()}</strong> · {site.name}</span>
            </div>
          </div>
        </div>

        {#if showAsideTab && stepAside}
          <button type="button" class="aside-tab return-tab" aria-pressed={true} onclick={toggleStepAside}>
            Return to Blueprint
          </button>
        {/if}
      {/if}

      <div
        class="blueprint-sheet"
        class:stepped-aside={stepAside}
        style:--sheet-aspect={`${layout.viewW / layout.viewH}`}
        style:aspect-ratio={`${layout.viewW} / ${layout.viewH}`}
        style:background-image={`url(${blueprintBackdrop})`}
        style:transform={`translateX(${sheetPose.tx}%) rotate(${sheetPose.rot}deg) scale(${sheetPose.scale})`}
        {@attach feedback("BlueprintSheet", () => ({ siteId, name: site.name, pawnRoom }))}
      >
        <div class="sheet-titleblock">
          <h2>
            <InlineSymbol id={site.requiredAffiliation} size="inline" />
            <span>{site.name}</span>
          </h2>
          <span class="sheet-kicker">{layout.sheetCode}</span>
        </div>

        {#if live}
          <div class="sheet-margin-controls" {@attach feedback("BlueprintMarginControls", () => ({ siteId, inSite: Boolean(liveActiveRoom) }))}>
            {#if liveRevealTokenOpts.length > 0}
              <span class="sheet-margin-note">Flip Facedown Token</span>
            {/if}
            {#each liveCompleteObjOpts as objOpt (objOpt.key)}
              <button
                type="button"
                class="aside-tab obj-cta-tab"
                data-testid="infiltration-complete-obj"
                onclick={() => {
                  soundscape.playStinger("objective-complete");
                  live.session.send(objOpt.command);
                }}
              >
                {cleanObjectiveButtonLabel(objOpt.label)}
              </button>
            {/each}
            <button
              type="button"
              class="aside-tab"
              data-testid="infiltration-close"
              onclick={live.onclose}
            >
              Return to World Map
            </button>
          </div>
        {:else if showAsideTab && !stepAside}
          <button type="button" class="aside-tab sheet-aside-tab" aria-pressed={false} onclick={toggleStepAside}>
            Step Aside to World Map
          </button>
        {/if}

        <svg class="corridors" viewBox={`0 0 ${layout.viewW} ${layout.viewH}`} aria-hidden="true">
          {#each site.edges as edge (edge.id)}
            {@const a = boxById[edge.a]}
            {@const b = boxById[edge.b]}
            {#if a && b && isEdgeVisible(edge)}
              {@const g = corridorGeometry(edge.id, a, b)}
              {@const pts = g.points.map(([x, y]) => `${x},${y}`).join(" ")}
              {#if edge.hatchway}
                {@const tunneled = isTunnelOpen(edge.id)}
                <polyline points={pts} class={tunneled ? "edge-tunnel" : "edge-hatch"} fill="none" />
              {:else}
                <polyline points={pts} class="edge-corridor" fill="none" />
                <circle cx={g.points[0]![0]} cy={g.points[0]![1]} r="4.5" class="jamb-dot" />
                <circle
                  cx={g.points[g.points.length - 1]![0]}
                  cy={g.points[g.points.length - 1]![1]}
                  r="4.5"
                  class="jamb-dot"
                />
              {/if}
            {/if}
          {/each}

          <!-- Printed non-connecting barbed-wire dividers inside opened multi-room PEARL Areas (8, 10, 11) -->
          {#if siteId === "pearl"}
            {#each pearlDoorGroups as group (group.door)}
              {#if group.barbedWall && isDoorOpened(group.door)}
                {@const w = group.barbedWall}
                {@const horiz = Math.abs(w.y2 - w.y1) < 2}
                {@const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)}
                {@const barbs = Math.max(4, Math.floor(len / 18))}
                <line x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} class="barbed-line" />
                {#each Array.from({ length: barbs }, (_, i) => i) as bi (bi)}
                  {@const t = (bi + 0.5) / barbs}
                  {@const bx = w.x1 + (w.x2 - w.x1) * t}
                  {@const by = w.y1 + (w.y2 - w.y1) * t}
                  <line x1={bx - 4} y1={by - 4} x2={bx + 4} y2={by + 4} class="barbed-cross" />
                  <line x1={bx + 4} y1={by - 4} x2={bx - 4} y2={by + 4} class="barbed-cross" />
                {/each}
                {#if horiz}
                  <line x1={w.x1} y1={w.y1} x2={w.x1} y2={w.y1} class="barbed-cross" />
                {/if}
              {/if}
            {/each}
          {/if}
        </svg>

        <!-- Revealed Drafted Cyanotype Rooms -->
        {#each layout.rooms as box (box.id)}
          {@const def = roomDefById[box.id]!}
          {@const unlocked = isRoomUnlocked(box.id)}
          {#if unlocked}
            {@const hasPawn = live ? livePawnsInSite.some((p) => p.room === box.id) : pawnRoom === box.id}
            {@const refusal = infiltrateRefusal(box.id)}
            {@const canEnter = refusal === null}
            {@const isDoor41 = box.id === "pearl-records-room" && door41Allowed}
            <div
              class="room-slot"
              style:left={`${(box.x / layout.viewW) * 100}%`}
              style:top={`${(box.y / layout.viewH) * 100}%`}
              style:width={`${(box.w / layout.viewW) * 100}%`}
              style:height={`${(box.h / layout.viewH) * 100}%`}
            >
              <InspectSlip
                {palette}
                stamp={def.pearlDoor ? `AREA ${def.pearlDoor}` : def.entrance ? "ENTRANCE" : "ROOM"}
                headline={isDoor41 ? "RECORDS ROOM · DOOR 41 OVERLAY" : def.name}
                tone={isDoor41 ? "refusal" : box.objective ? "classified" : "normal"}
                stock={isDoor41 ? "manila" : "security"}
              >
                {#snippet trigger()}
                  <button
                    type="button"
                    class="room-box"
                    class:entrance={def.entrance}
                    class:objective={box.objective}
                    class:occupied={hasPawn}
                    class:reachable={canEnter}
                    class:door41={isDoor41}
                    onclick={() => attemptInfiltrate(box.id)}
                    {@attach feedback(`BlueprintRoom · ${def.name}`, () => ({
                      id: box.id,
                      name: def.name,
                      occupied: hasPawn,
                      reachable: canEnter,
                      objective: Boolean(box.objective),
                    }))}
                  >
                    <div class="room-title-stack">
                      {#if def.pearlDoor}
                        <span class="door-num">D{def.pearlDoor}</span>
                      {/if}
                      <span class="room-name">{def.name}</span>
                    </div>

                    <span class="room-badges">
                      {#if box.mopUp}
                        <span class="mop-badge"><InlineSymbol id="cover" size="inline" /> Mop Up</span>
                      {/if}
                      {#if box.objective}
                        <span class="obj-badge"><InlineSymbol id="target" size="inline" /> Objective</span>
                      {/if}
                      {#if box.id === "pearl-monitoring-room" && peekCharges > 0}
                        <span class="ability-stamp">PEEK ×{peekCharges}</span>
                      {/if}
                      {#if box.id === "pearl-access-panel" && swapCharges > 0}
                        <span class="ability-stamp">{swapPendingKey ? "PICK 2ND" : "SWAP 2"}</span>
                      {/if}
                      {#if isDoor41}
                        <span class="d41-stamp">LION'S TOOTH</span>
                      {/if}
                    </span>
                  </button>
                {/snippet}
                <p class="room-tip-copy">
                  <RulesCopy
                    text={isDoor41
                      ? "Door 41 slammed onto Records Room: flip Operation LION'S TOOTH {target} target card on the World Map immediately."
                      : def.text}
                  />
                </p>
                {#if refusal && !hasPawn}
                  <p class="refusal-line">{refusal}</p>
                {/if}
              </InspectSlip>
              {#if live && def.entrance && liveEnterOpt}
                <button
                  type="button"
                  class="entrance-threshold-btn primary"
                  data-testid="infiltration-enter"
                  aria-label={`Enter ${site.name}`}
                  onclick={() => {
                    soundscape.playFoley("door-peel");
                    live.session.send(liveEnterOpt.command);
                  }}
                  {@attach feedback("EntranceThresholdAction", () => ({ action: "enter", siteId }))}
                >
                  ▸ Enter
                </button>
              {:else if live && def.entrance && liveExitOpt}
                <button
                  type="button"
                  class="entrance-threshold-btn"
                  data-testid="infiltration-exit"
                  aria-label={`Exit to ${pack.cityById[site.city].name}`}
                  onclick={() => {
                    soundscape.playFoley("door-peel");
                    live.session.send(liveExitOpt.command);
                  }}
                  {@attach feedback("EntranceThresholdAction", () => ({ action: "exit", siteId }))}
                >
                  ◂ Exit
                </button>
              {/if}
            </div>
          {/if}
        {/each}

        <!-- Unified Sealed PEARL Door Flaps (ONE flap per physical dossier door 1..14; animates peel via Stage) -->
        {#if siteId === "pearl"}
          {#each pearlDoorGroups as group (group.door)}
            {@const opened = isDoorOpened(group.door)}
            {@const peeling = peelingDoors.includes(group.door)}
            {#if !opened || peeling}
              {@const entry = doorEntryStatus(group)}
              {@const canEnter = entry.targetRoom !== null}
              {@const peelAmount = peeling ? (sheetStage.poses[`door-${group.door}`]?.peel ?? 0) : 0}
              <div
                class="room-slot door-flap-slot"
                class:peeling
                style:left={`${(group.box.x / layout.viewW) * 100}%`}
                style:top={`${(group.box.y / layout.viewH) * 100}%`}
                style:width={`${(group.box.w / layout.viewW) * 100}%`}
                style:height={`${(group.box.h / layout.viewH) * 100}%`}
                style:opacity={1 - peelAmount}
                style:transform={`perspective(720px) rotateX(${peelAmount * 72}deg) translateY(${-peelAmount * 14}px)`}
              >
                <InspectSlip
                  {palette}
                  stamp={`SEALED DOOR ${group.door}`}
                  headline={`Sealed Door ${group.door}`}
                  tone="refusal"
                  stock="manila"
                  disabled={canEnter}
                >
                  <p class="room-tip-copy">{entry.refusal}</p>
                  {#snippet trigger()}
                    <button
                      type="button"
                      class="door-flap"
                      class:reachable={canEnter}
                      class:deep-fog={!entry.frontier && !canEnter}
                      style:background-image={`url(${doorFlapTexture})`}
                      onclick={() => entry.targetRoom && attemptInfiltrate(entry.targetRoom)}
                      {@attach feedback(`SealedDoor · ${group.door}`, () => ({
                        door: group.door,
                        reachable: canEnter,
                      }))}
                    >
                      <span class="flap-tag">{canEnter ? "OPEN & ENTER" : "SEALED DOOR"}</span>
                      <strong class="flap-num">{group.door}</strong>
                    </button>
                  {/snippet}
                </InspectSlip>
              </div>
            {/if}
          {/each}
        {/if}

        <!-- Persistent Stage-Animated Operative Token(s) (glides cleanly through corridors, supports multi-pawn in live play) -->
        {#if live}
          {#each livePawnsInSite as pawn, pi (pawn.seat)}
            {@const anchor = pawn.active ? pawnPose : pawnAnchorPct(pawn.room)}
            {@const sameRoomBefore = livePawnsInSite.slice(0, pi).filter((p) => p.room === pawn.room).length}
            <div
              class="moving-pawn"
              class:inactive-pawn={!pawn.active}
              data-seat={pawn.seat}
              style:left={`${anchor.x - sameRoomBefore * 4.2}%`}
              style:top={`${anchor.y}%`}
              style:transform={`translate(-50%, -50%) translateY(${pawn.active ? -(pawnPose.lift ?? 0) : 0}px)`}
              aria-label={`${pawn.name} inside ${roomDefById[pawn.room]?.name ?? pawn.room}`}
              {@attach feedback("InfiltrationPawn", () => ({ seat: pawn.seat, room: pawn.room, active: pawn.active }))}
            >
              <AgentPortrait {palette} seat={pawn.seat} size="sm" fill />
            </div>
          {/each}
        {:else}
          <div
            class="moving-pawn"
            style:left={`${pawnPose.x}%`}
            style:top={`${pawnPose.y}%`}
            style:transform={`translate(-50%, -50%) translateY(${-(pawnPose.lift ?? 0)}px)`}
            aria-label="Active operative inside room"
            {@attach feedback("InfiltrationPawn", () => ({ seat: "green", room: pawnRoom }))}
          >
            <AgentPortrait {palette} seat="green" size="sm" fill />
          </div>
        {/if}

        <!-- Security Tokens (facedown on all PEARL corridors until adjacent/peeked) & Square-Grate Hatchways (Rule U) -->
        {#each site.edges as edge (edge.id)}
          {@const a = boxById[edge.a]}
          {@const b = boxById[edge.b]}
          {#if a && b && isEdgeVisible(edge)}
            {@const g = corridorGeometry(edge.id, a, b)}
            {#if edge.hatchway}
              {@const tunneled = isTunnelOpen(edge.id)}
              {@const hRefusal = tunneled ? null : hatchwayRefusal(edge.id)}
              {@const canUnlockHatch = !tunneled && hRefusal === null}
              <div
                class="hatch-anchor"
                style:left={`${(g.mx / layout.viewW) * 100}%`}
                style:top={`${(g.my / layout.viewH) * 100}%`}
              >
                <InspectSlip
                  {palette}
                  stamp={tunneled ? "PEARL TUNNEL" : "HATCHWAY · RULE U"}
                  headline={tunneled ? "Open Tunnel" : canUnlockHatch ? "Unlock Hatchway" : "Sealed Hatchway"}
                  tone={tunneled || canUnlockHatch ? "normal" : "refusal"}
                  stock="manila"
                >
                  <p class="room-tip-copy">
                    {tunneled
                      ? "PEARL Tunnel sticker placed. Click to infiltrate through with 1 City card (Rule S)."
                      : canUnlockHatch
                        ? "Selected City cards sum ≥ 10 keypad. Click to place a PEARL Tunnel sticker."
                        : hRefusal}
                  </p>
                  {#snippet trigger()}
                    <button
                      type="button"
                      class="hatch-node"
                      class:tunneled
                      class:unlockable={canUnlockHatch}
                      aria-label={tunneled ? "Open PEARL Tunnel — click to infiltrate" : canUnlockHatch ? "Unlock Hatchway (keypad sum >= 10)" : "Sealed Hatchway (Rule U)"}
                      onclick={() => handleHatchwayClick(edge.id, edge.a, edge.b)}
                      {@attach feedback("Hatchway", () => ({ edge: edge.id, tunneled, unlockable: canUnlockHatch }))}
                    >
                      <svg class="hatch-grate-svg" viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="2" y="2" width="20" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2.2" />
                        {#if tunneled}
                          <path d="M6 12 H18 M13 7 L18 12 L13 17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                        {:else}
                          <path d="M7 2 V22 M12 2 V22 M17 2 V22 M2 7 H22 M2 12 H22 M2 17 H22" stroke="currentColor" stroke-width="1.6" />
                        {/if}
                      </svg>
                    </button>
                  {/snippet}
                </InspectSlip>
              </div>
            {:else if live}
              {@const liveTokens = liveTokensForEdge(edge.id, edge.securitySlots)}
              <div
                class="token-cluster"
                style:left={`${(g.mx / layout.viewW) * 100}%`}
                style:top={`${(g.my / layout.viewH) * 100}%`}
              >
                {#each liveTokens as tok (tok.id)}
                  {@const flipped = tok.revealed && tok.symbol !== null}
                  {@const sym = tok.symbol ?? FALLBACK_FACEDOWN_SYM}
                  {@const peekable = !flipped && liveRevealTokenOpts.some((o) => o.command.type === "DECIDE" && o.command.answer.t === "reveal-pearl-tokens" && o.command.answer.tokenId === tok.id)}
                  <InspectSlip
                    {palette}
                    stamp={flipped ? `SECURITY · BOX ${tokenBox}` : "FACEDOWN SECURITY"}
                    headline={flipped ? describeSecurityToken(sym) : peekable ? "Reveal Security Token" : "Unrevealed Security"}
                    stock="manila"
                  >
                    <p class="room-tip-copy">
                      {#if !flipped}
                        {peekable
                          ? "Click to flip this Security token face up."
                          : "Facedown until an operative enters an adjacent room."}
                      {:else}
                        {`Requires ${describeSecurityToken(sym)}${livePortableComputer && sym.kind === "keypad" ? " (±1 Portable Computer)" : ""}.`}
                      {/if}
                    </p>
                    {#snippet trigger()}
                      <div class="token-wrap" class:peekable>
                        <SecurityToken
                          {palette}
                          symbol={sym}
                          box={tokenBox}
                          {flipped}
                          matched={flipped && liveMatchesToken(sym)}
                          size={tokenSize}
                          onclick={() => handleLiveTokenClick(tok.id)}
                        />
                      </div>
                    {/snippet}
                  </InspectSlip>
                {/each}
              </div>
            {:else}
              {@const tokens = tokensForEdge(edge.id, edge.securitySlots)}
              <div
                class="token-cluster"
                style:left={`${(g.mx / layout.viewW) * 100}%`}
                style:top={`${(g.my / layout.viewH) * 100}%`}
              >
                {#each tokens as tok, ti (ti)}
                  {@const key = tokenKey(edge.id, ti)}
                  {@const flipped = Boolean(revealedTokens[key])}
                  {@const matched = flipped && oracle.matchesToken(selectedCardIndices, tok)}
                  {@const peekable = !flipped && peekCharges > 0}
                  {@const swappable = flipped && swapCharges > 0}
                  <InspectSlip
                    {palette}
                    stamp={flipped ? `SECURITY · BOX ${tokenBox}` : "FACEDOWN SECURITY"}
                    headline={flipped ? describeSecurityToken(tok) : peekable ? "Monitoring Room Peek" : "Unrevealed Security"}
                    stock="manila"
                  >
                    <p class="room-tip-copy">
                      {#if !flipped}
                        {peekable
                          ? `Monitoring Room (${peekCharges} remaining): click to turn this token face up.`
                          : "Facedown until an operative enters an adjacent room or uses PEARL Monitoring Room."}
                      {:else if swappable}
                        {swapPendingKey === key
                          ? "Selected for Access Panel swap — click a second faceup token (or click again to cancel)."
                          : swapPendingKey
                            ? "Click to swap this Security token with the picked token."
                            : "Access Panel active: click any 2 faceup Security tokens to swap them."}
                      {:else}
                        {`Requires ${describeSecurityToken(tok)}${portableComputer && tok.kind === "keypad" ? " (±1 Portable Computer)" : ""}.`}
                      {/if}
                    </p>
                    {#snippet trigger()}
                      <div
                        class="token-wrap"
                        class:peekable
                        class:swappable
                        class:swap-picked={swapPendingKey === key}
                      >
                        <SecurityToken
                          {palette}
                          symbol={tok}
                          box={tokenBox}
                          {flipped}
                          matched={swapCharges > 0 ? false : matched}
                          size={tokenSize}
                          onclick={() => handleTokenClick(edge.id, ti, tok)}
                        />
                      </div>
                    {/snippet}
                  </InspectSlip>
                {/each}
              </div>
            {/if}
          {/if}
        {/each}
      </div>
    </div>

    <!-- Multi-Selectable CityCard Hand Spread directly on the Walnut Desk Edge -->
    <div
      class="desk-hand-spread"
      role="group"
      aria-label="Hand cards laid on desk for Rule R corridor matching and Rule U hatchways"
      {@attach feedback("InfiltrationHandSpread", () => ({
        live: Boolean(live),
        selectedCount: live ? liveSelectedCardIds.length : selectedCardIndices.length,
        portableComputer: livePortableComputer,
      }))}
    >
      {#if live}
        {#each liveHandCityCards as card, idx (card.cardId)}
          <button
            type="button"
            class="hand-card-slip"
            style:--tilt={`${(idx - Math.floor(liveHandCityCards.length / 2)) * 1.1}deg`}
            aria-pressed={liveSelectedCardIds.includes(card.cardId)}
            aria-label={`Toggle ${card.name} (Keypad ${card.keypad})`}
            onclick={() => toggleLiveCard(card.cardId)}
            data-testid={`infiltration-card-${card.cityId}`}
          >
            <CityCard {palette} {mapBase} city={card.cityId} size="xs" fill />
          </button>
        {:else}
          <span class="bp-status-note">No City cards currently in {agentRoster[liveActivePassport].surname}'s hand.</span>
        {/each}
      {:else}
        {#each SAMPLE_INFILTRATION_HAND as card, idx (card.cityId)}
          <button
            type="button"
            class="hand-card-slip"
            style:--tilt={`${(idx - 2) * 1.1}deg`}
            aria-pressed={selectedCardIndices.includes(idx)}
            aria-label={`Toggle ${card.name} (Keypad ${card.keypad}) for Rule R or Hatchway`}
            onclick={() => toggleHandCard(idx)}
          >
            <CityCard {palette} {mapBase} city={card.cityId} size="xs" fill />
          </button>
        {/each}
      {/if}
    </div>
  </div>
</DeskSurface>

<style>
  .stage {
    width: min(70rem, calc(100vw - 2.5rem));
    display: grid;
    gap: var(--space-2);
    max-width: 72rem;
    margin-inline: auto;
  }

  .sheet-margin-controls {
    position: absolute;
    top: 1.35cqw;
    right: 2.2cqw;
    z-index: var(--z-hud);
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .sheet-margin-controls .aside-tab {
    position: static;
  }

  .sheet-margin-note {
    padding: var(--space-1) var(--space-2);
    border: 1.2px solid var(--signal-attention);
    background: color-mix(in srgb, var(--surface-blueprint-deep) 94%, var(--surface-desk));
    color: var(--signal-attention);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .obj-cta-tab {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .entrance-threshold-btn {
    position: absolute;
    left: 0.38rem;
    bottom: 0.34rem;
    z-index: var(--z-hud);
    padding: var(--space-1) var(--space-2);
    border: 1.5px solid var(--border-blueprint);
    background: color-mix(in srgb, var(--surface-blueprint-deep) 95%, var(--surface-desk));
    color: var(--ink-blueprint);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    white-space: nowrap;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .entrance-threshold-btn.primary {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .entrance-threshold-btn:hover {
    border-color: var(--signal-attention);
  }

  .inactive-pawn {
    opacity: 0.82;
  }

  .viewport-frame {
    position: relative;
    overflow: hidden;
  }

  .aside-tab {
    position: absolute;
    z-index: var(--z-hud);
    padding: var(--space-1) var(--space-2);
    border: 1.5px solid var(--border-blueprint);
    background: color-mix(in srgb, var(--surface-blueprint-deep) 94%, var(--surface-desk));
    color: var(--ink-blueprint);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .sheet-aside-tab {
    top: 1.35cqw;
    right: 2.2cqw;
  }

  .return-tab {
    top: 0.65rem;
    right: 0.65rem;
  }

  .aside-tab:hover,
  .aside-tab[aria-pressed="true"] {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .under-map {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .map-plate {
    position: relative;
    height: 100%;
    width: auto;
    max-width: 100%;
    max-height: 100%;
    box-shadow: var(--shadow-document);
  }

  .map-plate img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .host-pin {
    position: absolute;
    transform: translate(-50%, -50%);
  }

  .pin-ring {
    display: block;
    width: 1.65rem;
    height: 1.65rem;
    border-radius: 50%;
    border: 3px solid var(--signal-attention);
    box-shadow: 0 0 0 3px var(--ink-paper);
  }

  .host-callout {
    position: absolute;
    top: 0.75rem;
    left: 0.75rem;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1-5) var(--space-3);
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1.5px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    box-shadow: var(--shadow-slip);
  }

  .blueprint-sheet {
    position: relative;
    container-type: inline-size;
    width: min(100%, calc(62vh * var(--sheet-aspect, 1.97)));
    margin: 0 auto;
    background-size: cover;
    background-position: center;
    box-shadow: var(--shadow-document);
    border: 1px solid var(--border-blueprint);
    transform-origin: center;
  }

  .blueprint-sheet.stepped-aside {
    pointer-events: none;
  }

  .sheet-titleblock {
    position: absolute;
    top: 1.75cqw;
    left: 2.3cqw;
    max-width: 66%;
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    pointer-events: none;
  }

  .sheet-kicker {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.05em;
    color: var(--ink-blueprint);
    opacity: 0.9;
    white-space: nowrap;
  }

  h2 {
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-blueprint);
    white-space: nowrap;
  }

  .corridors {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .edge-corridor {
    stroke: var(--ink-blueprint);
    stroke-width: 4;
    opacity: 0.86;
  }

  .jamb-dot {
    fill: var(--surface-blueprint-deep);
    stroke: var(--ink-blueprint);
    stroke-width: 2;
  }

  .edge-hatch {
    stroke: var(--signal-classified);
    stroke-width: 3;
    stroke-dasharray: 6 5;
    opacity: 0.92;
  }

  .edge-tunnel {
    stroke: var(--signal-attention);
    stroke-width: 5.5;
  }

  .barbed-line {
    stroke: var(--signal-espionage-deep);
    stroke-width: 2.6;
  }

  .barbed-cross {
    stroke: var(--signal-espionage);
    stroke-width: 2.1;
  }

  .room-slot {
    position: absolute;
  }

  .door-flap-slot {
    z-index: var(--z-dock);
    transform-origin: top center;
  }

  .door-flap-slot.peeling {
    pointer-events: none;
  }

  .room-slot :global(.inspect-anchor) {
    display: block;
    width: 100%;
    height: 100%;
  }

  .room-box {
    position: relative;
    width: 100%;
    height: 100%;
    padding: var(--space-1-5) var(--space-2);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: flex-start;
    text-align: left;
    border: 2px solid var(--ink-blueprint);
    outline: 1px solid color-mix(in srgb, var(--ink-blueprint) 42%, transparent);
    outline-offset: -5px;
    background: color-mix(in srgb, var(--ink-blueprint) 14%, var(--surface-blueprint-deep));
    color: var(--ink-blueprint);
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .room-box:hover {
    border-color: var(--ink-blueprint);
    background: color-mix(in srgb, var(--ink-blueprint) 22%, var(--surface-blueprint-deep));
  }

  .room-box.reachable:hover {
    border-color: var(--signal-attention);
  }

  .room-box.entrance {
    border-width: 3px;
    border-style: double;
  }

  .room-box.objective {
    border-color: var(--signal-classified);
    background: var(--surface-blueprint-deep);
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--signal-classified) 55%, transparent);
  }

  .room-box.occupied {
    box-shadow: 0 0 0 2.5px var(--ink-blueprint);
  }

  .room-box.reachable {
    border-color: var(--signal-attention);
    box-shadow:
      0 0 0 2.5px var(--signal-attention),
      0 0 12px var(--signal-attention-halo);
  }

  .room-box.door41 {
    background: color-mix(in srgb, var(--surface-manila) 90%, var(--signal-espionage));
    border-color: var(--signal-espionage);
    color: var(--ink-paper);
  }

  .room-title-stack {
    display: grid;
    gap: var(--space-0-5);
    width: 100%;
    min-width: 0;
  }

  .door-num {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    line-height: 1;
    opacity: 0.86;
  }

  .room-name {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    line-height: 1.06;
    max-width: 100%;
  }

  .room-badges {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .mop-badge,
  .obj-badge,
  .ability-stamp,
  .d41-stamp {
    display: inline-flex;
    align-items: center;
    gap: var(--space-0-5);
    padding: var(--space-0-5) var(--space-1-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    border: 1px solid var(--border-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
  }

  .ability-stamp {
    border-color: var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .d41-stamp {
    border-color: var(--signal-espionage);
    color: var(--signal-espionage-deep);
  }

  .moving-pawn {
    position: absolute;
    z-index: var(--z-pick);
    width: clamp(1.75rem, 2.75cqw, 2.25rem);
    height: clamp(1.75rem, 2.75cqw, 2.25rem);
    border-radius: 50%;
    overflow: hidden;
    border: 2.5px solid var(--seat-green);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-lifted);
    pointer-events: none;
  }

  .moving-pawn[data-seat="black"] {
    border-color: var(--seat-black);
  }

  .moving-pawn[data-seat="green"] {
    border-color: var(--seat-green);
  }

  .moving-pawn[data-seat="pink"] {
    border-color: var(--seat-pink);
  }

  .moving-pawn[data-seat="white"] {
    border-color: var(--seat-white);
  }

  /* Unified Sealed PEARL Door Flap: canvas-textured perforated blueprint cardstock concealing hidden rooms */
  .door-flap {
    width: 100%;
    height: 100%;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: var(--space-0-5);
    border: 2px dashed var(--border-blueprint);
    background-color: var(--surface-blueprint-deep);
    background-size: 100% 100%;
    color: var(--ink-blueprint);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--ink-blueprint) 22%, transparent), var(--shadow-slip);
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .door-flap.deep-fog {
    opacity: 0.74;
    border-style: dotted;
  }

  .door-flap.reachable {
    opacity: 1;
    border-style: solid;
    border-color: var(--signal-attention);
    box-shadow:
      0 0 0 2.5px var(--signal-attention),
      0 0 12px var(--signal-attention-halo);
    color: var(--signal-attention);
  }

  .door-flap:hover {
    border-color: var(--ink-blueprint);
  }

  .door-flap.reachable:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .flap-tag {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.05em;
  }

  .flap-num {
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    line-height: 1;
  }

  .token-cluster {
    position: absolute;
    transform: translate(-50%, -50%);
    display: flex;
    gap: var(--space-1);
    z-index: var(--z-ring);
  }

  .token-wrap {
    border-radius: 50%;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .token-wrap.peekable,
  .token-wrap.swappable {
    box-shadow:
      0 0 0 2.5px var(--signal-attention),
      0 0 10px var(--signal-attention-halo);
  }

  .token-wrap.swap-picked {
    transform: scale(1.16);
    outline: 2.5px dashed var(--ink-blueprint);
    outline-offset: 3px;
    box-shadow:
      0 0 0 3px var(--signal-attention),
      0 0 14px var(--signal-attention-halo);
  }

  .hatch-anchor {
    position: absolute;
    transform: translate(-50%, -50%);
    z-index: var(--z-ring);
  }

  .hatch-node {
    display: grid;
    place-items: center;
    width: 1.72rem;
    height: 1.72rem;
    padding: var(--space-0-5);
    border: 1.8px solid var(--ink-blueprint);
    border-radius: 3px;
    background: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .hatch-grate-svg {
    width: 100%;
    height: 100%;
    display: block;
  }

  .hatch-node.unlockable,
  .hatch-node.tunneled {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
    box-shadow:
      0 0 0 2px var(--signal-attention),
      0 0 10px var(--signal-attention-halo);
  }

  .room-tip-copy {
    margin: 0;
  }

  .refusal-line {
    margin: var(--space-1) 0 0;
    padding-top: var(--space-1);
    border-top: 1px dashed var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .desk-hand-spread {
    display: flex;
    justify-content: center;
    align-items: flex-end;
    gap: var(--space-3);
    padding: var(--space-0-5) 0 0;
  }

  .hand-card-slip {
    padding: 0;
    border: 0;
    background: none;
    border-radius: 6px;
    cursor: pointer;
    transform: rotate(var(--tilt, 0deg));
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .hand-card-slip:hover {
    transform: translateY(-5px) rotate(0deg);
  }

  .hand-card-slip[aria-pressed="true"] {
    transform: translateY(-8px) rotate(0deg) scale(1.04);
    box-shadow:
      0 0 0 2.5px var(--signal-attention),
      0 0 12px var(--signal-attention-halo);
  }
</style>
