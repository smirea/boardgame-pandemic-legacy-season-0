<script lang="ts">
  import { pack } from "@repo/game";
  import type { ThreatCard } from "@repo/game";
  import { pingable } from "@stefan.inc/boardgame-engine/svelte";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import { originals, scanForThreatCard } from "#lib/scans.svelte.ts";
  import RegionPatternDefs from "./RegionPatternDefs.svelte";
  import SymbolIcon from "./SymbolIcon.svelte";

  type Props = {
    card: ThreatCard;
    compact?: boolean;
  };

  let { card, compact = false }: Props = $props();

  const city = $derived(pack.cityById[card.city]);
  const region = $derived(REGION_TOKENS[city.region]);
  const uid = $derived(`threat-${card.id.replace(/[^a-z0-9_-]/gi, "")}`);
  const originalScan = $derived(scanForThreatCard(card));
  const showingOriginal = $derived(originals.held && Boolean(originalScan));
</script>

<article
  class="threat-card"
  class:compact
  class:showing-original={showingOriginal}
  class:is-infection={card.kind === "infection"}
  data-original-active={showingOriginal ? "true" : undefined}
  {@attach pingable(`threat:${card.id}`, `${card.kind === "infection" ? "Infection" : "Threat"}: ${city.name}`, () => ({
    id: card.id,
    kind: card.kind,
    city: city.name,
  }))}
>
  {#if showingOriginal && originalScan}
    <div class="original-wrap">
      <img
        src={originalScan.front}
        alt={`Original ${card.kind} card scan for ${city.name}`}
        class="original-scan-face"
        draggable="false"
      />
      {#if card.kind === "infection"}
        <span class="written-city">{city.name}</span>
      {/if}
    </div>
  {:else}
    <div class="threat-band">
      <svg class="band-svg" viewBox="0 0 140 30" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <RegionPatternDefs prefix={uid} />
        </defs>
        <rect width="140" height="30" fill={`url(#${uid}-${region.patternId})`} />
      </svg>
      <div class="band-row">
        <SymbolIcon kind={city.affiliation} size={18} />
        <span class="kind-pill">
          {card.kind === "infection" ? `INFECTION · ${card.startingIntensity}` : "THREAT"}
        </span>
      </div>
    </div>
    <div class="threat-body">
      <strong>{city.name}</strong>
      <span class="sub">{region.label}</span>
      {#if !compact}
        {#if card.kind === "infection"}
          <p class="effect medusa-effect">
            <SymbolIcon kind="disease" size={14} /> Add {card.startingIntensity} disease cube{card.startingIntensity === 1 ? "" : "s"}
          </p>
        {:else}
          <p class="effect">
            <span class="inc-title">{city.incidentTitle}:</span> {city.incidentText}
          </p>
        {/if}
      {/if}
    </div>
  {/if}
</article>

<style>
  .threat-card {
    display: flex;
    flex-direction: column;
    width: 10.5rem;
    border: 1.5px solid var(--border-strong);
    border-radius: 5px;
    background: var(--surface-reference-card);
    color: var(--ink-primary);
    overflow: hidden;
    box-shadow: var(--shadow-slip);
  }

  .threat-card.compact {
    width: 8.6rem;
  }

  .threat-card.is-infection {
    border-color: var(--signal-medusa);
  }

  .threat-band {
    position: relative;
    height: 1.9rem;
    border-bottom: 1px solid var(--border-strong);
  }

  .band-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .band-row {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.2rem 0.35rem;
  }

  .kind-pill {
    padding: 0.08rem 0.3rem;
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    border-radius: 2px;
  }

  .threat-body {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    padding: 0.45rem 0.5rem;
  }

  strong {
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 800;
    line-height: 1.05;
    text-transform: uppercase;
  }

  .sub {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    color: var(--ink-muted);
    text-transform: uppercase;
  }

  .effect {
    margin: 0.15rem 0 0;
    font-size: 0.68rem;
    line-height: 1.3;
    color: var(--ink-muted);
  }

  .inc-title {
    color: var(--signal-espionage);
    font-weight: 700;
  }

  .medusa-effect {
    color: var(--signal-medusa);
    font-weight: 600;
  }

  .threat-card.showing-original {
    background: var(--surface-desk);
    width: 9.2rem;
  }

  .threat-card.showing-original.is-infection {
    width: 11.5rem;
  }

  .original-wrap {
    position: relative;
    width: 100%;
    aspect-ratio: 5 / 7;
  }

  .is-infection .original-wrap {
    aspect-ratio: 7 / 5;
  }

  .original-scan-face {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    pointer-events: none;
  }

  .written-city {
    position: absolute;
    left: 0.45rem;
    right: 0.45rem;
    bottom: 0.35rem;
    padding: 0.1rem 0.35rem;
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    color: var(--signal-medusa);
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    font-weight: 700;
    text-align: center;
    text-transform: uppercase;
  }
</style>
