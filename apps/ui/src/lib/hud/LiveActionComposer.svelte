<script lang="ts">
  import {
    pack,
    type CityId,
    type Command,
    type EventId,
    type OptionItem,
    type PlayerView,
    type RegionId,
    type RestrictionId,
    type SeatId,
    type TeamId,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";

  let {
    view,
    session,
    palette,
    initialEvent = null,
    onclose,
  }: {
    view: PlayerView;
    session: SessionView;
    palette: Palette;
    initialEvent?: EventId | null;
    onclose: () => void;
  } = $props();

  const game = $derived(view.game);
  const options = $derived(view.options);

  type ComposerTab = "field" | "travel" | "events" | "composer";
  let activeTab = $state<ComposerTab>("field");
  let activeEventId = $state<EventId | null>(null);
  let steppedAside = $state(false);
  let regionFilter = $state<RegionId | "all">("all");

  // Multi-target Event composer drafts
  let airliftTarget = $state<{ kind: "pawn"; seat: SeatId } | { kind: "team"; team: TeamId } | null>(null);
  let holdoverCity = $state<CityId | null>(null);
  let holdoverRelocate = $state<CityId | null>(null);
  let multiCities = $state<CityId[]>([]);
  let diversionDest = $state<CityId | null>(null);
  let encodeSeatA = $state<SeatId | null>(null);
  let encodeCardA = $state<string | null>(null);
  let encodeSeatB = $state<SeatId | null>(null);
  let encodeCardB = $state<string | null>(null);
  let rendezvousAnchor = $state<CityId | null>(null);
  let rendezvousSeats = $state<SeatId[]>([]);
  let spectrumRegions = $state<RegionId[]>([]);

  $effect(() => {
    if (initialEvent) {
      activeEventId = initialEvent;
      activeTab = "composer";
    }
  });

  const stage = new Stage();
  stage.add("comp", { aside: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const pose = $derived(stage.poses.comp ?? { aside: 0 });

  function toggleAside() {
    steppedAside = !steppedAside;
    soundscape.playFoley("paper-slide");
    stage.play({
      name: steppedAside ? "Step action composer aside" : "Return action composer",
      steps: [{ move: "comp", to: { aside: steppedAside ? 1 : 0 }, ms: 240, ease: "glide" }],
    });
  }

  function seatName(seat: SeatId): string {
    return agentRoster[passportForSeat(view, seat)].surname;
  }

  function cleanLabel(raw: string): string {
    return raw
      .replace(/\s*\(or\s+['"][^)]*\)?/gi, "")
      .replace(/\s*->\s*/g, " · ")
      .replace(/\bseat-([1-4])\b/g, (m) => seatName(m as SeatId))
      .trim();
  }

  const fieldOptions = $derived(
    options.filter((o) => {
      if (o.category !== "action") return false;
      if (o.command.type !== "ACTION") return false;
      const a = o.command.action.a;
      return a !== "drive" && a !== "commercial-flight" && a !== "unrecorded-flight" && a !== "drive-team";
    }),
  );

  const travelOptions = $derived(
    options.filter((o) => {
      if (o.category !== "action" || o.command.type !== "ACTION") return false;
      const a = o.command.action.a;
      return a === "drive" || a === "commercial-flight" || a === "unrecorded-flight" || a === "drive-team";
    }),
  );

  const eventOptions = $derived(options.filter((o) => o.category === "event"));

  // Unique Event IDs currently legally playable by the active viewer
  const playableEventIds = $derived.by<EventId[]>(() => {
    const out: EventId[] = [];
    for (const o of eventOptions) {
      if (o.command.type === "PLAY" && !out.includes(o.command.play.e)) {
        out.push(o.command.play.e);
      }
    }
    return out;
  });

  function sendCommand(cmd: Command) {
    const err = session.send(cmd);
    if (!err) {
      soundscape.playFoley(cmd.type === "PLAY" ? "card-play" : "stamp-thump");
      onclose();
    } else {
      soundscape.playFoley("ui-reject");
    }
  }

  function openEventBuilder(evId: EventId) {
    activeEventId = evId;
    activeTab = "composer";
    regionFilter = "all";
    airliftTarget = game ? { kind: "pawn", seat: game.active } : null;
    holdoverCity = null;
    holdoverRelocate = null;
    multiCities = [];
    diversionDest = null;
    encodeSeatA = game?.seats[0] ?? null;
    encodeCardA = null;
    encodeSeatB = game?.seats[1] ?? null;
    encodeCardB = null;
    rendezvousAnchor = game ? game.players[game.active].location : null;
    rendezvousSeats = [];
    spectrumRegions = [];
    soundscape.playFoley("paper-slide");
  }

  const filteredCities = $derived(
    pack.cities.filter((c) => regionFilter === "all" || c.region === regionFilter),
  );

  const citiesWithAgents = $derived(
    game ? pack.cities.filter((c) => (game.cities[c.id]?.agents ?? 0) > 0) : [],
  );
  const citiesWithCubes = $derived(
    game ? pack.cities.filter((c) => (game.cities[c.id]?.diseaseCubes ?? 0) > 0) : [],
  );
  const citiesWithIncidents = $derived(
    game ? pack.cities.filter((c) => (game.cities[c.id]?.incidents ?? 0) > 0) : [],
  );
  const citiesWithSafehouses = $derived(
    game ? pack.cities.filter((c) => Boolean(game.cities[c.id]?.safehouse)) : [],
  );
  const activeTeams = $derived(game ? game.teams.filter((t) => t.city !== null) : []);

  // Options for the active event if it's simple or directly listed by optionsFor()
  const directEventMatches = $derived<OptionItem[]>(
    activeEventId
      ? eventOptions.filter((o) => o.command.type === "PLAY" && o.command.play.e === activeEventId)
      : [],
  );

  const activeEventDef = $derived(activeEventId ? pack.eventById[activeEventId] : null);
</script>

<div
  class="composer-backdrop"
  class:aside={steppedAside}
  role="dialog"
  aria-modal={!steppedAside}
  aria-label="Field Orders & Event Composer"
  {@attach feedback("LiveActionComposer", () => ({
    tab: activeTab,
    event: activeEventId,
    fieldCount: fieldOptions.length,
    travelCount: travelOptions.length,
    eventCount: playableEventIds.length,
  }))}
>
  {#if steppedAside}
    <button type="button" class="return-pill" onclick={toggleAside}>
      Return to Orders
    </button>
  {/if}

  <div
    class="composer-shell"
    style:transform={`translateY(${pose.aside * 112}%)`}
    style:opacity={Math.max(0, 1 - pose.aside * 1.1)}
    style:pointer-events={steppedAside ? "none" : "auto"}
  >
    <PaperSheet {palette} stock="manila" elevated tilt={-0.18} seed={409}>
      <section class="comp-pad">
        <header class="comp-head">
          <div class="tab-bar" role="tablist" aria-label="Order categories">
            <button
              type="button"
              role="tab"
              class="tab-btn"
              aria-selected={activeTab === "field"}
              onclick={() => (activeTab = "field")}
              data-testid="composer-tab-field"
            >
              Field Orders ({fieldOptions.length})
            </button>
            <button
              type="button"
              role="tab"
              class="tab-btn"
              aria-selected={activeTab === "travel"}
              onclick={() => (activeTab = "travel")}
              data-testid="composer-tab-travel"
            >
              Travel & Teams ({travelOptions.length})
            </button>
            <button
              type="button"
              role="tab"
              class="tab-btn"
              aria-selected={activeTab === "events"}
              onclick={() => (activeTab = "events")}
              data-testid="composer-tab-events"
            >
              Events ({playableEventIds.length})
            </button>
            {#if activeEventDef}
              <button
                type="button"
                role="tab"
                class="tab-btn"
                aria-selected={activeTab === "composer"}
                onclick={() => (activeTab = "composer")}
              >
                {activeEventDef.name}
              </button>
            {/if}
          </div>
          <div class="head-right">
            <button type="button" class="btn-sec" onclick={toggleAside}>Inspect Board</button>
            <button type="button" class="btn-sec" onclick={onclose} data-testid="composer-close">Close</button>
          </div>
        </header>

        {#if activeTab === "field"}
          <div class="orders-grid">
            {#each fieldOptions.slice(0, 24) as opt (opt.key)}
              <button
                type="button"
                class="order-btn"
                data-testid={`composer-opt-${opt.key}`}
                onclick={() => sendCommand(opt.command)}
              >
                {cleanLabel(opt.label)}
              </button>
            {:else}
              <p class="empty-copy">No specialized field actions available in this city right now.</p>
            {/each}
          </div>

        {:else if activeTab === "travel"}
          <div class="orders-grid">
            {#each travelOptions.slice(0, 24) as opt (opt.key)}
              <button
                type="button"
                class="order-btn"
                data-testid={`composer-opt-${opt.key}`}
                onclick={() => sendCommand(opt.command)}
              >
                {cleanLabel(opt.label)}
              </button>
            {:else}
              <p class="empty-copy">No travel or team movement orders available.</p>
            {/each}
          </div>

        {:else if activeTab === "events"}
          <div class="event-pick-grid">
            {#each playableEventIds as evId (evId)}
              {@const def = pack.eventById[evId]}
              <button
                type="button"
                class="event-tile"
                onclick={() => openEventBuilder(evId)}
                data-testid={`composer-event-${evId}`}
              >
                <img src={getCardArtUrl("event", evId)} alt={def.name} draggable="false" />
                <div>
                  <strong>{def.name}</strong>
                  <p><RulesCopy text={def.text} /></p>
                </div>
              </button>
            {:else}
              <p class="empty-copy">No Event cards are currently legal to play.</p>
            {/each}
          </div>

        {:else if activeTab === "composer" && activeEventId && activeEventDef && game}
          <div class="event-builder">
            <div class="builder-head">
              <img class="builder-art" src={getCardArtUrl("event", activeEventId)} alt={activeEventDef.name} />
              <div>
                <h3>{activeEventDef.name}</h3>
                <p class="builder-rules"><RulesCopy text={activeEventDef.text} /></p>
              </div>
            </div>

            {#if activeEventId === "airlift"}
              <div class="sub-section">
                <span class="sub-label">1. Select Pawn or Active Team</span>
                <div class="chip-row">
                  {#each game.seats as s (s)}
                    {#if !game.players[s].infiltration}
                      <button
                        type="button"
                        class="pick-chip"
                        aria-pressed={airliftTarget?.kind === "pawn" && airliftTarget.seat === s}
                        onclick={() => (airliftTarget = { kind: "pawn", seat: s })}
                      >
                        {seatName(s)} ({pack.cityById[game.players[s].location].name})
                      </button>
                    {/if}
                  {/each}
                  {#each activeTeams as tm (tm.id)}
                    <button
                      type="button"
                      class="pick-chip"
                      aria-pressed={airliftTarget?.kind === "team" && airliftTarget.team === tm.id}
                      onclick={() => (airliftTarget = { kind: "team", team: tm.id })}
                    >
                      {tm.affiliation.toUpperCase()} Van ({pack.cityById[tm.city!].name})
                    </button>
                  {/each}
                </div>
              </div>
              <div class="sub-section">
                <span class="sub-label">2. Select Destination City</span>
                <div class="chip-row">
                  {#each ["all", "north-america", "south-america", "europe", "africa", "asia", "pacific-rim"] as const as reg (reg)}
                    <button type="button" class="reg-chip" aria-pressed={regionFilter === reg} onclick={() => (regionFilter = reg)}>
                      {reg === "all" ? "All" : pack.regionNames[reg]}
                    </button>
                  {/each}
                </div>
                <div class="chip-row">
                  {#each filteredCities.slice(0, 24) as c (c.id)}
                    <button
                      type="button"
                      class="pick-chip"
                      disabled={!airliftTarget}
                      onclick={() => {
                        if (!airliftTarget) return;
                        sendCommand({
                          type: "PLAY",
                          player: session.activeLocalPlayer,
                          play: { e: "airlift", target: airliftTarget, to: c.id },
                        });
                      }}
                    >
                      {c.name}
                    </button>
                  {/each}
                </div>
              </div>

            {:else if activeEventId === "a-holdover-from-the-war"}
              {@const needRelocate = game.supplies.safehouses <= 0}
              <div class="sub-section">
                <span class="sub-label">
                  {needRelocate && !holdoverRelocate
                    ? "Supply empty — first pick an existing Safehouse to relocate:"
                    : "Choose any city without a Safehouse:"}
                </span>
                {#if needRelocate}
                  <div class="chip-row">
                    {#each citiesWithSafehouses as shCity (shCity.id)}
                      <button
                        type="button"
                        class="pick-chip"
                        aria-pressed={holdoverRelocate === shCity.id}
                        onclick={() => (holdoverRelocate = shCity.id)}
                      >
                        Move from {shCity.name}
                      </button>
                    {/each}
                  </div>
                {/if}
                <div class="chip-row">
                  {#each ["all", "north-america", "south-america", "europe", "africa", "asia", "pacific-rim"] as const as reg (reg)}
                    <button type="button" class="reg-chip" aria-pressed={regionFilter === reg} onclick={() => (regionFilter = reg)}>
                      {reg === "all" ? "All" : pack.regionNames[reg]}
                    </button>
                  {/each}
                </div>
                <div class="chip-row">
                  {#each filteredCities.filter((c) => !game.cities[c.id]?.safehouse).slice(0, 24) as c (c.id)}
                    <button
                      type="button"
                      class="pick-chip"
                      disabled={needRelocate && !holdoverRelocate}
                      onclick={() => {
                        holdoverCity = c.id;
                        sendCommand({
                          type: "PLAY",
                          player: session.activeLocalPlayer,
                          play: {
                            e: "a-holdover-from-the-war",
                            city: c.id,
                            ...(holdoverRelocate ? { relocateFrom: holdoverRelocate } : {}),
                          },
                        });
                      }}
                    >
                      {c.name}
                    </button>
                  {/each}
                </div>
              </div>

            {:else if activeEventId === "bureaucratic-entanglements" || activeEventId === "trial-vaccine"}
              {@const isVaccine = activeEventId === "trial-vaccine"}
              {@const pool = isVaccine ? citiesWithCubes : citiesWithAgents}
              <div class="sub-section">
                <span class="sub-label">
                  {isVaccine ? "Pick 2 Disease cubes to remove" : "Pick 1 or 2 Soviet agents to remove"} ({multiCities.length}/2 selected)
                </span>
                <div class="chip-row">
                  {#each pool as c (c.id)}
                    {@const count = multiCities.filter((x) => x === c.id).length}
                    {@const avail = isVaccine ? game.cities[c.id].diseaseCubes : game.cities[c.id].agents}
                    <button
                      type="button"
                      class="pick-chip"
                      disabled={multiCities.length >= 2 || count >= avail}
                      onclick={() => (multiCities = [...multiCities, c.id])}
                    >
                      {c.name} ({avail - count} left)
                    </button>
                  {/each}
                </div>
                <div class="builder-foot">
                  <span>Selected: {multiCities.map((id) => pack.cityById[id].name).join(", ") || "None"}</span>
                  <div class="head-right">
                    {#if multiCities.length > 0}
                      <button type="button" class="btn-sec" onclick={() => (multiCities = [])}>Clear</button>
                    {/if}
                    <button
                      type="button"
                      class="btn-pri"
                      disabled={isVaccine ? multiCities.length !== 2 : multiCities.length < 1}
                      onclick={() =>
                        sendCommand({
                          type: "PLAY",
                          player: session.activeLocalPlayer,
                          play: isVaccine
                            ? { e: "trial-vaccine", targets: multiCities }
                            : { e: "bureaucratic-entanglements", targets: multiCities },
                        })}
                    >
                      Play {activeEventDef.name}
                    </button>
                  </div>
                </div>
              </div>

            {:else if activeEventId === "diversion"}
              <div class="sub-section">
                <span class="sub-label">1. Pick 1–3 Incident tokens to move ({multiCities.length}/3)</span>
                <div class="chip-row">
                  {#each citiesWithIncidents as c (c.id)}
                    {@const used = multiCities.filter((x) => x === c.id).length}
                    <button
                      type="button"
                      class="pick-chip"
                      disabled={multiCities.length >= 3 || used >= game.cities[c.id].incidents}
                      onclick={() => (multiCities = [...multiCities, c.id])}
                    >
                      {c.name} ({game.cities[c.id].incidents - used})
                    </button>
                  {/each}
                </div>
                <span class="sub-label">2. Destination City ({diversionDest ? pack.cityById[diversionDest].name : "choose"})</span>
                <div class="chip-row">
                  {#each filteredCities.slice(0, 18) as c (c.id)}
                    <button
                      type="button"
                      class="pick-chip"
                      aria-pressed={diversionDest === c.id}
                      onclick={() => (diversionDest = c.id)}
                    >
                      {c.name}
                    </button>
                  {/each}
                </div>
                <div class="builder-foot">
                  <button type="button" class="btn-sec" onclick={() => (multiCities = [])}>Reset</button>
                  <button
                    type="button"
                    class="btn-pri"
                    disabled={multiCities.length < 1 || !diversionDest}
                    onclick={() => {
                      if (!diversionDest) return;
                      sendCommand({
                        type: "PLAY",
                        player: session.activeLocalPlayer,
                        play: { e: "diversion", sources: multiCities, to: diversionDest },
                      });
                    }}
                  >
                    Move Incidents
                  </button>
                </div>
              </div>

            {:else if activeEventId === "spectrum-interference"}
              <div class="sub-section">
                <span class="sub-label">Choose 1 or 2 Active Satellites to Remove ({spectrumRegions.length}/2)</span>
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
                </div>
                <div class="builder-foot">
                  <span></span>
                  <button
                    type="button"
                    class="btn-pri"
                    disabled={spectrumRegions.length < 1}
                    onclick={() =>
                      sendCommand({
                        type: "PLAY",
                        player: session.activeLocalPlayer,
                        play: { e: "spectrum-interference", regions: spectrumRegions },
                      })}
                  >
                    Disable Selected Satellites
                  </button>
                </div>
              </div>

            {:else if activeEventId === "undocumented-actions"}
              <div class="sub-section">
                <span class="sub-label">Choose Active Restriction to Ignore This Turn</span>
                <div class="chip-row">
                  {#each game.activeRestrictions as rid (rid)}
                    {@const def = pack.restrictions.find((r) => r.id === rid)}
                    <button
                      type="button"
                      class="pick-chip"
                      onclick={() =>
                        sendCommand({
                          type: "PLAY",
                          player: session.activeLocalPlayer,
                          play: { e: "undocumented-actions", restriction: rid as RestrictionId },
                        })}
                    >
                      {def?.name ?? rid}
                    </button>
                  {/each}
                </div>
              </div>

            {:else if activeEventId === "encoded-messages"}
              <div class="sub-section">
                <span class="sub-label">Swap 1 Non-Symptom Card Between Two Operatives</span>
                <div class="swap-cols">
                  <div>
                    <div class="chip-row">
                      {#each game.seats as s (s)}
                        <button type="button" class="reg-chip" aria-pressed={encodeSeatA === s} onclick={() => { encodeSeatA = s; encodeCardA = null; }}>
                          {seatName(s)}
                        </button>
                      {/each}
                    </div>
                    <div class="chip-row">
                      {#each (encodeSeatA ? game.players[encodeSeatA].hand : []) as entry (entry.id)}
                        {#if entry.card.kind !== "symptom" && !(entry.card.kind === "event" && entry.card.event === "encoded-messages")}
                          <button type="button" class="pick-chip" aria-pressed={encodeCardA === entry.id} onclick={() => (encodeCardA = entry.id)}>
                            {entry.card.kind === "city" ? pack.cityById[entry.card.city].name : entry.card.kind === "event" ? pack.eventById[entry.card.event].name : entry.card.kind}
                          </button>
                        {/if}
                      {/each}
                    </div>
                  </div>
                  <div>
                    <div class="chip-row">
                      {#each game.seats.filter((s) => s !== encodeSeatA) as s (s)}
                        <button type="button" class="reg-chip" aria-pressed={encodeSeatB === s} onclick={() => { encodeSeatB = s; encodeCardB = null; }}>
                          {seatName(s)}
                        </button>
                      {/each}
                    </div>
                    <div class="chip-row">
                      {#each (encodeSeatB ? game.players[encodeSeatB].hand : []) as entry (entry.id)}
                        {#if entry.card.kind !== "symptom" && !(entry.card.kind === "event" && entry.card.event === "encoded-messages")}
                          <button type="button" class="pick-chip" aria-pressed={encodeCardB === entry.id} onclick={() => (encodeCardB = entry.id)}>
                            {entry.card.kind === "city" ? pack.cityById[entry.card.city].name : entry.card.kind === "event" ? pack.eventById[entry.card.event].name : entry.card.kind}
                          </button>
                        {/if}
                      {/each}
                    </div>
                  </div>
                </div>
                <div class="builder-foot">
                  <span></span>
                  <button
                    type="button"
                    class="btn-pri"
                    disabled={!encodeSeatA || !encodeSeatB || !encodeCardA || !encodeCardB || encodeSeatA === encodeSeatB}
                    onclick={() => {
                      if (!encodeSeatA || !encodeSeatB || !encodeCardA || !encodeCardB) return;
                      sendCommand({
                        type: "PLAY",
                        player: session.activeLocalPlayer,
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
              </div>

            {:else if activeEventId === "weekend-rendezvous"}
              {@const occupiedCities = [...new Set(game.seats.filter((s) => !game.players[s].infiltration).map((s) => game.players[s].location))]}
              <div class="sub-section">
                <span class="sub-label">1. Anchor City (with an Operative)</span>
                <div class="chip-row">
                  {#each occupiedCities as cId (cId)}
                    <button type="button" class="pick-chip" aria-pressed={rendezvousAnchor === cId} onclick={() => { rendezvousAnchor = cId; rendezvousSeats = []; }}>
                      {pack.cityById[cId].name}
                    </button>
                  {/each}
                </div>
                <span class="sub-label">2. Operatives to Bring Here</span>
                <div class="chip-row">
                  {#each game.seats.filter((s) => !game.players[s].infiltration && game.players[s].location !== rendezvousAnchor) as s (s)}
                    {@const picked = rendezvousSeats.includes(s)}
                    <button
                      type="button"
                      class="pick-chip"
                      aria-pressed={picked}
                      onclick={() => {
                        rendezvousSeats = picked ? rendezvousSeats.filter((x) => x !== s) : [...rendezvousSeats, s];
                      }}
                    >
                      {seatName(s)} ({pack.cityById[game.players[s].location].name})
                    </button>
                  {/each}
                </div>
                <div class="builder-foot">
                  <span></span>
                  <button
                    type="button"
                    class="btn-pri"
                    disabled={!rendezvousAnchor || rendezvousSeats.length === 0}
                    onclick={() => {
                      if (!rendezvousAnchor) return;
                      sendCommand({
                        type: "PLAY",
                        player: session.activeLocalPlayer,
                        play: { e: "weekend-rendezvous", to: rendezvousAnchor, seats: rendezvousSeats },
                      });
                    }}
                  >
                    Move Selected Operatives
                  </button>
                </div>
              </div>

            {:else}
              <!-- Direct engine-generated options (Counter-Intelligence, Scramble Teams, Cover of Darkness, Forecast, One Quiet Night, Extended Time, Border Security, Decryption Book) -->
              <div class="orders-grid">
                {#each directEventMatches.slice(0, 18) as opt (opt.key)}
                  <button type="button" class="order-btn" onclick={() => sendCommand(opt.command)}>
                    {cleanLabel(opt.label)}
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        {/if}
      </section>
    </PaperSheet>
  </div>
</div>

<style>
  .composer-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4.5rem 1.25rem 1.25rem;
    background: color-mix(in srgb, var(--surface-desk) 56%, transparent);
    transition: background var(--dur-quick) var(--ease-mechanical);
  }

  .composer-backdrop.aside {
    background: transparent;
    pointer-events: none;
  }

  .composer-shell {
    width: min(60rem, 100%);
    max-height: calc(100vh - 5.75rem);
  }

  .comp-pad {
    padding: 0.9rem 1.1rem 1rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.72rem;
  }

  .comp-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
    padding-bottom: 0.5rem;
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .tab-bar,
  .head-right,
  .chip-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }

  .tab-btn,
  .btn-sec,
  .btn-pri {
    padding: 0.34rem 0.72rem;
    border: 1.3px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .tab-btn,
  .btn-sec {
    background: var(--surface-map-margin);
    color: var(--ink-paper);
  }

  .tab-btn[aria-selected="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .btn-pri {
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
    border-color: var(--ink-passport-foil);
  }

  .btn-pri:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .orders-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: 0.45rem;
  }

  .order-btn {
    padding: 0.48rem 0.68rem;
    border: 1.3px solid color-mix(in srgb, var(--ink-paper) 38%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 700;
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .order-btn:hover {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .event-pick-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
    gap: 0.6rem;
  }

  .event-tile {
    display: grid;
    grid-template-columns: 5.4rem minmax(0, 1fr);
    gap: 0.55rem;
    align-items: start;
    padding: 0.48rem;
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 38%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .event-tile img {
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    display: block;
  }

  .event-tile strong {
    display: block;
    font-family: var(--font-display);
    font-size: 0.92rem;
    margin-bottom: 0.16rem;
  }

  .event-tile p,
  .builder-rules,
  .empty-copy {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.34;
  }

  .event-builder {
    display: grid;
    gap: 0.65rem;
  }

  .builder-head {
    display: grid;
    grid-template-columns: 7rem minmax(0, 1fr);
    gap: 0.75rem;
    align-items: center;
  }

  .builder-head h3 {
    margin: 0 0 0.2rem;
    font-family: var(--font-display);
    font-size: 1.14rem;
  }

  .builder-art {
    width: 100%;
    aspect-ratio: 16 / 10;
    object-fit: cover;
    display: block;
    box-shadow: var(--shadow-slip);
  }

  .sub-section {
    display: grid;
    gap: 0.42rem;
  }

  .sub-label {
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .pick-chip,
  .reg-chip {
    padding: 0.3rem 0.62rem;
    border: 1.3px solid color-mix(in srgb, var(--ink-paper) 42%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 700;
    cursor: pointer;
  }

  .reg-chip {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
  }

  .pick-chip[aria-pressed="true"],
  .reg-chip[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .pick-chip:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .swap-cols {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }

  .builder-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
    padding-top: 0.45rem;
    border-top: 1.2px solid color-mix(in srgb, var(--ink-paper) 20%, transparent);
    font-size: 0.86rem;
  }

  .return-pill {
    position: fixed;
    bottom: 1.1rem;
    left: 50%;
    transform: translateX(-50%);
    pointer-events: auto;
    padding: 0.5rem 1.05rem;
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.85rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    box-shadow: var(--shadow-document);
    cursor: pointer;
  }
</style>
