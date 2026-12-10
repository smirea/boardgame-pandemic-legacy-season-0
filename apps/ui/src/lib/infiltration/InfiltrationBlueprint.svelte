<script lang="ts">
  import { pack } from "@repo/game";
  import type { InfiltrationSiteId, PearlDoorNumber, RoomId, SecuritySymbol } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { CITY_POS, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import { paintMap } from "#lib/board/mapTexture.ts";
  import { makeCanvas, paperGrain } from "#lib/board/paint.ts";
  import CityCard from "#lib/cards/CityCard.svelte";
  import { Stage } from "#lib/motion/stage.svelte.ts";
  import SecurityToken from "#lib/pieces/SecurityToken.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import {
    cardSatisfiesToken,
    cardsSatisfyTokens,
    corridorGeometry,
    describeSecurityToken,
    SAMPLE_INFILTRATION_HAND,
    securityTokensForEdge,
    SITE_LAYOUTS,
    type RoomBox,
  } from "./blueprintLayout.ts";

  export type InfiltrationStagePreset = "fresh" | "mid-raid" | "revealed";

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
  }: Props = $props();

  const site = $derived(pack.sites[siteId]);
  const layout = $derived(SITE_LAYOUTS[siteId]);
  const roomDefById = $derived(Object.fromEntries(site.rooms.map((r) => [r.id, r])));
  const boxById = $derived(Object.fromEntries(layout.rooms.map((r) => [r.id, r])) as Record<RoomId, RoomBox>);

  let stepAside = $state(false);
  let selectedCardIndices = $state<number[]>([0]);
  let pawnRoom = $state<RoomId>("pearl-entrance");
  let openedPearlDoors = $state<number[]>([1]);
  let revealedTokens = $state<Record<string, boolean>>({});
  let tokenOverrides = $state<Record<string, SecuritySymbol>>({});
  let tunnels = $state<Record<string, boolean>>({});
  let peekCharges = $state(0);
  let swapPendingKey = $state<string | null>(null);
  let swapCharges = $state(0);
  let statusNotice = $state<string>("Entered site: adjacent corridor Security tokens flipped face up.");

  // Drive Step-Aside blueprint sheet motion through the shared `Stage`/`Sequence` engine.
  const sheetStage = new Stage();
  sheetStage.add("blueprint", { tx: 0, rot: 0, scale: 1, mapFade: 0 });
  let rafId = 0;
  let lastTick = 0;

  function driveStage() {
    const tick = (now: number) => {
      const dt = lastTick ? Math.min(120, now - lastTick) : 16;
      lastTick = now;
      if (sheetStage.tick(dt)) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
        lastTick = 0;
      }
    };
    if (!rafId) {
      lastTick = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }
  sheetStage.onwake = driveStage;
  onDestroy(() => {
    sheetStage.onwake = null;
    if (rafId) cancelAnimationFrame(rafId);
  });

  function toggleStepAside() {
    stepAside = !stepAside;
    sheetStage.play({
      name: stepAside ? "Slide blueprint aside to inspect World Map" : "Draw blueprint back over desk",
      steps: [
        {
          move: "blueprint",
          to: stepAside ? { tx: 78, rot: 2.2, scale: 0.92, mapFade: 1 } : { tx: 0, rot: 0, scale: 1, mapFade: 0 },
          ms: 340,
          ease: "glide",
          as: stepAside ? "slides right across the map" : "centers back over the table",
        },
      ],
    });
  }

  const sheetPose = $derived(sheetStage.poses.blueprint!);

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

  // Re-initialize strictly legal hidden-vs-revealed state whenever the site or stage preset changes.
  $effect(() => {
    const curSite = site;
    const preset = stagePreset;
    peekCharges = 0;
    swapCharges = 0;
    swapPendingKey = null;
    tokenOverrides = {};
    tunnels = {};

    if (curSite.id === "pearl") {
      if (preset === "fresh") {
        pawnRoom = "pearl-entrance";
        openedPearlDoors = [1];
        revealedTokens = revealTokensTouchingRooms(["pearl-entrance"], {});
        statusNotice = "PEARL Entrance (Door 1): Doors 2–14 sealed & hidden. Select cards to infiltrate adjacent Door 2 or Door 6.";
      } else if (preset === "mid-raid") {
        pawnRoom = "pearl-monitoring-room";
        openedPearlDoors = [1, 2, 3, 6, 7, 8];
        revealedTokens = revealTokensTouchingRooms(
          ["pearl-entrance", "pearl-gatehouse", "pearl-loading-dock", "pearl-courtyard", "pearl-monitoring-room"],
          {},
        );
        peekCharges = 2;
        statusNotice = "Monitoring Room (Door 7): Doors 4–5 & 9–14 remain sealed. Click any 2 facedown Security tokens to peek.";
      } else {
        pawnRoom = "pearl-directors-office";
        openedPearlDoors = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
        const allRevealed: Record<string, boolean> = {};
        for (const edge of curSite.edges) {
          for (let i = 0; i < edge.securitySlots; i++) {
            allRevealed[tokenKey(edge.id, i)] = true;
          }
        }
        revealedTokens = allRevealed;
        tunnels = { [`${curSite.id}:p-h1`]: true };
        statusNotice = "Full PEARL Blueprint revealed (all 14 areas uncovered, 1 hatchway tunnel open).";
      }
    } else {
      pawnRoom = curSite.entrance;
      openedPearlDoors = [1];
      if (preset === "revealed") {
        const allRevealed: Record<string, boolean> = {};
        for (const edge of curSite.edges) {
          for (let i = 0; i < edge.securitySlots; i++) {
            allRevealed[tokenKey(edge.id, i)] = true;
          }
        }
        revealedTokens = allRevealed;
        statusNotice = `${curSite.name}: all corridor Security tokens revealed for inspection.`;
      } else {
        // Fresh & Mid-Raid on Ops cards: ONLY corridors touching Entrance start face up!
        revealedTokens = revealTokensTouchingRooms([curSite.entrance], {});
        statusNotice = `${curSite.name} Entrance: adjacent Security tokens flipped face up; deeper corridors stay facedown until entered.`;
      }
    }

    // Optional scripted overrides (used by TrailerStage choreography).
    if (controlledOpenedDoors !== undefined) {
      openedPearlDoors = Array.from({ length: controlledOpenedDoors }, (_, i) => i + 1);
    }
    if (controlledPawnRoom !== undefined) pawnRoom = controlledPawnRoom;
    if (controlledRevealedTokens !== undefined) revealedTokens = controlledRevealedTokens;
    if (controlledTunnels !== undefined) tunnels = controlledTunnels;
    if (controlledHandIndex !== undefined) selectedCardIndices = [controlledHandIndex];
  });

  const selectedCards = $derived(selectedCardIndices.map((idx) => SAMPLE_INFILTRATION_HAND[idx]!));
  const selectedKeypadSum = $derived(selectedCards.reduce((sum, c) => sum + c.keypad, 0));

  function toggleHandCard(idx: number) {
    if (selectedCardIndices.includes(idx)) {
      selectedCardIndices = selectedCardIndices.length > 1 ? selectedCardIndices.filter((i) => i !== idx) : selectedCardIndices;
    } else {
      selectedCardIndices = [...selectedCardIndices, idx].toSorted((a, b) => a - b);
    }
  }

  function isRoomUnlocked(roomId: RoomId): boolean {
    if (siteId !== "pearl") return true;
    const def = roomDefById[roomId];
    return !def?.pearlDoor || openedPearlDoors.includes(def.pearlDoor);
  }

  function tokensForEdge(edgeId: string, slots: number): SecuritySymbol[] {
    const base = securityTokensForEdge(edgeId, slots, siteId);
    return base.map((sym, i) => tokenOverrides[tokenKey(edgeId, i)] ?? sym);
  }

  function edgeBetween(a: RoomId, b: RoomId) {
    return site.edges.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a)) ?? null;
  }

  function canInfiltrateTo(targetRoom: RoomId): { ok: boolean; reason?: string } {
    if (targetRoom === pawnRoom) return { ok: false, reason: "Already inside this room." };
    const edge = edgeBetween(pawnRoom, targetRoom);
    if (!edge) return { ok: false, reason: "Must move across a directly connected corridor or tunneled hatchway." };
    if (edge.hatchway) {
      if (!tunnels[`${siteId}:${edge.id}`]) {
        return { ok: false, reason: "Sealed hatchway: discard City cards totaling ≥10 keypad on the hatch first (Rule U)." };
      }
      if (selectedCards.length < 1) {
        return { ok: false, reason: "Select 1 City card to infiltrate through an open Tunnel (Rule S)." };
      }
      return { ok: true };
    }
    const tokens = tokensForEdge(edge.id, edge.securitySlots);
    const anyHidden = tokens.some((_, i) => !revealedTokens[tokenKey(edge.id, i)]);
    if (anyHidden) return { ok: false, reason: "Corridor Security tokens must be revealed first." };
    if (!cardsSatisfyTokens(selectedCards, tokens, portableComputer)) {
      const needed = tokens.map(describeSecurityToken).join(" + ");
      return { ok: false, reason: `Reveal cards matching ${needed} (Rule R) to infiltrate.` };
    }
    return { ok: true };
  }

  function attemptInfiltrate(targetRoom: RoomId) {
    const check = canInfiltrateTo(targetRoom);
    if (!check.ok) {
      statusNotice = check.reason ?? "Cannot infiltrate into that room.";
      return;
    }

    const def = roomDefById[targetRoom]!;
    let openedText = "";
    if (siteId === "pearl" && def.pearlDoor && !openedPearlDoors.includes(def.pearlDoor)) {
      openedPearlDoors = [...openedPearlDoors, def.pearlDoor];
      const doorRooms = pack.sites.pearl.rooms.filter((r) => r.pearlDoor === def.pearlDoor);
      openedText = `Peeled Sealed Door ${def.pearlDoor} (${doorRooms.map((r) => r.name).join(" & ")})! `;
    }

    pawnRoom = targetRoom;
    revealedTokens = revealTokensTouchingRooms([targetRoom], revealedTokens);

    if (targetRoom === "pearl-monitoring-room") {
      peekCharges = 2;
      statusNotice = `${openedText}Entered Monitoring Room: click any 2 facedown Security tokens on the blueprint to reveal them.`;
    } else if (targetRoom === "pearl-access-panel") {
      swapCharges = 1;
      swapPendingKey = null;
      statusNotice = `${openedText}Entered Access Panel: click any 2 faceup Security tokens to swap them.`;
    } else if (targetRoom === "pearl-holding-cells") {
      statusNotice = `${openedText}Entered Holding Cells — immediate ambush: scratch 3 Cover pips!`;
    } else if (targetRoom === "hq-security") {
      statusNotice = `${openedText}Entered Security — immediate trigger: scratch 1 Cover pip!`;
    } else if (targetRoom === "pearl-loading-dock") {
      statusNotice = `${openedText}Entered Loading Dock: you may take 1 card under a Disrupt Trial objective (triggers Debrief 105).`;
    } else {
      statusNotice = `${openedText}Infiltrated ${def.name}. Adjacent Security tokens flipped face up.`;
    }
  }

  function handleHatchwayClick(edgeId: string, a: RoomId, b: RoomId) {
    const key = `${siteId}:${edgeId}`;
    if (tunnels[key]) {
      const dest = pawnRoom === a ? b : pawnRoom === b ? a : null;
      if (dest) attemptInfiltrate(dest);
      else statusNotice = "Tunnel open: move into either adjoining room to infiltrate through it.";
      return;
    }
    if (pawnRoom !== a && pawnRoom !== b) {
      statusNotice = "Move into a room adjacent to this hatchway before unlocking it (Rule U).";
      return;
    }
    if (selectedKeypadSum < 10) {
      statusNotice = `Hatchway requires discarding City cards with keypad total ≥ 10 (currently ${selectedKeypadSum}). Select another card below.`;
      return;
    }
    tunnels = { ...tunnels, [key]: true };
    statusNotice = `Unlocked Hatchway (keypad total ${selectedKeypadSum} ≥ 10) — PEARL Tunnel sticker placed! Click the adjacent room or door to infiltrate.`;
  }

  function handleTokenClick(edgeId: string, idx: number, sym: SecuritySymbol) {
    const key = tokenKey(edgeId, idx);
    const isRevealed = Boolean(revealedTokens[key]);

    // Legal Monitoring Room peek: flip up to 2 facedown Security tokens anywhere in PEARL.
    if (!isRevealed) {
      if (peekCharges > 0) {
        revealedTokens = { ...revealedTokens, [key]: true };
        peekCharges -= 1;
        statusNotice = `Monitoring Room peek revealed ${describeSecurityToken(sym)} (${peekCharges} peek${peekCharges === 1 ? "" : "s"} remaining).`;
      } else {
        statusNotice = "Facedown Security token: enter an adjacent room (or use PEARL Monitoring Room) to reveal it.";
      }
      return;
    }

    // Legal Access Panel swap: swap any 2 faceup Security tokens.
    if (swapCharges > 0) {
      if (!swapPendingKey) {
        swapPendingKey = key;
        statusNotice = `Access Panel: selected ${describeSecurityToken(sym)}. Click a second faceup Security token to swap.`;
      } else if (swapPendingKey === key) {
        swapPendingKey = null;
        statusNotice = "Access Panel swap cancelled.";
      } else {
        const prevKey = swapPendingKey;
        const [_, prevEdgeId, prevIdxStr] = prevKey.split(":");
        const prevIdx = Number(prevIdxStr);
        const prevEdge = site.edges.find((e) => e.id === prevEdgeId);
        if (prevEdge) {
          const prevSym = tokensForEdge(prevEdge.id, prevEdge.securitySlots)[prevIdx]!;
          tokenOverrides = { ...tokenOverrides, [prevKey]: sym, [key]: prevSym };
          swapPendingKey = null;
          swapCharges -= 1;
          statusNotice = `Access Panel swapped ${describeSecurityToken(prevSym)} ↔ ${describeSecurityToken(sym)}.`;
        }
      }
      return;
    }

    statusNotice = `Faceup Security token: requires ${describeSecurityToken(sym)}${portableComputer && sym.kind === "keypad" ? " (±1 with Portable Computer)" : ""}.`;
  }

  // Check whether an edge touches at least one unlocked room (corridors between two sealed PEARL doors stay completely hidden!).
  function isEdgeVisible(edge: (typeof site.edges)[number]): boolean {
    return isRoomUnlocked(edge.a) || isRoomUnlocked(edge.b);
  }

  // Check whether a sealed PEARL door is adjacent to at least one unlocked room (hidden deeper doors stay completely sealed in fog!).
  function isDoorReachableByFrontier(roomId: RoomId): boolean {
    if (isRoomUnlocked(roomId)) return true;
    return site.edges.some(
      (e) => (e.a === roomId && isRoomUnlocked(e.b)) || (e.b === roomId && isRoomUnlocked(e.a)),
    );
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
    paint.fillRect(0, 0, w, 20);
    paint.fillRect(0, h - 20, w, 20);
    paint.fillRect(0, 0, 20, h);
    paint.fillRect(w - 20, 0, 20, h);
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
    paint.moveTo(22, 64);
    paint.lineTo(w - 22, 64);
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

  const tokenSize = $derived(siteId === "pearl" ? "2.4cqw" : "2.85cqw");
  const tokenBox = $derived<"0003" | "0006">(siteId === "pearl" ? "0003" : "0006");
  const door41Allowed = $derived(siteId === "pearl" && door41Slammed && openedPearlDoors.includes(8 as PearlDoorNumber));
</script>

<DeskSurface {palette}>
  <div
    class="stage"
    {@attach feedback("InfiltrationStage", () => ({
      siteId,
      stagePreset,
      openedPearlDoors,
      door41Allowed,
      stepAside,
      pawnRoom,
      peekCharges,
      selectedKeypadSum,
    }))}
  >
    <div class="viewport-frame">
      <!-- Real painted cartographic World Map resting underneath the cyanotype blueprint -->
      <div class="under-map" style:opacity={sheetPose.mapFade} aria-hidden={!stepAside}>
        <div class="map-plate">
          <img src={paintedWorldMapUrl} alt="Cartographic World Map underneath blueprint" />
          <div class="host-pin" style:left={`${hostPinPct.x}%`} style:top={`${hostPinPct.y}%`}>
            <span class="pin-ring"></span>
          </div>
          <div class="host-callout">
            <InlineSymbol id={site.requiredAffiliation} size="1.05rem" />
            <span>HOST: <strong>{site.city.replace("-", " ").toUpperCase()}</strong> · {site.name}</span>
          </div>
        </div>
      </div>

      {#if showAsideTab}
        <button type="button" class="aside-tab" aria-pressed={stepAside} onclick={toggleStepAside}>
          {stepAside ? "Return to Blueprint" : "Step Aside to World Map"}
        </button>
      {/if}

      <div
        class="blueprint-sheet"
        class:stepped-aside={stepAside}
        style:--sheet-aspect={`${layout.viewW / layout.viewH}`}
        style:aspect-ratio={`${layout.viewW} / ${layout.viewH}`}
        style:background-image={`url(${blueprintBackdrop})`}
        style:transform={`translateX(${sheetPose.tx}%) rotate(${sheetPose.rot}deg) scale(${sheetPose.scale})`}
      >
        <div class="sheet-titleblock">
          <span class="sheet-kicker">INFILTRATION BLUEPRINT · {layout.sheetCode}</span>
          <h2>
            <InlineSymbol id={site.requiredAffiliation} size="1.05em" />
            <span>{site.name}</span>
          </h2>
        </div>

        <svg class="corridors" viewBox={`0 0 ${layout.viewW} ${layout.viewH}`} aria-hidden="true">
          {#each site.edges as edge (edge.id)}
            {@const a = boxById[edge.a]}
            {@const b = boxById[edge.b]}
            {#if a && b && isEdgeVisible(edge)}
              {@const g = corridorGeometry(a, b)}
              {#if edge.hatchway}
                {@const tunneled = Boolean(tunnels[`${siteId}:${edge.id}`])}
                <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} class={tunneled ? "edge-tunnel" : "edge-hatch"} />
              {:else}
                <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} class="edge-corridor" />
                <circle cx={g.x1} cy={g.y1} r="4.5" class="jamb-dot" />
                <circle cx={g.x2} cy={g.y2} r="4.5" class="jamb-dot" />
              {/if}
            {/if}
          {/each}
        </svg>

        <!-- Drafted Cyanotype Rooms: Strictly Hidden Sealed Doors vs Revealed Open Rooms -->
        {#each layout.rooms as box (box.id)}
          {@const def = roomDefById[box.id]!}
          {@const unlocked = isRoomUnlocked(box.id)}
          {@const hasPawn = pawnRoom === box.id}
          {@const canEnter = canInfiltrateTo(box.id).ok}
          {@const frontier = isDoorReachableByFrontier(box.id)}
          {@const isDoor41 = box.id === "pearl-records-room" && door41Allowed}
          <div
            class="room-slot"
            style:left={`${(box.x / layout.viewW) * 100}%`}
            style:top={`${(box.y / layout.viewH) * 100}%`}
            style:width={`${(box.w / layout.viewW) * 100}%`}
            style:height={`${(box.h / layout.viewH) * 100}%`}
          >
            {#if unlocked}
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
                  >
                    <span class="room-head">
                      <span class="room-name">{def.name}</span>
                      {#if def.pearlDoor}
                        <span class="door-num">D{def.pearlDoor}</span>
                      {/if}
                    </span>

                    <span class="room-badges">
                      {#if box.mopUp}
                        <span class="mop-badge"><InlineSymbol id="cover" size="0.9em" /> Mop Up</span>
                      {/if}
                      {#if box.objective}
                        <span class="obj-badge"><InlineSymbol id="target" size="0.9em" /> Objective</span>
                      {/if}
                      {#if isDoor41}
                        <span class="d41-stamp">LION'S TOOTH LAUNCH SITE</span>
                      {/if}
                    </span>

                    {#if hasPawn}
                      <span class="pawn-chip" aria-label="Active operative inside room">
                        <AgentPortrait {palette} seat="green" width={48} height={58} />
                      </span>
                    {/if}
                  </button>
                {/snippet}
                <p class="room-tip-copy">
                  {isDoor41
                    ? "Door 41 slammed onto Records Room: flip Operation LION'S TOOTH target card on the World Map immediately."
                    : def.text}
                </p>
              </InspectSlip>
            {:else}
              <!-- Sealed PEARL Door: ZERO room name, ZERO badges, ZERO spoilers revealed until legally infiltrated! -->
              <InspectSlip
                {palette}
                stamp={`SEALED AREA ${def.pearlDoor}`}
                headline={canEnter ? `Infiltrate & Open Door ${def.pearlDoor}` : `Sealed Door ${def.pearlDoor}`}
                stock="manila"
              >
                <p class="room-tip-copy">
                  {canEnter
                    ? `Corridor Security matched! Click Door ${def.pearlDoor} to infiltrate and peel open this sealed PEARL area.`
                    : frontier
                      ? `Contents classified until an operative legally crosses the Security corridor (or tunneled hatchway) into Door ${def.pearlDoor}.`
                      : `Deep sealed PEARL area — inaccessible until adjoining areas are uncovered.`}
                </p>
                {#snippet trigger()}
                  <button
                    type="button"
                    class="door-flap"
                    class:reachable={canEnter}
                    class:deep-fog={!frontier}
                    onclick={() => attemptInfiltrate(box.id)}
                  >
                    <span class="flap-tag">{canEnter ? "OPEN & ENTER" : "SEALED DOOR"}</span>
                    <strong class="flap-num">{def.pearlDoor}</strong>
                  </button>
                {/snippet}
              </InspectSlip>
            {/if}
          </div>
        {/each}

        <!-- Security Tokens (strictly hidden facedown vs revealed faceup) & Hatchways (Rule U >= 10) -->
        {#each site.edges as edge (edge.id)}
          {@const a = boxById[edge.a]}
          {@const b = boxById[edge.b]}
          {#if a && b && isEdgeVisible(edge)}
            {@const g = corridorGeometry(a, b)}
            {#if edge.hatchway}
              {@const tunneled = Boolean(tunnels[`${siteId}:${edge.id}`])}
              {@const adjacentToPawn = pawnRoom === edge.a || pawnRoom === edge.b}
              {@const canUnlockHatch = !tunneled && adjacentToPawn && selectedKeypadSum >= 10}
              <button
                type="button"
                class="hatch-node"
                class:tunneled
                class:unlockable={canUnlockHatch}
                style:left={`${(g.mx / layout.viewW) * 100}%`}
                style:top={`${(g.my / layout.viewH) * 100}%`}
                aria-label={tunneled ? "Infiltrate through PEARL Tunnel" : "Unlock Hatchway (discard keypad sum >= 10)"}
                onclick={() => handleHatchwayClick(edge.id, edge.a, edge.b)}
              >
                {tunneled ? "TUNNEL" : canUnlockHatch ? "UNLOCK ≥10" : "HATCH"}
              </button>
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
                  {@const matched =
                    flipped && selectedCards.some((card) => cardSatisfiesToken(card, tok, portableComputer))}
                  {@const peekable = !flipped && peekCharges > 0}
                  <div class="token-wrap" class:peekable class:swap-picked={swapPendingKey === key}>
                    <SecurityToken
                      {palette}
                      symbol={tok}
                      box={tokenBox}
                      {flipped}
                      {matched}
                      size={tokenSize}
                      onclick={() => handleTokenClick(edge.id, ti, tok)}
                    />
                  </div>
                {/each}
              </div>
            {/if}
          {/if}
        {/each}
      </div>
    </div>

    <!-- Live Rules Status Ribbon + Multi-Selectable CityCard Hand Spread on the Walnut Desk Edge -->
    <div class="infil-footer">
      <div class="status-slip" role="status" aria-live="polite">
        <span class="status-text">{statusNotice}</span>
        <span class="keypad-tally" data-ready={selectedKeypadSum >= 10}>
          SELECTED KEYPAD SUM: <strong>{selectedKeypadSum}</strong>{selectedKeypadSum >= 10 ? " (HATCH ≥10 READY)" : ""}
        </span>
      </div>

      <div
        class="desk-hand-spread"
        role="group"
        aria-label="Hand cards laid on desk for Rule R corridor matching and Rule U hatchways"
        {@attach feedback("InfiltrationHandSpread", () => ({
          selectedCards: selectedCards.map((c) => c.cityId),
          selectedKeypadSum,
          portableComputer,
        }))}
      >
        {#each SAMPLE_INFILTRATION_HAND as card, idx (card.cityId)}
          <button
            type="button"
            class="hand-card-slip"
            style:--tilt={`${(idx - 2) * 1.2}deg`}
            aria-pressed={selectedCardIndices.includes(idx)}
            aria-label={`Toggle ${card.name} (Keypad ${card.keypad}) for Rule R or Hatchway`}
            onclick={() => toggleHandCard(idx)}
          >
            <CityCard {palette} {mapBase} city={card.cityId} shownAt={84} />
          </button>
        {/each}
      </div>
    </div>
  </div>
</DeskSurface>

<style>
  .stage {
    display: grid;
    gap: 0.6rem;
    max-width: 72rem;
    margin-inline: auto;
  }

  .viewport-frame {
    position: relative;
    overflow: hidden;
  }

  .aside-tab {
    position: absolute;
    top: 0.85rem;
    right: 1.4rem;
    z-index: var(--z-hud);
    padding: 0.3rem 0.72rem;
    border: 1.5px solid var(--border-blueprint);
    background: color-mix(in srgb, var(--surface-blueprint-deep) 92%, var(--surface-desk));
    color: var(--ink-blueprint);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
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
    display: grid;
    place-items: center;
    pointer-events: none;
  }

  .map-plate {
    position: relative;
    height: 100%;
    aspect-ratio: 16 / 9;
    max-width: 100%;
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
    gap: 0.45rem;
    padding: 0.42rem 0.78rem;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1.5px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    box-shadow: var(--shadow-slip);
  }

  .blueprint-sheet {
    position: relative;
    container-type: inline-size;
    width: min(100%, calc(50vh * var(--sheet-aspect, 1.82)));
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
    top: 2.1cqw;
    left: 2.6cqw;
    display: flex;
    align-items: baseline;
    gap: 1.1cqw;
    pointer-events: none;
  }

  .sheet-kicker {
    font-family: var(--font-typewriter);
    font-size: clamp(0.72rem, 1.05cqw, 0.84rem);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-blueprint);
    opacity: 0.9;
  }

  h2 {
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: 0.45cqw;
    font-family: var(--font-display);
    font-size: clamp(0.95rem, 1.6cqw, 1.28rem);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-blueprint);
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
    opacity: 0.9;
  }

  .edge-tunnel {
    stroke: var(--signal-attention);
    stroke-width: 5.5;
  }

  .room-slot {
    position: absolute;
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
    padding: 0.55cqw 0.72cqw;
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
    border-color: var(--signal-attention);
    background: color-mix(in srgb, var(--ink-blueprint) 22%, var(--surface-blueprint-deep));
  }

  .room-box.entrance {
    border-width: 3px;
    border-style: double;
  }

  .room-box.objective {
    border-color: var(--signal-classified);
    background: color-mix(in srgb, var(--signal-classified) 22%, var(--surface-blueprint-deep));
  }

  .room-box.occupied {
    box-shadow: 0 0 0 3px var(--signal-attention);
  }

  .room-box.reachable {
    border-color: var(--signal-positive);
    box-shadow: 0 0 0 2px var(--signal-positive);
  }

  .room-box.door41 {
    background: color-mix(in srgb, var(--surface-manila) 90%, var(--signal-espionage));
    border-color: var(--signal-espionage);
    color: var(--ink-paper);
  }

  .room-head {
    width: 100%;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.35cqw;
  }

  .room-name {
    font-family: var(--font-display);
    font-size: clamp(0.72rem, 1.12cqw, 0.96rem);
    font-weight: 800;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    line-height: 1.06;
    min-width: 0;
  }

  .door-num {
    flex-shrink: 0;
    font-family: var(--font-typewriter);
    font-size: clamp(0.68rem, 0.95cqw, 0.78rem);
    font-weight: 700;
    opacity: 0.9;
  }

  .room-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3cqw;
  }

  .mop-badge,
  .obj-badge,
  .d41-stamp {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.1cqw 0.44cqw;
    font-family: var(--font-typewriter);
    font-size: clamp(0.66rem, 0.9cqw, 0.76rem);
    font-weight: 700;
    border: 1px solid var(--border-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
  }

  .d41-stamp {
    border-color: var(--signal-espionage);
    color: var(--signal-espionage-deep);
  }

  .pawn-chip {
    position: absolute;
    right: 0.4cqw;
    bottom: 0.4cqw;
    width: clamp(1.7rem, 2.7cqw, 2.2rem);
    height: clamp(1.7rem, 2.7cqw, 2.2rem);
    border-radius: 50%;
    overflow: hidden;
    border: 2.5px solid var(--seat-green);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-slip);
  }

  /* Sealed PEARL Door Flap: opaque blueprint paper flap completely concealing hidden rooms */
  .door-flap {
    width: 100%;
    height: 100%;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.18cqw;
    border: 2px dashed var(--border-blueprint);
    background: color-mix(in srgb, var(--surface-blueprint-deep) 94%, var(--surface-desk));
    color: var(--ink-blueprint);
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .door-flap.deep-fog {
    opacity: 0.68;
    border-style: dotted;
  }

  .door-flap.reachable {
    opacity: 1;
    border-style: solid;
    border-color: var(--signal-attention);
    box-shadow: 0 0 0 2px var(--signal-attention);
    color: var(--signal-attention);
  }

  .door-flap:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .flap-tag {
    font-family: var(--font-typewriter);
    font-size: clamp(0.64rem, 0.88cqw, 0.76rem);
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .flap-num {
    font-family: var(--font-display);
    font-size: clamp(1.15rem, 1.95cqw, 1.65rem);
    font-weight: 800;
    line-height: 1;
  }

  .token-cluster {
    position: absolute;
    transform: translate(-50%, -50%);
    display: flex;
    gap: 0.25cqw;
  }

  .token-wrap {
    border-radius: 50%;
  }

  .token-wrap.peekable {
    box-shadow: 0 0 0 2.5px var(--signal-attention);
  }

  .token-wrap.swap-picked {
    box-shadow: 0 0 0 3px var(--signal-medusa);
  }

  .hatch-node {
    position: absolute;
    transform: translate(-50%, -50%);
    padding: 0.16cqw 0.48cqw;
    border: 1.6px dashed var(--signal-classified);
    background: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
    font-family: var(--font-typewriter);
    font-size: clamp(0.64rem, 0.86cqw, 0.76rem);
    font-weight: 700;
    cursor: pointer;
  }

  .hatch-node.unlockable {
    border-style: solid;
    border-color: var(--signal-positive);
    background: var(--signal-positive);
    color: var(--ink-paper);
  }

  .hatch-node.tunneled {
    border-style: solid;
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .room-tip-copy {
    margin: 0;
  }

  .infil-footer {
    display: grid;
    gap: 0.42rem;
  }

  .status-slip {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.3rem 0.85rem;
    padding: 0.32rem 0.72rem;
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border: 1px solid var(--border-strong);
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    color: var(--ink-primary);
  }

  .keypad-tally {
    font-size: 0.8rem;
    color: var(--surface-manila);
  }

  .keypad-tally[data-ready="true"] {
    color: var(--signal-attention);
  }

  .desk-hand-spread {
    display: flex;
    justify-content: center;
    align-items: flex-end;
    gap: 0.75rem;
    padding: 0.1rem 0 0;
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
    transform: translateY(-9px) rotate(0deg) scale(1.04);
    box-shadow:
      0 0 0 2.5px var(--signal-attention),
      0 0 12px var(--signal-attention-halo);
  }
</style>
