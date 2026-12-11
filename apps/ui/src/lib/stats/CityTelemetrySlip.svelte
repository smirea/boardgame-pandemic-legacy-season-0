<script lang="ts">
  import { pack, type CityId, type PlayerView } from "@repo/game";
  import { computeCityCopyPips } from "#lib/hud/liveCards.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let {
    view,
    city,
    pos,
    actionHint = null,
  }: {
    view: PlayerView | null;
    city: CityId | null;
    pos: { x: number; y: number } | null;
    actionHint?: string | null;
  } = $props();

  let popEl = $state<HTMLElement | null>(null);

  const cityDef = $derived(city ? pack.cityById[city] : null);
  const cityState = $derived(city && view?.game ? view.game.cities[city] : null);
  const threatProb = $derived(
    city && view?.game?.insights
      ? Math.max(
          view.game.insights.threat.cityOdds[city] ?? 0,
          view.game.insights.threat.infectionOdds[city] ?? 0,
        )
      : 0,
  );
  const copies = $derived(city ? computeCityCopyPips(view, city) : null);

  const clamped = $derived.by(() => {
    if (!pos || !city) return null;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
    const vh = typeof window !== "undefined" ? window.innerHeight : 900;
    return {
      x: Math.max(115, Math.min(vw - 115, pos.x)),
      y: Math.max(85, Math.min(vh - 30, pos.y)),
    };
  });

  $effect(() => {
    const el = popEl;
    if (!el) return;
    if (clamped && cityDef) {
      if (!el.matches(":popover-open")) {
        try {
          el.showPopover();
        } catch {
          // Ignore while detached
        }
      }
    } else if (el.matches(":popover-open")) {
      try {
        el.hidePopover();
      } catch {
        // Ignore while detached
      }
    }
  });
</script>

<div
  bind:this={popEl}
  popover="manual"
  class="city-slip"
  role="tooltip"
  style:left={clamped ? `${clamped.x}px` : "0px"}
  style:top={clamped ? `${clamped.y}px` : "0px"}
>
  {#if cityDef && cityState}
    <div class="slip-head">
      <InlineSymbol id={cityDef.affiliation} size="0.95rem" />
      <strong>{cityDef.name}</strong>
      <span class="region-tag">{cityDef.region.replace("-", " ")}</span>
    </div>
    <div class="slip-metrics">
      {#if cityState.effectiveSurveillance > 0}
        <span class="m warn"><InlineSymbol id="surveillance" size="0.82rem" /> {cityState.effectiveSurveillance}</span>
      {/if}
      {#if cityState.agents > 0}
        <span class="m" class:warn={cityState.agents >= 3}><InlineSymbol id="agent" size="0.82rem" /> {cityState.agents}</span>
      {/if}
      {#if cityState.diseaseCubes > 0}
        <span class="m" class:warn={cityState.diseaseCubes >= 3}><InlineSymbol id="medusa" size="0.82rem" /> {cityState.diseaseCubes}</span>
      {/if}
      {#if cityState.permanentSafehouse || cityState.safehouse}
        <span class="m"><InlineSymbol id="safehouse" size="0.82rem" /> {cityState.permanentSafehouse ? "Perm" : "Temp"}</span>
      {/if}
      {#if cityState.controlCenter}
        <span class="m warn">{cityState.bugged ? "CC · BUGGED" : "CONTROL CTR"}</span>
      {/if}
      {#if cityState.contaminated}
        <span class="m warn">CONTAM</span>
      {/if}
      {#if cityState.exposedIntensity}
        <span class="m warn">EXP {cityState.exposedIntensity}</span>
      {/if}
      {#if threatProb > 0}
        <span class="m">Threat {Math.round(threatProb * 100)}%</span>
      {/if}
      {#if copies}
        <span class="m">Cards H:{copies.inHands} D:{copies.inDeck} X:{copies.discarded}</span>
      {/if}
    </div>
    {#if actionHint}
      <div class="slip-cta">Click: {actionHint}</div>
    {/if}
  {/if}
</div>

<style>
  .city-slip {
    position: fixed;
    inset: auto;
    margin: 0;
    transform: translate(-50%, calc(-100% - 16px));
    pointer-events: none;
    display: grid;
    gap: 0.22rem;
    padding: 0.36rem 0.56rem;
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-lifted);
    white-space: nowrap;
    z-index: var(--z-tooltip);
  }

  .city-slip:not(:popover-open) {
    display: none;
  }

  .slip-head {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }

  .slip-head strong {
    font-family: var(--font-display);
    font-size: 0.9rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .region-tag {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    color: var(--ink-muted);
    text-transform: uppercase;
  }

  .slip-metrics {
    display: flex;
    flex-wrap: wrap;
    gap: 0.38rem;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .m {
    display: inline-flex;
    align-items: center;
    gap: 0.16rem;
  }

  .m.warn {
    color: var(--signal-warning);
    font-weight: 700;
  }

  .slip-cta {
    padding-top: 0.16rem;
    border-top: 1px solid var(--border-subtle);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--signal-attention);
  }
</style>
