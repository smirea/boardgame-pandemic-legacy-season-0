<script lang="ts">
  import { onMount } from "svelte";
  import { ownsRetryFocus } from "#lib/surfaces/retryFocus.ts";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import PencilMarks from "#lib/cards/PencilMarks.svelte";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { getCard, originalSide } from "#lib/cards/catalog.ts";
  import FieldReport from "#lib/files/FieldReport.svelte";
  import { disclosedLoss } from "#lib/files/documents.ts";
  import type { GameBoxProps } from "#lib/game/surfaces.ts";
  import PackageInsert from "#lib/story/PackageInsert.svelte";
  import StoryArt from "#lib/story/StoryArt.svelte";
  import { packagePrint } from "#lib/story/inserts.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import DepositBox from "./DepositBox.svelte";
  import InfectionSlip from "./InfectionSlip.svelte";
  import type { Destruction } from "./openings.ts";

  let { view, palette, task, done, oncomplete }: Pick<GameBoxProps, "view" | "palette" | "oncomplete"> & {
    task: Destruction;
    done: boolean;
  } = $props();
  const face = $derived(task.item === "card" ? disclosedLoss(view.campaign, task.ref) : null);
  const print = $derived(face?.card ? originalSide(face.card, face.reverse).url : undefined);
  const marks = $derived.by(() => {
    if (!print || task.item !== "card") return;
    if (task.ref === "operations/81") return { card: task.ref, count: 3 } as const;
    if (task.ref !== "legacy/03-07") return;
    const remaining = view.campaign.discretionaryBudgetBoxesLeft;
    return { card: task.ref, count: task.budgetMarks ?? 3 - (remaining ?? 0) } as const;
  });
  const insert = $derived(face?.insert && packagePrint(face.insert, true)?.[0]);
  const stack = $derived.by(() => {
    if (task.item === "objectives") return task.cards.map(code => {
      const objective = view.game?.objectives.find(o => o.cardCode === code);
      if (!objective) throw new Error(`Unissued objective ${code}`);
      const replacement = code.startsWith("ops-");
      const ref = replacement ? `operations/${code.slice(4)}` : `legacy/${code}`;
      const card = replacement ? disclosedLoss(view.campaign, ref)?.card : getCard(ref);
      if (!card) throw new Error(`Missing objective ${code}`);
      const side = originalSide(card, !replacement);
      return { label: objective.title, text: side.text, src: side.url };
    });
    if (task.item !== "restrictions") return [];
    return task.cards.map(number => {
      const loss = disclosedLoss(view.campaign, `operations/${number}`);
      if (!loss?.card) throw new Error(`No issued restriction at Operations ${number}`);
      return { label: `Operations ${number}`, text: loss.text, src: originalSide(loss.card, false).url };
    });
  });
  const label = $derived(task.item === "objectives" && stack.length === 1 ? stack[0]!.label : task.label);
  const crush = $derived(task.item === "box-0005");
  const verb = $derived(crush ? "Crush" : "Tear");
  const stock = $derived(paperTextureUrl(palette, "manila", { crease: true, seed: 43 }));
  const warning = $derived({
    "box-0005": "The box will be crushed unopened.",
    "legacy-deck": "All remaining cards will be destroyed unread.",
    infection: "Tear up this city’s Infection card, then remove its Exposed City sticker.",
    blanks: "Only the unused Infection cards will be destroyed.",
    restrictions: stack.length === 1 ? "The restriction will be permanently lifted." : "The restrictions will be permanently lifted.",
    objectives: stack.length === 1 ? "This objective will be replaced." : "These objectives will be destroyed permanently.",
    report: "This report will be destroyed permanently.",
    card: "This card will be destroyed permanently.",
  });
  const scanned = $derived(!!print || !!insert?.illustration || !!stack.length || task.item === "blanks" || task.item === "infection");
  let decoded = $state(false);
  const ready = $derived(!scanned || decoded);
  let drag = $state<{ id: number; y: number; distance: number }>();
  let progress = $state(0);
  let armed = $state(false);
  let submitted = $state(false);

  $effect.pre(() => {
    if (!done && oncomplete) return;
    drag = undefined;
    armed = false;
    submitted = false;
    progress = 0;
  });

  function commit() {
    if (!oncomplete || done || submitted) return;
    armed = false;
    submitted = true;
    progress = 1;
    drag = undefined;
    oncomplete();
  }

  function start(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
    if (!ready || drag || !oncomplete || done || submitted || !event.isPrimary || event.button !== 0) return;
    armed = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, y: event.clientY, distance: event.currentTarget.offsetHeight * (task.item === "objectives" ? 0.5 : 0.55) };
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

  let heading = $state<HTMLHeadingElement>()!;
  onMount(() => {
    if (scanned && oncomplete && document.activeElement === document.body) heading.focus({ preventScroll: true });
  });
  $effect(() => {
    if (decoded && oncomplete && ownsRetryFocus(heading)) handle?.focus({ preventScroll: true });
  });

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
    if (!ready || event.detail || drag || done || submitted || !oncomplete) return;
    if (armed) commit();
    else armed = true;
  }
</script>

<svelte:document onkeydown={disarm} />
<svelte:window onblur={cancel} />

