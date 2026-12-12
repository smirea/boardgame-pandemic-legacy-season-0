<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { pack } from "@repo/game";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import { printFace } from "#lib/board/paint.ts";
  import type { GameBoxProps } from "#lib/game/surfaces.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import { packageStage } from "./motion.svelte.ts";
  import { stickerPrint, type StickerTask } from "./exposure.ts";
  import InfectionSlip from "./InfectionSlip.svelte";

  let { task, view, palette, done, oncomplete }: Pick<GameBoxProps, "view" | "palette" | "oncomplete"> & {
    task: StickerTask;
    done: boolean;
  } = $props();

  let failed = $state(false);
  let retryMap = $state<HTMLButtonElement>();
  const city = $derived(pack.cityById[task.city]);
  let base = $state.raw<HTMLImageElement>();
  const print = $derived(base && stickerPrint(palette, base, view.game, task));
  const bug = $derived(task.kind === "mark" && task.sticker === "bug");
  const title = $derived(task.kind === "expose" ? "MEDUSA exposure" : bug ? "Bug" : "Control Center");
  const destination = $derived(bug ? `the Control Center in ${city.name}` : city.name);
  const intensity = $derived(task.kind === "expose" && task.intensity ? ` · Intensity ${task.intensity}` : "");
  const { stage, play } = packageStage();
  const source = untrack(() => task.kind === "expose" ? { x: 144, y: 37, scale: 1.8 } : { x: 120, y: 50, scale: 1.8 });
  let map = $state<HTMLElement>()!;
  let handle = $state<HTMLButtonElement>()!;
  let drag = $state<{ id: number; x: number; y: number; moved: boolean }>();
  let submitted = $state(false);
  let missed = $state(false);
  let pose = $state(source);
  const active = $derived(!!oncomplete && !done && !submitted);
  const placed = $derived(done && stage.poses.sticker?.scale === 1);

  async function load(retry = false) {
    failed = false;
    try {
      base = await loadMapBase();
    } catch {
      failed = true;
    }
    if (retry || (active && document.activeElement === document.body)) {
      await tick();
      (failed ? retryMap : handle)?.focus({ preventScroll: true });
    }
  }

  onMount(() => { void load(); });

  function cancel() {
    if (!drag) return;
    drag = undefined;
    pose = source;
  }

  function disarm(event: KeyboardEvent) {
    if (!drag || event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    cancel();
  }

  function press() {
    if (!active || drag) return;
    missed = false;
    submitted = true;
    oncomplete?.();
  }

  function reset() {
    submitted = false;
    pose = source;
    handle.focus({ preventScroll: true });
  }

  function start(event: PointerEvent) {
    if (!active || drag || !event.isPrimary || event.button !== 0) return;
    missed = false;
    handle.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  }

  function move(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    pose = { x: source.x + dx * 100 / map.clientWidth, y: source.y + dy * 100 / map.clientHeight, scale: 1.45 };
  }

  function release(event: PointerEvent) {
    if (drag?.id !== event.pointerId || !print) return;
    move(event);
    const { left, top, width, height } = map.getBoundingClientRect();
    if (drag.moved && !print.accepts((event.clientX - left) / width, (event.clientY - top) / height)) {
      cancel();
      missed = true;
      handle.focus({ preventScroll: true });
      return;
    }
    drag = undefined;
    press();
  }

  let previous = untrack(() => done);
  $effect.pre(() => {
    if (!oncomplete) {
      drag = undefined;
      submitted = false;
      missed = false;
      if (!done) pose = source;
    }
    if (!print) {
      previous = done;
      return;
    }
    const target = { x: print.left, y: print.top, scale: 1 };
    if (previous === done) {
      if (done && !untrack(() => stage.poses.sticker)) stage.add("sticker", target);
      return;
    }
    previous = done;
    submitted = false;
    stage.reset();
    if (!done) {
      pose = source;
      return;
    }
    stage.add("sticker", untrack(() => pose));
    play({ name: `Press ${title} sticker`, steps: [
      { move: "sticker", to: target, ms: 320, ease: "snap", place: city.name },
    ] });
  });
</script>

<svelte:document onkeydown={disarm} />
<svelte:window onblur={cancel} />

<section class:mark={task.kind === "mark"} aria-label={title} {@attach feedback("Exposure", () => ({ ...task }))}>
  <h2>{title}</h2>
  {#if print}
    {@const at = done ? stage.poses.sticker! : pose}
    {@const fragment = placed ? print.filed : print.map}
    <div class="spread">
      <div class="map" bind:this={map}>
        <canvas role="img" aria-label={fragment.label} {@attach printFace(fragment.canvas)}></canvas>
        {#if bug && active}
          <span class="aim" aria-hidden="true" style:width={print.width + "%"} style:left={print.left + "%"} style:top={print.top + "%"}></span>
        {/if}
        {#if task.kind === "mark"}
          <div class="backing" aria-hidden="true" style:background-image={`url(${paperTextureUrl(palette, "margin")})`}
            style:left={source.x + "%"} style:top={source.y + "%"}></div>
        {/if}
        <button type="button" bind:this={handle} class="sticker" hidden={placed} disabled={!oncomplete || done}
          aria-label={`Press ${task.kind === "expose" ? "exposure" : title} sticker on ${destination}${intensity}`}
          aria-disabled={!active}
          style:width={print.width + "%"} style:left={at.x + "%"} style:top={at.y + "%"}
          style:transform={`translate(-50%, -50%) scale(${at.scale})`}
          onpointerdown={start} onpointermove={move} onpointerup={release} onpointercancel={cancel}
          onlostpointercapture={cancel} onblur={cancel}
          onclick={(e) => { if (!e.detail) press(); }}
          onkeydown={(e) => { if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault(); }}>
          <canvas aria-hidden="true" {@attach printFace(print.sticker)}></canvas>
        </button>
      </div>
      {#if task.kind === "expose"}
        <div class="card"><InfectionSlip {task} written={placed} /></div>
      {/if}
    </div>
    <p aria-live="polite">
      {#if placed}
        {city.name} · {task.kind === "expose" ? "Infection card filed" : bug ? "Control Center bugged" : "Control Center placed"}
      {:else if done}
        Marking {city.name}
      {:else if !oncomplete}
        Observing
      {:else if submitted}
        Waiting for the table · <button type="button" onclick={reset}>Reset gesture</button>
      {:else}
        {missed ? "Try again · " : ""}Drag to {destination} or press Enter on the sticker
      {/if}
    </p>
  {:else if failed}
    <p role="alert">Couldn’t load the map for {city.name}. <button type="button" bind:this={retryMap} onclick={() => load(true)}>Retry map</button></p>
  {:else}
    <p role="status">Loading map for {city.name}…</p>
  {/if}
</section>

<style>
  section { display: grid; justify-items: center; gap: var(--space-8); width: min(92cqw, 144cqh, 72rem); }
  h2 { font-family: var(--font-display); font-size: var(--font-size-hero); font-weight: 800; line-height: 1; text-transform: uppercase; }
  .spread { display: flex; align-items: center; justify-content: space-between; width: 100%; }
  .map { width: 55%; position: relative; }
  .mark { width: min(92cqw, 117cqh, 57rem); }
  .mark .map { width: 73%; }
  .aim { position: absolute; aspect-ratio: 1; border-radius: 50%; transform: translate(-50%, -50%); }
  .map:has(.sticker:is(:hover, :focus-visible, :active)) .aim {
    outline: 0.18rem solid var(--signal-attention); outline-offset: 0.18rem;
  }
  .backing {
    position: absolute; width: 23%; aspect-ratio: 1; transform: translate(-50%, -50%) rotate(7deg);
    background-size: cover; box-shadow: var(--shadow-slip); pointer-events: none;
  }
  .backing::after {
    content: ""; position: absolute; inset: 16%; border-radius: 50%;
    background: var(--surface-sticker); box-shadow: inset 0 0 0.125rem var(--surface-manila-deep);
  }
  canvas { display: block; width: 100%; }
  .map > canvas { box-shadow: 0 0 0 var(--space-2) var(--surface-map-margin), var(--shadow-document); }
  .card { width: 42%; transform: rotate(3deg); pointer-events: none; user-select: none; }
  .sticker {
    position: absolute; z-index: 1; border-radius: 999px; touch-action: none; user-select: none;
    box-shadow: 0 0 0 0.125rem var(--surface-sticker), var(--shadow-slip);
  }
  .sticker canvas { border-radius: inherit; }
  .sticker[aria-disabled=false] { cursor: grab; }
  .sticker[aria-disabled=false]:active { cursor: grabbing; }
  .sticker[aria-disabled=false]:is(:hover, :focus-visible) { outline: 0.18rem solid var(--signal-attention); outline-offset: 0.18rem; }
  p { font-size: var(--font-size-sheet-title); }
  p button { text-decoration: underline; cursor: pointer; }
</style>
