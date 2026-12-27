<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { pxToRem } from "#lib/design/tokens.ts";
  import type { PlayerView } from "@repo/game";
  import { tick, untrack } from "svelte";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { PILES } from "#lib/scene/cardMoves.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";
  import type { Clearances } from "#lib/scene/framing.ts";
  import type { FieldGuideSection, Guide } from "./guide.svelte.ts";
  import RuleCard from "./RuleCard.svelte";
  import { handbookSectionFor, sequenceFor } from "./sequences.ts";
  import type { Topic } from "./topics.ts";

  let { view, palette, table, hidden, guide, frame, panels, resumeOrders, sequenceId, steps, handbookSection, onclose }: {
    frame?: HTMLElement;
    panels?: Clearances;
    guide: Guide;
    view?: PlayerView;
    palette: Palette;
    table?: Table;
    hidden: boolean;
    resumeOrders?: () => void;
    sequenceId?: string;
    steps?: readonly Topic[];
    handbookSection?: FieldGuideSection;
    onclose?: (wasFocused: boolean) => void;
  } = $props();

  const standalone = $derived(!!steps?.length && !!sequenceId);
  const sequence = $derived.by(() => {
    void guide.generation;
    if (standalone || !view) return undefined;
    return sequenceFor(view, guide);
  });
  const draws = $derived(9 - (view?.game?.openingThreatsLeft ?? 9));
  const index = $derived(sequence?.steps.findLastIndex(s => s.afterDraw !== undefined && s.afterDraw <= draws) ?? -1);
  let page = $state(0);
  let closed = $state(false);
  let lesson = $state<HTMLElement>();
  let width = $state(0);
  let height = $state(0);
  const surface = $derived(table?.surface);
  const step = $derived(sequence?.steps[page]);
  const activeKey = $derived(standalone ? sequenceId : sequence ? `sequence/${sequence.id}` : undefined);
  const activeTopic = $derived(standalone ? steps![page] : step?.topic);
  const totalSteps = $derived(standalone ? steps!.length : sequence?.steps.length ?? 0);
  $effect(() => {
    void page;
    if (lesson) lesson.scrollTop = 0;
  });

  $effect.pre(() => {
    void guide.generation;
    closed = !activeKey || guide.seen(activeKey);
    page = 0;
  });
  $effect.pre(() => {
    if (standalone) return;
    const next = index;
    void guide.generation;
    void sequence;
    untrack(() => { page = Math.max(page, next); });
  });

  const visible = $derived(
    !closed && !hidden && !guide.suspended() && !!activeTopic && guide.allows(activeTopic) &&
    (standalone || !!resumeOrders),
  );
  const lastCity = $derived(step && "city" in step.target && step.target.city === "last-threat" ?
    view?.game?.threatDiscard.at(-1)?.city : undefined);
  const goal = $derived(step?.example === "known-target" ?
    view?.game?.objectives.find(o => o.status === "active" && o.targetCities?.length === 1)?.positions[0] : undefined);
  let belowTools = $state(0);
  let landmarkRect = $state<{ x: number; y: number; width: number; height: number }>();

  const landmarkKey = $derived(
    !standalone && step && "landmark" in step.target ? step.target.landmark : undefined,
  );

  $effect(() => {
    const host = frame;
    const tools = guide.landmarks.get("tools");
    const el = landmarkKey ? guide.landmarks.get(landmarkKey) : undefined;
    if (!host || !surface) {
      belowTools = 0;
      landmarkRect = undefined;
      return;
    }
    const measure = () => {
      const parent = host.getBoundingClientRect();
      belowTools = tools ? tools.getBoundingClientRect().bottom - parent.top + 12 : 0;
      if (el) {
        const box = el.getBoundingClientRect();
        const pad = 4;
        landmarkRect = {
          x: box.left - parent.left - 5,
          y: box.top - parent.top - pad,
          width: box.width + 10,
          height: box.height + 2 * pad,
        };
      } else {
        landmarkRect = undefined;
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    if (tools) ro.observe(tools);
    if (el && el !== tools) ro.observe(el);
    return () => ro.disconnect();
  });

  const target = $derived.by(() => {
    if (standalone || !surface || !step || !view?.game) return;
    const place = step.target;
    if ("landmark" in place) {
      const rect = landmarkRect;
      if (!rect) return;
      const dockLeft = rect.x + rect.width / 2 < surface.width * 0.5;
      return {
        x: dockLeft ? rect.x + rect.width / 2 : rect.x,
        y: dockLeft ? rect.y : rect.y + rect.height / 2,
        radius: 0,
        rect,
        dockLeft,
      };
    }
    if ("pile" in place) return { ...surface.toScreen(PILES[place.pile]), radius: 69 };
    const city = place.city === "last-threat" ? lastCity : place.city;
    if (!city) return { ...surface.toScreen(PILES.threat), radius: 58 };
    return { ...surface.toScreen(CITY_POS[city]), radius: 44 };
  });

  $effect(() => {
    if (!standalone && visible && target && sequence?.onceVisible) guide.remember(`sequence/${sequence.id}`);
  });

  function close() {
    if (activeKey) guide.remember(activeKey);
    const restore = !!lesson?.contains(document.activeElement);
    closed = true;
    onclose?.(restore);
    if (!standalone && restore) void tick().then(() => resumeOrders?.());
  }
  function key(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || !visible || lesson?.closest("[inert]")) return;
    event.stopPropagation();
    event.preventDefault();
    if (!event.repeat) close();
  }
</script>

<svelte:window onkeydown={key} />

{#snippet stepper(topic: Topic)}
  {#if topic === "overview" || topic === "turn"}
    <p class="gestures">Hold to inspect. Pinch to zoom, drag to pan. Tap a city for orders.</p>
  {/if}
  <button type="button" data-tip-guide data-ping={standalone ? "hud:guide" : undefined}
    onclick={() => guide.showHandbook(handbookSection ?? handbookSectionFor(topic))}>Field guide</button>
  {#if totalSteps > 1}
    {#if page + 1 < totalSteps}<button type="button" onclick={close}>Skip</button>{/if}
    <span>{page + 1} / {totalSteps}</span>
    <button type="button" aria-disabled={!page} aria-label="Previous tip" onclick={() => { if (page) page--; }}>←</button>
  {/if}
  <button class="next" type="button" onclick={() => page + 1 < totalSteps ? page++ : close()}>
    {page + 1 < totalSteps ? "Next →" : "Got it"}
  </button>
{/snippet}

{#if visible && standalone && activeTopic}
  <div class="standalone" bind:this={lesson} aria-live="polite">
    <RuleCard {palette} topic={activeTopic}>
      {#snippet controls()}{@render stepper(activeTopic)}{/snippet}
    </RuleCard>
  </div>
{:else if visible && sequence && step && target && surface}
  {const dockLeft = $derived("dockLeft" in target && target.dockLeft)}
  {const room = $derived(panels?.fullRows && panels)}
  {const inset = $derived(8)}
  {const left = $derived(dockLeft || (!("rect" in target) && target.x > (room ? room.right / 2 : surface.width * 0.405)))}
  {const x = $derived(room ? left ? inset : room.right - width - inset : left ? surface.width * 0.025 : surface.width * 0.785 - width)}
  {const aboveDeck = $derived(surface.toScreen(PILES.threat).y - surface.height * 0.1 - height / 2)}
  {const aboveDock = $derived("rect" in target && target.rect && dockLeft ? target.rect.y - height / 2 - 40 : surface.height * 0.45)}
  {const y = $derived(room ? Math.max(room.top + inset + height / 2, Math.min((room.top + room.bottom) / 2, dockLeft ? aboveDock : aboveDeck))
    : dockLeft ? Math.max(belowTools + height / 2, Math.min(surface.height * 0.48, aboveDock))
    : left ? Math.max(belowTools + height / 2, Math.min(surface.height * 0.45, aboveDeck)) : surface.height * 0.45)}
  {const endX = $derived(dockLeft ? x + Math.min(width * 0.45, Math.max(48, target.x - x)) : left || "rect" in target ? x + width : x)}
  {const endY = $derived(dockLeft ? y + height / 2 : y)}
  {const radius = $derived(target.radius * surface.width / 1440)}
  {const besideCity = $derived(room && "city" in step.target && view?.phase !== "setup.threat"
    ? (left ? target.x : room.right - target.x) - radius - 2 * inset : undefined)}
  {const angle = $derived(Math.atan2(endY - target.y, endX - target.x))}
  {const rect = $derived("rect" in target && target.rect)}
  <div class="pointer" style:left={pxToRem(rect ? rect.x : target.x - radius)} style:top={pxToRem(rect ? rect.y : target.y - radius)}
    style:width={pxToRem(rect ? rect.width : radius * 2)} style:height={pxToRem(rect ? rect.height : radius * 2)}>
    {#key step}<Beacon shape={rect ? "box" : "circle"} preset="lesson" />{/key}
  </div>
  <svg class="pointer" width={surface.width} height={surface.height} aria-hidden="true">
    <line x1={target.x + radius * Math.cos(angle)} y1={target.y + radius * Math.sin(angle)} x2={endX} y2={endY} />
  </svg>
  <div class={['instruction', { opening: view?.phase === "setup.threat" }]} style:--beside-city={besideCity === undefined ? undefined : pxToRem(besideCity)}
    bind:this={lesson} bind:clientWidth={width} bind:clientHeight={height} style:transform={`translate(${x}px, ${y}px) translateY(-50%)`}
    aria-live="polite">
    <RuleCard {palette} topic={step.topic} prompt={step.prompt} group={Math.floor(draws / 3)} {goal}
      city={lastCity} agents={lastCity && view?.game ? view.game.cities[lastCity].agents : undefined}>
      {#snippet controls()}{@render stepper(step.topic)}{/snippet}
    </RuleCard>
  </div>
{/if}

<style>
  .pointer, .instruction { position: absolute; top: 0; left: 0; z-index: var(--z-hud); }
  .pointer { fill: none; stroke: var(--surface-saffron); stroke-width: 0.21rem;
    filter: drop-shadow(0 0 0.11rem var(--ink-paper)); pointer-events: none; }
  .instruction { width: 31rem; }
  @container campaign (width < 84rem) or (height < 49rem) {
    .instruction {
      width: clamp(26.5rem, var(--beside-city, 38rem), 38rem);
      max-width: calc(100% - var(--table-side) - var(--space-4)); max-height: var(--map-height);
      overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain;
    }
    .instruction.opening { width: 44rem; max-height: calc(var(--map-height) - 3.75rem); }
  }
  .standalone { width: 100%; container: lesson / inline-size; }
  .gestures { display: none; }
  @media (any-pointer: coarse) {
    .gestures { display: block; flex-basis: 100%; font-size: var(--font-size-label); }
    button { min-height: var(--touch-target); min-width: var(--touch-target); }
  }
  span { margin-left: auto; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  button { cursor: pointer; padding: var(--space-1) var(--space-2-5); font-size: var(--font-size-label); font-weight: 600; }
  button[aria-disabled="true"] { opacity: 0.4; cursor: default; }
  .next { color: var(--ink-primary); background: var(--surface-desk); }
  button:not([aria-disabled="true"]):hover { color: var(--ink-paper); background: var(--surface-saffron); }
</style>
