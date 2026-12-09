<script lang="ts">
  import { pack } from "@repo/game";
  import type { InfiltrationSiteId, RoomId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { agentRoster, paintAgentPortrait } from "#lib/agents/identity.svelte.ts";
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
    corridorGeometry,
    SAMPLE_INFILTRATION_HAND,
    securityTokensForEdge,
    SITE_LAYOUTS,
    type RoomBox,
  } from "./blueprintLayout.ts";

  type Props = {
    palette: Palette;
    mapBase: HTMLImageElement;
    agentImage?: HTMLImageElement;
    siteId?: InfiltrationSiteId;
    openedPearlDoors?: number;
    door41Slammed?: boolean;
    portableComputer?: boolean;
    controlledPawnRoom?: RoomId;
    controlledRevealedTokens?: Record<string, boolean>;
    controlledTunnels?: Record<string, boolean>;
    controlledHandIndex?: number;
    showAsideTab?: boolean;
    onopenpearldoor?: (door: number) => void;
  };

  let {
    palette,
    mapBase,
    agentImage,
    siteId = "pearl",
    openedPearlDoors = 14,
    door41Slammed = false,
    portableComputer = false,
    controlledPawnRoom,
    controlledRevealedTokens,
    controlledTunnels,
    controlledHandIndex,
    showAsideTab = true,
    onopenpearldoor,
  }: Props = $props();

  const site = $derived(pack.sites[siteId]);
  const layout = $derived(SITE_LAYOUTS[siteId]);
  const roomDefById = $derived(Object.fromEntries(site.rooms.map((r) => [r.id, r])));
  const boxById = $derived(Object.fromEntries(layout.rooms.map((r) => [r.id, r])) as Record<RoomId, RoomBox>);

  let stepAside = $state(false);
  let selectedHandIndex = $state(0);
  let pawnRoom = $state<RoomId>("pearl-entrance");
  let revealedTokens = $state<Record<string, boolean>>({});
  let tunnels = $state<Record<string, boolean>>({});

  // Drive Step-Aside blueprint sheet motion through the shared `Stage`/`Sequence` engine (no raw CSS transitions).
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

  $effect(() => {
    pawnRoom = controlledPawnRoom ?? site.entrance;
  });

  $effect(() => {
    if (controlledRevealedTokens !== undefined) revealedTokens = controlledRevealedTokens;
  });

  $effect(() => {
    if (controlledTunnels !== undefined) tunnels = controlledTunnels;
  });

  $effect(() => {
    if (controlledHandIndex !== undefined) selectedHandIndex = controlledHandIndex;
  });

  const activeCard = $derived(SAMPLE_INFILTRATION_HAND[selectedHandIndex]!);

  function isRoomUnlocked(roomId: RoomId): boolean {
    if (siteId !== "pearl") return true;
    const def = roomDefById[roomId];
    return !def?.pearlDoor || def.pearlDoor <= openedPearlDoors;
  }

  function tokenKey(edgeId: string, index: number) {
    return `${siteId}:${edgeId}:${index}`;
  }

  function toggleToken(edgeId: string, index: number) {
    const k = tokenKey(edgeId, index);
    revealedTokens = { ...revealedTokens, [k]: !revealedTokens[k] };
  }

  function toggleTunnel(edgeId: string) {
    const k = `${siteId}:${edgeId}`;
    tunnels = { ...tunnels, [k]: !tunnels[k] };
  }

  // Real painted cartographic World Map (shared `paintMap`) revealed beneath the blueprint on Step Aside.
  const paintedWorldMapUrl = $derived.by(() => {
    const canvas = paintMap(palette, mapBase, 1);
    return canvas.toDataURL("image/jpeg", 0.9);
  });

  const hostPinPct = $derived.by(() => {
    const pos = CITY_POS[site.city];
    return { x: (pos.x / SHEET_W) * 100, y: (pos.y / SHEET_H) * 100 };
  });

  // Real canvas-painted cyanotype blueprint background sheet (grid, title band rule, creases, compass rose, rag grain).
  const blueprintBackdrop = $derived.by(() => {
    const w = layout.viewW;
    const h = layout.viewH;
    const { canvas, context: paint } = makeCanvas(w, h, 1);

    paint.fillStyle = palette.blueprintSurface;
    paint.fillRect(0, 0, w, h);

    // Darker cyanotype margin bands matching printed PEARL scans.
    paint.fillStyle = palette.stampBlue;
    paint.globalAlpha = 0.4;
    paint.fillRect(0, 0, w, 20);
    paint.fillRect(0, h - 20, w, 20);
    paint.fillRect(0, 0, 20, h);
    paint.fillRect(w - 20, 0, 20, h);
    paint.globalAlpha = 1;

    // Fine drafting grid.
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

    // Subtle header drafting rule beneath the dedicated top titleblock band.
    paint.globalAlpha = 0.35;
    paint.strokeStyle = palette.blueprintInk;
    paint.lineWidth = 1.2;
    paint.beginPath();
    paint.moveTo(22, 64);
    paint.lineTo(w - 22, 64);
    paint.stroke();

    // Folded blueprint paper creases.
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

    // Double white dashed security border matching pearl/1 scan.
    paint.globalAlpha = 0.72;
    paint.strokeStyle = palette.blueprintInk;
    paint.lineWidth = 2;
    paint.setLineDash([12, 6]);
    paint.strokeRect(12, 12, w - 24, h - 24);
    paint.setLineDash([]);

    // Architectural compass rose anchored in guaranteed open sheet quadrant (`layout.compass`).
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

  // Live disguise avatar badge painted from the shared agent roster.
  const agentAvatarUrl = $derived.by(() => {
    const { canvas, context: paint } = makeCanvas(72, 72, 2);
    paintAgentPortrait(
      paint,
      palette,
      agentImage,
      agentRoster.green.disguise,
      72,
      72,
      agentRoster.green.landmarks,
    );
    return canvas.toDataURL("image/png");
  });

  const tokenSize = $derived(siteId === "pearl" ? "2.3cqw" : "2.75cqw");
  const tokenBox = $derived<"0003" | "0006">(siteId === "pearl" ? "0003" : "0006");
</script>

<DeskSurface {palette}>
  <div
    class="stage"
    {@attach feedback("InfiltrationStage", () => ({ siteId, openedPearlDoors, door41Slammed, stepAside, pawnRoom }))}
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

      <!-- Tactile blueprint corner tab to slide sheet aside and inspect the live World Map -->
      {#if showAsideTab}
        <button
          type="button"
          class="aside-tab"
          aria-pressed={stepAside}
          onclick={toggleStepAside}
        >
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
            {#if a && b && isRoomUnlocked(edge.a) && isRoomUnlocked(edge.b)}
              {@const g = corridorGeometry(a, b)}
              {#if edge.hatchway}
                {@const tunneled = Boolean(tunnels[`${siteId}:${edge.id}`])}
                <line
                  x1={g.x1}
                  y1={g.y1}
                  x2={g.x2}
                  y2={g.y2}
                  class={tunneled ? "edge-tunnel" : "edge-hatch"}
                />
              {:else}
                <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} class="edge-corridor" />
                <!-- Drafted architectural doorway jamb ticks at each wall entry -->
                <circle cx={g.x1} cy={g.y1} r="4.5" class="jamb-dot" />
                <circle cx={g.x2} cy={g.y2} r="4.5" class="jamb-dot" />
              {/if}
            {/if}
          {/each}
        </svg>

        <!-- Drafted Cyanotype Rooms -->
        {#each layout.rooms as box (box.id)}
          {@const def = roomDefById[box.id]!}
          {@const unlocked = isRoomUnlocked(box.id)}
          {@const hasPawn = pawnRoom === box.id}
          {@const isDoor41 = siteId === "pearl" && box.id === "pearl-records-room" && door41Slammed}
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
                stamp={def.pearlDoor ? `DOOR ${def.pearlDoor}` : def.entrance ? "ENTRANCE" : "ROOM"}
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
                    class:door41={isDoor41}
                    onclick={() => (pawnRoom = box.id)}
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
                      <span class="pawn-chip" aria-label="Green agent inside room">
                        <img src={agentAvatarUrl} alt="" />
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
              <button
                type="button"
                class="door-flap"
                onclick={() => {
                  if (def.pearlDoor) onopenpearldoor?.(def.pearlDoor);
                }}
              >
                <span class="flap-tag">SEALED DOOR</span>
                <strong class="flap-num">{def.pearlDoor}</strong>
              </button>
            {/if}
          </div>
        {/each}

        <!-- Proportional Circular Security Tokens (canonical shared SecurityToken) & Hatchways -->
        {#each site.edges as edge (edge.id)}
          {@const a = boxById[edge.a]}
          {@const b = boxById[edge.b]}
          {#if a && b && isRoomUnlocked(edge.a) && isRoomUnlocked(edge.b)}
            {@const g = corridorGeometry(a, b)}
            {#if edge.hatchway}
              {@const tunneled = Boolean(tunnels[`${siteId}:${edge.id}`])}
              <button
                type="button"
                class="hatch-node"
                class:tunneled
                style:left={`${(g.mx / layout.viewW) * 100}%`}
                style:top={`${(g.my / layout.viewH) * 100}%`}
                aria-label={tunneled ? "Remove PEARL Tunnel sticker" : "Place PEARL Tunnel sticker"}
                onclick={() => toggleTunnel(edge.id)}
              >
                {tunneled ? "TUNNEL" : "HATCH"}
              </button>
            {:else}
              {@const tokens = securityTokensForEdge(edge.id, edge.securitySlots, siteId)}
              <div
                class="token-cluster"
                style:left={`${(g.mx / layout.viewW) * 100}%`}
                style:top={`${(g.my / layout.viewH) * 100}%`}
              >
                {#each tokens as tok, ti (ti)}
                  {@const flipped = Boolean(revealedTokens[tokenKey(edge.id, ti)])}
                  {@const matched = flipped && cardSatisfiesToken(activeCard, tok, portableComputer)}
                  <SecurityToken
                    {palette}
                    symbol={tok}
                    box={tokenBox}
                    {flipped}
                    {matched}
                    size={tokenSize}
                    onclick={() => toggleToken(edge.id, ti)}
                  />
                {/each}
              </div>
            {/if}
          {/if}
        {/each}
      </div>
    </div>

    <!-- Physical miniature CityCard slips laid directly on the walnut desk edge for Rule R matching -->
    <div
      class="desk-hand-spread"
      role="group"
      aria-label="Hand cards laid on desk for Rule R corridor matching"
      {@attach feedback("InfiltrationHandSpread", () => ({ activeCard: activeCard.cityId, portableComputer }))}
    >
      {#each SAMPLE_INFILTRATION_HAND as card, idx (card.cityId)}
        <button
          type="button"
          class="hand-card-slip"
          style:--tilt={`${(idx - 1.5) * 1.4}deg`}
          aria-pressed={selectedHandIndex === idx}
          aria-label={`Select ${card.name} (Keypad ${card.keypad}) for Rule R matching`}
          onclick={() => (selectedHandIndex = idx)}
        >
          <CityCard {palette} {mapBase} city={card.cityId} shownAt={84} />
        </button>
      {/each}
    </div>
  </div>
</DeskSurface>

<style>
  .stage {
    display: grid;
    gap: 0.65rem;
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
    padding: 0.24rem 0.62rem;
    border: 1.5px solid var(--border-blueprint);
    background: color-mix(in srgb, var(--surface-blueprint-deep) 92%, var(--surface-desk));
    color: var(--ink-blueprint);
    font-family: var(--font-display);
    font-size: 0.78rem;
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
    padding: 0.38rem 0.75rem;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1.5px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    box-shadow: var(--shadow-slip);
  }

  .blueprint-sheet {
    position: relative;
    container-type: inline-size;
    width: min(100%, calc(56vh * var(--sheet-aspect, 1.82)));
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
    top: 2.2cqw;
    left: 2.6cqw;
    display: flex;
    align-items: baseline;
    gap: 1.1cqw;
    pointer-events: none;
  }

  .sheet-kicker {
    font-family: var(--font-typewriter);
    font-size: clamp(0.62rem, 1.02cqw, 0.78rem);
    font-weight: 700;
    letter-spacing: 0.07em;
    color: var(--ink-blueprint);
    opacity: 0.88;
  }

  h2 {
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: 0.45cqw;
    font-family: var(--font-display);
    font-size: clamp(0.86rem, 1.55cqw, 1.2rem);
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
    opacity: 0.82;
  }

  .jamb-dot {
    fill: var(--surface-blueprint-deep);
    stroke: var(--ink-blueprint);
    stroke-width: 2;
  }

  .edge-hatch {
    stroke: var(--signal-classified);
    stroke-width: 2.8;
    stroke-dasharray: 6 5;
    opacity: 0.88;
  }

  .edge-tunnel {
    stroke: var(--signal-attention);
    stroke-width: 5;
  }

  .room-slot {
    position: absolute;
  }

  .room-slot :global(.inspect-anchor) {
    display: block;
    width: 100%;
    height: 100%;
  }

  /* Authentic cyanotype architectural floor-plan room drafting (white blueprint double-walls, translucent wash). */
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
    box-shadow: 0 0 0 2.5px var(--signal-attention);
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
    font-size: clamp(0.58rem, 1.02cqw, 0.88rem);
    font-weight: 800;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    line-height: 1.06;
    min-width: 0;
  }

  .door-num {
    flex-shrink: 0;
    font-family: var(--font-typewriter);
    font-size: clamp(0.58rem, 0.92cqw, 0.72rem);
    font-weight: 700;
    opacity: 0.85;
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
    padding: 0.08cqw 0.42cqw;
    font-family: var(--font-typewriter);
    font-size: clamp(0.56rem, 0.86cqw, 0.7rem);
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
    right: 0.45cqw;
    bottom: 0.45cqw;
    width: clamp(1.55rem, 2.55cqw, 2.05rem);
    height: clamp(1.55rem, 2.55cqw, 2.05rem);
    border-radius: 50%;
    overflow: hidden;
    border: 2.5px solid var(--seat-green);
    box-shadow: var(--shadow-slip);
  }

  .pawn-chip img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .door-flap {
    width: 100%;
    height: 100%;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.15cqw;
    border: 2px dashed var(--border-blueprint);
    background: color-mix(in srgb, var(--surface-blueprint-deep) 92%, var(--surface-desk));
    color: var(--ink-blueprint);
    cursor: pointer;
  }

  .door-flap:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .flap-tag {
    font-family: var(--font-typewriter);
    font-size: clamp(0.54rem, 0.82cqw, 0.68rem);
    letter-spacing: 0.08em;
  }

  .flap-num {
    font-family: var(--font-display);
    font-size: clamp(1.05rem, 1.85cqw, 1.5rem);
    font-weight: 800;
    line-height: 1;
  }

  .token-cluster {
    position: absolute;
    transform: translate(-50%, -50%);
    display: flex;
    gap: 0.25cqw;
  }

  .hatch-node {
    position: absolute;
    transform: translate(-50%, -50%);
    padding: 0.12cqw 0.44cqw;
    border: 1.5px dashed var(--signal-classified);
    background: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
    font-family: var(--font-typewriter);
    font-size: clamp(0.5rem, 0.78cqw, 0.66rem);
    font-weight: 700;
    cursor: pointer;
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

  /* Physical CityCard slips fanned casually along the desk edge — no SaaS footer box. */
  .desk-hand-spread {
    display: flex;
    justify-content: center;
    align-items: flex-end;
    gap: 0.75rem;
    padding: 0.15rem 0 0;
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
