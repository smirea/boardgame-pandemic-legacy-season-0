<script lang="ts">
  import { pack } from "@repo/game";
  import type { PlayerCard } from "@repo/game";
  import { pingable } from "@stefan.inc/boardgame-engine/svelte";
  import { AFFILIATION_TOKENS, REGION_TOKENS, cssVar } from "#lib/design/tokens.ts";
  import { originals, scanForPlayerCard } from "#lib/scans.svelte.ts";
  import { hoverTip } from "#lib/session/hover.svelte";
  import RegionPatternDefs from "./RegionPatternDefs.svelte";
  import SymbolIcon from "./SymbolIcon.svelte";

  type Props = {
    card: PlayerCard;
    selected?: boolean;
    playable?: boolean;
    compact?: boolean;
    onclick?: () => void;
    onpeek?: (refId: string, label: string) => void;
  };

  let { card, selected = false, playable = false, compact = false, onclick, onpeek }: Props = $props();

  const city = $derived(card.kind === "city" ? pack.cityById[card.city] : null);
  const eventDef = $derived(card.kind === "event" ? pack.eventById[card.event] : null);
  const regionToken = $derived(
    card.kind === "city" && city
      ? REGION_TOKENS[city.region]
      : card.kind === "satellite"
        ? REGION_TOKENS[card.region]
        : null,
  );
  const uid = $derived(`card-${card.id.replace(/[^a-z0-9_-]/gi, "")}`);
  const originalScan = $derived(scanForPlayerCard(card));
  const showingOriginal = $derived(originals.held && Boolean(originalScan));
  const cardLabel = $derived.by(() => {
    if (card.kind === "city" && city) return `${city.name} (${city.country})`;
    if (card.kind === "event" && eventDef) return `Event: ${eventDef.name}`;
    if (card.kind === "symptom") return `Symptom: ${card.name}`;
    if (card.kind === "escalation") return "Escalation";
    if (card.kind === "satellite" && regionToken) return `Satellite: ${regionToken.label}`;
    return "Relapse";
  });

  function onEnter(event: PointerEvent) {
    if (card.kind === "city" && city) {
      hoverTip.show(
        {
          title: city.name,
          subtitle: `${city.country} · ${REGION_TOKENS[city.region].label}`,
          body: `Affiliation: ${AFFILIATION_TOKENS[city.affiliation].label} · Keypad #${city.keypad}. Used for flights, building safehouses, assembling teams, or satisfying infiltration security tokens.`,
          meta: [
            { label: "Region", value: REGION_TOKENS[city.region].label },
            { label: "Keypad", value: String(city.keypad), tone: "attention" },
          ],
        },
        event,
      );
    } else if (card.kind === "event" && eventDef) {
      hoverTip.show(
        {
          title: eventDef.name,
          subtitle: "Funded Event",
          body: eventDef.text,
        },
        event,
      );
    } else if (card.kind === "symptom") {
      hoverTip.show(
        {
          title: card.name,
          subtitle: "MEDUSA Symptom",
          body: "Cannot be discarded normally and counts against your hand limit. Clear via Get Treatment action in a city with a safehouse.",
          meta: [{ label: "Status", value: "Locked in hand", tone: "medusa" }],
        },
        event,
      );
    } else if (card.kind === "escalation") {
      hoverTip.show(
        {
          title: "ESCALATION",
          subtitle: "Crisis Card",
          body: "Increases Threat Level, draws the bottom Threat card to add 3 Agents, and intensifies the Threat discard pile.",
        },
        event,
      );
    } else if (card.kind === "satellite") {
      hoverTip.show(
        {
          title: `Satellite — ${REGION_TOKENS[card.region].label}`,
          subtitle: "Soviet Orbital Reconnaissance",
          body: `Adds +1 effective surveillance to every city in ${REGION_TOKENS[card.region].label} until disabled or destroyed at PEARL.`,
        },
        event,
      );
    } else if (card.kind === "relapse") {
      hoverTip.show(
        {
          title: "RELAPSE",
          subtitle: "Chronic Infection Trigger",
          body: "Immediate MEDUSA symptom relapse tied to Chronic Infection stickers.",
        },
        event,
      );
    }
  }
