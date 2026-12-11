<script lang="ts">
  import { pack, type CityId, type PlayerView } from "@repo/game";
  import { onMount } from "svelte";
  import { pxToRem, remToPx } from "#lib/design/tokens.ts";
  import { computeCityCopyPips } from "#lib/hud/liveCards.svelte.ts";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let {
    view,
    city,
    pos,
    palette: propPalette = null,
    actionHint = null,
  }: {
    view: PlayerView | null;
    city: CityId | null;
    pos: { x: number; y: number } | null;
    palette?: Palette | null;
    actionHint?: string | null;
  } = $props();

  let popEl = $state<HTMLElement | null>(null);
  let localPalette = $state.raw<Palette | null>(null);
  const palette = $derived(propPalette ?? localPalette);

  onMount(() => {
    if (!propPalette) localPalette = readPalette();
  });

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
  const cardLocationText = $derived.by(() => {
    if (!copies) return null;
    if (copies.inHands > 0) return "Card in hand";
    if (copies.discarded > 0) return "Card discarded";
    if (copies.inDeck > 0) return "Card in deck";
    return "Objective card";
  });

  const clamped = $derived.by(() => {
    if (!pos || !city) return null;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
    const vh = typeof window !== "undefined" ? window.innerHeight : 900;
    const padX = remToPx(8.5);
    const padTop = remToPx(6);
    const padBottom = remToPx(2);
    return {
      x: Math.max(padX, Math.min(vw - padX, pos.x)),
      y: Math.max(padTop, Math.min(vh - padBottom, pos.y)),
    };
  });

  $effect(() => {
    const el = popEl;
    if (!el) return;
    if (clamped && cityDef && palette) {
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
  class="city-slip-host"
  role="tooltip"
  style:left={clamped ? pxToRem(clamped.x) : "0"}
  style:top={clamped ? pxToRem(clamped.y) : "0"}
>
  {#if cityDef && cityState && palette}
    <PaperSheet {palette} stock="manila" elevated tilt={-0.35} seed={37}>
      <div class="city-slip">
        <div class="slip-head">
          <InlineSymbol id={cityDef.affiliation} size="base" />
          <strong>{cityDef.name}</strong>
          <span class="region-tag">{cityDef.region.replace("-", " ")}</span>
        </div>
        <div class="slip-metrics">
          {#if cityState.effectiveSurveillance > 0}
            <span class="m warn"><InlineSymbol id="surveillance" size="sm" /> {cityState.effectiveSurveillance}</span>
          {/if}
          {#if cityState.agents > 0}
            <span class="m" class:warn={cityState.agents >= 3}><InlineSymbol id="agent" size="sm" /> {cityState.agents}</span>
          {/if}
          {#if cityState.diseaseCubes > 0}
            <span class="m" class:warn={cityState.diseaseCubes >= 3}><InlineSymbol id="medusa" size="sm" /> {cityState.diseaseCubes}</span>
          {/if}
          {#if cityState.permanentSafehouse || cityState.safehouse}
            <span class="m"><InlineSymbol id="safehouse" size="sm" /> {cityState.permanentSafehouse ? "Perm" : "Temp"}</span>
          {/if}
          {#if cityState.controlCenter}
            <span class="m warn">{cityState.bugged ? "CC · Bugged" : "Control Center"}</span>
          {/if}
          {#if cityState.contaminated}
            <span class="m warn">Contaminated</span>
          {/if}
          {#if cityState.exposedIntensity}
            <span class="m warn">Exposed {cityState.exposedIntensity}</span>
          {/if}
          {#if threatProb > 0}
            <span class="m">Threat {Math.round(threatProb * 100)}%</span>
          {/if}
          {#if cardLocationText}
            <span class="m">{cardLocationText}</span>
          {/if}
        </div>
        {#if actionHint}
          <div class="slip-cta">{actionHint}</div>
        {/if}
      </div>
    </PaperSheet>
  {/if}
</div>

<style>
  .city-slip-host {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    transform: translate(-50%, calc(-100% - 16px));
    pointer-events: none;
    z-index: var(--z-tooltip);
  }

  .city-slip-host:not(:popover-open) {
    display: none;
  }

  .city-slip {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-2-5);
    color: var(--ink-paper);
    white-space: nowrap;
  }

  .slip-head {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
  }

  .slip-head strong {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .region-tag {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--ink-paper-muted);
    text-transform: uppercase;
  }

  .slip-metrics {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    color: var(--ink-paper-muted);
    font-variant-numeric: tabular-nums;
  }

  .m {
    display: inline-flex;
    align-items: center;
    gap: var(--space-0-5);
  }

  .m.warn {
    color: var(--signal-espionage-deep);
  }

  .slip-cta {
    padding-top: var(--space-1);
    border-top: 1px solid color-mix(in srgb, var(--ink-paper) 20%, transparent);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--surface-passport-allied);
  }
</style>
