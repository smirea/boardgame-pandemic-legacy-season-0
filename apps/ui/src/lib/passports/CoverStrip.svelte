<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { onMount, untrack } from "svelte";
  import { liveMotion } from "#lib/motion/layout.svelte.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { AliasView, PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { PassportDeskProps } from "#lib/game/surfaces.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { coverMeanings, paintCoverPipCanvas, type CoverPip } from "./passportData.ts";
  import silver from "./art/silver.webp";

  let { alias, color, palette, scratch }: {
    alias: AliasView;
    color?: PassportColor;
    palette: Palette;
    scratch?: PassportDeskProps["scratch"];
  } = $props();

  const prefix = $props.id();
  const campaign = liveMotion();
  const stage = new Stage();
  onMount(() => attachStageRaf(stage));

  type Point = { x: number; y: number };
  type Wear = { path: string; travel: number };
  const clean: Wear = { path: "", travel: 0 };
  const nick: Wear = { path: "M22 37 L39 26", travel: 0 };
  const threshold = 70;
  let wear = $state.raw(clean);
  let armed = $state(false);
  const submitted = $derived(!!scratch?.submitted);
  let drag: { pointer: number; bounds: DOMRect; last: Point; moved: boolean } | undefined;
  let tap = false;
  let known = untrack(() => alias.revealedCoverTrack.length);
  let active = untrack(() => scratch?.index);
  let finish = $state.raw<{ index: number; wear: Wear }>();

  $effect.pre(() => {
    const length = alias.revealedCoverTrack.length;
    const index = scratch?.index;
    if (length < known || (campaign && !campaign.moving())) {
      stage.reset();
      finish = undefined;
    } else if (length > known) {
      const mark = length - 1;
      const rubbed = active === mark ? untrack(() => wear) : clean;
      finish = { index: mark, wear: rubbed };
      stage.reset();
      stage.add("foil", { progress: 0 });
      stage.play({ name: "Scratch cover", steps: [
        { move: "foil", to: { progress: 1 }, ms: rubbed.travel ? 280 : 520 },
      ] }, "passing");
    }
    if (!scratch?.onreveal || index !== active || length !== known) {
      reset();
    }
    known = length;
    active = index;
  });

  const ready = $derived(wear.travel >= threshold);
  const hint = $derived(!scratch?.onreveal ? "Cover" : submitted ? "Revealing…" : ready ? "Release to reveal" :
    armed ? "Confirm scratch" : wear.travel ? "Keep rubbing" : "Rub or select");

  function reset() {
    drag = undefined;
    tap = armed = false;
    wear = clean;
  }

  function reveal() {
    if (!scratch?.onreveal || submitted) return;
    tap = armed = false;
    scratch.onreveal();
  }

  function point(event: PointerEvent, rect: DOMRect): Point {
    return {
      x: (event.clientX - rect.left) * 100 / rect.width,
      y: (event.clientY - rect.top) * 100 / rect.height,
    };
  }

  function rub(event: PointerEvent) {
    if (submitted || drag || !event.isPrimary || event.button !== 0) return;
    const button = event.currentTarget as HTMLButtonElement;
    button.setPointerCapture(event.pointerId);
    const bounds = button.getBoundingClientRect();
    tap = false;
    drag = { pointer: event.pointerId, bounds, last: point(event, bounds), moved: false };
  }

  function move(event: PointerEvent) {
    if (event.pointerId !== drag?.pointer) return;
    for (const sample of event.getCoalescedEvents?.() ?? []) trace(sample);
    trace(event);
  }

  function trace(event: PointerEvent) {
    if (!drag || ready) return;
    const from = drag.last;
    const to = point(event, drag.bounds);
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (distance < (drag.moved ? 2 : 6)) return;
    drag.moved = true;
    drag.last = to;
    armed = false;
    // Capture can take the pointer far beyond the stamp. Count only the stroke across the foil.
    const dx = (to.x - from.x) / distance;
    const dy = (to.y - from.y) / distance;
    const along = (50 - from.x) * dx + (50 - from.y) * dy;
    const across = (50 - from.x) * dy - (50 - from.y) * dx;
    const half = Math.sqrt(Math.max(0, 50 ** 2 - across ** 2));
    const start = Math.max(0, along - half);
    const end = Math.min(distance, along + half);
    if (end - start < 1) return;
    const at = (d: number) => Math.round(from.x + dx * d) + " " + Math.round(from.y + dy * d);
    wear = { path: wear.path + "M" + at(start) + "L" + at(end), travel: wear.travel + end - start };
  }

  function release(event: PointerEvent) {
    if (event.pointerId !== drag?.pointer) return;
    move(event);
    tap = !drag.moved;
    drag = undefined;
    if (ready) reveal();
  }

  function cancel(event: PointerEvent) {
    if (event.pointerId === drag?.pointer) reset();
  }

  function select(event: MouseEvent) {
    if (submitted || drag || (event.detail > 0 && !tap)) return;
    tap = false;
    if (armed) reveal();
    else {
      armed = true;
      if (!wear.travel) wear = nick;
    }
  }

  function paint(canvas: HTMLCanvasElement, pip: CoverPip) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot print the cover strip");
    paintCoverPipCanvas(ctx, palette, pip, canvas.width);
  }
