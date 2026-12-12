<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import DepositBox from "./DepositBox.svelte";
  import type { Destruction } from "./openings.ts";

  let { palette, task, done, oncomplete }: { palette: Palette; task: Destruction; done: boolean; oncomplete?: () => void } = $props();
  const crush = $derived(task.item === "box-0005");
  const verb = $derived(crush ? "Crush" : "Tear");
  const stock = $derived(paperTextureUrl(palette, "manila", { crease: true, seed: 43 }));
  const warning = {
    "box-0005": "The box will be crushed unopened.",
    "legacy-deck": "All remaining cards will be destroyed unread.",
    report: "This report will be destroyed permanently.",
    card: "This card will be destroyed permanently.",
  };
  let drag = $state<{ id: number; y: number; distance: number }>();
  let progress = $state(0);
  let armed = $state(false);
  let submitted = $state(false);

  function commit() {
    if (!oncomplete || done || submitted) return;
    submitted = true;
    progress = 1;
    drag = undefined;
    oncomplete();
  }

  function start(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
    if (drag || !oncomplete || done || !event.isPrimary || event.button !== 0) return;
    armed = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, y: event.clientY, distance: event.currentTarget.offsetHeight * 0.55 };
  }

  function move(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    progress = Math.min(1, Math.max(0, (event.clientY - drag.y) / drag.distance));
  }

  function cancel() {
    drag = undefined;
    armed = false;
    if (!done) progress = 0;
  }

  function disarm(event: KeyboardEvent) {
    if (event.defaultPrevented || event.key !== "Escape" || (!drag && !armed)) return;
    event.preventDefault();
    cancel();
  }

  function release(event: PointerEvent) {
    if (event.pointerId !== drag?.id) return;
    move(event);
    if (progress === 1) commit();
    else cancel();
  }

  function activate(event: MouseEvent) {
    if (event.detail || drag || done || !oncomplete) return;
    if (armed) commit();
    else armed = true;
  }
</script>

<svelte:document onkeydown={disarm} />
<svelte:window onblur={cancel} />

<section aria-label="Permanent loss" {@attach feedback("Destruction", () => ({ item: task.item }))}>
  <h2>{task.label}</h2>
  <p>{warning[task.item]}</p>
  <button type="button" class:deck={task.item === "legacy-deck"} class:report={task.item === "report"} disabled={done || !oncomplete} class:crush class:done style:--pull={done ? 1 : progress}
    aria-label={`${verb} ${task.label}`} aria-describedby="handling"
    onpointerdown={start} onpointermove={move} onpointerup={release}
    onpointercancel={cancel} onlostpointercapture={() => { if (drag) cancel(); }}
    onclick={activate} onkeydown={(event) => { if (event.repeat) event.preventDefault(); }} onblur={cancel}>
    {#if crush}
      <span class="metal"><DepositBox id="0005" {palette} state={done ? "destroyed" : "sealed"} /></span>
    {:else}
      {#each ["left", "right"] as side (side)}
        <span class={side} style:background-image={`url(${stock})`} aria-hidden="true">
          <strong>{task.label}</strong>
        </span>
      {/each}
    {/if}
  </button>
  <p id="handling" aria-live="polite">
    {#if done}
      {crush ? "Crushed unopened" : "Destroyed"}
    {:else if !oncomplete}
      Observing
    {:else if drag}
      {progress === 1 ? "Release to destroy" : "Pull down ↓"}
    {:else if armed}
      Press Enter again to destroy · Esc to cancel
    {:else}
      Drag down to {verb.toLowerCase()} · or press Enter twice
    {/if}
  </p>
</section>

<style>
  section { text-align: center; display: grid; justify-items: center; gap: var(--space-3); }
  h2 { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; }
  p { font-size: var(--font-size-sheet-title); }
  button {
    position: relative;
    width: 16rem;
    aspect-ratio: 5 / 7;
    margin: var(--space-6) var(--space-6) var(--space-16);
    cursor: grab;
    touch-action: none;
    user-select: none;
    filter: drop-shadow(0 1rem 1rem var(--surface-valise-well));
  }
  button:disabled { cursor: default; }
  button:active { cursor: grabbing; }
  .deck { filter: drop-shadow(0.125rem 0.25rem var(--surface-manila-deep)) drop-shadow(0.25rem 0.5rem var(--surface-ash)) drop-shadow(0 1rem 1rem var(--surface-valise-well)); }
  .deck span { border: 1rem double var(--ink-stamp-allied); }
  .report { width: 22rem; aspect-ratio: 0.9; }
  .report span { font-family: var(--font-typewriter); border: 0.125rem solid var(--border-paper); }
  .crush { width: 25rem; aspect-ratio: 160/114; }
  .metal { display: block; transform-origin: bottom; transform: scaleY(calc(1 - var(--pull) * 0.65)) skewX(calc(var(--pull) * -12deg)); }
  .done .metal { transform: scaleY(0.6) rotate(-8deg); }
  .left, .right {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    padding: var(--space-4);
    background-size: cover;
    border: 0.45rem double var(--ink-paper-muted);
    color: var(--ink-paper);
    font-family: var(--font-display);
    text-transform: uppercase;
    font-size: var(--font-size-display);
    transform-origin: 50% 100%;
  }
  .left {
    clip-path: polygon(0 0, 52% 0, 47% 17%, 54% 24%, 49% 29%, 52% 46%, 47% 51%, 54% 71%, 48% 80%, 53% 100%, 0 100%);
    transform: rotate(calc(var(--pull) * -16deg)) translateX(calc(var(--pull) * -8%));
  }
  .right {
    clip-path: polygon(100% 0, 52% 0, 47% 17%, 54% 24%, 49% 29%, 52% 46%, 47% 51%, 54% 71%, 48% 80%, 53% 100%, 100% 100%);
    transform: translateY(calc(var(--pull) * 4%)) rotate(calc(var(--pull) * 24deg));
  }
  .done span { filter: saturate(0.5); transition: filter 360ms ease-out, transform 420ms var(--ease-mechanical); }
</style>
