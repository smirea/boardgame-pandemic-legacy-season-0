<script lang="ts">
  import { getContext, onMount } from "svelte";
  import { pack, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { BOX_METADATA, DESTINATIONS, type PackagePiece } from "./packageData.ts";
  import { contents, type Opening } from "./openings.ts";

  let { palette, view, item, source, history, done, inventory, onfinish }: {
    palette: Palette;
    view: PlayerView;
    item: Opening;
    source?: HTMLElement;
    history: boolean;
    done: boolean;
    inventory: boolean;
    onfinish?: () => void;
  } = $props();

  const pieces = $derived(contents(item));
  const campaign = $derived(view.campaign);
  const stage = new Stage();
  const motion = getContext<(() => number) | undefined>("package-motion");
  const landed = $derived(history || stage.poses[pieces.length - 1]?.progress === 1);
  let pressed = $state(false);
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
        if (history) return campaign.door19BonusPending ? "Held for the next budget" : "Budget credited";
        return view.game?.upkeep ? "For this budget" : "Hold for the next budget";
      case "24":
        if (history && campaign.door24CounterSurvPending) return `${campaign.door24CounterSurvPending} placements pending`;
        return;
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

  const needsPress = $derived(!history && !pressed && pieces.some(permanent));
  function file() {
    if (!landed || done || !onfinish) return;
    if (needsPress) pressed = true;
    else onfinish();
  }

  onMount(() => {
    if (history) return;
    if (!source) throw new Error("Opening has no physical source");
    const from = source.getBoundingClientRect();
    const rows = sheet.querySelectorAll<HTMLElement>(".parcel");
    const detach = attachStageRaf(stage);
    const speed = motion?.() ?? 1;
    stage.speed = speed || 1;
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
    stage.play({ name: "Unpack", steps: [{ together }] }, "passing");
    if (!speed) stage.tick(100_000);
    return detach;
  });

  function pose(i: number) {
    if (history) return "";
    const p = stage.poses[i];
    if (!p?.progress) return "visibility: hidden";
    return `transform: translate(${p.x}px, ${p.y}px) rotate(${(p.progress - 1) * 12}deg) scale(${0.36 + p.progress * 0.64})`;
  }
</script>

<div class="delivery" bind:this={sheet} {@attach feedback("PackageContents", () => ({ source: item.id }))}>
  <PaperSheet {palette} stock="security" elevated crease>
    <div class="record">
      <h3>{item.kind === "box" ? BOX_METADATA[item.id].title : item.id === "47" ? "Entrance" : history ? "Filed" : "From the dossier"}</h3>
      <ul>
        {#each pieces as piece, i (i)}
          <li class:fixed-mark={(pressed || history) && permanent(piece)}>
            <span class="parcel" class:illustrated={piece.art || piece.stickers} style={pose(i)}>
              {#if piece.art}
                <span class="photo" class:small={pieces.length > 1 && piece.kind !== "briefcase"}>
                  <ArchivePrint src={piece.art} label={piece.label} />
                </span>
              {:else if piece.stickers}
                <span class="stickers">
                  {#each piece.stickers as src, index (index)}
                    <span><ArchivePrint {src} label="" /></span>
                  {/each}
                </span>
              {/if}
              <span class="caption"><b class={piece.kind}>{piece.mark}</b>{piece.label}</span>
            </span>
            <strong>{destination(piece)}</strong>
          </li>
        {/each}
      </ul>
      {#if note}<p>{note}</p>{/if}
      {#if onfinish}
        <button type="button" data-finish aria-disabled={!landed || done} onclick={file}>
          {done ? "Filed" : inventory ? "Return to box" : needsPress ? "Press stickers into place" : "Put away"}
        </button>
      {/if}
    </div>
  </PaperSheet>
</div>

<style>
  .delivery { width: 48%; }
  .record { padding: var(--space-5); display: grid; gap: var(--space-3); }
  h3 { font-family: var(--font-display); font-size: var(--font-size-overlay-title); font-weight: 700; text-transform: uppercase; }
  .illustrated { flex-direction: column; align-items: start; }
  .photo { width: 15rem; height: 13rem; }
  .photo.small { width: 13rem; height: 6rem; }
  .stickers { display: grid; grid-template-columns: repeat(4, 2.75rem); gap: var(--space-2); padding: var(--space-2); }
  .stickers span { height: 2.75rem; }
  li, .parcel, .caption { display: flex; align-items: center; gap: var(--space-2); }
  li { justify-content: space-between; border-top: 1px solid var(--border-paper); padding: var(--space-1-5) 0; line-height: 1.15; }
  .parcel { background: var(--surface-sticker); box-shadow: var(--shadow-slip); padding: var(--space-1) var(--space-2); }
  .fixed-mark .parcel { box-shadow: inset 0 0 0.2rem var(--border-paper); }
  .fixed-mark strong { border-bottom: 0.125rem solid currentColor; }
  .fixed-mark strong::before { content: "✓ "; }
  b { display: grid; place-content: center; font-family: var(--font-display); min-width: 1.75rem; height: 1.75rem; background: var(--surface-reference-card); color: var(--ink-primary); }
  .chit, .satellite { border-radius: 50%; }
  .sticker, .book { background: var(--signal-espionage-deep); color: var(--surface-sticker); }
  .plan, .deck, .pass { background: var(--surface-blueprint-deep); }
  strong, p { font-family: var(--font-typewriter); font-size: var(--font-size-label); }
  strong { text-align: right; color: var(--ink-stamp-allied); }
  p { font-weight: 700; }
  button {
    justify-self: end;
    border: 0.16rem solid currentColor;
    color: var(--ink-stamp-soviet);
    font-weight: 700;
    padding: var(--space-1) var(--space-4);
    transform: rotate(-3deg);
    text-transform: uppercase;
  }
  button[aria-disabled="false"] { cursor: pointer; }
  button[aria-disabled="true"] { opacity: 0.6; }
  button:focus-visible { outline-color: var(--ink-paper); }
</style>
