<script lang="ts">
  import {
    pack,
    type CityId,
    type Command,
    type EventId,
    type PlayerId,
    type PlayerView,
    type RegionId,
    type RestrictionId,
    type SeatId,
    type TeamId,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";

  export type MapEventDraft = {
    eventId: EventId;
    player: PlayerId;
    airliftTarget: { kind: "pawn"; seat: SeatId } | { kind: "team"; team: TeamId } | null;
    holdoverRelocate: CityId | null;
    multiCities: CityId[];
    diversionStage: "sources" | "dest";
    diversionDest: CityId | null;
    rendezvousAnchor: CityId | null;
    scrambleTeam: TeamId | null;
    scrambleMoves: { team: TeamId; to: CityId }[];
  };

  let {
    view,
    session,
    palette,
    eventId,
    draft = $bindable(),
    onclose,
  }: {
    view: PlayerView;
    session: SessionView;
    palette: Palette;
    eventId: EventId;
    draft: MapEventDraft;
    onclose: () => void;
  } = $props();

  const game = $derived(view.game);
  const def = $derived(pack.eventById[eventId]);

  let encodeSeatA = $state<SeatId | null>(null);
  let encodeCardA = $state<string | null>(null);
  let encodeSeatB = $state<SeatId | null>(null);
  let encodeCardB = $state<string | null>(null);
  let rendezvousSeats = $state<SeatId[]>([]);
  let spectrumRegions = $state<RegionId[]>([]);
  let directPage = $state(0);
  const DIRECT_PAGE_SIZE = 10;

  $effect(() => {
    const id = eventId;
    untrack(() => {
      encodeSeatA = game?.seats[0] ?? null;
      encodeCardA = null;
      encodeSeatB = game?.seats[1] ?? null;
      encodeCardB = null;
      rendezvousSeats = [];
      spectrumRegions = [];
      directPage = 0;
      void id;
    });
  });

  function seatName(seat: SeatId): string {
    return agentRoster[passportForSeat(view, seat)].surname;
  }

  function sendCommand(cmd: Command) {
    const err = session.send(cmd);
    if (!err) {
      soundscape.playFoley("card-play");
      onclose();
    } else {
      soundscape.playFoley("ui-reject");
    }
  }

  const activeTeams = $derived(game ? game.teams.filter((t) => t.city !== null) : []);
  const citiesWithSafehouses = $derived(
    game ? pack.cities.filter((c) => Boolean(game.cities[c.id]?.safehouse)) : [],
  );
  const directEventMatches = $derived.by(() => {
    const ownerSeat = view.table.seats.find((s) => s.player === draft.player)?.seat;
    const opts = ownerSeat && session.mode === "solo" ? session.optionsForSeat(ownerSeat) : view.options;
    return opts.filter((o) => o.command.type === "PLAY" && o.command.play.e === eventId);
  });
  const directPageCount = $derived(Math.max(1, Math.ceil(directEventMatches.length / DIRECT_PAGE_SIZE)));
  const clampedDirectPage = $derived(Math.min(directPage, directPageCount - 1));
  const pagedDirectMatches = $derived(
    directEventMatches.slice(clampedDirectPage * DIRECT_PAGE_SIZE, (clampedDirectPage + 1) * DIRECT_PAGE_SIZE),
  );
</script>

{#if game}
  <aside
    class="event-target-bar"
    aria-label={`Target event: ${def.name}`}
    {@attach feedback("EventTargetBar", () => ({ eventId }))}
  >
    <PaperSheet {palette} stock="manila" elevated tilt={-0.15} seed={421}>
      <div class="bar-body">
        <div class="bar-head">
          <strong class="bar-name">{def.name}</strong>

          {#if eventId === "airlift"}
            <span class="bar-hint">Pick pawn or team, then click any glowing city on the map</span>
          {:else if eventId === "a-holdover-from-the-war"}
            <span class="bar-hint">
              {game.supplies.safehouses <= 0 && !draft.holdoverRelocate
                ? "Pick a Safehouse to relocate, then click a city on the map"
                : "Click any city without a Safehouse on the map"}
            </span>
          {:else if eventId === "bureaucratic-entanglements"}
            <span class="bar-hint">Click 1–2 cities with Soviet agents on the map</span>
          {:else if eventId === "trial-vaccine"}
            <span class="bar-hint">Click 2 cities with MEDUSA cubes on the map</span>
          {:else if eventId === "diversion"}
            <span class="bar-hint">
              {draft.diversionStage === "dest"
                ? "Click any destination city on the map"
                : "Click 1–3 cities with Incidents, then switch to Destination"}
            </span>
          {:else if eventId === "scramble-teams"}
            <span class="bar-hint">Pick each Team van and click any glowing city within 3 connections</span>
          {/if}

          <button type="button" class="cancel-btn" onclick={onclose} data-testid="cancel-event-target">
            Cancel
          </button>
        </div>

        {#if eventId === "airlift"}
          <div class="chip-row">
            {#each game.seats as s (s)}
              {#if !game.players[s].infiltration}
                <button
                  type="button"
                  class="pick-chip"
                  aria-pressed={draft.airliftTarget?.kind === "pawn" && draft.airliftTarget.seat === s}
                  onclick={() => (draft = { ...draft, airliftTarget: { kind: "pawn", seat: s } })}
                  {@attach feedback("EventTargetChip", () => ({ kind: "pawn", seat: s }))}
                >
                  {seatName(s)} ({pack.cityById[game.players[s].location].name})
                </button>
              {/if}
            {/each}
            {#each activeTeams as tm (tm.id)}
              <button
                type="button"
                class="pick-chip"
                aria-pressed={draft.airliftTarget?.kind === "team" && draft.airliftTarget.team === tm.id}
                onclick={() => (draft = { ...draft, airliftTarget: { kind: "team", team: tm.id } })}
                {@attach feedback("EventTargetChip", () => ({ kind: "team", team: tm.id }))}
              >
                {tm.affiliation.toUpperCase()} Van ({pack.cityById[tm.city!].name})
              </button>
            {/each}
          </div>

        {:else if eventId === "a-holdover-from-the-war"}
          {#if game.supplies.safehouses <= 0}
            <div class="chip-row">
              {#each citiesWithSafehouses as shCity (shCity.id)}
                <button
                  type="button"
                  class="pick-chip"
                  aria-pressed={draft.holdoverRelocate === shCity.id}
                  onclick={() => (draft = { ...draft, holdoverRelocate: shCity.id })}
                >
                  Relocate from {shCity.name}
                </button>
              {/each}
            </div>
          {/if}

        {:else if eventId === "bureaucratic-entanglements" || eventId === "trial-vaccine"}
          {@const isVaccine = eventId === "trial-vaccine"}
          <div class="chip-row">
            <span class="sel-text">
              Selected: {draft.multiCities.map((c) => pack.cityById[c].name).join(", ") || "Click glowing cities"}
            </span>
            {#if draft.multiCities.length > 0}
              <button type="button" class="pick-chip" onclick={() => (draft = { ...draft, multiCities: [] })}>
                Clear
              </button>
            {/if}
            <button
              type="button"
              class="confirm-btn"
              disabled={isVaccine ? draft.multiCities.length !== 2 : draft.multiCities.length < 1}
              onclick={() =>
                sendCommand({
                  type: "PLAY",
                  player: draft.player,
                  play: isVaccine
                    ? { e: "trial-vaccine", targets: draft.multiCities }
                    : { e: "bureaucratic-entanglements", targets: draft.multiCities },
                })}
            >
              Play {def.name}
            </button>
          </div>

        {:else if eventId === "diversion"}
          <div class="chip-row">
            <span class="sel-text">
              Sources ({draft.multiCities.length}/3): {draft.multiCities.map((c) => pack.cityById[c].name).join(", ") || "Click incident cities"}
              {#if draft.diversionDest} · Dest: {pack.cityById[draft.diversionDest].name}{/if}
            </span>
            {#if draft.multiCities.length >= 1}
              <button
                type="button"
                class="pick-chip"
                aria-pressed={draft.diversionStage === "dest"}
                onclick={() =>
                  (draft = {
                    ...draft,
                    diversionStage: draft.diversionStage === "dest" ? "sources" : "dest",
                  })}
              >
                {draft.diversionStage === "dest" ? "Add More Sources" : "Pick Destination"}
              </button>
            {/if}
            {#if draft.multiCities.length > 0 || draft.diversionDest}
              <button
                type="button"
                class="pick-chip"
                onclick={() =>
                  (draft = { ...draft, multiCities: [], diversionDest: null, diversionStage: "sources" })}
              >
                Reset
              </button>
            {/if}
            <button
              type="button"
              class="confirm-btn"
              disabled={draft.multiCities.length < 1 || !draft.diversionDest}
              onclick={() => {
                if (!draft.diversionDest) return;
                sendCommand({
                  type: "PLAY",
                  player: draft.player,
                  play: { e: "diversion", sources: draft.multiCities, to: draft.diversionDest },
                });
              }}
            >
              Move Incidents
            </button>
          </div>

        {:else if eventId === "scramble-teams"}
          <div class="chip-row">
            {#each activeTeams as tm (tm.id)}
              <button
                type="button"
                class="pick-chip"
                aria-pressed={draft.scrambleTeam === tm.id}
                onclick={() => (draft = { ...draft, scrambleTeam: tm.id })}
              >
                {tm.affiliation.toUpperCase()} ({pack.cityById[tm.city!].name})
              </button>
            {/each}
            <span class="sel-text">
              Moves ({draft.scrambleMoves.length}):
              {draft.scrambleMoves.map((m) => `${m.team}→${pack.cityById[m.to].name}`).join(", ") || "None"}
            </span>
            {#if draft.scrambleMoves.length > 0}
              <button
                type="button"
                class="pick-chip"
                onclick={() => (draft = { ...draft, scrambleMoves: [] })}
              >
                Clear
              </button>
            {/if}
            <button
              type="button"
              class="confirm-btn"
              disabled={draft.scrambleMoves.length < 1}
              onclick={() =>
                sendCommand({
                  type: "PLAY",
                  player: draft.player,
                  play: { e: "scramble-teams", moves: draft.scrambleMoves },
                })}
            >
              Scramble Teams
            </button>
          </div>

        {:else if eventId === "spectrum-interference"}
          <div class="chip-row">
            {#each game.satellites as reg, idx (`${reg}-${idx}`)}
              {@const picked = spectrumRegions.includes(reg)}
              <button
                type="button"
                class="pick-chip"
                aria-pressed={picked}
                onclick={() => {
                  if (picked) spectrumRegions = spectrumRegions.filter((r) => r !== reg);
                  else if (spectrumRegions.length < 2) spectrumRegions = [...spectrumRegions, reg];
                }}
              >
                {pack.regionNames[reg]}
              </button>
            {/each}
            <button
              type="button"
              class="confirm-btn"
              disabled={spectrumRegions.length < 1}
              onclick={() =>
                sendCommand({
                  type: "PLAY",
                  player: draft.player,
                  play: { e: "spectrum-interference", regions: spectrumRegions },
                })}
            >
              Disable Satellites
            </button>
          </div>

        {:else if eventId === "undocumented-actions"}
          <div class="chip-row">
            {#each game.activeRestrictions as rid (rid)}
              {@const rDef = pack.restrictions.find((r) => r.id === rid)}
              <button
                type="button"
                class="pick-chip"
                onclick={() =>
                  sendCommand({
                    type: "PLAY",
                    player: draft.player,
                    play: { e: "undocumented-actions", restriction: rid as RestrictionId },
                  })}
              >
                Ignore {rDef?.name ?? rid}
              </button>
            {/each}
          </div>

        {:else if eventId === "encoded-messages"}
          <div class="swap-row">
            <div class="swap-col">
              <div class="chip-row">
                {#each game.seats as s (s)}
                  <button
                    type="button"
                    class="pick-chip"
                    aria-pressed={encodeSeatA === s}
                    onclick={() => {
                      encodeSeatA = s;
                      encodeCardA = null;
                    }}
                  >
                    {seatName(s)}
                  </button>
                {/each}
              </div>
              <div class="chip-row">
                {#each (encodeSeatA ? game.players[encodeSeatA].hand : []) as entry (entry.id)}
                  {#if entry.card.kind !== "symptom" && !(entry.card.kind === "event" && entry.card.event === "encoded-messages")}
                    <button
                      type="button"
                      class="pick-chip"
                      aria-pressed={encodeCardA === entry.id}
                      onclick={() => (encodeCardA = entry.id)}
                    >
                      {entry.card.kind === "city"
                        ? pack.cityById[entry.card.city].name
                        : entry.card.kind === "event"
                          ? pack.eventById[entry.card.event].name
                          : entry.card.kind}
                    </button>
                  {/if}
                {/each}
              </div>
            </div>
            <div class="swap-col">
              <div class="chip-row">
                {#each game.seats.filter((s) => s !== encodeSeatA) as s (s)}
                  <button
                    type="button"
                    class="pick-chip"
                    aria-pressed={encodeSeatB === s}
                    onclick={() => {
                      encodeSeatB = s;
                      encodeCardB = null;
                    }}
                  >
                    {seatName(s)}
                  </button>
                {/each}
              </div>
              <div class="chip-row">
                {#each (encodeSeatB ? game.players[encodeSeatB].hand : []) as entry (entry.id)}
                  {#if entry.card.kind !== "symptom" && !(entry.card.kind === "event" && entry.card.event === "encoded-messages")}
                    <button
                      type="button"
                      class="pick-chip"
                      aria-pressed={encodeCardB === entry.id}
                      onclick={() => (encodeCardB = entry.id)}
                    >
                      {entry.card.kind === "city"
                        ? pack.cityById[entry.card.city].name
                        : entry.card.kind === "event"
                          ? pack.eventById[entry.card.event].name
                          : entry.card.kind}
                    </button>
                  {/if}
                {/each}
              </div>
            </div>
            <button
              type="button"
              class="confirm-btn"
              disabled={!encodeSeatA || !encodeSeatB || !encodeCardA || !encodeCardB || encodeSeatA === encodeSeatB}
              onclick={() => {
                if (!encodeSeatA || !encodeSeatB || !encodeCardA || !encodeCardB) return;
                sendCommand({
                  type: "PLAY",
                  player: draft.player,
                  play: {
                    e: "encoded-messages",
                    seatA: encodeSeatA,
                    cardA: encodeCardA,
                    seatB: encodeSeatB,
                    cardB: encodeCardB,
                  },
                });
              }}
            >
              Swap Cards
            </button>
          </div>

        {:else if eventId === "weekend-rendezvous"}
          <div class="chip-row">
            <span class="sel-text">
              City: {draft.rendezvousAnchor ? pack.cityById[draft.rendezvousAnchor].name : "Click map city"}
            </span>
            {#each game.seats as s (s)}
              {#if !game.players[s].infiltration}
                {@const picked = rendezvousSeats.includes(s)}
                <button
                  type="button"
                  class="pick-chip"
                  aria-pressed={picked}
                  onclick={() => {
                    rendezvousSeats = picked ? rendezvousSeats.filter((x) => x !== s) : [...rendezvousSeats, s];
                  }}
                >
                  {seatName(s)}
                </button>
              {/if}
            {/each}
            <button
              type="button"
              class="confirm-btn"
              disabled={!draft.rendezvousAnchor || rendezvousSeats.length === 0}
              onclick={() => {
                if (!draft.rendezvousAnchor) return;
                sendCommand({
                  type: "PLAY",
                  player: draft.player,
                  play: { e: "weekend-rendezvous", to: draft.rendezvousAnchor, seats: rendezvousSeats },
                });
              }}
            >
              Gather Operatives
            </button>
          </div>

        {:else}
          <div class="chip-row">
            {#each pagedDirectMatches as opt (opt.key)}
              <button type="button" class="pick-chip" onclick={() => sendCommand(opt.command)}>
                {opt.label.replace(/\s*\(or\s+['"][^)]*\)?/gi, "")}
              </button>
            {/each}
            {#if directPageCount > 1}
              <button
                type="button"
                class="pick-chip"
                disabled={clampedDirectPage <= 0}
                onclick={() => (directPage = Math.max(0, clampedDirectPage - 1))}
              >
                ◂ Prev
              </button>
              <span class="sel-text">{clampedDirectPage + 1}/{directPageCount}</span>
              <button
                type="button"
                class="pick-chip"
                disabled={clampedDirectPage >= directPageCount - 1}
                onclick={() => (directPage = Math.min(directPageCount - 1, clampedDirectPage + 1))}
              >
                Next ▸
              </button>
            {/if}
          </div>
        {/if}
      </div>
    </PaperSheet>
  </aside>
{/if}

<style>
  .event-target-bar {
    position: fixed;
    top: 3.95rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-pick);
    width: min(44rem, calc(100vw - 24rem));
  }

  .bar-body {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    color: var(--ink-paper);
  }

  .bar-head {
    display: flex;
    align-items: center;
    gap: var(--space-2-5);
  }

  .bar-name {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--signal-espionage-deep);
    flex-shrink: 0;
  }

  .bar-hint,
  .sel-text {
    flex: 1;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-paper-muted);
  }

  .chip-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1-5);
  }

  .swap-row {
    display: grid;
    grid-template-columns: 1fr 1fr auto;
    gap: var(--space-2);
    align-items: start;
  }

  .swap-col {
    display: grid;
    gap: var(--space-1);
  }

  .pick-chip {
    padding: var(--space-1) var(--space-2);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    cursor: pointer;
  }

  .pick-chip[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    border-color: var(--ink-paper);
  }

  .confirm-btn {
    padding: var(--space-1) var(--space-3);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    text-transform: uppercase;
    cursor: pointer;
  }

  .confirm-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .cancel-btn {
    padding: var(--space-1) var(--space-2);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    text-transform: uppercase;
    cursor: pointer;
  }
</style>
