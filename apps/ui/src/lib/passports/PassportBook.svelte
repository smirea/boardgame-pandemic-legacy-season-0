<script lang="ts">
  import "@fontsource/eb-garamond/latin-600.css";
  import "@fontsource/eb-garamond/latin-600-italic.css";
  import "@fontsource/mrs-saint-delafield/latin-400.css";
  import { booklet, pack, type AliasView, type PassportColor, type Wardrobe } from "@repo/game";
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
    nameField, signature, action, exit }: {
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
    action?: Snippet;
    exit?: { label: string; onclick: () => void };
  } = $props();

  const stamps = $derived(booklet(wardrobe, { color, affiliation: alias.affiliation }).stamps);
  const tally = $derived(Math.ceil(stamps.length / (VISA_STAMPS_PER_PAGE * 2)) + 1);
  let page = $state(0);
  let previous = $state(0);
  let tabs = $state<HTMLElement>();
  const current = $derived(Math.min(page, tally));
  const stage = new Stage();
  stage.add("leaf", { turn: 1 });
  onMount(() => attachStageRaf(stage));
  const progress = $derived(stage.poses.leaf!.turn!);
  const forward = $derived(current > previous);
  const turning = $derived(progress < 1 && previous !== current);
  $effect.pre(() => {
    if (scratch) {
      previous = page = 0;
      stage.reset();
    }
  });
  function turn(to: number) {
    if (to < 0 || to > tally || to === current || scratch) return;
    if (!tabs?.contains(document.activeElement)) {
      void tick().then(() => tabs?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus());
    }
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
  function keydown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || scratch || e.defaultPrevented ||
      (e.target instanceof Element && e.target.closest("textarea, input, select"))) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      turn(current + (e.key === "ArrowLeft" ? -1 : 1));
    }
  }
</script>

<div class="book" role="group" aria-label={alias.name + " passport"}
  {@attach feedback("PassportBook", () => ({ color, affiliation: alias.affiliation, page: current }))}
  style:--paper={'url("' + stickerPaperTextureUrl(palette) + '")'}
  onkeydown={keydown}>
  <div class="spread">
    {#each turning ? [previous, current] : [current] as number (number)}
      {#each [0, 1] as side (side)}
        {@const rotation = angle(side, number === current)}
        <div class="leaf" class:right={side === 1} class:above={rotation !== 0}
          inert={number !== current}
          style:transform={'rotateY(' + rotation + 'deg)'}>
          <div class="face">
            {#if number > 0}
              <RegisterPage {palette} {stamps} {side} page={number} tally={number === tally} />
            {:else if side === 0}
              <PassportIdentity {palette} {wardrobe} {alias} {color} {draft} {infections} {nameField} {signature} scratch={scratch?.revealed ? undefined : scratch} />
            {:else}
              <div class="credentials" class:editing={!!action}>
                <Credentials {palette} {alias} {stamps} {used} />
                {@render action?.()}
              </div>
            {/if}
          </div>
        </div>
      {/each}
    {/each}
  </div>
  {#if !scratch}
    <nav aria-label="Turn pages" bind:this={tabs}>
      {#if onfit && !alias.burned}
        <button type="button" class="wardrobe" data-change-outfit onclick={() => onfit?.(alias.affiliation)}>
          <svg aria-hidden="true" viewBox="0 0 28 22" width="24" height="20" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
            <path d="M11 5a3 3 0 1 1 4.6 2.5Q14 8.5 14 10L2 17q-1.5 2 1 2h22q2.5 0 1-2L14 10"/>
          </svg>
          Wardrobe
        </button>
      {/if}
      <button type="button" aria-label="Previous page" aria-disabled={current === 0} onclick={() => turn(current - 1)}>←</button>
      <button type="button" aria-current={current === 0 ? "page" : undefined} onclick={() => turn(0)}>Identity</button>
      {#each Array(tally - 1) as _, i (i)}
        <button type="button" aria-current={current === i + 1 ? "page" : undefined} onclick={() => turn(i + 1)}>
          Visas{tally > 2 ? " " + (i + 1) : ""}
        </button>
      {/each}
      <button type="button" aria-current={current === tally ? "page" : undefined} onclick={() => turn(tally)}>
        Regions · {stamps.length}/{pack.cities.length}
      </button>
      <button type="button" aria-label="Next page" aria-disabled={current === tally} onclick={() => turn(current + 1)}>→</button>
      {#if exit}<button type="button" class="exit" onclick={exit.onclick}>{exit.label} →</button>{/if}
    </nav>
  {/if}
</div>

<style>
  .book {
    width: 100%;
    height: 100%;
    container: booklet / inline-size;
    display: grid;
    grid-template-rows: minmax(0, 1fr) 2.7rem;
    font-family: var(--font-print);
    font-weight: 600;
    color: var(--surface-coffee);
  }
  .spread {
    position: relative;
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
  .credentials { height: 100%; }
  .credentials.editing { display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: var(--space-4); }
  .wardrobe, .exit { position: absolute; top: 0; }
  .wardrobe { left: 4%; display: flex; gap: var(--space-2); align-items: center; }
  .exit { right: 4%; }
  nav {
    position: relative;
    display: flex;
    align-items: start;
    justify-content: center;
    gap: var(--space-2);
    font-size: var(--font-size-card-title);
    font-variant-numeric: tabular-nums;
  }
  button {
    padding: var(--space-2) var(--space-4);
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
    line-height: 1.1;
    box-shadow: var(--shadow-slip);
    border-radius: 0 0 0.4rem 0.4rem;
    cursor: pointer;
  }
  button:hover, button[aria-current] { background-color: var(--surface-passport-allied); color: var(--surface-manila); }
  button[aria-disabled="true"] { opacity: 0.58; cursor: default; }
  button:focus-visible { outline-color: var(--ink-passport-foil); }
  @container booklet (width < 72rem) {
    nav { gap: var(--space-1); }
    nav button { padding-inline: var(--space-2); }
  }
</style>
