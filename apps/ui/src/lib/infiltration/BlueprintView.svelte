<script lang="ts">
  import { pack } from "@repo/game";
  import type { InfiltrationSiteId, OptionItem, PlayerView, RoomId, SeatId } from "@repo/game";
  import { CloseButton } from "@stefan.inc/boardgame-engine/svelte";
  import SymbolIcon from "$lib/cards/SymbolIcon.svelte";
  import { SEAT_TOKENS, cssVar } from "$lib/design/tokens";
  import { hoverTip } from "$lib/session/hover.svelte";

  type Props = {
    view: PlayerView;
    siteId: InfiltrationSiteId;
    seatColors: Record<SeatId, keyof typeof SEAT_TOKENS>;
    options: readonly OptionItem[];
    onExecuteOption: (opt: OptionItem) => void;
    onclose: () => void;
  };

  let { view, siteId, seatColors, options, onExecuteOption, onclose }: Props = $props();

  const siteDef = $derived(pack.sites[siteId]);
  const liveSite = $derived(view.game?.infiltrationSites[siteId] ?? null);

  const ROOM_LAYOUT: Record<RoomId, { x: number; y: number }> = {
    // Sabik's Safehouse
    "ss-entrance": { x: 180, y: 260 },
    "ss-front-room": { x: 480, y: 260 },
    "ss-basement": { x: 780, y: 260 },
    // Sabik's HQ
    "hq-entrance": { x: 160, y: 260 },
    "hq-office": { x: 480, y: 145 },
    "hq-security": { x: 480, y: 375 },
    "hq-secret-annex": { x: 800, y: 260 },
    // Langley
    "lg-entrance": { x: 160, y: 260 },
    "lg-briefing-room": { x: 480, y: 145 },
    "lg-armory": { x: 480, y: 375 },
    "lg-cold-storage": { x: 800, y: 260 },
    // PEARL Compound (17 rooms, 14 doors)
    "pearl-entrance": { x: 110, y: 100 },
    "pearl-gatehouse": { x: 280, y: 85 },
    "pearl-loading-dock": { x: 460, y: 85 },
    "pearl-barracks": { x: 640, y: 85 },
    "pearl-control-room": { x: 820, y: 85 },
    "pearl-courtyard": { x: 140, y: 255 },
    "pearl-monitoring-room": { x: 310, y: 235 },
    "pearl-records-room": { x: 485, y: 225 },
    "pearl-holding-cells": { x: 660, y: 225 },
    "pearl-medical-ward": { x: 865, y: 220 },
    "pearl-access-panel": { x: 140, y: 405 },
    "pearl-archives": { x: 325, y: 380 },
    "pearl-directors-office": { x: 670, y: 365 },
    "pearl-manufacturing-facility": { x: 185, y: 505 },
    "pearl-clinical-trial-room": { x: 445, y: 495 },
    "pearl-greenhouse": { x: 655, y: 500 },
    "pearl-laboratory": { x: 875, y: 445 },
  };

  const pawnsInRoom = $derived.by(() => {
    const map = new Map<RoomId, SeatId[]>();
    if (!view.game) return map;
    for (const s of view.game.seats) {
      const inf = view.game.players[s]?.infiltration;
      if (inf?.site === siteId) {
        const list = map.get(inf.room) ?? [];
        list.push(s);
        map.set(inf.room, list);
      }
    }
    return map;
  });

  const siteOptions = $derived(
    options.filter((o) => {
      if (o.command.type !== "ACTION") return false;
      const a = o.command.action;
      return (
        (a.a === "enter-infiltration" && a.site === siteId) ||
        a.a === "exit-infiltration" ||
        a.a === "infiltrate" ||
        a.a === "unlock-hatchway" ||
        a.a === "complete-infiltration-objective"
      );
    }),
  );

  function roomMoveOption(roomId: RoomId): OptionItem | null {
    return (
      siteOptions.find((o) => o.command.type === "ACTION" && o.command.action.a === "infiltrate" && o.command.action.to === roomId) ??
      null
    );
  }

  function tokenSymbolLabel(sym: unknown): string {
    if (!sym || typeof sym !== "object") return "?";
    const s = sym as { kind?: string; value?: number | string };
    if (s.kind === "keypad") return `#${s.value}`;
    if (s.kind === "affiliation") return String(s.value ?? "").slice(0, 3).toUpperCase();
    if (s.kind === "region") return String(s.value ?? "").slice(0, 3).toUpperCase();
    return "?";
  }

  const viewH = $derived(siteId === "pearl" ? 575 : 500);
