<script lang="ts">
  import {
    appearanceFor,
    fittingRefusal,
    gearSlots,
    people,
    peopleIds,
    unlockedGear,
    unseenGear,
    wornBy,
    sameBook,
    type AgentAppearance,
    type Booklet,
    type Fitting,
    type Wardrobe,
    type Gear,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, type Snippet } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { resolveAppearanceLayers } from "#lib/agents/builderCatalog.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import { fitLine, papers } from "./prints.ts";

  type Slot = Fitting["slot"];
  type Choice = { value: string; label: string; gear?: Gear };
  let {
    palette,
    wardrobe,
    book,
    viewer,
    forging = false,
    disabled = false,
    onfit,
    onseen,
    header,
    content,
    caption,
  }: {
    palette: Palette;
    wardrobe: Wardrobe;
    book: Booklet;
    viewer: string;
    forging?: boolean;
    disabled?: boolean;
    onfit: (f: Fitting) => void;
    onseen: (ids: string[]) => void;
    header: Snippet;
    content: Snippet<[AgentAppearance]>;
    caption: Snippet;
  } = $props();
  const labels: Record<Slot, string> = {
    baseId: "Operative",
    hair: "Hair",
    wardrobe: "Outfit",
    hat: "Hats",
    eyewear: "Eyewear",
    accessory: "Pins",
    facialHair: "Facial hair",
  };
  const look = $derived(appearanceFor(wardrobe, book));
  const canChoose = $derived(!wardrobe.operatives[book.color].fixed);
  const slots = $derived(
    (["baseId", "hair", ...gearSlots] as Slot[]).filter(
      (s) => (s !== "baseId" || canChoose) && (s !== "facialHair" || people[look.baseId].frame === "male"),
    ),
  );
  const catalog = $derived(
    unlockedGear(wardrobe).filter((g) => !g.frame || g.frame === people[look.baseId].frame),
  );
  const fresh = $derived(unseenGear(wardrobe, viewer));
  let selected = $state<Slot>("baseId");
  const slot = $derived(slots.includes(selected) ? selected : "wardrobe");
  let page = $state(0);
  let hover = $state<string | null>(null);
  const stock = $derived(stickerPaperTextureUrl(palette));
  const choices = $derived.by((): Choice[] => {
    if (slot === "baseId") return peopleIds.map((id) => ({ value: id, label: id }));
    if (slot === "hair") return people[look.baseId].cuts.map((label, i) => ({ label, value: String(i) }));
    return [
      { value: "none", label: slot === "wardrobe" ? "Day suit" : "Remove" },
      ...catalog.filter((g) => g.slot === slot).map((gear) => ({ value: gear.id, label: gear.label, gear })),
    ];
  });
  const pageSize = 8;
  const last = $derived(Math.ceil(choices.length / pageSize) - 1);
  const shown = $derived(choices.slice(page * pageSize, (page + 1) * pageSize));
  const current = $derived(String(look[slot]));
  function fitting(value: string): Fitting {
    return { ...book, slot, value };
  }
  function tryOn(value: string): AgentAppearance {
    if (slot === "baseId")
      return value === look.baseId ? look : { ...look, baseId: value as AgentAppearance["baseId"], hair: 0 };
    if (slot === "hair") return { ...look, hair: Number(value) };
    return { ...look, [slot]: value };
  }
  const display = $derived(
    hover && shown.some((c) => c.value === hover) && !fittingRefusal(wardrobe, fitting(hover))
      ? tryOn(hover)
      : look,
  );
  function browse(next: Slot, index = 0) {
    hover = null;
    selected = next;
    page = index;
  }
  $effect(() => {
    if (page > last) browse(slot, last);
  });

  let rack = $state<HTMLElement>();
  let focused = $state(false);
  onMount(() => {
    const update = () => {
      focused = document.visibilityState === "visible" && document.hasFocus();
    };
    update();
    window.addEventListener("focus", update);
    window.addEventListener("blur", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("focus", update);
      window.removeEventListener("blur", update);
      document.removeEventListener("visibilitychange", update);
    };
  });
  const receipts = $derived(
    shown
      .filter((c) => fresh.includes(c.value))
      .map((c) => c.value)
      .join(","),
  );
  $effect(() => {
    const element = rack;
    const pending = receipts;
    if (!element || disabled || !focused || !pending) return;
    const timer = setTimeout(() => {
      const visible = pending.split(",").filter((id) => {
        const tile = element.querySelector<HTMLElement>(`[data-piece="${id}"]`);
        if (!tile || !tile.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
        const r = tile.getBoundingClientRect();
        return (
          r.top >= 0 &&
          r.bottom <= innerHeight &&
          tile.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        );
      });
      if (visible.length) onseen(visible);
    }, 1800);
    return () => clearTimeout(timer);
  });
</script>

<section
  class="fitting"
  style:--paper={`url("${stock}")`}
  {@attach feedback("FittingRoom", () => ({ ...book, slot, page }))}
>
  <figure>
    <div class="scene" style:background-image={`url("${papers[book.affiliation].scene}")`}>
      <AgentPortrait {palette} seat={book.color} appearance={display} poster fill />
    </div>
    <figcaption>{@render caption()}</figcaption>
  </figure>
  <header>{@render header()}</header>
  <div class="content">{@render content(display)}</div>
  <section class="case" aria-label="Shared wardrobe" {@attach feedback("SharedWardrobe")}>
    <nav aria-label="Fitting">
      {#each slots as s (s)}
        <button type="button" aria-pressed={slot === s} onclick={() => browse(s)}>
          {labels[s]}
          {#if catalog.some((g) => g.slot === s && fresh.includes(g.id))}<b>New</b>{/if}
        </button>
      {/each}
      {#if slot === "baseId" && !forging}
        <strong>Choose once for all aliases</strong>
      {/if}
      {#if last}
        <button type="button" aria-label="Previous pieces" disabled={!page} onclick={() => browse(slot, page - 1)}>
          ‹
        </button>
        <span>{page + 1} / {last + 1}</span>
        <button
          type="button"
          aria-label="Next pieces"
          disabled={page === last}
          onclick={() => browse(slot, page + 1)}
        >
          ›
        </button>
      {/if}
    </nav>
    <div class="rack" bind:this={rack}>
      {#each shown as choice (slot + choice.value)}
        {@const { label, value, gear } = choice}
        {@const held = gear && wornBy(wardrobe, gear)}
        {@const unavailable = fittingRefusal(wardrobe, fitting(value))}
        {@const preview =
          slot === "baseId" ? { ...tryOn(value), hat: "none", facialHair: "none", eyewear: "none" } : tryOn(value)}
        <button
          type="button"
          class="sample"
          data-piece={value}
          aria-pressed={current === value}
          aria-label={`${labels[slot]} · ${label}${unavailable ? " · " + unavailable : ""}`}
          disabled={disabled || !!unavailable}
          onmouseenter={() => {
            if (!unavailable && !disabled) hover = value;
          }}
          onmouseleave={() => (hover = null)}
          onfocus={() => {
            if (!unavailable) hover = value;
          }}
          onblur={() => (hover = null)}
          onclick={() => {
            hover = null;
            if (fresh.includes(value)) onseen([value]);
            onfit(fitting(value));
          }}
        >
          <div class="swatch" class:coat={slot === "wardrobe" || slot === "accessory"}>
            {#if slot === "accessory" && gear}
              <img
                alt=""
                class="pin"
                class:rio={gear.finish === 1}
                class:kyoto={gear.finish === 2}
                src={resolveAppearanceLayers(preview).brooch!.src}
              />
            {:else}
              <AgentPortrait {palette} seat={book.color} appearance={preview} fill transparent />
            {/if}
          </div>
          <span>{label}</span>
          {#if fresh.includes(value)}<b>New</b>{/if}
          {#if held && !sameBook(held, book)}<small>
              <span {@attach fitLine}>
                {agentRoster[held.color].aliases[held.affiliation].surname} · {held.affiliation}
              </span>
            </small>{:else if unavailable}<small>{unavailable}</small>{/if}
        </button>
      {/each}
    </div>
  </section>
</section>

<style>
  .fitting {
    height: 100%;
    width: 100%;
    display: grid;
    grid-template-columns: 32% minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) 26%;
    gap: var(--space-3) var(--space-5);
    padding: var(--space-4) var(--space-5);
    color: var(--ink-paper);
    font-family: var(--font-print);
    font-weight: 600;
    background: url("./art/desk.webp") center/cover;
    box-shadow: var(--shadow-lifted);
  }
  figure,
  nav button,
  .sample {
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    box-shadow: var(--shadow-document);
  }
  figure {
    min-width: 0;
    min-height: 0;
    grid-row: 1/-1;
    padding: var(--space-2-5);
    padding-bottom: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    rotate: -1.25deg;
  }
  .scene {
    position: relative;
    overflow: hidden;
    background-size: 100% 100%;
  }
  figcaption,
  header,
  nav {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  figcaption {
    min-height: 3.2rem;
  }
  header {
    min-width: 0;
  }
  .content {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 0;
  }
  .case {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-2);
    min-height: 0;
  }
  button:enabled {
    cursor: pointer;
  }
  nav {
    justify-content: flex-start;
    font-size: var(--font-size-button);
    color: var(--surface-sticker);
  }
  nav button {
    position: relative;
    padding: var(--space-1) var(--space-3);
    border-radius: 0.2rem;
    color: var(--ink-paper);
    white-space: nowrap;
    line-height: 1.35;
  }
  nav button[aria-pressed="true"],
  nav button:enabled:hover {
    background: var(--surface-passport-allied);
    color: var(--surface-sticker);
  }
  .rack {
    display: flex;
    align-items: stretch;
    gap: var(--space-2);
  }
  .sample {
    min-width: 0;
    position: relative;
    flex: 1;
    max-width: 18%;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: var(--space-1);
    padding: var(--space-1);
    line-height: 1.02;
    transition: transform var(--duration-fast) var(--ease-mechanical);
    font-size: var(--font-size-label);
    text-transform: capitalize;
  }
  .sample:nth-child(odd) {
    rotate: -1.25deg;
  }
  .sample[aria-pressed="true"] {
    outline: 0.17rem solid var(--ink-passport-foil);
    outline-offset: 0.1rem;
  }
  .sample:hover:enabled {
    transform: translateY(-4%);
  }
  .swatch {
    position: relative;
    overflow: hidden;
    min-height: 0;
    background: var(--surface-manila-deep);
  }
  .swatch :global(canvas) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    transform: scale(1.4);
    transform-origin: 50% 5%;
  }
  .pin {
    position: absolute;
    inset: 10%;
    width: 80%;
    height: 80%;
    object-fit: contain;
  }
  .rio {
    filter: hue-rotate(305deg) saturate(1.25);
  }
  .kyoto {
    filter: hue-rotate(165deg);
  }
  .coat :global(canvas) {
    transform: scale(1.1);
    transform-origin: center bottom;
  }
  b,
  small {
    position: absolute;
    background: var(--ink-stamp-soviet);
    color: var(--surface-sticker);
    font-size: var(--font-size-label);
    padding: 0 var(--space-1);
    line-height: 1.1;
    top: -0.6rem;
    right: -0.25rem;
    rotate: 5deg;
  }
  small span {
    display: block;
    width: max-content;
    white-space: nowrap;
  }
  small {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    top: 30%;
    left: 0;
    right: 0;
    rotate: -6deg;
  }
  button:disabled .swatch {
    filter: grayscale(0.95);
    opacity: 0.58;
  }
  nav button:disabled {
    opacity: 0.6;
  }
</style>
