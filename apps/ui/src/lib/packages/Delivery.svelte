<script lang="ts">
  import { actor } from "#lib/motion/layout.svelte.ts";
  import { onMount, untrack } from "svelte";
  import { BRIEFCASE_STICKERS, pack, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import ParcelPrint from "./ParcelPrint.svelte";
  import { PrintFailures } from "#lib/cards/print.ts";
  import ParcelSample from "./ParcelSample.svelte";
  import { packageStage } from "./motion.svelte.ts";
  import { labelsFor } from "./pocketPrints.ts";
  import ReferenceCards from "./ReferenceCards.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { BOX_METADATA, DESTINATIONS, type PackagePiece } from "./packageData.ts";
  import { contents, origin, type Opening } from "./openings.ts";

  let { palette, view, restored, item, history, done, inventory, onfinish }: {
    palette: Palette;
    view: PlayerView;
    restored: boolean;
    item: Opening;
    history: boolean;
    done: boolean;
    inventory: boolean;
    onfinish?: () => void;
  } = $props();

  const pieces = $derived(contents(item));
  const failures = new PrintFailures();
  const campaign = $derived(view.campaign);
  const labels = $derived(labelsFor(item));
  const filedOnEntry = untrack(() => done);
  const { stage, play } = packageStage();
  const landed = $derived(restored || history || done || stage.poses[pieces.length - 1]?.progress === 1);
  const captions = $derived(landed && (!done || labels.every(({ copies }, label) => arrived(copies.length - 1, label))));
  let sheet: HTMLElement;

  const note = $derived.by(() => {
    if (item.kind === "box") {
      if (!history) return;
      if (item.id === "0001") return `${campaign.availableContaminationStickers} contamination stickers left`;
      if (item.id === "0003" && campaign.openedDoors.includes("47")) return "Entrance open";
      return;
    }
    switch (item.id) {
      case "14":
        if (!history) return;
        switch (campaign.door14State) {
          case "ignored": return "In reserve · still sealed";
          case "opened-19": return "Case opened";
          case "blown-24": return "Case destroyed";
          case "pending": return "Awaiting a decision";
        }
        return;
      case "19":
        if (campaign.month === 12 && (!history || campaign.door19BonusPending)) return "There are no upgrades in December.";
        if (history) return campaign.door19BonusPending ? "Held for the next budget" : "Budget credited";
        return view.game ? "For this budget" : "Hold for the next budget";
      case "24":
        if (history) return campaign.door24CounterSurvPending ? "Place at the next setup" : undefined;
        if (!campaign.surveillanceMarks) return "No surveillance marks remain to cover.";
        if (!view.game) return "Place at the next setup";
        if (campaign.surveillanceMarks < BRIEFCASE_STICKERS) {
          return `${campaign.surveillanceMarks} surveillance ${campaign.surveillanceMarks === 1 ? "mark" : "marks"} left to cover`;
        }
        return "Cover surveillance marks together";
      case "30": return history ? `${campaign.availableCounterSurveillance} counter surveillance stickers left` : undefined;
      case "41":
        if (!campaign.pearlOpenedDoors.includes(pack.roomById["pearl-records-room"].pearlDoor!)) return "Keep until the room is found";
        return;
      case "42": return history ? `${campaign.availableTunnels} tunnels left` : undefined;
      case "43": return history ? `${campaign.availableChronicInfections} infection stickers left` : undefined;
    }
  });

  function destination(piece: PackagePiece) {
    if (piece.to === "desk" && item.id === "14" && campaign.door14State === "ignored") return DESTINATIONS.reserve;
    if (piece.to === "records" && note) return "Set aside";
    return DESTINATIONS[piece.to];
  }

  function permanent(piece: PackagePiece) {
    if (piece.kind === "book") return true;
    if (piece.kind !== "sticker") return false;
    if (piece.to === "records") return !note;
    if (piece.to === "board") return item.id !== "24";
    return piece.to === "reference" || piece.to === "incidents" || piece.to === "passports";
  }

  const needsPress = $derived(!history && !done && pieces.some(permanent));
  let submitted = $state(false);
  let finish: HTMLButtonElement;

  function retry(button: HTMLButtonElement) {
    failures.retry(() => {
      if (document.activeElement === button) (onfinish ? finish : sheet).focus({ preventScroll: true });
    });
  }

  $effect.pre(() => {
    if (!onfinish || done) submitted = false;
  });
  $effect(() => {
    if (submitted) finish.focus({ preventScroll: true });
  });

  function file() {
    if (!landed || done || !onfinish || submitted) return;
    if (!inventory) submitted = true;
    onfinish();
  }

  onMount(() => {
    if (restored || history || done) return;
    const from = sheet.closest("[data-tray]")?.querySelector<HTMLElement>("[data-opening]")?.getBoundingClientRect();
    if (!from) throw new Error("Opening has no physical source");
    const rows = sheet.querySelectorAll<HTMLElement>(".parcel");
    const together = pieces.map((piece, i) => {
      const target = rows[i]!.getBoundingClientRect();
      const move = String(i);
      stage.add(move, {
        x: from.left + from.width / 2 - target.left - target.width / 2,
        y: from.top + from.height / 2 - target.top - target.height / 2,
        progress: 0,
      });
      return { inOrder: [
        { wait: i * 170 },
        { move, to: { x: 0, y: 0, progress: 1 }, ms: 640, arc: -48, place: destination(piece) },
      ] };
    });
    play({ name: "Unpack", steps: [{ together }] });
  });

  function pose(i: number) {
    if (restored || history || done) return "";
    const p = stage.poses[i];
    if (!p?.progress) return "visibility: hidden";
    // PieceTray measures its canvas on mount, including any ancestor scale or rotation.
    if (pieces[i]?.sample?.kind === "miniature") return `transform: translate(${p.x}px, ${p.y}px)`;
    return `transform: translate(${p.x}px, ${p.y}px) rotate(${(p.progress - 1) * 12}deg) scale(${0.36 + p.progress * 0.64})`;
  }

  function arrived(copy: number, label: number) {
    return history || (done && (filedOnEntry || stage.poses[label + "-" + copy]?.progress === 1));
  }

  function flight(move: string) {
    const p = stage.poses[move];
    return p ? `translate(${p.x}px, ${p.y}px) scale(${p.sx}, ${p.sy})` : undefined;
  }

  function press() {
    if (!labels.length) return;
    stage.reset();
    const desk = sheet.closest("[data-tray]")!;
    const together = labels.flatMap(({ copies }, label) => copies.map((_, copy) => {
      const move = label + "-" + copy;
      const from = sheet.querySelector(`[data-copy="${move}"]`)!.getBoundingClientRect();
      const to = desk.querySelector(`[data-slot="${move}"]`)!.getBoundingClientRect();
      stage.add(move, { x: 0, y: 0, sx: 1, sy: 1, progress: 0 });
      return { inOrder: [
        { wait: label * 210 + copy * 60 },
        { move, to: { x: to.left - from.left, y: to.top - from.top, sx: to.width / from.width,
          sy: to.height / from.height, progress: 1 }, ms: 440, arc: -38, place: "Field manual" },
      ] };
    }));
    play({ name: "Press action stickers", steps: [{ together }] });
  }

  // A peer can press while this desk is still unpacking. Measure only after the rows settle.
  $effect(() => {
    if (done && !filedOnEntry) untrack(press);
  });
</script>

<div class="delivery" class:transfer={labels.length > 0} bind:this={sheet} tabindex="-1" role="group" aria-label={origin(item)}
  {@attach feedback("PackageContents", () => ({ source: item.id }))}>
  <PaperSheet {palette} stock="security" elevated crease>
    <div class="record">
      <div class="heading" class:concealed={labels.length > 0 && !landed}>
        {#if failures.size}
          <div class="notice">
            <span role="alert">Unavailable · {[...new Set(failures.values())].join(", ")}</span>
            <button type="button" onclick={event => retry(event.currentTarget)}>Retry images</button>
          </div>
        {:else}
          <h3>{item.kind === "box" ? BOX_METADATA[item.id].title : item.id === "47" ? "Entrance" : history ? "Filed" : "From the dossier"}</h3>
        {/if}
      </div>
      <ul>
        {#each pieces as piece, i (item.id + "/" + i)}
          {#if piece.to === "reference"}
            {@const label = i - (pieces.length - labels.length)}
            {@const batch = labels[label]!}
            <li class="batch">
              <InspectSlip {palette} headline={batch.title} placement="top" disabled={!landed || (done && !arrived(batch.copies.length - 1, label))}>
                {#snippet trigger()}
                  <button type="button" class="parcel" style={pose(i)} onclick={() => { if (!inventory) file(); }}
                    aria-label={piece.label} aria-describedby={"action-copy-" + label} aria-disabled={!landed || !onfinish || done || submitted || inventory}>
                    {#each batch.copies.toReversed() as copy, index (copy.id)}
                      {@const n = batch.copies.length - 1 - index}
                      {@const move = label + "-" + n}
                      {#if !arrived(n, label)}
                        <span data-copy={move} style:--offset={n} style:transform={flight(move)} aria-hidden="true">
                          <ParcelPrint src={copy.src} {failures} />
                        </span>
                      {/if}
                    {/each}
                    {#if arrived(batch.copies.length - 1, label)}<strong>✓ Field manual</strong>{/if}
                    <b class:concealed={!captions}>{piece.label}</b>
                  </button>
                {/snippet}
                {batch.text}
              </InspectSlip>
              <span hidden id={"action-copy-" + label}>{batch.text}</span>
            </li>
          {:else}
            {@const packet = piece.sample?.kind === "sealed"}
            <li class:packed={packet && done} class:fixed-mark={(done || history) && permanent(piece)}>
              <span class="parcel" class:sampled={piece.sample} class:orbital={item.id === "0008"}
                class:illustrated={!piece.sample && (piece.art || piece.stickers)} style={pose(i)}>
                {#if packet && piece.sample}
                  <span data-motion={actor("slot", "sealed-deck")} data-lift-over><ParcelSample sample={piece.sample} {palette} {failures} /></span>
                {:else if piece.sample}
                  <ParcelSample sample={piece.sample} {palette} {failures} />
                {:else if piece.art}
                  <span class="photo" class:small={pieces.length > 1 && piece.kind !== "briefcase"}>
                    <ParcelPrint src={piece.art} {failures} />
                  </span>
                {:else if piece.stickers}
                  <span class="stickers">
                    {#each piece.stickers as src, index (index)}
                      <span><ParcelPrint {src} {failures} /></span>
                    {/each}
                  </span>
                {/if}
                <span class="caption" data-motion={packet ? actor("slot", "sealed-count") : undefined}>{#if !piece.sample}<b class={piece.kind}>{piece.mark}</b>{/if}{piece.label}</span>
              </span>
              <strong>{destination(piece)}</strong>
            </li>
          {/if}
        {/each}
      </ul>
      {#if note}<p>{note}</p>{/if}
      <button type="button" bind:this={finish} data-finish class:concealed={!onfinish && !done}
        aria-disabled={!landed || done || !onfinish} onclick={() => { if (submitted) submitted = false; else file(); }}>
        {done ? "Filed" : submitted ? "Reset gesture" : inventory ? "Return to box" : needsPress ? "Press stickers into place" : "Put away"}
      </button>
    </div>
  </PaperSheet>
</div>
{#if labels.length}
  <ReferenceCards {item} {palette} {view} {arrived} />
{/if}

<style>
  .delivery { width: 48%; }
  .record { padding: var(--space-5); display: grid; gap: var(--space-3); }
  .heading { display: grid; align-items: center; min-height: 3.5rem; }
  .notice { display: flex; align-items: center; gap: var(--space-2); font-size: var(--font-size-label); }
  .notice button {
    padding: var(--space-1) var(--space-2);
    color: var(--ink-primary);
    background: var(--surface-desk);
    white-space: nowrap;
    cursor: pointer;
  }
  h3 { font-family: var(--font-display); font-size: var(--font-size-overlay-title); font-weight: 700; text-transform: uppercase; }
  .illustrated { flex-direction: column; align-items: start; }
  .photo { width: 15rem; height: 13rem; }
  .photo.small { width: 13rem; height: 6rem; }
  .stickers { display: grid; grid-template-columns: repeat(4, 2.75rem); gap: var(--space-2); padding: var(--space-2); }
  .stickers span { height: 2.75rem; }
  li, .parcel, .caption { display: flex; align-items: center; gap: var(--space-2); }
  li { justify-content: space-between; border-top: 1px solid var(--border-paper); padding: var(--space-1-5) 0; line-height: 1.15; }
  .parcel { background: var(--surface-sticker); box-shadow: var(--shadow-slip); padding: var(--space-1) var(--space-2); }
  .packed .parcel { flex: 1; flex-direction: row-reverse; justify-content: space-between; }
  [data-lift-over] { z-index: 1; }
  .fixed-mark .parcel:not(.sampled) { box-shadow: inset 0 0 0.2rem var(--border-paper); }
  .fixed-mark strong { border-bottom: 0.125rem solid currentColor; }
  .fixed-mark strong::before { content: "✓ "; }
  b { display: grid; place-content: center; font-family: var(--font-display); min-width: 1.75rem; height: 1.75rem; background: var(--surface-reference-card); color: var(--ink-primary); }
  .sampled { padding: 0; box-shadow: none; background: none; font-weight: 700; }
  .transfer .sampled { gap: var(--space-1); --sample-height: 2.625rem; --sample-width: 3rem; }
  .orbital { --sample-width: 8.25rem; }
  .sticker, .book { background: var(--signal-espionage-deep); color: var(--surface-sticker); }
  .plan { background: var(--surface-blueprint-deep); }
  strong, p { font-family: var(--font-typewriter); font-size: var(--font-size-label); }
  strong { text-align: right; color: var(--ink-stamp-allied); }
  p { font-weight: 700; }
  [data-finish] {
    justify-self: end;
    border: 0.16rem solid currentColor;
    color: var(--ink-stamp-soviet);
    font-weight: 700;
    padding: var(--space-1) var(--space-4);
    transform: rotate(-3deg);
    text-transform: uppercase;
  }
  button[aria-disabled="false"] { cursor: pointer; }
  [data-finish][aria-disabled="true"] { opacity: 0.6; }
  .concealed { visibility: hidden; }
  button:focus-visible { outline-color: var(--ink-paper); }
  .transfer { width: 100%; align-self: start; z-index: 1; }
  .transfer .record { padding: var(--space-3); gap: var(--space-2); }
  .transfer li { padding-block: var(--space-1); font-size: var(--font-size-label); }
  .transfer .parcel { padding: 0; box-shadow: none; background: transparent; }
  .transfer b { height: auto; padding: var(--space-1); }
  .transfer .batch { display: grid; justify-content: stretch; gap: var(--space-1); }
  .batch .parcel { display: grid; position: relative; width: 100%; gap: var(--space-1); }
  .batch .parcel::before { content: ""; grid-area: 1 / 1; width: 100%; aspect-ratio: 5.5; }
  .transfer li:not(.batch) strong { white-space: nowrap; border-bottom: 0.125rem solid transparent; }
  .transfer li:not(.batch) strong::before { content: "✓ "; visibility: hidden; }
  .transfer li.fixed-mark strong::before { visibility: visible; }
  .transfer li.fixed-mark strong { border-color: currentColor; }
  .batch b { background: transparent; color: var(--ink-paper); }
  .batch strong { grid-area: 1 / 1; text-align: center; }
  [data-copy] {
    position: absolute;
    left: calc(var(--offset) * 0.25rem);
    top: calc(var(--offset) * 0.2rem);
    width: calc(100% - 0.75rem);
    aspect-ratio: 6.6;
    transform-origin: top left;
    box-shadow: var(--shadow-slip);
    background: var(--ink-paper);
  }
  [data-copy] :global(img) { object-fit: fill; }
</style>
