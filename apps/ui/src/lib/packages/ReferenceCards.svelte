<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { PlayerView } from "@repo/game";
  import { printFace } from "#lib/board/paint.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Opening } from "./openings.ts";
  import { issuedPrints } from "./references.ts";

  let { item, view, palette, arrived }: {
    item: Opening;
    view: PlayerView;
    palette: Palette;
    arrived: (copy: number, label: number) => boolean;
  } = $props();

  const prints = $derived(issuedPrints(view, item, palette));
</script>

<div class="cards" role="group" aria-label="Field manual · Action references" {@attach feedback("ActionReferences")}>
  <h3>Field manual · Actions</h3>
  {#each prints as card, copy (card.color)}
    {const { w, h, owner, slots } = $derived(card)}
    {const filed = $derived(slots.every((_, label) => arrived(copy, label)))}
    {const cardFace = $derived(filed ? card.earned : card.current)}
    {const actions = $derived(cardFace.face.kind === "reference" ? cardFace.face.stickers.map(s => s.title) : [])}
    <figure class={{ main: !copy }} style:--ratio={w / h}>
      <figcaption>{owner}</figcaption>
      <div class="print" role="img" aria-label={[cardFace.title, ...actions].join(" · ")} aria-describedby={"reference-" + card.color}>
        <canvas aria-hidden="true" {@attach printFace(card.print)}></canvas>
        {#each slots as slot, label (label)}
          <span data-slot={label + "-" + copy} class={{ filled: arrived(copy, label) }}
            style:left={slot.left / w * 100 + "%"} style:top={slot.top / h * 100 + "%"}
            style:width={slot.width / w * 100 + "%"} style:height={slot.height / h * 100 + "%"}></span>
        {/each}
      </div>
      <span hidden id={"reference-" + card.color}>{cardFace.text}</span>
    </figure>
  {/each}
</div>

<style>
  .cards {
    grid-area: 1 / 2 / 3 / 3;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 21%;
    gap: var(--space-3);
    align-items: center;
    justify-items: center;
  }
  h3 { grid-column: 1 / -1; font-size: var(--font-size-overlay-title); font-family: var(--font-display); font-weight: 700; }
  figure { width: min(100%, 20cqh * var(--ratio)); }
  .main { grid-row: 2 / 5; width: min(100%, 74cqh * var(--ratio)); }
  figcaption { text-align: center; text-wrap: balance; overflow-wrap: anywhere; line-height: 1.15; font-size: var(--font-size-label); margin-bottom: var(--space-1); }
  .print { position: relative; box-shadow: var(--shadow-document); border-radius: 3%; overflow: hidden; }
  canvas { width: 100%; display: block; }
  [data-slot] {
    position: absolute;
    background: var(--surface-reference-card);
    outline: 0.1rem solid var(--surface-reference-card);
    box-shadow: inset 0 0 0 0.1rem var(--border-strong);
  }
  .filled { background: transparent; outline-color: var(--signal-attention); box-shadow: none; }
</style>
