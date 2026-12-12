<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { pack } from "@repo/game";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import { printFace } from "#lib/board/paint.ts";
  import type { GameBoxProps, PackageTask } from "#lib/game/surfaces.ts";
  import { packageStage } from "./motion.svelte.ts";
  import { exposurePrint } from "./exposure.ts";
  import InfectionSlip from "./InfectionSlip.svelte";

  let { task, palette, done, oncomplete }: Pick<GameBoxProps, "palette" | "oncomplete"> & {
    task: Extract<PackageTask, { kind: "expose" }>;
    done: boolean;
  } = $props();

  let failed = $state(false);
  let retryMap = $state<HTMLButtonElement>();
  const city = $derived(pack.cityById[task.city]);
  let base = $state.raw<HTMLImageElement>();
  const print = $derived(base && exposurePrint(palette, base, task.city, task.intensity));
  const { stage, play } = packageStage();
  const source = { x: 144, y: 37, scale: 1.8 };
  let map = $state<HTMLElement>()!;
  let handle = $state<HTMLButtonElement>()!;
  let drag = $state<{ id: number; x: number; y: number; moved: boolean }>();
  let submitted = $state(false);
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
    if (retry) {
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
    if (drag?.id !== event.pointerId) return;
    move(event);
    const { left, top, right, bottom } = map.getBoundingClientRect();
    if (drag.moved && (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)) {
      cancel();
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
      if (!done) pose = source;
    }
    if (!print) {
      previous = done;
      return;
    }
    const target = { x: print.left, y: print.top, scale: 1 };
    if (previous === done) {
      if (done) stage.add("sticker", target);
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
    play({ name: "Press exposure sticker", steps: [
      { move: "sticker", to: target, ms: 320, ease: "snap", place: city.name },
    ] });
  });
</script>

<svelte:document onkeydown={disarm} />
<svelte:window onblur={cancel} />

<section aria-label="MEDUSA exposure" {@attach feedback("Exposure", () => ({ city: task.city, intensity: task.intensity }))}>
  <h2>MEDUSA exposure</h2>
  {#if print}
    {@const at = done ? stage.poses.sticker! : pose}
    <div class="spread">
      <div class="map" bind:this={map}>
        <canvas role="img" aria-label={`${city.name}, ${city.country} · ${city.affiliation}`} {@attach printFace(print.map)}></canvas>
        <button type="button" bind:this={handle} class="sticker" class:placed disabled={!oncomplete || done}
          aria-label={`${done ? "Exposed" : "Press exposure sticker on"} ${city.name}${task.intensity ? " · Intensity " + task.intensity : ""}`}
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
      <div class="card"><InfectionSlip {task} written={placed} /></div>
    </div>
    <p aria-live="polite">
      {#if placed}
        {city.name} · Infection card filed
      {:else if done}
        Marking {city.name}
      {:else if !oncomplete}
        Observing
      {:else if submitted}
        Waiting for the table · <button type="button" onclick={reset}>Reset gesture</button>
      {:else}
        Press the sticker or drag it to {city.name}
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
  .placed { box-shadow: none; }
  p { font-size: var(--font-size-sheet-title); }
  p button { text-decoration: underline; cursor: pointer; }
</style>
