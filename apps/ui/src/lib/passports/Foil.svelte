<script lang="ts">
  import type { Affiliation } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import { coverPipSummary, paintCoverPipCanvas, type CoverPip } from "#lib/passports/passportData.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  let {
    affiliation,
    palette,
    track,
    scratched,
    onscratch,
    onreset,
  }: {
    affiliation: Affiliation;
    palette: Palette;
    track: readonly CoverPip[];
    scratched: number;
    onscratch?: () => void;
    onreset?: () => void;
  } = $props();

  const last = $derived(track[scratched - 1]);
  const burned = $derived(last === "burned");
  const stage = new Stage();
  stage.add("foil", { wipe: 1 });
  onMount(() => attachStageRaf(stage));
  let rub = $state(0);
  let pointer = $state<number>();
  let previousX = 0;
  let previousY = 0;

  function paint(index: number, outcome: CoverPip, amount: number) {
    return (canvas: HTMLCanvasElement) => {
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The silver cover track requires a 2D canvas");
      paintCoverPipCanvas(context, palette, outcome, amount, 36 + index, canvas.width);
    };
  }

  function start(event: PointerEvent) {
    if (event.button !== 0 || pointer !== undefined) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    previousX = event.clientX;
    previousY = event.clientY;
    rub = 0.13;
  }

  function scrape(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    const distance = Math.hypot(event.clientX - previousX, event.clientY - previousY);
    rub = Math.min(1, rub + distance / (event.currentTarget as HTMLElement).offsetWidth);
    previousX = event.clientX;
    previousY = event.clientY;
  }

  function cancel() {
    rub = 0;
    pointer = undefined;
  }

  function reveal(index: number) {
    if (index !== scratched || burned) return;
    stage.poses.foil!.wipe = rub;
    stage.play(
      {
        name: "Rub off silver cover",
        steps: [{ move: "foil", to: { wipe: 1 }, ms: 220, ease: "glide" }],
      },
      "passing",
    );
    onscratch?.();
    cancel();
  }
</script>

<div class="track" {@attach feedback("WardrobeCover", () => ({ affiliation, scratched }))}>
  <div class="legend">
    <span aria-live="polite" class:burned>Cover{last ? " · " + coverPipSummary(last, true).title : ""}</span>
    {#if scratched && onreset}
      <button type="button" aria-label="Restore silver foil" onclick={onreset}>↺</button>
    {/if}
  </div>
  <div class="coins" role="group" aria-label="Scratch-off cover track">
    {#each track as outcome, index (index)}
      {@const open = index < scratched}
      {@const amount =
        index === scratched - 1 ? stage.poses.foil!.wipe! : open ? 1 : index === scratched ? rub : 0}
      <button
        type="button"
        disabled={!onscratch || burned || index !== scratched}
        aria-label={open
          ? coverPipSummary(outcome, true).title
          : `${onscratch && index === scratched ? "Scratch cover" : "Sealed foil"} ${index + 1}`}
        onpointerdown={start}
        onpointermove={scrape}
        onpointerup={(event) => {
          if (pointer === event.pointerId) reveal(index);
        }}
        onpointercancel={cancel}
        onlostpointercapture={cancel}
        onclick={(event) => {
          if (event.detail === 0) reveal(index);
        }}
      >
        {#if amount === 0}
          <span class="foil" style:rotate={((index * 29) % 41) - 20 + "deg"}></span>
        {:else}
          <canvas width="100" height="100" {@attach paint(index, outcome, amount)}></canvas>
        {/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .track {
    align-self: stretch;
    display: grid;
    align-content: center;
    gap: var(--space-2);
  }
  .legend {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    color: var(--surface-passport-allied);
    text-transform: uppercase;
    letter-spacing: 0.15em;
    font-size: var(--font-size-sheet-title);
    font-style: italic;
    line-height: 1;
    white-space: nowrap;
  }
  .legend span {
    border: 0.2rem double;
    padding: var(--space-0-5) var(--space-5);
    border-radius: 2rem 0.1rem;
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
  }
  .burned {
    color: var(--ink-stamp-soviet);
  }
  .legend::before,
  .legend::after {
    content: "";
    flex: 1;
    border-block: 1px solid currentColor;
    height: 0.25em;
    outline: 1px solid;
    outline-offset: 0.12rem;
    transform: skewX(-30deg);
    opacity: 0.75;
  }
  button:enabled {
    cursor: pointer;
  }
  .legend button {
    font-family: var(--font-ui);
    font-size: var(--font-size-sheet-title);
  }
  .coins {
    display: flex;
    justify-content: space-around;
    touch-action: none;
  }
  .coins button {
    min-width: 0;
    width: 9.4%;
    aspect-ratio: 1;
    border-radius: 50%;
  }
  .coins button:enabled {
    cursor: ew-resize;
    outline: 1px solid var(--surface-passport-allied);
    transition: transform var(--duration-fast);
  }
  .coins button:enabled:is(:hover, :focus-visible) {
    transform: scale(1.13);
    outline: 2px solid var(--ink-stamp-soviet);
  }
  .foil {
    display: block;
    aspect-ratio: 1;
    width: 96%;
    background: url("./art/silver.webp") center / cover;
    border-radius: 50%;
    box-shadow: 0 0.08rem 0.1rem var(--surface-ashtray);
    border: 1px solid var(--surface-cigar);
  }
  canvas {
    width: 100%;
    filter: drop-shadow(0.04rem 0.1rem 0.07rem var(--surface-cigar));
  }
</style>
