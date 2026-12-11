<script lang="ts">
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import type { Snippet } from "svelte";
  import { onDestroy, onMount, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";

  export type OverlayOrigin = "center" | "box" | "folders" | "passport" | "deck" | "bottom";

  let {
    label,
    origin = "center",
    steppedAside = $bindable(false),
    hideAsideReturn = false,
    returnLabel = "Return",
    align = "center",
    children,
  }: {
    label: string;
    origin?: OverlayOrigin;
    steppedAside?: boolean;
    hideAsideReturn?: boolean;
    returnLabel?: string;
    align?: "center" | "bottom";
    children: Snippet;
  } = $props();

  const ORIGIN_START: Record<OverlayOrigin, { tx: number; ty: number; sc: number }> = {
    center: { tx: 0, ty: 24, sc: 0.96 },
    box: { tx: -64, ty: 18, sc: 0.92 },
    folders: { tx: 0, ty: -32, sc: 0.94 },
    passport: { tx: 0, ty: 44, sc: 0.92 },
    deck: { tx: 42, ty: 32, sc: 0.94 },
    bottom: { tx: 0, ty: 46, sc: 0.97 },
  };

  const stage = new Stage();
  const initialStart = untrack(() => ORIGIN_START[origin]);
  stage.add("sheet", {
    enter: 0,
    aside: 0,
    tx: initialStart.tx,
    ty: initialStart.ty,
    sc: initialStart.sc,
  });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);

  onMount(() => {
    if (prefersReducedMotion()) {
      if (stage.poses.sheet) {
        stage.poses.sheet.enter = 1;
        stage.poses.sheet.tx = 0;
        stage.poses.sheet.ty = 0;
        stage.poses.sheet.sc = 1;
      }
      return;
    }
    stage.play({
      name: `Present ${label} onto desk`,
      steps: [{ move: "sheet", to: { enter: 1, tx: 0, ty: 0, sc: 1 }, ms: 260, ease: "glide" }],
    });
  });

  let prevAside = false;
  $effect(() => {
    const next = steppedAside;
    if (next === prevAside) return;
    prevAside = next;
    untrack(() => {
      if (prefersReducedMotion()) {
        if (stage.poses.sheet) stage.poses.sheet.aside = next ? 1 : 0;
        return;
      }
      stage.play({
        name: next ? `Slide ${label} aside to inspect board` : `Return ${label} to center`,
        steps: [{ move: "sheet", to: { aside: next ? 1 : 0 }, ms: 260, ease: "glide" }],
      });
    });
  });

  const pose = $derived(stage.poses.sheet ?? { enter: 1, aside: 0, tx: 0, ty: 0, sc: 1 });

  function returnFromAside() {
    steppedAside = false;
    soundscape.playFoley("paper-slide");
  }
</script>

<div
  class="tabletop-overlay"
  class:aside={steppedAside}
  class:align-bottom={align === "bottom"}
  role="dialog"
  aria-modal={!steppedAside}
  aria-label={label}
>
  {#if steppedAside && !hideAsideReturn}
    <button
      type="button"
      class="return-pill"
      data-testid="overlay-return"
      onclick={returnFromAside}
    >
      {returnLabel}
    </button>
  {/if}

  <div
    class="overlay-motion-frame"
    style:transform={`translate(${pose.tx}px, ${pose.ty + pose.aside * 560}px) scale(${pose.sc})`}
    style:opacity={Math.max(0, pose.enter * (1 - pose.aside * 1.15))}
    style:pointer-events={steppedAside ? "none" : "auto"}
  >
    {@render children()}
  </div>
</div>

<style>
  .tabletop-overlay {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--space-4) var(--space-5);
    background: color-mix(in srgb, var(--surface-desk) 64%, transparent);
    transition: background var(--duration-fast) var(--ease-mechanical);
    overflow: hidden;
  }

  .tabletop-overlay.align-bottom {
    align-items: flex-end;
    padding: 0 var(--space-4) var(--space-2-5);
  }

  .tabletop-overlay.aside {
    background: transparent;
    pointer-events: none;
  }

  .overlay-motion-frame {
    width: 100%;
    max-width: 76rem;
    max-height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  .align-bottom .overlay-motion-frame {
    max-width: 100%;
    justify-content: flex-end;
  }

  .return-pill {
    position: fixed;
    bottom: 1.1rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-menu);
    pointer-events: auto;
    padding: var(--space-2) var(--space-4);
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    box-shadow: var(--shadow-document);
    cursor: pointer;
  }

  .return-pill:hover {
    background: var(--surface-desk-elevated);
  }
</style>
