<script lang="ts">
  import { pack, type ReadingEntry } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import HeldCard from "#lib/cards/HeldCard.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import PagedCopy from "#lib/surfaces/PagedCopy.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";

  let { assets, entry, onadvance, action = "Continue" }: {
    assets: DeskAssetBundle;
    entry: ReadingEntry;
    onadvance?: () => void;
    action?: string;
  } = $props();

  const legacy = $derived(entry.kind === "legacy" ? pack.legacyArchive[entry.ref]! : null);
  const card = $derived.by(() => {
    if (legacy) return getCard(legacy.id);
    if (entry.kind === "operations") {
      const number = Number(entry.ref.split("/")[1]);
      return getCard(pack.operationsArchive[number]!.id);
    }
    return null;
  });
  let flipped = $state(false);
  const batch = $derived(legacy && !entry.text.startsWith("["));
  const text = $derived(batch || !legacy ? entry.text : flipped ? legacy.back : legacy.front);
  const back = $derived(!!legacy?.back && !batch);
  const heading = $derived(legacy && !batch ? legacy.code : entry.title);
  const marker = $derived(legacy && legacy.marker !== "continue" ? legacy.marker : "");

  function turn() {
    soundscape.playFoley("card-flip");
    flipped = !flipped;
  }
</script>

<section class:single={!card} {@attach feedback("Dispatch", () => ({ reading: entry.ref, flipped }))}>
  {#if card}
    <div class="print">
      <HeldCard stock={assets} {card} {flipped} onturn={turn} />
    </div>
  {/if}
  <article>
    <PaperSheet palette={assets.palette} stock="security" elevated tilt={0.6} seed={entry.id}>
      <div class="document">
        <header>
          <h2>{legacy ? "Legacy" : entry.kind} &nbsp; {heading}</h2>
          {#if marker}<strong>{marker}</strong>{/if}
        </header>
        <PagedCopy copy={text || (flipped ? "Reverse" : "Turn over")} />
        <footer>
          {#if card?.back}
            <button type="button" class:accent={!flipped && back} onclick={turn}>{flipped ? "View front" : "Turn over"} ↻</button>
          {/if}
          {#if onadvance && (flipped || !back)}
            <button type="button" class="accent" onclick={onadvance}>{action} →</button>
          {:else if !onadvance}
            <span>Following the table</span>
          {/if}
        </footer>
      </div>
    </PaperSheet>
  </article>
</section>

<style>
  section { display: flex; align-items: center; justify-content: center; gap: var(--space-14); width: 100%; }
  .print { width: min(30vw, 48vh); transform: rotate(-3.5deg); perspective: 80rem; animation: draw 520ms var(--ease-mechanical) both; filter: drop-shadow(0.4rem 0.9rem 0.6rem color-mix(in srgb, var(--ink-paper) 60%, transparent)); }
  article { width: 32rem; animation: slip 400ms var(--ease-mechanical) both; }
  .single article { width: 38rem; }
  .document { padding: var(--space-8); }
  header, footer { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); }
  header { padding-bottom: var(--space-2); border-bottom: 2px solid currentColor; }
  h2, strong { font-family: var(--font-display); font-size: var(--font-size-overlay-title); font-weight: 700; line-height: 1.1; text-transform: uppercase; }
  strong { border: 0.1875rem double; color: var(--ink-stamp-soviet); transform: rotate(-5deg); padding: var(--space-1) var(--space-2); }
   button { padding: var(--space-2) var(--space-4); cursor: pointer; font-weight: 600; }
  .accent { margin-left: auto; background: var(--surface-desk); color: var(--surface-manila); }
  button:hover { background: var(--surface-saffron); color: var(--ink-paper); }
  @keyframes draw {
    from { opacity: 0; transform: translate(-22%, 14%) rotate(-12deg) scale(0.86); }
    60% { opacity: 1; transform: translate(1%, -2%) rotate(-2deg) scale(1.04); }
  }
  @keyframes slip { from { opacity: 0; transform: translateY(1.25rem) rotate(2deg); } }
</style>