</script>

{#snippet foil(index: number, marks: Wear, progress: number)}
  {const id = $derived(prefix + "-" + index)}
  {const path = $derived(marks.path || "M12 52 L77 19 L23 80 L89 47")}
  {const width = $derived(marks.path ? 16 + 24 * Math.min(1, marks.travel / threshold) + progress * 180 : progress * 88)}
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <mask {id} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
      <circle cx="50" cy="50" r="45.5" fill="white" />
      {#if width}
        <g stroke="black" stroke-linecap="round" fill="none">
          <path d={path} stroke-width={width} />
          <path d={path} stroke-width={width + 11} stroke-linecap="butt" stroke-dasharray="2 5 4 3" opacity="0.75" />
        </g>
      {/if}
    </mask>
    <g mask={'url(#' + id + ')'}>
      <image href={silver} x="4.5" y="4.5" width="91" height="91"
        transform={'rotate(' + (index % 3 === 0 ? -13 : index % 3 === 2 ? 14 : 0) + ' 50 50)'} />
    </g>
  </svg>
{/snippet}

<div class="cover" {@attach feedback("PassportCover", () => ({ affiliation: alias.affiliation }))}>
  <div class="rule" role="status">{scratch ? hint + " · " + (scratch.index + 1) : "Cover"}</div>
  <div class="strip">
    {#each Array(alias.coverTrackLength) as _, i (i)}
      {const pip = $derived(alias.revealedCoverTrack[i])}
      {#if scratch && scratch.index === i && !scratch.onreveal}
        <span class="waiting" data-ping={`cover:${color ?? alias.affiliation}:${alias.affiliation}:${i}`} aria-label={i + 1 + " · Waiting to scratch"} role="img"><Beacon preset="urgentAction" /></span>
      {:else if scratch && scratch.index === i}
        <button data-scratch
          type="button"
          data-ping={`cover:${color ?? alias.affiliation}:${alias.affiliation}:${i}`}
          aria-label={submitted ? "Revealing cover mark " + (i + 1) : armed ? "Confirm scratch" : "Scratch cover mark " + (i + 1)}
          disabled={submitted}
          onpointerdown={rub}
          onpointermove={move}
          onpointerup={release}
          onpointercancel={cancel}
          onlostpointercapture={cancel}
          onblur={() => { if (!submitted) reset(); }}
          onkeydown={(e) => {
            if (e.repeat) e.preventDefault();
            if (e.key === "Escape" && (drag || armed || wear.travel)) { e.stopPropagation(); reset(); }
          }}
          onclick={select}
        >
          <Beacon preset={armed ? "nextAction" : "urgentAction"} />
          {@render foil(i, wear, 0)}
        </button>
      {:else if pip}
        <div class="revealed" data-ping={`cover:${color ?? alias.affiliation}:${alias.affiliation}:${i}`} role="img" aria-label={i + 1 + " · " + coverMeanings[pip]}>
          {#if !scratch && finish?.index === i}<Beacon preset="selected" />{/if}
          <canvas width="120" height="120" {@attach (c) => paint(c, pip)}></canvas>
          {#if finish?.index === i && stage.poses.foil!.progress! < 1}
            {@render foil(i, finish.wear, stage.poses.foil!.progress!)}
          {/if}
        </div>
      {:else}
        <span data-ping={`cover:${color ?? alias.affiliation}:${alias.affiliation}:${i}`} aria-label={i + 1 + " · Foil"} role="img"></span>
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
  }
  button:active { cursor: grabbing; }
  @media (any-pointer: coarse) {
    /* Only one foil is live. Enlarge its hit area without moving the printed row. */
    button::after { content: ""; position: absolute; inset: min(0rem, 50% - var(--touch-target) / 2); }
  }
  button, .waiting, .revealed { position: relative; }
  canvas, svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  svg { filter: drop-shadow(0 0.08rem 0.05rem var(--surface-coffee)); }
</style>
