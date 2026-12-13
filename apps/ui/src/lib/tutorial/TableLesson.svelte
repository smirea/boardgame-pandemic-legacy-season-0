<script lang="ts">
  import type { PlayerView } from "@repo/game";
  import { tick, untrack } from "svelte";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { PILES } from "#lib/scene/cardMoves.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";
  import type { Guide } from "./guide.svelte.ts";
  import RuleCard from "./RuleCard.svelte";
  import { sequenceFor } from "./sequences.ts";

  let { view, palette, table, hidden, guide, frame, resumeOrders }: {
    frame?: HTMLElement;
    guide: Guide;
    view: PlayerView;
    palette: Palette;
    table: Table;
    hidden: boolean;
    resumeOrders?: () => void;
  } = $props();

  const sequence = $derived(sequenceFor(view));
  const draws = $derived(9 - (view.game?.openingThreatsLeft ?? 9));
  const index = $derived(sequence?.steps.findLastIndex(s => s.afterDraw !== undefined && s.afterDraw <= draws) ?? -1);
  let page = $state(0);
  let closed = $state(false);
  let lesson: HTMLElement | undefined;
  let width = $state(0);
  let height = $state(0);
  const surface = $derived(table.surface);
  const step = $derived(sequence?.steps[page]);

  $effect.pre(() => {
    void guide.generation;
    closed = !sequence || guide.seen(`sequence/${sequence.id}`);
    page = 0;
  });
  $effect.pre(() => {
    const next = index;
    void guide.generation;
    void sequence;
    untrack(() => { page = Math.max(page, next); });
  });

  const visible = $derived(!!resumeOrders && !closed && !hidden && !guide.suspended() && !!step && guide.allows(step.topic));
  const lastCity = $derived(step && "city" in step.target && step.target.city === "last-threat" ?
    view.game?.threatDiscard.at(-1)?.city : undefined);
  const goal = $derived(step?.example === "known-target" ?
    view.game?.objectives.find(o => o.status === "active" && o.targetCities?.length === 1)?.positions[0] : undefined);
  const belowTools = $derived.by(() => {
    const tools = guide.landmarks.get("tools");
    if (!frame || !tools || !surface) return 0;
    return tools.getBoundingClientRect().bottom - frame.getBoundingClientRect().top + 12;
  });
  const target = $derived.by(() => {
    if (!surface || !step || !view.game) return;
    const place = step.target;
    if ("landmark" in place) {
      const element = guide.landmarks.get(place.landmark);
      if (!element || !frame) return;
      const box = element.getBoundingClientRect();
      const parent = frame.getBoundingClientRect();
      return { x: box.left - parent.left - 5, y: box.top - parent.top + box.height / 2, radius: 0, box };
    }
    if ("pile" in place) return { ...surface.toScreen(PILES[place.pile]), radius: 69 };
    const city = place.city === "last-threat" ? lastCity : place.city;
    if (!city) return { ...surface.toScreen(PILES.threat), radius: 58 };
    return { ...surface.toScreen(CITY_POS[city]), radius: 44 };
  });

  $effect(() => {
    if (visible && target && sequence?.onceVisible) guide.remember(`sequence/${sequence.id}`);
  });

  function close() {
    if (sequence) guide.remember(`sequence/${sequence.id}`);
    const restore = lesson?.contains(document.activeElement);
    closed = true;
    if (restore) void tick().then(() => resumeOrders?.());
  }
  function key(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || !visible) return;
    event.preventDefault();
    close();
  }
</script>

<svelte:window onkeydown={key} />

{#if visible && sequence && step && target && surface}
  {@const left = !target.box && target.x > surface.width * 0.405}
  {@const x = left ? surface.width * 0.025 : surface.width * 0.785 - width}
  {@const aboveDeck = surface.toScreen(PILES.threat).y - surface.height * 0.1 - height / 2}
  {@const y = left ? Math.max(belowTools + height / 2, Math.min(surface.height * 0.45, aboveDeck)) : surface.height * 0.45}
  {@const end = left || target.box ? x + width : x}
  {@const radius = target.radius * surface.width / 1440}
  {@const angle = Math.atan2(y - target.y, end - target.x)}
  <svg class="pointer" width={surface.width} height={surface.height} aria-hidden="true">
    <g>
      {#if target.box}
        <rect x={target.x} y={target.y - target.box.height / 2 - 4} width={target.box.width + 10} height={target.box.height + 8} rx="4" />
      {:else}
        <circle cx={target.x} cy={target.y} r={radius} />
      {/if}
      <line x1={target.x + radius * Math.cos(angle)} y1={target.y + radius * Math.sin(angle)} x2={end} y2={y} />
    </g>
  </svg>
  <div class="instruction" bind:this={lesson} bind:clientWidth={width} bind:clientHeight={height} style:transform={`translate(${x}px, ${y}px) translateY(-50%)`}
    aria-live="polite">
    <RuleCard {palette} topic={step.topic} prompt={step.prompt} group={Math.floor(draws / 3)} {goal}
      city={lastCity} agents={lastCity && view.game ? view.game.cities[lastCity].agents : undefined}>
      {#snippet controls()}
        {#if sequence.steps.length > 1}
          <button type="button" onclick={close}>Skip tour</button>
          <span>{page + 1} / {sequence.steps.length}</span>
          <button type="button" aria-disabled={!page} aria-label="Previous tip" onclick={() => { if (page) page--; }}>←</button>
        {/if}
        <button class="next" type="button" onclick={() => page + 1 < sequence.steps.length ? page++ : close()}>
          {page + 1 < sequence.steps.length ? "Next tip →" : "Got it"}
        </button>
      {/snippet}
    </RuleCard>
  </div>
{/if}

<style>
  .pointer, .instruction { position: absolute; top: 0; left: 0; z-index: var(--z-hud); }
  .pointer { fill: none; stroke: var(--surface-saffron); stroke-width: 0.21rem;
    filter: drop-shadow(0 0 0.11rem var(--ink-paper)); pointer-events: none; }
  .instruction { width: 29rem; }
  span { margin-left: auto; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  button { cursor: pointer; padding: var(--space-1) var(--space-3); font-size: var(--font-size-button); font-weight: 600; }
  button[aria-disabled="true"] { opacity: 0.4; cursor: default; }
  .next { color: var(--ink-primary); background: var(--surface-desk); }
  button:not([aria-disabled="true"]):hover { color: var(--ink-paper); background: var(--surface-saffron); }
</style>
