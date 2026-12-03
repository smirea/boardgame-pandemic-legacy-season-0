<script lang="ts">
  import { pack } from "@repo/game";
  import type { InfiltrationSiteId, OptionItem, PlayerView, RoomId, SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CloseButton, useCovers } from "@stefan.inc/boardgame-engine/svelte";
  import SymbolIcon from "#lib/cards/SymbolIcon.svelte";
  import { SEAT_TOKENS, cssVar } from "#lib/design/tokens.ts";
  import { hoverTip } from "#lib/session/hover.svelte";

  type Props = {
    view: PlayerView;
    siteId: InfiltrationSiteId;
    seatColors: Record<SeatId, keyof typeof SEAT_TOKENS>;
    options: readonly OptionItem[];
    onExecuteOption: (opt: OptionItem) => void;
    onclose: () => void;
  };

  let { view, siteId, seatColors, options, onExecuteOption, onclose }: Props = $props();
  let peekingBoard = $state(false);

  const covers = useCovers();
  $effect(() => {
    if (!covers) return;
    if (peekingBoard) {
      return covers.add(() => {
        peekingBoard = false;
      });
    }
    return covers.add(onclose);
  });

  const siteDef = $derived(pack.sites[siteId]);
  const liveSite = $derived(view.game?.infiltrationSites[siteId] ?? null);

  const ROOM_LAYOUT: Record<RoomId, { x: number; y: number }> = {
    // Sabik's Safehouse
    "ss-entrance": { x: 170, y: 250 },
    "ss-front-room": { x: 495, y: 250 },
    "ss-basement": { x: 820, y: 250 },
    // Sabik's HQ
    "hq-entrance": { x: 155, y: 250 },
    "hq-office": { x: 495, y: 130 },
    "hq-security": { x: 495, y: 370 },
    "hq-secret-annex": { x: 830, y: 250 },
    // Langley
    "lg-entrance": { x: 155, y: 250 },
    "lg-briefing-room": { x: 495, y: 130 },
    "lg-armory": { x: 495, y: 370 },
    "lg-cold-storage": { x: 830, y: 250 },
    // PEARL Compound (17 rooms, 14 doors — generous corridor spacing so tokens never clip borders)
    "pearl-entrance": { x: 96, y: 86 },
    "pearl-gatehouse": { x: 292, y: 78 },
    "pearl-loading-dock": { x: 486, y: 78 },
    "pearl-barracks": { x: 682, y: 78 },
    "pearl-control-room": { x: 878, y: 78 },
    "pearl-courtyard": { x: 108, y: 248 },
    "pearl-monitoring-room": { x: 300, y: 228 },
    "pearl-records-room": { x: 492, y: 218 },
    "pearl-holding-cells": { x: 654, y: 222 },
    "pearl-medical-ward": { x: 882, y: 228 },
    "pearl-access-panel": { x: 108, y: 406 },
    "pearl-archives": { x: 318, y: 376 },
    "pearl-directors-office": { x: 754, y: 358 },
    "pearl-manufacturing-facility": { x: 196, y: 522 },
    "pearl-clinical-trial-room": { x: 432, y: 514 },
    "pearl-greenhouse": { x: 618, y: 518 },
    "pearl-laboratory": { x: 886, y: 464 },
  };

  const SEALED_DOOR_TAG: Partial<Record<RoomId, string>> = {
    "pearl-records-room": "DOOR 8A",
    "pearl-archives": "DOOR 8B",
    "pearl-medical-ward": "DOOR 10A",
    "pearl-directors-office": "DOOR 10B",
    "pearl-access-panel": "DOOR 11A",
    "pearl-manufacturing-facility": "DOOR 11B",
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
      siteOptions.find(
        (o) => o.command.type === "ACTION" && o.command.action.a === "infiltrate" && o.command.action.to === roomId,
      ) ?? null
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

  /** Place security tokens strictly inside the open corridor gap between room rectangles. */
  function tokenPoint(
    pA: { x: number; y: number },
    pB: { x: number; y: number },
    idx: number,
    count: number,
  ): { x: number; y: number } {
    const pad = count === 1 ? 0.5 : 0.36 + (idx / Math.max(1, count - 1)) * 0.28;
    return {
      x: pA.x + (pB.x - pA.x) * pad,
      y: pA.y + (pB.y - pA.y) * pad,
    };
  }

  const viewH = $derived(siteId === "pearl" ? 585 : 500);
</script>

{#if peekingBoard}
  <button type="button" class="return-pill" onclick={() => (peekingBoard = false)}>
    Return to {siteDef.name} Blueprint
  </button>
{:else}
  <div
    class="blueprint-overlay"
    role="dialog"
    aria-modal="true"
    aria-label={`${siteDef.name} Blueprint`}
    {@attach feedback(`Blueprint: ${siteDef.name}`, () => ({
      siteId,
      city: siteDef.city,
      requiredAffiliation: siteDef.requiredAffiliation,
    }))}
  >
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
        <button type="button" class="peek-btn" onclick={() => (peekingBoard = true)}>
          Peek Board
        </button>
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
        <rect x="12" y="12" width="966" height={viewH - 24} fill="none" stroke="var(--ink-blueprint)" stroke-width="1.6" opacity="0.7" />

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
              stroke-width={edge.hatchway ? 2.2 : 3}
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
                {@const pt = tokenPoint(pA, pB, idx, edgeTokens.length)}
                <g transform={`translate(${pt.x}, ${pt.y})`}>
                  <circle
                    r="11.5"
                    fill={tok.revealed ? "var(--surface-manila)" : "var(--surface-blueprint-deep)"}
                    stroke={tok.revealed ? "var(--signal-attention)" : "var(--ink-blueprint)"}
                    stroke-width="1.5"
                  />
                  <text
                    y="3.5"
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
          {@const sealedTitle = SEALED_DOOR_TAG[room.id] ?? `DOOR ${room.pearlDoor}`}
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
                  title: isPearlSealed ? `PEARL ${sealedTitle} (Sealed)` : room.name,
                  subtitle: siteDef.name,
                  body: isPearlSealed
                    ? `Unopened PEARL Dossier Door ${room.pearlDoor}. Infiltrate from an adjacent room to peel open this compartment.`
                    : room.text,
                },
                e,
              )}
            onpointermove={(e) => hoverTip.move(e)}
            onpointerleave={() => hoverTip.hide()}
          >
            <rect
              x="-58"
              y="-28"
              width="116"
              height="56"
              rx="4"
              fill={isPearlSealed
                ? "var(--surface-blueprint-deep)"
                : "color-mix(in srgb, var(--surface-blueprint-deep) 82%, transparent)"}
              stroke={moveOpt ? "var(--signal-attention)" : "var(--ink-blueprint)"}
              stroke-width={moveOpt ? 2.6 : 1.5}
              stroke-dasharray={isPearlSealed ? "5 4" : undefined}
            />
            <text y="-6" text-anchor="middle" class="room-name">
              {isPearlSealed ? sealedTitle : room.name.toUpperCase()}
            </text>
            <text y="11" text-anchor="middle" class="room-sub">
              {isPearlSealed ? "SEALED" : room.entrance ? "ENTRANCE" : moveOpt ? "INFILTRATE" : "CLEAR"}
            </text>

            {#if occupants.length > 0}
              <g transform="translate(0, 20)">
                {#each occupants as seat, idx (seat)}
                  {@const pColor = seatColors[seat] ?? "black"}
                  {@const sTok = SEAT_TOKENS[pColor]}
                  <circle
                    cx={(idx - (occupants.length - 1) / 2) * 16}
                    cy="0"
                    r="6.5"
                    fill={cssVar(sTok.colorToken)}
                    stroke="var(--ink-blueprint)"
                    stroke-width="1.5"
                  />
                {/each}
              </g>
            {/if}
          </g>
        {/each}
      </svg>
    </div>
  </div>
{/if}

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
    padding: 0.65rem 1.1rem;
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
    font-size: 1.5rem;
    line-height: 1;
    text-transform: uppercase;
  }

  .bp-controls {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .bp-action-btn,
  .peek-btn {
    padding: 0.36rem 0.72rem;
    border: 1.5px solid var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 18%, var(--surface-blueprint-deep));
    color: var(--signal-attention);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    cursor: pointer;
  }

  .peek-btn {
    border-color: var(--ink-blueprint);
    background: transparent;
    color: var(--ink-blueprint);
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
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    fill: var(--ink-blueprint);
  }

  .room-sub {
    font-family: var(--font-typewriter);
    font-size: 8px;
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
    font-size: 8px;
    font-weight: 700;
  }

  .return-pill {
    position: fixed;
    top: 3.6rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-show);
    padding: 0.48rem 1.05rem;
    border: 2px solid var(--ink-blueprint);
    background: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
    font-family: var(--font-display);
    font-size: 0.98rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    box-shadow: var(--shadow-lifted);
    cursor: pointer;
  }
</style>
