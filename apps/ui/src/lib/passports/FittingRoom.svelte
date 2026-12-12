<script lang="ts">
  import "@fontsource/eb-garamond/latin-600.css";
  import "@fontsource/eb-garamond/latin-600-italic.css";
  import {
    appearanceFor, awardById, fittedLook, fittingRefusal, isWearing, pack, people,
    unlockedBy, unseenGear,
    type Booklet, type Fitting, type Person, type PlayerView, type Wardrobe,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, type Snippet } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { claimActiveSlip, releaseActiveSlip } from "#lib/surfaces/portal.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { cabinet, type Choice } from "./cabinet.ts";
  import { fitLine } from "./prints.ts";
  import GearSwatch from "./GearSwatch.svelte";

  let {
    palette, wardrobe, book, viewer, disabled = false, workbench = false,
    onfit, onseen, header, identity, view, sampleWearer,
  }: {
    palette: Palette;
    wardrobe: Wardrobe;
    book: Booklet;
    viewer: string;
    disabled?: boolean;
    workbench?: boolean;
    onfit: (f: Fitting) => void;
    onseen: (ids: string[]) => void;
    header: Snippet;
    identity: Snippet;
    view?: PlayerView | null;
    sampleWearer?: (owner: Booklet) => string;
  } = $props();

  let tile = $state<HTMLButtonElement>();
  let closeup = $state(false);
  const look = $derived(appearanceFor(wardrobe, book));
  const access = $derived(workbench ? "preview" : "play");
  const visit = $derived(`${book.color}/${book.affiliation}/${look.baseId}`);
  const previous = { visit: "", tiles: new Set<string>() };
  const shelves = $derived(cabinet(wardrobe, book, workbench, visit === previous.visit ? previous.tiles : undefined));
  // Keep a claim from moving another tile under the pointer. Only remember the
  // last display, so switching face or booklet starts with an available collection.
  $effect(() => {
    if (workbench) return;
    previous.visit = visit;
    previous.tiles.clear();
    for (const { sections } of shelves) {
      for (const { items } of sections) {
        for (const { value } of items) previous.tiles.add(value);
      }
    }
  });
  const hover = $derived.by(() => {
    if (!tile) return;
    for (const shelf of shelves) {
      for (const section of shelf.sections) {
        const choice = section.items.find((item) => item.value === tile?.dataset.piece);
        if (choice) return choice;
      }
    }
  });
  const dense = $derived(shelves.reduce((sum, row) => sum + row.lines, 0) > 6);
  const fresh = $derived(workbench ? [] : unseenGear(wardrobe, viewer));
  const paper = $derived(stickerPaperTextureUrl(palette));
  const preview = $derived(hover && !disabled && (workbench || !hover.wearer) ? fittedLook(look, hover) : look);
  const award = $derived(hover && awardById.get(hover.value));
  const source = $derived(award && unlockedBy(wardrobe, award));

  function selected(choice: Choice) {
    return choice.gear ? isWearing(look, choice.gear) : look[choice.slot] === choice.value;
  }

  function wearerName(owner: Booklet) {
    if (!view) {
      if (!sampleWearer) throw new Error("Missing fitting room roster");
      return sampleWearer(owner);
    }
    const { color, affiliation } = owner;
    const page = view.campaign.passports[color].aliases[affiliation];
    if (page.created) return page.name;
    const decision = view.game?.pendingTop;
    if (decision?.t === "create-aliases" && decision.affiliation === affiliation && decision.signed?.[color]) {
      return decision.signed[color].name;
    }
    const seat = seatForPassport(view, color);
    return view.table.seats.find((s) => s.seat === seat)?.name ?? people[wardrobe.operatives[color].person].name;
  }

  $effect(() => {
    if (!hover || disabled) return;
    const dismiss = () => { tile = undefined; };
    claimActiveSlip(dismiss);
    return () => releaseActiveSlip(dismiss);
  });

  function fit(choice: Choice) {
    if (disabled) return;
    const { slot, value } = choice;
    const change: Fitting = { ...book, slot, value };
    if (selected(choice)) {
      if (slot === "hair" || slot === "baseId" || value === "none") return;
      if (slot === "accessory") change.remove = true;
      else change.value = "none";
    }
    if (fittingRefusal(wardrobe, change, access)) return;
    if (fresh.includes(value)) onseen([value]);
    tile = undefined;
    onfit(change);
  }

  function navigate(e: KeyboardEvent & { currentTarget: HTMLButtonElement }, cols: number) {
    const button = e.currentTarget;
    const buttons = button.parentElement!.querySelectorAll("button");
    const i = Array.from(buttons).indexOf(e.currentTarget);
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const down = e.key === "ArrowDown";
      const next = buttons[i + (down ? cols : -cols)];
      if (next) return next.focus();
      const shelf = button.closest(".shelf")!;
      const neighbor = down ? shelf.nextElementSibling : shelf.previousElementSibling;
      const choices = neighbor?.querySelectorAll<HTMLButtonElement>(".piece:enabled");
      if (!choices?.length) return;
      const center = (tile: HTMLElement) => tile.offsetLeft + tile.offsetWidth / 2;
      const x = center(button);
      const distance = (tile: HTMLElement) => Math.abs(center(tile) - x);
      Array.from(choices).reduce((a, b) => distance(a) <= distance(b) ? a : b).focus();
      return;
    }
    const keys: Record<string, number> = {
      ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1,
    };
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    buttons[(keys[e.key]! + buttons.length) % buttons.length]!.focus();
  }
  let focused = $state(false);
  onMount(() => {
    const update = () => { focused = document.visibilityState === "visible" && document.hasFocus(); };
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

  $effect(() => {
    const button = tile;
    const id = hover?.value;
    if (workbench || !focused || !button || !id || !fresh.includes(id) || disabled) return;
    const timer = setTimeout(() => {
      if (!button.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      const r = button.getBoundingClientRect();
      if (button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) onseen([id]);
    }, 750);
    return () => clearTimeout(timer);
  });
</script>

<section
  class="fitting"
  style:--paper={`url("${paper}")`}
  {@attach feedback("FittingRoom", () => ({ ...book, slot: hover?.slot, workbench }))}
>
  <figure>
    <button type="button" class="mirror" class:closeup aria-label="Close-up" aria-pressed={closeup} onclick={() => (closeup = !closeup)}>
      <AgentPortrait {palette} seat={book.color} appearance={preview} poster fill />
      <span>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="7" /><path d="M15 15l6 6 M7 10h6" />
          {#if !closeup}<path d="M10 7v6" />{/if}
        </svg>
      </span>
    </button>
    <figcaption class="papers">
      {#if hover}
        <aside id="provenance" class="tag">
          <div class="sample">
            <GearSwatch {palette} face={preview.baseId} slot={hover.slot} value={hover.value} />
          </div>
          <div>
            <strong>{hover.label}</strong>
            {#if fresh.includes(hover.value)}<b class="new">New</b>{/if}
            {#if award}
              <p>
                {#if source}
                  {source.books.map(wearerName).join(" & ")} · <span class="date">{pack.monthNames[source.date.month]} 1962{source.date.attempt === 2 ? " (retry)" : ""}</span>
                {:else}
                  <span class="book">Locked · <InlineSymbol id={award.affiliation} /> {award.color} {award.affiliation}</span>
                {/if}
              </p>
              <p>{award.region === "world" ? "Full passport" : `All ${award.cities.length} ${pack.regionNames[award.region]} stamps`}</p>
            {:else if hover.gear || hover.slot === "wardrobe"}
              <p>Starting collection</p>
            {/if}
            {#if hover.wearer}<p>Worn by {wearerName(hover.wearer)}</p>{/if}
          </div>
        </aside>
      {/if}
      <div class="issued">{@render identity()}</div>
    </figcaption>
  </figure>
  <section class="case" class:dense aria-label="Shared wardrobe" {@attach feedback("SharedWardrobe")}>
    <header>{@render header()}</header>
    {#each shelves as shelf (shelf.sections[0]!.label)}
      <div class="shelf" style:flex-grow={shelf.lines}>
        {#each shelf.sections as { slot, items, cols, lines, label } (label)}
          {@const anchor = items.find(selected) ?? items[0]}
          <section class="tray" aria-label={label} style:flex-grow={slot === "mouth" ? cols : Math.max(1.5, cols)}>
            <h3>{label}</h3>
            <div class="rail" style:--cols={cols} style:--lines={lines}>
              {#each items as choice (choice.value)}
                {@const value = choice.value}
                {@const active = selected(choice)}
                {@const isNew = fresh.includes(value)}
                {@const taken = !workbench && choice.wearer}
                {@const removable = active && slot !== "baseId" && slot !== "hair" && value !== "none"}
                {@const inspecting = hover?.value === value}
                <button
                  type="button"
                  class="piece"
                  class:removable={removable && inspecting}
                  class:labeled={shelf.labeled}
                  {disabled}
                  aria-disabled={taken ? true : undefined}
                  data-piece={value}
                  aria-pressed={active}
                  aria-label={(removable ? "Remove " : "") + choice.label + (isNew ? " · New" : "") + (taken ? " · Worn by " + wearerName(taken) : "")}
                  aria-describedby={inspecting ? "provenance" : undefined}
                  tabindex={choice === anchor ? 0 : -1}
                  onpointerenter={(e) => tile = e.currentTarget}
                  onpointerleave={() => tile = undefined}
                  onfocus={(e) => { if (e.currentTarget.matches(":focus-visible")) tile = e.currentTarget; }}
                  onblur={() => { if (inspecting) tile = undefined; }}
                  onkeydown={(e) => navigate(e, cols)}
                  onclick={() => fit(choice)}
                >
                  <span class="print"><GearSwatch {palette} face={slot === "baseId" ? value as Person : look.baseId} {slot} {value} /></span>
                  {#if taken}
                    <span class="label taken" aria-hidden="true"><span {@attach fitLine}>Taken</span></span>
                  {/if}
                  {#if shelf.labeled}<span class="label"><span {@attach fitLine}>{choice.label}</span></span>{/if}
                  {#if active}
                    <b class="check" aria-hidden="true"><span>✓</span></b>
                  {:else if isNew}
                    <span class="corner" aria-hidden="true"></span>
                  {/if}
                </button>
              {/each}
            </div>
          </section>
        {/each}
      </div>
    {/each}
  </section>
</section>

<style>
  .fitting {
    position: relative;
    container: room / size;
    height: 100%;
    width: 100%;
    display: grid;
    grid-template-columns: 36% minmax(0, 1fr);
    color: var(--ink-paper);
    font-family: var(--font-print);
    font-weight: 600;
    background: url("./art/dressing-room.webp") center / 100% 100%;
  }
  figure { position: relative; min-width: 0; overflow: hidden; }
  .mirror {
    position: absolute;
    inset: 0;
    overflow: hidden;
    cursor: zoom-in;
  }
  .mirror :global(.agent-portrait) {
    position: absolute;
    inset: 0;
    height: 107% !important;
    object-position: center top;
    filter: drop-shadow(-0.45rem 0.55rem 0.55rem var(--border-paper));
  }
  @media (prefers-reduced-motion: no-preference) {
    .mirror :global(.agent-portrait) { transition: height 180ms ease-out, top 180ms ease-out, object-position 180ms ease-out; }
    .piece { transition: transform 100ms ease-out, background-color 100ms; }
  }
  .mirror.closeup { cursor: zoom-out; }
  .mirror.closeup :global(.agent-portrait) { height: min(98cqw, 183cqh) !important; top: 1.8%; object-position: 53% top; }
  .mirror span {
    position: absolute;
    top: 4.5%;
    right: 6%;
    display: grid;
    place-items: center;
    border-radius: 50%;
    width: var(--token-size-lg);
    aspect-ratio: 1;
    background: var(--surface-panel);
    color: var(--surface-manila);
    box-shadow: var(--shadow-document);
    border: 1px solid var(--border-strong);
  }
  .mirror:is(:hover, :focus-visible) span {
    background: var(--surface-manila);
    color: var(--surface-coffee);
  }
  .papers {
    position: absolute;
    bottom: 4.5%;
    width: 90%;
    left: 5%;
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    pointer-events: none;
  }
  .issued, .tag {
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    box-shadow: var(--shadow-lifted);
  }
  .issued {
    width: 100%;
    display: grid;
    gap: var(--space-2);
    padding: var(--space-5) var(--space-6);
    outline: 0.19rem double var(--surface-ashtray);
    outline-offset: -0.45rem;
    rotate: -1deg;
    line-height: 1.1;
    pointer-events: auto;
  }
  .tag {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-4);
    max-width: 96%;
    rotate: 1.5deg;
    background-color: var(--surface-sticker);
    line-height: 1.16;
    overflow-wrap: anywhere;
  }
  .sample { width: 4rem; height: 3.25rem; flex-shrink: 0; }
  .tag strong { font-size: var(--font-size-overlay-title); color: var(--surface-passport-allied); font-style: italic; }
  .tag p { font-family: var(--font-ui); font-weight: 500; font-size: var(--font-size-body); text-wrap: balance; }
  .book { text-transform: capitalize; }
  .date { white-space: nowrap; }
  .case {
    position: absolute;
    inset: 4.6% 2.85% 4.6% 39.1%;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    color: var(--ink-primary);
  }
  header, .shelf {
    display: flex;
    gap: var(--space-4);
    min-width: 0;
  }
  header { align-items: center; justify-content: center; gap: var(--space-2); }
  .shelf, .tray { flex-basis: 0; min-height: 0; }
  .tray { display: grid; grid-template-rows: auto minmax(0, 1fr); min-width: 0; gap: var(--space-1); }
  h3 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--font-size-sheet-title);
    font-style: italic;
    line-height: 1;
  }
  h3::after {
    content: "";
    height: 0.17rem;
    border-block: 1px solid var(--ink-passport-foil);
    opacity: 0.5;
    flex: 1;
  }
  .rail {
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    grid-template-rows: repeat(var(--lines), minmax(0, 1fr));
    gap: var(--space-1-5);
  }
  .piece {
    position: relative;
    min-width: 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    background: var(--surface-manila-deep) var(--paper);
    background-blend-mode: multiply;
    border-radius: 0.18rem;
    padding: var(--space-1-5);
    border: 1px solid var(--border-paper);
    box-shadow: inset 0 1px var(--border-blueprint), 0 2px var(--surface-ashtray), 0 3px 4px var(--surface-desk);
    color: var(--surface-coffee);
  }
  .print { display: block; min-height: 0; min-width: 0; filter: drop-shadow(0.08rem 0.1rem 0.08rem var(--border-paper)); }
  .piece.labeled { grid-template-rows: minmax(0, 1fr) auto; gap: var(--space-1); }
  .label { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; font-size: var(--font-size-body); line-height: 1; }
  .label span { white-space: nowrap; width: max-content; }
  .piece[aria-pressed="true"] {
    background-color: var(--surface-saffron);
    outline: 2px solid var(--surface-saffron);
    outline-offset: 1px;
  }
  .piece:enabled { cursor: pointer; }
  .piece[aria-disabled="true"] { cursor: not-allowed; }
  .piece[aria-disabled="true"] .print { opacity: 0.65; filter: grayscale(1); }
  .taken {
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-weight: 600;
    line-height: 1.3;
    background: var(--surface-coffee);
    color: var(--surface-sticker);
  }
  .piece:is(:hover, :focus-visible):enabled {
    background-color: var(--surface-sticker);
    outline: 2px solid var(--signal-attention);
    outline-offset: 1px;
    transform: translateY(-2px);
  }
  .new {
    margin-left: var(--space-1);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    color: var(--ink-stamp-soviet);
  }
  .corner {
    position: absolute;
    top: -0.0625rem;
    right: -0.0625rem;
    width: 0.875rem;
    aspect-ratio: 1;
    border-top-right-radius: 0.18rem;
    background-color: var(--ink-stamp-soviet);
    clip-path: polygon(0 0, 100% 0, 100% 100%);
  }
  .check {
    display: grid;
    place-items: center;
    position: absolute;
    top: -0.1rem;
    right: -0.1rem;
    min-width: 1.18rem;
    height: 1.18rem;
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    line-height: 1;
    background: var(--ink-stamp-soviet);
    color: var(--surface-sticker);
    border-radius: 0 0.18rem 0 0.28rem;
  }
  .removable:enabled:is(:hover, :focus-visible) .check span { display: none; }
  .removable:enabled:is(:hover, :focus-visible) .check::before { content: "×"; font-size: var(--font-size-card-title); }
  .dense .piece { padding: var(--space-0-5); }
  .dense .rail { gap: var(--space-1); }
  .dense h3 { font-size: var(--font-size-card-title); }
  @container room (height < 47rem) {
    .case { gap: var(--space-1-5); }
    .case.dense { gap: var(--space-1); }
    .piece { padding: var(--space-1); }
    .label { font-size: var(--font-size-label); }
    h3 { font-size: var(--font-size-card-title); }
    .issued { padding: var(--space-4) var(--space-5); }
    .sample { height: 2.5rem; width: 3.25rem; }
  }
</style>
