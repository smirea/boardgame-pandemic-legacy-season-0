<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { makeCanvas, printFace } from "#lib/board/paint.ts";
  import PlayingCard, { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import { CARD, paintKeypad } from "#lib/cards/cityCard.ts";
  import { provideKeypads } from "#lib/cards/editions.ts";
  import { PrintFailures } from "#lib/cards/print.ts";
  import type { Step } from "#lib/motion/sequence.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { holdPackageTransfer, packageStage } from "./motion.svelte.ts";

  let { palette, ready, onsettle }: {
    palette: Palette;
    ready: boolean;
    onsettle: () => void;
  } = $props();

  provideKeypads(() => false);
  holdPackageTransfer();
  const failures = new PrintFailures();
  const stock = $derived({ palette, failures });
  const { stage, play } = packageStage();
  const deck = $derived(pack.cities.map(({ id }, i) => {
    const { canvas, context } = makeCanvas(CARD.width, CARD.height, 2);
    paintKeypad(context, palette, id);
    return { id, card: getCard("player/" + id), sticker: printFace(canvas),
      x: -120 + (i % 6) * 16, y: 1 + Math.floor(i / 6) * 12 };
  }));
  let bench: HTMLElement;
  let skip: HTMLButtonElement;
  const packPose = $derived(stage.poses.pack);
  let lastSound = 0;

  function start() {
    const origin = bench.closest("[data-tray]")?.querySelector("[data-opening]")?.getBoundingClientRect();
    if (!origin) throw new Error("Missing security box for keypad stickers");
    const pile = bench.closest(".campaign")?.querySelector('[data-ping="deck:player"]')?.getBoundingClientRect();
    const bounds = bench.getBoundingClientRect();
    const offset = (target: DOMRect) => ({
      x: target.left + target.width / 2 - bounds.left - bounds.width / 2,
      y: target.top + target.height / 2 - bounds.top - bounds.height / 2,
    });
    stage.add("pack", { ...offset(origin), scale: 0.12, paper: 0, complete: 0 });
    const steps: Step[] = [
      { move: "pack", to: { x: 0, y: 0, scale: 1, paper: 1 }, arc: -32, ms: 460, place: "Open security box" },
    ];
    for (const [i, { id, x, y }] of deck.entries()) {
      const ms = Math.round(76 + 1100 * 0.56 ** i);
      stage.add(id, { x, y, lift: 0, filed: 0, pressed: 0 });
      steps.push(
        { move: id, to: { x: x * 0.45, y: y * 0.45 - 12, lift: 1 }, ms: ms * 0.28, ease: "toss" },
        { move: id, to: { x: 0, y: 0, lift: 0, pressed: 1 }, ms: ms * 0.28, ease: "drop" },
        { wait: ms * 0.13 },
        { move: id, to: { filed: 1 }, ms: ms * 0.31, ease: "toss", place: "Numbered City cards" },
      );
    }
    const target = pile?.width ? pile : origin;
    const scale = target.width / bounds.width;
    const { x, y } = offset(target);
    steps.push(
      { wait: 450 },
      { move: "pack", to: { x: x - 1.18 * target.width, y, scale, paper: 0 },
        ms: 480, arc: -32, place: "Player deck" },
      { move: "pack", to: { complete: 1 }, ms: 100 },
    );
    play({ name: "Press keypad stickers onto the City deck", steps });
    if (document.activeElement === document.body || skip.closest("[data-tray]")?.contains(document.activeElement)) {
      skip.focus({ preventScroll: true });
    }
  }

  $effect(() => {
    if (ready) untrack(start);
  });

  const count = $derived(deck.filter(({ id }) => stage.poses[id]?.pressed === 1).length);
  $effect(() => {
    if (!ready) return;
    if (packPose?.complete === 1) {
      onsettle();
      return;
    }
    if (count > lastSound && (count <= 4 || count % 4 === 0)) {
      lastSound = count;
      if (!document.hidden && !skip.closest("[data-motion-hidden]")) soundscape.playFoley("sticker-press");
    }
  });
</script>

<div class="issue" hidden={!ready} style:--paper={packPose?.paper ?? 0} style:opacity={1 - (packPose?.complete ?? 0)}
  {@attach feedback("KeypadStickers")}>
  <div class="desk" style:background-image={`url(${deskBackdropUrl(palette)})`}></div>
  <h3>Match City cards to security tokens · {count} / {deck.length}</h3>
  <div class="bench" aria-hidden="true" bind:this={bench}
    style:transform={packPose ? `translate(${packPose.x}px, ${packPose.y}px) scale(${packPose.scale})` : undefined}>
    <div class="backing"></div>
    {#each deck as item, i (item.id)}
      {const p = $derived(stage.poses[item.id])}
      {const slide = $derived(p?.filed ?? 0)}
      {const lift = $derived(p?.lift ?? 0)}
      <div class={['card', { top: i === count || i === count - 1, moving: i === count - 1, waiting: i >= count }]}
        style:transform={`translate(${slide * 118}%, ${slide * (i % 3 - 1)}%) rotate(${slide * (i % 7 - 3)}deg)`}>
        <PlayingCard {stock} card={item.card} thumbnail />
        <canvas {@attach item.sticker}
          style:transform={`translate(${p?.x ?? item.x}%, ${p?.y ?? item.y}%) rotate(${lift * -14}deg) scale(${1 + lift * 0.4})`}
          style:filter={lift ? `drop-shadow(0 ${lift * 8}px ${lift * 5}px var(--ink-paper))` : undefined}></canvas>
      </div>
    {/each}
  </div>
  {@render printNotice(failures)}
  <button type="button" bind:this={skip} data-briefing-step aria-keyshortcuts="Space" onclick={onsettle}>Skip · Space</button>
</div>

<style>
  .issue:not([hidden]) {
    display: grid; place-items: center; align-content: center; gap: var(--space-4);
    position: absolute; inset: 0; z-index: var(--z-cover);
  }
  .desk, h3, .backing { opacity: var(--paper); }
  .desk { position: absolute; inset: 0; z-index: -1; background: var(--surface-desk) center / cover; }
  h3 { font-weight: 700; font-size: var(--font-size-card-title); font-family: var(--font-display); }
  .bench { pointer-events: none; position: relative; width: min(27%, 35cqh); aspect-ratio: 250 / 350; }
  .card, .backing, canvas { position: absolute; inset: 0; width: 100%; }
  .card, .backing { border-radius: 3.5% / 2.5%; }
  .card:not(.top) { visibility: hidden; }
  .waiting:not(.top) canvas { visibility: visible; }
  .card:has(+ .moving) { visibility: visible; }
  .top { z-index: 1; }
  .moving { z-index: var(--z-hud); }
  .top, .backing { box-shadow: var(--shadow-document); }
  .backing { transform: translateX(-118%); background: var(--surface-manila); }
  canvas { transform-origin: 12.4% 8.57%; }
  button { background: var(--surface-desk); padding: var(--space-2) var(--space-4); cursor: pointer; font-size: var(--font-size-control); color: var(--signal-attention); }
</style>