{#snippet object()}
  <button type="button" class="object" data-briefing-step bind:this={handle} class:blanks={task.item === "blanks" || task.item === "infection"} class:deck={task.item === "legacy-deck"}
    class:stack={!!stack.length} style:--behind={stack.length - 1} style:--offset={task.item === "objectives" ? "26cqw" : "12.5cqw"} class:report={!!face?.report} class:award={!!insert} class:print={!!print} class:crush class:done style:--pull={done ? 1 : progress}
    disabled={!ready || done || !oncomplete} aria-disabled={!ready || submitted || done || !oncomplete}
    aria-label={`${verb} ${label}${"intensity" in task && task.intensity ? " · Starting intensity " + task.intensity : ""}`}
    aria-describedby={face || stack.length ? "handling loss-text" : "handling"}
    onpointerdown={start} onpointermove={move} onpointerup={release}
    onpointercancel={cancel} onlostpointercapture={() => { if (drag) cancel(); }}
    onclick={activate} onkeydown={(event) => { if (event.repeat) event.preventDefault(); }} onblur={cancel}>
    {#if crush}
      <span class="metal"><DepositBox id="0005" {palette} state={done ? "destroyed" : "sealed"} /></span>
    {:else}
      {#each ["left", "right"] as side (side)}
        <span class={side} aria-hidden="true">
          {#if task.item === "blanks"}
            {#each Array(task.count) as _, i (i)}
              <span class="blank" style:--depth={task.count - i - 1}><InfectionSlip {task} /></span>
            {/each}
          {:else if task.item === "infection"}
            <span class="blank" style:--depth={0}><InfectionSlip {task} written /></span>
          {:else if stack.length}
            {#each stack as card, i (card.src)}
              <span class="order" style:--tilt={i % 2 === 0 ? -1 : 1}>
                <ArchivePrint src={card.src} label={card.label} />
              </span>
            {/each}
          {:else if face?.report}
            <FieldReport {palette} number={face.report} stamp="Destroy" />
          {:else if insert && face?.insert}
            <span class="insert" style:background-image={`url(${stock})`}>
              <PackageInsert outerManagedIllustration sheet={insert} source={face.insert.title} />
            </span>
          {:else if print}
            <ArchivePrint src={print} label={task.label} />
            {#if marks?.count}<PencilMarks {...marks} />{/if}
          {:else}
            <strong style:background-image={`url(${stock})`}>{task.label}</strong>
          {/if}
        </span>
      {/each}
    {/if}
  </button>
{/snippet}

<section aria-label="Permanent loss" {@attach feedback("Destruction", () => ({ item: task.item }))}>
  <h2 bind:this={heading} tabindex="-1" class:objective={task.item === "objectives"}>{label}</h2>
  <p>{warning[face?.report ? "report" : task.item]}</p>
  {#if scanned}
    <div class="scan">
      <StoryArt kind="card" load={() => label} bind:ready={decoded} focusTarget={oncomplete && !done ? handle : heading}>
        {@render object()}
      </StoryArt>
    </div>
  {:else}
    {@render object()}
  {/if}
  {#if face || stack.length}
    <span hidden id="loss-text">{face?.text ?? stack.map(card => card.text).join(" ")}{marks ? ` ${marks.count} of 3 boxes checked.` : ""}</span>
  {/if}
  <p id="handling" aria-live="polite">
    {#if done}
      {crush ? "Crushed unopened" : "Destroyed"}
    {:else if !ready}
      Waiting for the card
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
  h2.objective { max-width: 84cqw; font-size: var(--font-size-overlay-title); text-wrap: balance; }
  p { font-size: var(--font-size-sheet-title); }
  p button { cursor: pointer; text-decoration: underline; }
  .scan :global(.art), .scan :global(.image) { grid-template: auto / auto; }
  .object {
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
  .object[aria-disabled=true] { cursor: default; }
  .object:active { cursor: grabbing; }
  .deck { filter: drop-shadow(0.125rem 0.25rem var(--surface-manila-deep)) drop-shadow(0.25rem 0.5rem var(--surface-ash)) drop-shadow(0 1rem 1rem var(--surface-valise-well)); }
  .deck strong { border: 1rem double var(--ink-stamp-allied); }
  .award { width: min(42rem, 80cqw); aspect-ratio: auto; }
  .insert { container-type: inline-size; background-size: cover; color: var(--ink-paper); text-align: left; }
  .report { width: 27rem; aspect-ratio: auto; }
  .print { width: min(24rem, 42cqh); aspect-ratio: 725 / 1022; }
  .blanks { width: min(30rem, 58cqh); aspect-ratio: 1022 / 725; }
  .stack { width: min(29rem, 46cqh, 72cqw); aspect-ratio: auto; container-type: inline-size; }
  .stack > span { grid-template-rows: repeat(var(--behind), var(--offset)) auto; }
  .order {
    width: 96%;
    aspect-ratio: 1022 / 725;
    place-self: start center;
    transform: rotate(calc(var(--tilt) * 0.65deg));
    box-shadow: 0 -0.125rem 0.55rem var(--surface-valise-well);
  }
  .blank {
    grid-area: 1 / 1; width: 88%; align-self: end;
    transform: translate(calc(var(--depth) * 3%), calc(var(--depth) * -4%));
  }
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
  .done > span { filter: saturate(0.5); transition: filter calc(360ms * var(--time-scale)) ease-out, transform calc(420ms * var(--time-scale)) var(--ease-mechanical); }
</style>