</script>

<button
  type="button"
  class="player-card"
  class:selected
  class:playable
  class:compact
  class:showing-original={showingOriginal}
  class:is-event={card.kind === "event"}
  class:is-symptom={card.kind === "symptom"}
  class:is-escalation={card.kind === "escalation"}
  class:is-satellite={card.kind === "satellite"}
  class:is-relapse={card.kind === "relapse"}
  data-original-active={showingOriginal ? "true" : undefined}
  style:--card-accent={regionToken ? cssVar(regionToken.colorToken) : "var(--signal-classified)"}
  {@attach pingable(`card:${card.id}`, cardLabel, () => ({
    id: card.id,
    kind: card.kind,
    label: cardLabel,
    selected,
    playable,
  }))}
  onclick={onclick}
  onpointerenter={onEnter}
  onpointermove={(e) => hoverTip.move(e)}
  onpointerleave={() => hoverTip.hide()}
>
  {#if showingOriginal && originalScan}
    <img
      src={originalScan.front}
      alt={`Original scan: ${cardLabel}`}
      class="original-scan-face"
      draggable="false"
    />
  {:else if card.kind === "city" && city && regionToken}
    <div class="city-band">
      <svg class="band-svg" viewBox="0 0 120 46" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <RegionPatternDefs prefix={uid} />
        </defs>
        <rect width="120" height="46" fill={`url(#${uid}-${regionToken.patternId})`} />
      </svg>
      <div class="band-top">
        <SymbolIcon kind={city.affiliation} size={compact ? 18 : 22} />
        <span class="keypad">{city.keypad}</span>
      </div>
    </div>
    <div class="city-body">
      <strong class="card-title">{city.name}</strong>
      {#if !compact}
        <span class="card-sub">{city.country}</span>
        <span class="card-region">{regionToken.label}</span>
      {/if}
    </div>
  {:else if card.kind === "event" && eventDef}
    <div class="special-head event-head">
      <span class="kind-tag">EVENT</span>
      {#if onpeek && originalScan}
        <span
          class="peek-chip"
          role="button"
          tabindex="0"
          onclick={(e) => {
            e.stopPropagation();
            onpeek(originalScan.id, eventDef.name);
          }}
          onkeydown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              onpeek(originalScan.id, eventDef.name);
            }
          }}
        >
          SCAN
        </span>
      {/if}
    </div>
    <div class="special-body">
      <strong class="card-title">{eventDef.name}</strong>
      {#if !compact}
        <p class="card-copy">{eventDef.text}</p>
      {/if}
    </div>
  {:else if card.kind === "symptom"}
    <div class="special-head symptom-head">
      <SymbolIcon kind="symptom" size={16} />
      <span class="kind-tag">SYMPTOM</span>
    </div>
    <div class="special-body">
      <strong class="card-title">{card.name}</strong>
      {#if !compact}
        <p class="card-copy">Locked in hand. Clear at a safehouse.</p>
      {/if}
    </div>
  {:else if card.kind === "escalation"}
    <div class="special-head escalation-head">
      <SymbolIcon kind="incident" size={16} />
      <span class="kind-tag">ESCALATION</span>
    </div>
    <div class="special-body">
      <strong class="card-title">THREAT RISES</strong>
      {#if !compact}
        <p class="card-copy">Increase Threat · Add 3 Agents · Intensify</p>
      {/if}
    </div>
  {:else if card.kind === "satellite" && regionToken}
    <div class="special-head satellite-head">
      <SymbolIcon kind="satellite" size={16} />
      <span class="kind-tag">SATELLITE</span>
    </div>
    <div class="special-body">
      <strong class="card-title">{regionToken.label}</strong>
      {#if !compact}
        <p class="card-copy">+1 Surveillance across region</p>
      {/if}
    </div>
  {:else if card.kind === "relapse"}
    <div class="special-head symptom-head">
      <SymbolIcon kind="disease" size={16} />
      <span class="kind-tag">RELAPSE</span>
    </div>
    <div class="special-body">
      <strong class="card-title">MEDUSA RELAPSE</strong>
    </div>
  {/if}
</button>

<style>
  .player-card {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 7.4rem;
    height: 10.2rem;
    padding: 0;
    border: 1.5px solid var(--border-paper);
    border-radius: 5px;
    background: var(--surface-manila);
    color: var(--ink-paper);
    text-align: left;
    overflow: hidden;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .player-card.compact {
    width: 6rem;
    height: 6.45rem;
  }

  .player-card:hover {
    transform: translateY(-0.45rem);
    box-shadow: var(--shadow-lifted);
    z-index: 4;
  }

  .player-card.playable {
    border-color: var(--signal-attention);
    box-shadow:
      0 0 0 1.5px var(--signal-attention),
      var(--shadow-slip);
  }

  .player-card.selected {
    transform: translateY(-0.85rem);
    border-color: var(--signal-attention);
    box-shadow:
      0 0 0 2.5px var(--signal-attention),
      var(--shadow-lifted);
    z-index: 6;
  }

  .city-band {
    position: relative;
    height: 3.1rem;
    border-bottom: 1.5px solid var(--ink-paper);
    overflow: hidden;
  }

  .compact .city-band {
    height: 2.15rem;
  }

  .band-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .band-top {
    position: relative;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    padding: 0.25rem 0.3rem;
  }

  .keypad {
    display: grid;
    place-items: center;
    min-width: 1.25rem;
    height: 1.25rem;
    padding: 0 0.2rem;
    background: var(--ink-paper);
    color: var(--surface-manila);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    border-radius: 2px;
  }

  .city-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.12rem;
    padding: 0.36rem 0.45rem;
  }

  .card-title {
    font-family: var(--font-display);
    font-size: 0.96rem;
    font-weight: 800;
    line-height: 1.02;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .compact .card-title {
    font-size: 0.8rem;
  }

  .card-sub {
    font-size: 0.7rem;
    color: var(--ink-paper-muted);
    line-height: 1.15;
  }

  .card-region {
    margin-top: auto;
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-paper-muted);
    border-top: 1px dashed var(--border-paper);
    padding-top: 0.25rem;
  }

  .special-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
    padding: 0.35rem 0.45rem;
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--surface-manila);
  }

  .event-head {
    background: var(--surface-passport-neutral);
  }

  .symptom-head {
    background: var(--signal-medusa);
    color: var(--ink-paper);
  }

  .escalation-head {
    background: var(--signal-espionage);
  }

  .satellite-head {
    background: var(--surface-chrome);
  }

  .is-symptom {
    background: var(--surface-security-paper);
    border-color: var(--signal-medusa);
  }

  .is-event {
    background: var(--surface-manila-deep);
  }

  .special-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.45rem 0.5rem;
  }

  .card-copy {
    margin: 0;
    font-size: 0.66rem;
    line-height: 1.25;
    color: var(--ink-paper-muted);
    display: -webkit-box;
    -webkit-line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .peek-chip {
    padding: 0.08rem 0.28rem;
    border: 1px solid var(--border-strong);
    font-size: 0.58rem;
    letter-spacing: 0.08em;
    color: var(--ink-primary);
  }

  .peek-chip:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .player-card.showing-original {
    background: var(--surface-desk);
    padding: 0;
  }

  .player-card.compact.showing-original {
    width: 6.2rem;
    height: 8.6rem;
    transform: translateY(-2.1rem);
    z-index: var(--z-hover);
  }

  .original-scan-face {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    pointer-events: none;
  }
</style>
