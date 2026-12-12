<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { AliasView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { PassportDeskProps } from "#lib/game/surfaces.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { paintCoverPipCanvas, type CoverPip } from "./passportData.ts";

  let { alias, palette, scratch }: {
    alias: AliasView;
    palette: Palette;
    scratch?: PassportDeskProps["scratch"];
  } = $props();

  const meanings: Record<CoverPip, string> = {
    empty: "Clear", discard: "Discard", liability: "Liability", burned: "Burned",
  };
  let armed = $state(false);
  let drag = $state<{ pointer: number; x: number; travel: number }>();
  const stage = new Stage();
  let known = untrack(() => alias.revealedCoverTrack.length);
  onMount(() => attachStageRaf(stage));

  $effect.pre(() => {
    const length = alias.revealedCoverTrack.length;
    if (length > known) {
      const mark = String(length - 1);
      const rubbed = untrack(() => drag?.travel ?? (armed ? 0.28 : 0));
      stage.add(mark, { progress: Math.min(0.92, rubbed) });
      stage.play({ name: "Scratch cover", steps: [{ move: mark, to: { progress: 1 }, ms: rubbed ? 230 : 520 }] }, "passing");
      drag = undefined;
      armed = false;
    }
    known = length;
  });

  const hint = $derived(armed ? "Confirm scratch" : "Rub or select");
  function rub(event: PointerEvent) {
    const button = event.currentTarget as HTMLButtonElement;
    if (!event.isPrimary || event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, x: event.clientX, travel: 0 };
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== drag?.pointer) return;
    const button = event.currentTarget as HTMLButtonElement;
    drag.travel += Math.abs(drag.x - event.clientX) / button.clientWidth;
    drag.x = event.clientX;
    if (drag.travel >= 1) scratch?.onreveal();
  }
  function select() {
    if (armed) scratch?.onreveal();
    else armed = true;
  }
  function paint(canvas: HTMLCanvasElement, pip: CoverPip | undefined, index: number, progress: number) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot print the cover strip");
    paintCoverPipCanvas(ctx, palette, pip, progress, index, canvas.width);
  }
</script>

<div class="cover" {@attach feedback("PassportCover", () => ({ affiliation: alias.affiliation }))}>
  <div class="rule">{scratch ? hint + " · " + (scratch.index + 1) : "Cover"}</div>
  <div class="strip">
    {#each Array(alias.coverTrackLength) as _, i (i)}
      {@const pip = alias.revealedCoverTrack[i]}
      {#if scratch && scratch.index === i}
        <button
          type="button"
          aria-label={armed ? "Confirm scratch" : "Scratch cover mark " + (i + 1)}
          class:armed
          onpointerdown={rub}
          onpointermove={move}
          onlostpointercapture={() => drag = undefined}
          onblur={() => armed = false}
          onkeydown={(e) => {
            if (e.repeat) e.preventDefault();
            if (e.key === "Escape" && armed) { e.stopPropagation(); armed = false; }
          }}
          onclick={select}
        >
          <canvas width="120" height="120" {@attach (c) => paint(c, undefined, i, drag?.travel ?? (armed ? 0.28 : 0))}></canvas>
        </button>
      {:else if pip}
        <canvas width="120" height="120" role="img" aria-label={i + 1 + " · " + meanings[pip]}
          {@attach (c) => paint(c, pip, i, stage.poses[i]?.progress ?? 1)}></canvas>
      {:else}
        <span aria-label={i + 1 + " · Foil"} role="img"></span>
      {/if}
    {/each}
  </div>
</div>

<style>
  .cover { display: grid; gap: var(--space-3); }
  .rule {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    text-transform: uppercase;
    font-size: var(--font-size-sheet-title);
    letter-spacing: 0.15em;
  }
  .rule::before, .rule::after { content: ""; flex: 1; border-top: 0.22rem double; }
  .strip { display: flex; justify-content: space-between; align-items: center; }
  .strip > * { width: 9.5%; aspect-ratio: 1; }
  span {
    background: url("./art/silver.webp") center / cover no-repeat;
    scale: 0.91;
    border-radius: 50%;
    box-shadow: 0 0.1rem 0.1rem var(--surface-coffee);
  }
  span:nth-child(3n) { rotate: 14deg; }
  span:nth-child(3n + 1) { rotate: -13deg; }
  button {
    border-radius: 50%;
    touch-action: none;
    cursor: grab;
    box-shadow: 0 0 0 0.16rem var(--ink-stamp-soviet);
  }
  button.armed, button:focus-visible { outline: 0.2rem solid var(--ink-paper); outline-offset: 0.22rem; }
  button canvas { width: 100%; }
</style>
