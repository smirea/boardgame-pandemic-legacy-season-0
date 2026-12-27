<script lang="ts">
  import "@fontsource/eb-garamond/latin-600.css";
  import "@fontsource/eb-garamond/latin-600-italic.css";
  import "@fontsource/mrs-saint-delafield/latin-400.css";
  import { booklet, type AliasView, type PassportColor, type Wardrobe } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, tick, type Snippet } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { PassportDeskProps } from "#lib/game/surfaces.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import PassportIdentity from "./PassportIdentity.svelte";
  import Credentials from "./Credentials.svelte";
  import RegisterPage from "./RegisterPage.svelte";
  import { VISA_STAMPS_PER_PAGE } from "./passportData.ts";

  let { palette, wardrobe, color, alias, draft = false, infections = 0, used = [], scratch, onfit,
    nameField, signature, edit, picker, action, exit, busy = false, locked = false }: {
    palette: Palette;
    wardrobe: Wardrobe;
    color: PassportColor;
    alias: AliasView;
    draft?: boolean;
    infections?: number;
    used?: readonly string[];
    scratch?: PassportDeskProps["scratch"];
    onfit?: PassportDeskProps["onfit"];
    nameField?: Snippet;
    signature?: Snippet;
    edit?: Snippet;
    picker?: Snippet;
    action?: Snippet;
    busy?: boolean;
    locked?: boolean;
    exit?: { label: string; onclick: () => void; awayFromPhoto?: boolean };
  } = $props();

  const stamps = $derived(booklet(wardrobe, { color, affiliation: alias.affiliation }).stamps);
  const tally = $derived(Math.ceil(stamps.length / (VISA_STAMPS_PER_PAGE * 2)) + 1);
  let page = $state(0);
  let previous = $state(0);
  let book = $state<HTMLElement>();
  const current = $derived(Math.min(page, tally));
  const stage = new Stage();
  stage.add("leaf", { turn: 1 });
  onMount(() => attachStageRaf(stage));
  const progress = $derived(stage.poses.leaf!.turn!);
  const forward = $derived(current > previous);
  const turning = $derived(progress < 1 && previous !== current);
  $effect.pre(() => {
    if (scratch || locked) {
      previous = page = 0;
      stage.reset();
    }
  });
  $effect(() => {
    if (!book) return;
    if (busy && (document.activeElement === document.body || book.contains(document.activeElement))) {
      book.focus({ preventScroll: true });
    } else if (!busy && document.activeElement === book) {
      const action = book.querySelector<HTMLButtonElement>("[data-passport-action]:enabled");
      (action ?? book.querySelector<HTMLButtonElement>("[data-turn]"))?.focus({ preventScroll: true });
    }
  });
  const canTurn = $derived(!scratch && !picker && !busy && !locked);
  function turn(to: number) {
    if (to < 0 || to > tally || to === current || !canTurn) return;
    const corner = to > current ? "next" : "previous";
    void tick().then(() => {
      const corners = [...book?.querySelectorAll<HTMLButtonElement>(".leaf:not([inert]) > [data-turn]") ?? []];
      (corners.find((c) => c.dataset.turn === corner) ?? corners[0])?.focus({ preventScroll: true });
    });
    const reverse = turning && previous === to;
    const start = reverse ? 1 - progress : 0;
    previous = current;
    page = to;
    stage.reset();
    stage.add("leaf", { turn: start });
    stage.play({ name: "Turn passport leaf", steps: [
      { move: "leaf", to: { turn: 1 }, ms: 410 * (1 - start), ease: "glide" },
    ] }, "passing");
    if (!reverse) soundscape.playFoley("card-flip");
  }
  function angle(side: number, incoming: boolean) {
    if (!turning) return 0;
    const sign = forward ? -1 : 1;
    if (side === Number(forward)) return incoming ? 0 : sign * 180 * progress;
    return incoming ? -sign * 180 * (1 - progress) : 0;
  }
  function title(number: number) {
    if (number === 0) return "Identity";
    if (number === tally) return "Regions";
    return "Visas" + (tally > 2 ? " " + number : "");
  }
  function keydown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || !canTurn || e.defaultPrevented ||
      (e.target instanceof Element && e.target.closest("textarea, input, select"))) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      turn(current + (e.key === "ArrowLeft" ? -1 : 1));
    }
  }
</script>

