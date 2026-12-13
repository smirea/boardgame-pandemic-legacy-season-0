<script lang="ts">
  import "@fontsource/eb-garamond/latin-600.css";
  import "@fontsource/eb-garamond/latin-600-italic.css";
  import {
    appearanceFor, fittedLook, fittingRefusal, isWearing, PASSPORT_COLORS, unseenGear,
    type Booklet, type Fitting, type FittingAccess, type PlayerView, type Wardrobe,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, type Snippet } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { actor, quietArrival } from "#lib/motion/layout.svelte.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import GearTag from "./GearTag.svelte";
  import { assignmentLabel, cabinet, cabinetChoices, type Choice } from "./cabinet.ts";
  import GearSwatch from "./GearSwatch.svelte";
  import { warmSwatch } from "./swatches.ts";

  let {
    palette, wardrobe, book, viewer, disabled = false, access = "play",
    onfit, onseen, header, onpassport, view, sampleWearer,
  }: {
    palette: Palette;
    wardrobe: Wardrobe;
    book: Booklet;
    viewer: string;
    disabled?: boolean;
    access?: FittingAccess;
    onfit: (f: Fitting) => void;
    onseen: (ids: string[]) => void;
    header: Snippet;
    onpassport: () => void;
    view?: PlayerView | null;
    sampleWearer?: (owner: Booklet) => string;
  } = $props();

  const hintId = $props.id();
  let pointed: HTMLButtonElement | undefined;
  let tile = $state<HTMLButtonElement>();
  let closeup = $state(false);
  const look = $derived(appearanceFor(wardrobe, book));
  const workbench = $derived(access === "preview");
  const restored = quietArrival();
  const visit = $derived(`${book.color}/${book.affiliation}/${look.baseId}`);
  const previous = { visit: "", tiles: new Set<string>() };
  const shelves = $derived(cabinet(wardrobe, book, access, visit === previous.visit ? previous.tiles : undefined));
  $effect(() => {
    if (view && view.game?.pendingTop?.t !== "create-aliases") return;
    for (const color of PASSPORT_COLORS) {
      if (color === book.color) continue;
      const choices = cabinetChoices(wardrobe, { color, affiliation: book.affiliation }, access);
      for (const items of choices.values()) {
        for (const item of items) warmSwatch(palette, item);
      }
    }
  });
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
  const fresh = $derived(workbench || view?.viewerSeat === null ? [] : unseenGear(wardrobe, viewer));
  const paper = $derived(stickerPaperTextureUrl(palette));
  const preview = $derived(hover && !disabled && (workbench || !hover.wearer) ? fittedLook(look, hover) : look);
  function endPreview() {
    tile = pointed = undefined;
  }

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
    const assigned = view.table.seats.find(s => s.seat === seat);
    if (assigned) return assigned.name;
    const reserve = PASSPORT_COLORS.filter(c => !seatForPassport(view, c));
    return `Reserve ${reserve.indexOf(color) + 1}`;
  }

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
  <figure data-motion={actor("mirror", book.color + "-" + book.affiliation)}>
    <button type="button" class="mirror" class:closeup aria-label="Close-up" aria-pressed={closeup} onclick={() => (closeup = !closeup)}>
      <AgentPortrait label={workbench ? undefined : wearerName(book)} {palette} seat={book.color} appearance={preview} poster fill />
      <span>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="7" /><path d="M15 15l6 6 M7 10h6" />
          {#if !closeup}<path d="M10 7v6" />{/if}
        </svg>
      </span>
    </button>
  </figure>
  <section class="case" class:dense aria-label="Shared wardrobe" {@attach feedback("SharedWardrobe")}>
    <header onfocusin={endPreview} onclickcapture={endPreview}>
      {@render header()}
      <button type="button" class="passport" data-motion={actor("slot", book.color + "-" + book.affiliation)} data-open-passport onclick={onpassport}>
        <svg aria-hidden="true" viewBox="0 0 22 24" width="21" height="23" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="2" y="1.5" width="17.5" height="21" rx="2" />
          <path d="M5 1.5v21M8.5 18h8M8 10.5h8.5" />
          <circle cx="12.25" cy="10.5" r="4.25" />
          <ellipse cx="12.25" cy="10.5" rx="1.65" ry="4.25" />
        </svg>
        Passport
        <span aria-hidden="true">→</span>
      </button>
    </header>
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
                {@const removable = !disabled && active && slot !== "baseId" && slot !== "hair" && value !== "none"}
                {@const inspecting = hover?.value === value}
                <button
                  type="button"
                  class="piece"
                  class:removable={removable && inspecting}
                  aria-disabled={taken || disabled ? true : undefined}
                  data-piece={value}
                  aria-pressed={active}
                  aria-label={(removable ? "Remove " : "") + choice.label + (isNew ? " · New" : "") + (taken ? " · " + assignmentLabel(choice) + " " + wearerName(taken) : "")}
                  aria-describedby={inspecting ? hintId : undefined}
                  tabindex={choice === anchor ? 0 : -1}
                  onpointermove={(e) => {
                    if (e.currentTarget !== pointed && !e.buttons) tile = pointed = e.currentTarget;
                  }}
                  onpointerleave={(e) => {
                    if (pointed === e.currentTarget) pointed = undefined;
                    if (tile === e.currentTarget) tile = undefined;
                  }}
                  onfocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible")) {
                      pointed = undefined;
                      tile = e.currentTarget;
                    }
                  }}
                  onblur={() => { if (inspecting) tile = undefined; }}
                  onkeydown={(e) => navigate(e, cols)}
                  onclick={() => fit(choice)}
                >
                  <span class="print"><GearSwatch {palette} face={choice.face} {slot} {value} /></span>
                  {#if taken}
                    <span class="taken" data-ink aria-hidden="true">Taken</span>
                  {/if}
                  {#if active}
                    <b class="check" data-response={restored && !previous.visit ? undefined : ""} aria-hidden="true"><span>✓</span></b>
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
  {#if hover && tile}
    {#key tile}
      <GearTag id={hintId} anchor={tile} item={hover} {wardrobe} {workbench} {wearerName}
        fresh={fresh.includes(hover.value)} ondismiss={() => tile = undefined} />
    {/key}
  {/if}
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
  @property --mirror-zoom {
    syntax: "<number>";
    inherits: false;
    initial-value: 0;
  }
  .mirror :global(.agent-portrait) {
    --full-height: min(100%, 36cqw * var(--poster-ratio));
    --close-height: min(98cqw, 183cqh);
    position: absolute;
    left: 50%;
    top: calc((100% - var(--full-height)) * (1 - var(--mirror-zoom)) + 1.8% * var(--mirror-zoom));
    width: auto !important;
    height: calc(var(--full-height) * (1 - var(--mirror-zoom)) + var(--close-height) * var(--mirror-zoom)) !important;
    aspect-ratio: auto !important;
    translate: calc(-50% + (49% - var(--poster-center)) * var(--mirror-zoom));
    filter: drop-shadow(-0.45rem 0.55rem 0.55rem var(--border-paper));
  }
  @media (prefers-reduced-motion: no-preference) {
    .mirror :global(.agent-portrait) { transition: --mirror-zoom 180ms ease-out; }
    .print { transition: opacity var(--duration-fast), filter var(--duration-fast); }
    .piece { transition: transform 100ms ease-out, background-color 100ms; }
  }
  .mirror.closeup { cursor: zoom-out; }
  .mirror.closeup :global(.agent-portrait) { --mirror-zoom: 1; }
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
  .passport {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    margin-left: auto;
    padding: var(--space-2) var(--space-4);
    box-shadow: var(--shadow-document);
    background: var(--surface-saffron) var(--paper);
    background-blend-mode: multiply;
    color: var(--surface-coffee);
    font-size: var(--font-size-sheet-title);
    border-radius: 0.2rem;
    line-height: 1.1;
    cursor: pointer;
    flex: none;
  }
  .passport:is(:hover, :focus-visible) { background-color: var(--surface-sticker); }
  .passport span { font-family: var(--font-ui); }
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
  .piece[aria-pressed="true"] {
    background-color: var(--surface-saffron);
    outline: 2px solid var(--surface-saffron);
    outline-offset: 1px;
  }
  .piece:enabled { cursor: pointer; }
  .piece[aria-disabled="true"] { cursor: not-allowed; }
  .piece:has(.taken) .print { opacity: 0.65; filter: grayscale(1); }
  .taken {
    position: absolute;
    inset: auto 0 0;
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
    h3 { font-size: var(--font-size-card-title); }
  }
</style>