</script>

<div class="blueprint-overlay">
  <header class="bp-head">
    <div class="bp-title">
      <SymbolIcon kind="infiltration" size={22} />
      <div>
        <span class="bp-tag">
          ARCHITECTURAL FLOOR PLAN · {pack.cityById[siteDef.city].name.toUpperCase()} · REQUIRES {siteDef.requiredAffiliation.toUpperCase()} ALIAS
        </span>
        <h2>{siteDef.name}</h2>
      </div>
    </div>

    <div class="bp-controls">
      {#each siteOptions.filter((o) => o.command.type === "ACTION" && (o.command.action.a === "enter-infiltration" || o.command.action.a === "exit-infiltration" || o.command.action.a === "complete-infiltration-objective" || o.command.action.a === "unlock-hatchway")) as opt (opt.key)}
        <button type="button" class="bp-action-btn" onclick={() => onExecuteOption(opt)}>
          {opt.label}
        </button>
      {/each}
      <CloseButton label="Close blueprint" onclick={onclose} />
    </div>
  </header>

  <div class="bp-canvas">
    <svg viewBox={`0 0 990 ${viewH}`} class="bp-svg" preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="bp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0 L0 0 0 24" fill="none" stroke="var(--border-blueprint)" stroke-width="0.45" opacity="0.32" />
        </pattern>
      </defs>

      <rect width="990" height={viewH} fill="var(--surface-blueprint)" />
      <rect width="990" height={viewH} fill="url(#bp-grid)" />
      <rect x="14" y="14" width="962" height={viewH - 28} fill="none" stroke="var(--ink-blueprint)" stroke-width="1.6" opacity="0.7" />

      <!-- Corridors & Security Token Slots -->
      {#each siteDef.edges as edge (edge.id)}
        {@const pA = ROOM_LAYOUT[edge.a]}
        {@const pB = ROOM_LAYOUT[edge.b]}
        {@const edgeTokens = liveSite?.tokens.filter((t) => t.edgeId === edge.id) ?? []}
        {@const hasTunnel = view.campaign.pearlTunnels.includes(edge.id)}
        <g>
          <line
            x1={pA.x}
            y1={pA.y}
            x2={pB.x}
            y2={pB.y}
            stroke={hasTunnel ? "var(--signal-attention)" : "var(--ink-blueprint)"}
            stroke-width={edge.hatchway ? 2.4 : 3.2}
            stroke-dasharray={edge.hatchway && !hasTunnel ? "6 5" : undefined}
            opacity={edge.hatchway && !hasTunnel ? 0.65 : 0.9}
          />
          {#if edge.hatchway}
            {@const mx = (pA.x + pB.x) / 2}
            {@const my = (pA.y + pB.y) / 2}
            <rect
              x={mx - 22}
              y={my - 9}
              width="44"
              height="18"
              rx="2"
              fill={hasTunnel ? "var(--signal-attention)" : "var(--surface-blueprint-deep)"}
              stroke="var(--ink-blueprint)"
              stroke-width="1.2"
            />
            <text
              x={mx}
              y={my + 3.5}
              text-anchor="middle"
              class="bp-token-txt"
              fill={hasTunnel ? "var(--ink-paper)" : "var(--ink-blueprint)"}
            >
              {hasTunnel ? "TUNNEL" : "HATCH"}
            </text>
          {:else if edgeTokens.length > 0}
            {#each edgeTokens as tok, idx (tok.id)}
              {@const frac = (idx + 1) / (edgeTokens.length + 1)}
              {@const tx = pA.x + (pB.x - pA.x) * frac}
              {@const ty = pA.y + (pB.y - pA.y) * frac}
              <g transform={`translate(${tx}, ${ty})`}>
                <circle
                  r="13"
                  fill={tok.revealed ? "var(--surface-manila)" : "var(--surface-blueprint-deep)"}
                  stroke={tok.revealed ? "var(--signal-attention)" : "var(--ink-blueprint)"}
                  stroke-width="1.6"
                />
                <text
                  y="4"
                  text-anchor="middle"
                  class="bp-token-txt"
                  fill={tok.revealed ? "var(--ink-paper)" : "var(--ink-blueprint)"}
                >
                  {tok.revealed ? tokenSymbolLabel(tok.symbol) : "?"}
                </text>
              </g>
            {/each}
          {/if}
        </g>
      {/each}

      <!-- Rooms -->
      {#each siteDef.rooms as room (room.id)}
        {@const pos = ROOM_LAYOUT[room.id]}
        {@const isPearlSealed =
          siteId === "pearl" &&
          room.pearlDoor !== undefined &&
          !view.campaign.pearlOpenedDoors.includes(room.pearlDoor)}
        {@const moveOpt = roomMoveOption(room.id)}
        {@const occupants = pawnsInRoom.get(room.id) ?? []}

        <g
          transform={`translate(${pos.x}, ${pos.y})`}
          class="bp-room"
          class:can-move={moveOpt !== null}
          class:sealed={isPearlSealed}
          role="button"
          tabindex="0"
          onclick={() => {
            if (moveOpt) onExecuteOption(moveOpt);
          }}
          onkeydown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && moveOpt) onExecuteOption(moveOpt);
          }}
          onpointerenter={(e) =>
            hoverTip.show(
              {
                title: isPearlSealed ? `PEARL Door ${room.pearlDoor} (Sealed)` : room.name,
                subtitle: siteDef.name,
                body: isPearlSealed
                  ? "Unopened PEARL Dossier Door. Infiltrate from an adjacent room to peel open this door."
                  : room.text,
              },
              e,
            )}
          onpointermove={(e) => hoverTip.move(e)}
          onpointerleave={() => hoverTip.hide()}
        >
          <rect
            x="-68"
            y="-34"
            width="136"
            height="68"
            rx="4"
            fill={isPearlSealed ? "var(--surface-blueprint-deep)" : "color-mix(in srgb, var(--surface-blueprint-deep) 82%, transparent)"}
            stroke={moveOpt ? "var(--signal-attention)" : "var(--ink-blueprint)"}
            stroke-width={moveOpt ? 2.8 : 1.6}
            stroke-dasharray={isPearlSealed ? "5 4" : undefined}
          />
          <text y="-10" text-anchor="middle" class="room-name">
            {isPearlSealed ? `DOOR ${room.pearlDoor}` : room.name.toUpperCase()}
          </text>
          <text y="9" text-anchor="middle" class="room-sub">
            {isPearlSealed ? "SEALED" : room.entrance ? "ENTRANCE" : moveOpt ? "CLICK TO INFILTRATE" : "CLEAR"}
          </text>

          {#if occupants.length > 0}
            <g transform="translate(0, 24)">
              {#each occupants as seat, idx (seat)}
                {@const pColor = seatColors[seat] ?? "black"}
                {@const sTok = SEAT_TOKENS[pColor]}
                <circle
                  cx={(idx - (occupants.length - 1) / 2) * 18}
                  cy="0"
                  r="7"
                  fill={cssVar(sTok.colorToken)}
                  stroke="var(--ink-blueprint)"
                  stroke-width="1.6"
                />
              {/each}
            </g>
          {/if}
        </g>
      {/each}
    </svg>
  </div>
</div>

<style>
  .blueprint-overlay {
    position: fixed;
    inset: 3.1rem 1.2rem 1.2rem 1.2rem;
    z-index: var(--z-show);
    display: grid;
    grid-template-rows: auto 1fr;
    background: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
    border: 2px solid var(--ink-blueprint);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .bp-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 0.7rem 1.1rem;
    background: var(--surface-blueprint-deep);
    border-bottom: 1.5px solid var(--border-blueprint);
  }

  .bp-title {
    display: flex;
    align-items: center;
    gap: 0.65rem;
  }

  .bp-tag {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    letter-spacing: 0.1em;
    opacity: 0.85;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.55rem;
    line-height: 1;
    text-transform: uppercase;
  }

  .bp-controls {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .bp-action-btn {
    padding: 0.4rem 0.75rem;
    border: 1.5px solid var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 18%, var(--surface-blueprint-deep));
    color: var(--signal-attention);
    font-family: var(--font-typewriter);
    font-size: 0.75rem;
    font-weight: 700;
    cursor: pointer;
  }

  .bp-action-btn:hover {
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .bp-canvas {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }

  .bp-svg {
    width: 100%;
    height: 100%;
    display: block;
  }

  .bp-room {
    cursor: pointer;
    outline: none;
  }

  .room-name {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.04em;
    fill: var(--ink-blueprint);
  }

  .room-sub {
    font-family: var(--font-typewriter);
    font-size: 8.5px;
    fill: var(--ink-blueprint);
    opacity: 0.78;
  }

  .bp-room.can-move .room-sub {
    fill: var(--signal-attention);
    opacity: 1;
    font-weight: 700;
  }

  .bp-token-txt {
    font-family: var(--font-typewriter);
    font-size: 8.5px;
    font-weight: 700;
  }
</style>