<div class="book" role="group" tabindex="-1" aria-busy={busy} aria-label={alias.name + " passport"} bind:this={book}
  {@attach feedback("PassportBook", () => ({ color, affiliation: alias.affiliation, page: current }))}
  style:--paper={'url("' + stickerPaperTextureUrl(palette) + '")'}
  onkeydown={keydown}>
  <div class="spread">
    {#each turning ? [previous, current] : [current] as number (number)}
      {#each [0, 1] as side (side)}
        {const rotation = $derived(angle(side, number === current))}
        <div class={['leaf', { right: side === 1, above: rotation !== 0 }]}
          inert={number !== current || busy || (!!picker && side === 0)}
          style:transform={'rotateY(' + rotation + 'deg)'}>
          <div class="face">
            {#if number > 0}
              <RegisterPage {palette} {stamps} {side} page={number} tally={number === tally} />
            {:else if side === 0}
              <PassportIdentity {palette} {wardrobe} {alias} {color} {draft} {infections} {nameField} {signature}
                onfit={onfit && !scratch && !alias.burned ? () => onfit(alias.affiliation) : undefined}
                scratch={scratch?.revealed ? undefined : scratch} />
            {:else}
              <div class={['credentials', { editing: !!action }]}>
                {#if picker}
                  {@render picker()}
                {:else}
                  <div class={['held', { editing: !!edit }]}>
                    <Credentials {palette} {alias} {used} />
                    {#if edit}<div class="edit">{@render edit()}</div>{/if}
                  </div>
                {/if}
                {@render action?.()}
              </div>
            {/if}
          </div>
          {#if canTurn && number === current}
            {#if side === 1 && number < tally}
              <button type="button" class="corner" data-turn="next" aria-label={"Next page · " + title(number + 1)}
                onclick={() => turn(number + 1)}></button>
            {:else if side === 0 && number > 0}
              <button type="button" class="corner back" data-turn="previous" aria-label={"Previous page · " + title(number - 1)}
                onclick={() => turn(number - 1)}></button>
            {/if}
          {/if}
        </div>
      {/each}
    {/each}
  </div>
  {#if exit && !scratch && !busy && (!exit.awayFromPhoto || current > 0 || !onfit)}
    <button type="button" class="exit" onclick={exit.onclick}>{exit.label} →</button>
  {/if}
</div>

<style>
  .book {
    position: relative;
    width: 100%;
    height: 100%;
    container: booklet / inline-size;
    padding-block: var(--space-5);
    font-family: var(--font-print);
    font-weight: 600;
    color: var(--surface-coffee);
  }
  .spread {
    position: relative;
    height: 100%;
    perspective: 120rem;
    filter: drop-shadow(0.5rem 1rem 1rem var(--surface-coffee));
  }
  .leaf {
    position: absolute;
    inset: 0 50% 0 0;
    transform-origin: right;
    background: url("./art/book.webp") left / 200% 100% no-repeat;
    backface-visibility: hidden;
  }
  .right { inset: 0 0 0 50%; background-position: right; transform-origin: left; }
  .above { z-index: 1; filter: drop-shadow(0 1rem 0.95rem var(--surface-coffee)); }
  .face { position: absolute; inset: 10% 6% 9% 12%; }
  .right .face { inset: 10% 12% 9% 6%; }
  .credentials, .held { height: 100%; }
  .held { min-height: 0; }
  .editing {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: var(--space-4);
  }
  .edit { justify-self: center; margin-inline: var(--space-10); rotate: -1.8deg; }
  .corner {
    position: absolute;
    right: 7.2%;
    bottom: 4.9%;
    width: 2.9rem;
    aspect-ratio: 1;
    cursor: pointer;
    transform-origin: right bottom;
    filter: drop-shadow(-0.1rem -0.14rem 0.22rem color-mix(in srgb, var(--surface-coffee) 55%, transparent));
    transition: transform var(--duration-fast);
  }
  /* The lifted corner shows the leaf beneath it, then its own reverse folded back over the page. */
  .corner::before, .corner::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--surface-manila-deep) var(--paper);
    background-blend-mode: multiply;
    border-radius: 0 0 1rem;
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
  }
  .corner::after {
    background-color: var(--surface-sticker);
    border-radius: 0.8rem 0 0;
    clip-path: polygon(0 0, 100% 0, 0 100%);
  }
  .corner:hover { transform: scale(1.207); }
  .corner.back {
    right: auto;
    left: 7.2%;
    transform-origin: left bottom;
    transform: scaleX(-1) translateX(-100%);
  }
  .corner.back:hover { transform: scale(1.207) scaleX(-1) translateX(-100%); }
  .exit {
    position: absolute;
    right: 4%;
    bottom: 0;
    padding: var(--space-2) var(--space-4);
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
    font-size: var(--font-size-card-title);
    line-height: 1.1;
    box-shadow: var(--shadow-slip);
    border-radius: 0 0 0.4rem 0.4rem;
    cursor: pointer;
  }
  .exit:hover { background-color: var(--surface-passport-allied); color: var(--surface-manila); }
  @container booklet (width < 62rem) {
    .editing { gap: var(--space-2); }
    .edit { margin-inline: var(--space-6); }
    .exit { min-height: var(--touch-target, 0rem); font-size: var(--font-size-body); }
    .corner { width: 2.75rem; }
  }
</style>
