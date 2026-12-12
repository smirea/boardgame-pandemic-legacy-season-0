<script lang="ts">
  import {
    AFFILIATIONS,
    PASSPORT_COLORS,
    appearanceFor,
    awardUnlocked,
    booklet,
    earned,
    fittingRefusal,
    gearById,
    gearSlots,
    pack,
    people,
    peopleIds,
    sameBook,
    starterGear,
    travelAwards,
    unlockedGear,
    unseenGear,
    wardrobeCatalog,
    wornBy,
    type Booklet,
    type Fitting,
    type Wardrobe,
    type Gear,
    type GearSlot,
    type Person,
    type PlayerView,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, type Snippet } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { fitLine } from "./prints.ts";
  import { swatch } from "./swatches.ts";

  type Slot = Fitting["slot"];
  type Choice = { slot: Slot; value: string; label: string; gear?: Gear };
  let {
    palette, wardrobe, book, viewer, forging = false, disabled = false, workbench = false,
    onfit, onseen, header, caption, identity, view, sampleWearer,
  }: {
    palette: Palette;
    wardrobe: Wardrobe;
    book: Booklet;
    viewer: string;
    forging?: boolean;
    disabled?: boolean;
    workbench?: boolean;
    onfit: (f: Fitting) => void;
    onseen: (ids: string[]) => void;
    header: Snippet;
    caption: Snippet;
    identity?: Snippet;
    view?: PlayerView | null;
    sampleWearer?: (owner: Booklet) => string;
  } = $props();

  const labels: Record<Slot, string> = {
    baseId: "Operative", hair: "Hair", wardrobe: "Outfits", hat: "Hats",
    eyewear: "Eyewear", accessory: "Pins", facialHair: "Facial hair",
  };
  const awards = new Map(travelAwards.map((a) => [a.item.id, a]));
  const starters = new Set(starterGear.map((g) => g.id));
  const look = $derived(appearanceFor(wardrobe, book));
  const frame = $derived(people[look.baseId].frame);
  const canChoose = $derived(!wardrobe.operatives[book.color].fixed || workbench);
  const catalog = $derived(workbench ? wardrobeCatalog : unlockedGear(wardrobe).filter((g) => !g.frame || g.frame === frame));
  const fresh = $derived(unseenGear(wardrobe, viewer));
  const paper = $derived(stickerPaperTextureUrl(palette));
  const faces = peopleIds.map((id): Choice => ({ value: id, label: id, slot: "baseId" }));
  const cuts = $derived(people[look.baseId].cuts.map((label, i): Choice => ({ label, value: String(i), slot: "hair" })));
  const rows = $derived(gearSlots.map((slot) => ({
    slot,
    items: catalog.filter((g) => g.slot === slot).map((gear): Choice => ({ value: gear.id, label: gear.label, slot, gear })),
  })));
  const grooming = $derived(rows.find(({ slot }) => slot === "facialHair")!);
  const shelves = $derived(rows.filter(({ slot, items }) => slot !== "facialHair" && items.length));
  let hover = $state.raw<Choice>();
  let tile = $state<HTMLButtonElement>();
  const award = $derived(hover && awards.get(hover.value));
  const refusal = $derived(hover && fittingRefusal(wardrobe, { ...book, slot: hover.slot, value: hover.value }));
  const holder = $derived(hover && claimed(hover));
  const preview = $derived(hover && !disabled && (!refusal || workbench) ? tryOn(hover) : look);
  const isSelected = (choice: Choice) => String(look[choice.slot]) === choice.value;

  function wearerName(owner: Booklet) {
    if (!view) return sampleWearer?.(owner);
    const { color, affiliation } = owner;
    const page = view.campaign.passports[color].aliases[affiliation];
    if (page.created) return page.name;
    const decision = view.game?.pendingTop;
    if (decision?.t === "create-aliases" && decision.affiliation === affiliation && decision.signed?.[color]) {
      return decision.signed[color].name;
    }
    const seat = seatForPassport(view, color);
    return view.table.seats.find((s) => s.seat === seat)?.name;
  }

  function claimed(choice: Choice) {
    if (choice.gear) {
      const holder = wornBy(wardrobe, choice.gear);
      if (holder && !sameBook(holder, book)) return holder;
    }
    if (choice.slot === "baseId") {
      const color = PASSPORT_COLORS.find((c) => c !== book.color && wardrobe.operatives[c].person === choice.value);
      if (color) return { color, affiliation: book.affiliation };
    }
  }

  function model(choice: Choice) {
    if (choice.slot === "baseId") return choice.value as Person;
    if (choice.gear?.frame && choice.gear.frame !== frame) {
      return peopleIds.find((id) => people[id].frame === choice.gear!.frame)!;
    }
    return look.baseId;
  }

  function tryOn(choice: Choice) {
    const baseId = model(choice);
    const next = { ...look, baseId };
    if (baseId !== look.baseId) {
      next.hair = 0;
      for (const slot of gearSlots) {
        if (next[slot] === "none") continue;
        const required = gearById(next[slot]).frame;
        if (required && required !== people[baseId].frame) next[slot] = "none";
      }
    }
    if (choice.slot === "hair") next.hair = Number(choice.value);
    else if (choice.slot !== "baseId") next[choice.slot] = choice.value;
    return next;
  }

  function inspect(choice?: Choice, button?: HTMLButtonElement) {
    hover = choice;
    tile = button;
  }

  function changeModel(color: Booklet["color"], base: Person) {
    for (const affiliation of AFFILIATIONS) {
      const other = { color, affiliation };
      for (const slot of gearSlots) {
        const id = booklet(wardrobe, other).look[slot];
        if (id === "none") continue;
        const required = gearById(id).frame;
        if (required && required !== people[base].frame) onfit({ ...other, slot, value: "none" });
      }
    }
    onfit({ ...book, color, slot: "baseId", value: base });
  }

  function fit(choice: Choice) {
    if (disabled) return;
    const { slot, value } = choice;
    const change = { ...book, slot, value };
    if (fresh.includes(value) && !workbench) onseen([value]);
    if (!workbench && fittingRefusal(wardrobe, change)) return;
    if (workbench) {
      const base = model(choice);
      if (base !== look.baseId) {
        const previous = PASSPORT_COLORS.find((color) => wardrobe.operatives[color].person === base);
        if (previous) changeModel(previous, look.baseId);
        changeModel(book.color, base);
      }
      const owner = claimed(choice);
      if (owner && choice.gear) onfit({ ...owner, slot, value: "none" });
    }
    if (!workbench || slot !== "baseId") onfit(change);
    inspect();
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

{#snippet piece(choice: Choice, labeled: boolean)}
  {@const { slot, value, gear } = choice}
  {@const taken = claimed(choice)}
  {@const reason = fittingRefusal(wardrobe, { ...book, slot, value })}
  {@const origin = awards.get(value)}
  {@const locked = origin && !awardUnlocked(wardrobe, origin)}
  {@const selected = isSelected(choice)}
  <button
    class="piece"
    class:labeled
    type="button"
    data-piece={value}
    aria-pressed={selected}
    aria-label={`${labels[slot]} · ${choice.label}${taken ? " · " + taken.color + " " + taken.affiliation : ""}${reason ? " · " + reason : ""}`}
    aria-disabled={disabled || (!workbench && !!reason)}
    onpointermove={(e) => inspect(choice, e.currentTarget)}
    onmouseleave={() => inspect()}
    onfocus={(e) => { if (e.currentTarget.matches(":focus-visible")) inspect(choice, e.currentTarget); }}
    onblur={() => inspect()}
    onclick={() => fit(choice)}
  >
    <canvas aria-hidden="true" {@attach swatch(palette, model(choice), slot, value)}></canvas>
    {#if labeled}<span class="label"><span {@attach fitLine}>{choice.label}</span></span>{/if}
    {#if selected}<b class="check" aria-hidden="true">✓</b>
    {:else if taken}
      <b class="holder" style:--owner={`var(--seat-${taken.color})`}><InlineSymbol id={taken.affiliation} /></b>
    {:else if workbench && locked}
      <svg viewBox="0 0 16 18" class="lock" aria-hidden="true">
        <path d="M4 9V6a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none" />
        <rect x="1" y="8" width="14" height="9" rx="2" fill="currentColor" />
      </svg>
    {:else if origin && workbench}<b class="earned" aria-hidden="true">★</b>{/if}
    {#if !workbench && fresh.includes(value)}<b class="new">New</b>
    {:else if workbench && gear?.frame}<b class="cut">{gear.frame === "male" ? "♂" : "♀"}</b>{/if}
  </button>
{/snippet}

{#snippet remove(slot: GearSlot)}
  {@const label = slot === "wardrobe" ? "Day suit" : "Remove"}
  <button
    type="button"
    class="remove"
    aria-label={label + " · " + labels[slot]}
    disabled={look[slot] === "none" || disabled}
    onclick={() => fit({ slot, value: "none", label })}
  >{label}</button>
{/snippet}

<section
  class="fitting"
  style:--paper={`url("${paper}")`}
  {@attach feedback("FittingRoom", () => ({ ...book, slot: hover?.slot, workbench }))}
>
  <figure>
    <AgentPortrait {palette} seat={book.color} appearance={preview} poster fill />
    <figcaption>
      <div class="inspection">
        {#if hover}
          <canvas aria-hidden="true" {@attach swatch(palette, model(hover), hover.slot, hover.value)}></canvas>
          <div>
            <strong>{hover.label}</strong>
            {#if award}
              <p class="source">
                {award.region === "world" ? "Full passport" : pack.regionNames[award.region]} ·
                {award.color} {award.affiliation}
              </p>
              <p>{earned(wardrobe, award) ? "Earned" : awardUnlocked(wardrobe, award) ? "Shared by the table" : "Locked"} · {award.cities.length} cities</p>
            {:else if hover.gear}
              <p>{starters.has(hover.value) ? "Starting collection" : "Campaign"}{hover.gear.frame ? " · " + hover.gear.frame + " only" : ""}</p>
            {:else if hover.slot === "baseId"}
              <p>{people[model(hover)].frame} · {people[model(hover)].cuts.length} cuts</p>
            {:else}<p>{look.baseId} · Hair</p>{/if}
            {#if holder}
              {@const name = wearerName(holder)}
              <p class="notice">{holder.color} {holder.affiliation}{name ? " · " + name : ""}</p>
            {:else if workbench && hover.gear?.frame && hover.gear.frame !== frame}<p class="notice">Try on {model(hover)}</p>
            {:else if refusal && !award}<p class="notice">{refusal}</p>
            {:else if isSelected(hover)}<p>Selected ✓</p>{/if}
          </div>
        {:else if identity}
          {@render identity()}
        {:else}
          {@const alias = agentRoster[book.color].aliases[book.affiliation]}
          <div class="signature"><strong {@attach fitLine}>{alias.given} {alias.surname}</strong></div>
          <p class="source">{book.affiliation} · {pack.occupationById[alias.occupationId].name}</p>
        {/if}
      </div>
      <div class="actions">{@render caption()}</div>
    </figcaption>
  </figure>
  <section class="case" aria-label="Shared wardrobe" {@attach feedback("SharedWardrobe")}>
    <header>{@render header()}</header>
    <div class="shelf grooming">
      {#if canChoose}
        <section style:flex={faces.length}>
          <h3>{labels.baseId}{#if !forging}<em>Choose once for all aliases</em>{/if}</h3>
          <div class="rail" style:--count={faces.length}>
            {#each faces as choice (choice.value)}{@render piece(choice, false)}{/each}
          </div>
        </section>
      {/if}
      <section style:flex={cuts.length}>
        <h3>{labels.hair}</h3>
        <div class="rail" style:--count={cuts.length}>
          {#each cuts as choice (choice.value)}{@render piece(choice, false)}{/each}
        </div>
      </section>
      {#if grooming.items.length}
        <section style:flex={grooming.items.length}>
          <h3>{labels.facialHair}{@render remove("facialHair")}</h3>
          <div class="rail" style:--count={grooming.items.length}>
            {#each grooming.items as choice (choice.value)}{@render piece(choice, false)}{/each}
          </div>
        </section>
      {/if}
    </div>
    {#each shelves as { slot, items } (slot)}
      {@const double = items.length > 16}
      <section class="shelf" class:double class:outfits={slot === "wardrobe"} data-slot={slot}>
        <h3>{labels[slot]}{@render remove(slot)}</h3>
        <div class="rail" style:--count={double ? Math.ceil(items.length / 2) : items.length}>
          {#each items as item (item.value)}{@render piece(item, items.length <= 7)}{/each}
        </div>
      </section>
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
    box-shadow: var(--shadow-lifted);
  }
  figure {
    position: relative;
    min-width: 0;
    overflow: hidden;
  }
  figure :global(.agent-portrait) {
    position: absolute;
    top: 2%;
    height: 107% !important;
    object-position: center top;
    filter: drop-shadow(-0.45rem 0.55rem 0.55rem var(--border-paper));
  }
  figcaption {
    position: absolute;
    bottom: 3.5%;
    width: 94%;
    left: 3%;
    display: grid;
    gap: var(--space-2);
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-4);
    box-shadow: var(--shadow-lifted);
    outline: 0.19rem double var(--surface-ashtray);
    outline-offset: -0.48rem;
    rotate: -1deg;
    line-height: 1.08;
  }
  .inspection, .actions, header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  .inspection {
    height: 6rem;
    flex-direction: column;
    font-size: var(--font-size-card-title);
    text-align: center;
    text-transform: capitalize;
  }
  .inspection:has(> canvas) {
    display: grid;
    grid-template-columns: 34% minmax(0, 1fr);
    text-align: left;
    gap: var(--space-3);
  }
  .inspection canvas {
    width: 100%;
    height: 6rem;
    object-fit: contain;
  }
  .inspection strong {
    font-size: var(--font-size-overlay-title);
    font-style: italic;
    color: var(--surface-passport-allied);
  }
  .source { text-transform: capitalize; }
  .inspection > div { min-width: 0; }
  .inspection p { text-wrap: pretty; }
  .notice { color: var(--ink-stamp-soviet); }
  .signature, .label {
    display: grid;
    justify-items: center;
    grid-template-columns: minmax(0, 1fr);
    width: 100%;
  }
  .signature strong, .label span { width: max-content; }
  .case {
    position: absolute;
    inset: 4.6% 2.85% 4.6% 39.1%;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    color: var(--ink-primary);
  }
  header {
    min-height: 2.2rem;
  }
  .shelf, .grooming section {
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    flex: 1;
  }
  .shelf.double { flex: 1.57; }
  .shelf.outfits { flex: 1.25; }
  .grooming {
    flex-direction: row;
    gap: var(--space-4);
  }
  h3 {
    display: flex;
    align-items: center;
    color: var(--ink-primary);
    gap: var(--space-2);
    font-size: var(--font-size-card-title);
    font-style: italic;
    line-height: 1.12;
  }
  h3::after {
    content: "";
    height: 0.17rem;
    border-block: 1px solid var(--ink-passport-foil);
    opacity: 0.5;
    flex: 1;
  }
  .remove, em {
    order: 1;
    color: var(--surface-saffron);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-style: normal;
    font-weight: 500;
  }
  .remove:enabled { text-decoration: underline; cursor: pointer; }
  .remove:disabled { opacity: 0.65; color: var(--ink-primary); }
  .rail {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    grid-auto-rows: minmax(0, 1fr);
    gap: var(--space-1);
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
    color: var(--surface-coffee);
    border-radius: 0.24rem;
    box-shadow: 0 0.1rem 0.2rem var(--surface-valise-well), inset 0 0 0 1px var(--surface-ashtray);
    padding: var(--space-0-5);
    transition: translate var(--duration-fast), background-color var(--duration-fast);
  }
  .piece[aria-disabled="false"] { cursor: pointer; }
  .piece[aria-disabled="true"] { cursor: help; }
  .piece[aria-disabled="true"] canvas { opacity: 0.65; filter: grayscale(0.8); }
  .piece[aria-pressed="true"] {
    background-color: var(--surface-saffron);
    outline: 0.13rem solid var(--surface-saffron);
  }
  .piece:is(:hover, :focus-visible) {
    background-color: var(--surface-sticker);
    outline: 0.15rem solid var(--surface-sticker);
    translate: 0 -0.13rem;
    z-index: 1;
  }
  .piece canvas {
    height: 100%;
    width: 100%;
    object-fit: contain;
    filter: drop-shadow(0.04rem 0.09rem 0.05rem var(--border-paper));
  }
  .labeled { grid-template-rows: minmax(0, 1fr) auto; }
  .label {
    font-size: var(--font-size-button);
    text-transform: capitalize;
    line-height: 1.06;
    padding: var(--space-0-5);
  }
  .piece b, .lock {
    position: absolute;
    top: 0;
    right: 0;
    display: grid;
    place-items: center;
    min-width: 1rem;
    height: 1rem;
    font-size: var(--font-size-label);
    line-height: 1;
    font-family: var(--font-ui);
    font-weight: 700;
    background: var(--surface-passport-allied);
    color: var(--ink-primary);
    border-radius: 0 0.2rem 0 0.2rem;
  }
  .piece .check { background: var(--ink-stamp-soviet); color: var(--surface-sticker); }
  .piece .lock {
    width: 1rem;
    padding: var(--space-0-5);
    background: var(--surface-coffee);
    color: var(--ink-primary);
  }
  .piece .cut { top: auto; bottom: 0; color: var(--surface-coffee); background: var(--surface-sticker); }
  .piece .new {
    top: auto;
    bottom: 0;
    right: auto;
    left: 0;
    padding: 0 var(--space-1);
    background: var(--ink-stamp-soviet);
    color: var(--surface-sticker);
  }
  .labeled .new { top: 0; bottom: auto; }
  .piece .holder {
    height: 1.42rem;
    width: 1.42rem;
    background: var(--owner);
    border-radius: 50%;
    outline: 1px solid var(--surface-sticker);
    box-shadow: var(--shadow-document);
  }
  @container room (height < 49rem) {
    .case { gap: var(--space-1-5); }
    h3 { font-size: var(--font-size-button); }
    .inspection { font-size: var(--font-size-body); }
    .inspection, .inspection canvas { height: 5.4rem; }
    .inspection strong { font-size: var(--font-size-sheet-title); }
  }
</style>
