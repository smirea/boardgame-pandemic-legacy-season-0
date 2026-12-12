<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { scan } from "#lib/cards/print.ts";
  import FieldReport from "#lib/files/FieldReport.svelte";
  import { disclosedLoss } from "#lib/files/documents.ts";
  import type { GameBoxProps } from "#lib/game/surfaces.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import DepositBox from "./DepositBox.svelte";
  import type { Destruction } from "./openings.ts";

  let { view, palette, task, done, oncomplete }: Pick<GameBoxProps, "view" | "palette" | "oncomplete"> & {
    task: Destruction;
    done: boolean;
  } = $props();
  const face = $derived(task.item === "card" ? disclosedLoss(view.campaign, task.ref) : null);
  const print = $derived(face?.card ? scan(face.card, face.reverse) : undefined);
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
    armed = false;
    submitted = true;
    progress = 1;
    drag = undefined;
    oncomplete();
  }

  function start(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
    if (drag || !oncomplete || done || submitted || !event.isPrimary || event.button !== 0) return;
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
    if (!done && !submitted) progress = 0;
  }

  function retry() {
    if (done || !submitted || !oncomplete) return;
    submitted = false;
    cancel();
    handle?.focus();
  }

  let handle = $state<HTMLButtonElement>();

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
    if (event.detail || drag || done || submitted || !oncomplete) return;
    if (armed) commit();
    else armed = true;
  }
</script>

<svelte:document onkeydown={disarm} />
<svelte:window onblur={cancel} />

<section aria-label="Permanent loss" {@attach feedback("Destruction", () => ({ item: task.item }))}>
  <h2>{task.label}</h2>
  <p>{warning[face?.report ? "report" : task.item]}</p>
  <button type="button" bind:this={handle} class:deck={task.item === "legacy-deck"} class:report={!!face?.report} class:print={!!print} disabled={done || !oncomplete} aria-disabled={submitted || done || !oncomplete} class:crush class:done style:--pull={done ? 1 : progress}
    aria-label={`${verb} ${task.label}`} aria-describedby={face ? "handling loss-text" : "handling"}
    onpointerdown={start} onpointermove={move} onpointerup={release}
    onpointercancel={cancel} onlostpointercapture={() => { if (drag) cancel(); }}
    onclick={activate} onkeydown={(event) => { if (event.repeat) event.preventDefault(); }} onblur={cancel}>
    {#if crush}
      <span class="metal"><DepositBox id="0005" {palette} state={done ? "destroyed" : "sealed"} /></span>
    {:else}
      {#each ["left", "right"] as side (side)}
        <span class={side} aria-hidden="true">
          {#if face?.report}
            <FieldReport {palette} number={face.report} stamp="Destroy" />
          {:else if print}
            <ArchivePrint src={print} label={task.label} />
          {:else}
            <strong style:background-image={`url(${stock})`}>{task.label}</strong>
          {/if}
        </span>
      {/each}
    {/if}
  </button>
  {#if face}<span hidden id="loss-text">{face.text}</span>{/if}
  <p id="handling" aria-live="polite">
    {#if done}
      {crush ? "Crushed unopened" : "Destroyed"}
    {:else if !oncomplete}
      Observing
    {:else if submitted}
      Waiting for the table · <button type="button" onclick={retry}>Reset gesture</button>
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
  p button { cursor: pointer; text-decoration: underline; }
  section > button {
    display: grid;
    position: relative;
    width: 16rem;
    aspect-ratio: 5 / 7;
    margin: var(--space-6) var(--space-6) var(--space-16);
    cursor: grab;
    touch-action: none;
    user-select: none;
    filter: drop-shadow(0 1rem 1rem var(--surface-valise-well));
  }
  section > button[aria-disabled=true] { cursor: default; }
  section > button:active { cursor: grabbing; }
  .deck { filter: drop-shadow(0.125rem 0.25rem var(--surface-manila-deep)) drop-shadow(0.25rem 0.5rem var(--surface-ash)) drop-shadow(0 1rem 1rem var(--surface-valise-well)); }
  .deck strong { border: 1rem double var(--ink-stamp-allied); }
  .report { width: 27rem; aspect-ratio: auto; }
  .print { width: min(24rem, 42cqh); aspect-ratio: 725 / 1022; }
  .crush { width: 25rem; aspect-ratio: 160/114; }
  .metal { display: block; transform-origin: bottom; transform: scaleY(calc(1 - var(--pull) * 0.65)) skewX(calc(var(--pull) * -12deg)); }
  .done .metal { transform: scaleY(0.6) rotate(-8deg); }
  .left, .right {
    grid-area: 1 / 1;
    display: grid;
    pointer-events: none;
    transform-origin: 50% 100%;
  }
  strong {
    display: grid;
    place-content: center;
    padding: var(--space-4);
    background-size: cover;
    border: 0.45rem double var(--ink-paper-muted);
    color: var(--ink-paper);
    font-family: var(--font-display);
    text-transform: uppercase;
    font-size: var(--font-size-display);
  }
  .left {
    clip-path: polygon(0 0, 52% 0, 47% 17%, 54% 24%, 49% 29%, 52% 46%, 47% 51%, 54% 71%, 48% 80%, 53% 100%, 0 100%);
    transform: rotate(calc(var(--pull) * -16deg)) translateX(calc(var(--pull) * -8%));
  }
  .right {
    clip-path: polygon(100% 0, 52% 0, 47% 17%, 54% 24%, 49% 29%, 52% 46%, 47% 51%, 54% 71%, 48% 80%, 53% 100%, 100% 100%);
    transform: translateY(calc(var(--pull) * 4%)) rotate(calc(var(--pull) * 24deg));
  }
  .done > span { filter: saturate(0.5); transition: filter 360ms ease-out, transform 420ms var(--ease-mechanical); }
  @media (prefers-reduced-motion: reduce) {
    .done > span { transition: none; }
  }
</style>
