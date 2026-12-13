<script lang="ts">
  import {
    appearanceFor, applyFitting, booklets, booklet, createWardrobe, fitsPerson, fittedLook, gearById,
    pack, people, peopleIds, wardrobeCatalog, type AgentAppearance, type Booklet, type Person,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { tick } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import CharacterBuilder from "#lib/passports/CharacterBuilder.svelte";
  import GearSwatch from "#lib/passports/GearSwatch.svelte";
  import { readPalette } from "#lib/scene/palette.ts";

  const workbench = $state(createWardrobe());
  const first = booklets[0]!;
  booklet(workbench, first).stamps = pack.cities.map((city) => ({ city: city.id, month: 12, attempt: 1 }));
  applyFitting(workbench, { ...booklets.at(-1)!, slot: "wardrobe", value: "wardrobe-flight-0" }, "forge");
  const palette = readPalette();

  let book = $state<Booklet>(first);
  let model = $state<Person>(workbench.operatives[first.color].person);
  const look = $derived(fittedLook(appearanceFor(workbench, book), { slot: "baseId", value: model }));

  function wear(fit: AgentAppearance) {
    for (const slot of ["baseId", "hair", "hat", "wardrobe"] as const) {
      applyFitting(workbench, { ...book, slot, value: fit[slot] }, "preview");
    }
    dialog.close();
  }

  function collection(slot: "hat" | "hair") {
    return wardrobeCatalog.filter((item) => item.slot === slot && fitsPerson(model, item));
  }
  const cuts = $derived(collection("hair"));
  const hats = $derived([{ id: "none", label: "No hat" }, ...collection("hat")]);
  const outfits = [{ id: "none", label: "Day suit" }, ...wardrobeCatalog.filter((item) => item.slot === "wardrobe")];
  let dialog: HTMLDialogElement;
  const modes = ["hats", "outfits"] as const;
  let mode = $state<(typeof modes)[number]>();
  let sample = $state.raw<AgentAppearance>();
  const preview = $derived(sample ?? look);
  const columns = $derived(mode === "outfits" ? peopleIds.length : hats.length);

  async function compare(selected: Booklet) {
    book = selected;
    model = workbench.operatives[selected.color].person;
    mode = "hats";
    await tick();
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.matrix [aria-pressed="true"]')?.focus();
  }

  function move(e: KeyboardEvent & { currentTarget: HTMLButtonElement }, index: number) {
    const by: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    const step = by[e.key];
    if (!step) return;
    e.preventDefault();
    dialog.querySelectorAll<HTMLButtonElement>(".matrix button")[index + step]?.focus();
  }
</script>

<CharacterBuilder {palette} {workbench}>
  {#snippet workbenchTools(selected)}
    <button type="button" class="compare" aria-haspopup="dialog" onclick={() => compare(selected)}>
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="1" y="1" width="18" height="18" rx="1.5"/><path d="M10 1v18M1 10h18"/>
      </svg>
      Compare
    </button>
  {/snippet}
</CharacterBuilder>

<dialog
  bind:this={dialog}
  aria-label={mode === "outfits" ? "Outfits and operatives" : "Hair and hats"}
  onbeforetoggle={event => {
    if (event.newState !== "closed") return;
    mode = undefined;
    sample = undefined;
  }}
  {@attach feedback("FitComparison", () => ({ ...book, ...preview, mode }))}
>
  {#if mode}
    <div class="sheet">
      <div class="matrix" style:--cols={columns}>
        {#if mode === "outfits"}
          {#each peopleIds as id (id)}
            <strong>{people[id].name}</strong>
          {/each}
          {#each outfits as outfit, row (outfit.id)}
            {#each peopleIds as id, col (id)}
              {@const fit = fittedLook({ ...look, wardrobe: outfit.id }, { slot: "baseId", value: id })}
              {@render cell(fit, people[id].name + " · " + outfit.label, row * columns + col)}
            {/each}
          {/each}
        {:else}
          {#each hats as hat (hat.id)}
            <strong aria-label={hat.label}>
              {#if hat.id === "none"}No hat
              {:else}<GearSwatch {palette} face={look.baseId} slot="hat" value={hat.id} />{/if}
            </strong>
          {/each}
          {#each cuts as cut, row (cut.id)}
            {#each hats as hat, col (hat.id)}
              {@const fit = { ...look, hair: cut.id, hat: hat.id }}
              {@render cell(fit, cut.label + " · " + hat.label, row * columns + col)}
            {/each}
          {/each}
        {/if}
      </div>
      <aside>
        <header>
          <strong>{people[preview.baseId].name}</strong>
          <button type="button" aria-label="Close" onclick={() => dialog.close()}>×</button>
        </header>
        <div class="modes" role="group" aria-label="Compare">
          {#each modes as group (group)}
            <button type="button" aria-pressed={mode === group}
              onclick={() => { mode = group; sample = undefined; }}>
              {group}
            </button>
          {/each}
        </div>
        {#if mode === "hats"}
          <div class="models" role="group" aria-label="Operatives">
            {#each peopleIds as id (id)}
              <button
                type="button"
                aria-pressed={id === model}
                aria-label={people[id].name}
                onclick={() => { model = id; sample = undefined; }}
              >
                <GearSwatch {palette} face={id} slot="baseId" value={id} />
              </button>
            {/each}
          </div>
        {/if}
        <div class="photo" class:closeup={mode === "hats"}><AgentPortrait {palette} seat={book.color} appearance={preview} poster fill /></div>
        <p>{preview.wardrobe === "none" ? "Day suit" : gearById(preview.wardrobe).label}</p>
        <p>{gearById(preview.hair).label} · {preview.hat === "none" ? "No hat" : gearById(preview.hat).label}</p>
      </aside>
    </div>
  {/if}
</dialog>

{#snippet cell(fit: AgentAppearance, label: string, index: number)}
  {@const active = look.baseId === fit.baseId && look.wardrobe === fit.wardrobe && look.hair === fit.hair && look.hat === fit.hat}
  <button type="button" aria-pressed={active} aria-label={label} tabindex={active ? 0 : -1}
    onpointermove={() => sample = fit} onfocus={() => sample = fit}
    onkeydown={(e) => move(e, index)} onclick={() => wear(fit)}>
    <AgentPortrait {palette} seat={book.color} appearance={fit} headOnly={mode === "hats"} poster={mode === "outfits"} fill thumbnail />
  </button>
{/snippet}

<style>
  button { cursor: pointer; }
  .compare {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-card-title);
  }
  .compare:hover { color: var(--surface-saffron); }
  .modes { display: flex; gap: var(--space-1); }
  .modes button { flex: 1; text-transform: capitalize; padding: var(--space-2); background: var(--surface-chrome); }
  .modes button[aria-pressed="true"] { background: var(--surface-saffron); color: var(--surface-coffee); }
  dialog {
    width: 98dvw;
    height: 95dvh;
    max-width: none;
    max-height: none;
    margin: auto;
    background: var(--surface-desk);
    color: var(--ink-primary);
    font: inherit;
    font-family: var(--font-ui);
    font-weight: 500;
  }
  dialog::backdrop { background-color: var(--surface-panel); }
  .sheet { display: grid; grid-template-columns: minmax(0, 1fr) 22%; height: 100%; }
  .matrix {
    display: grid;
    gap: var(--space-0-5);
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    grid-auto-rows: max-content;
    overflow-y: auto;
    scroll-padding-top: 4rem;
  }
  .matrix strong {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 3.3rem;
    min-width: 0;
    position: sticky;
    top: 0;
    text-align: center;
    background: var(--surface-chrome);
    font-size: var(--font-size-label);
    font-weight: 500;
    line-height: 1.1;
    padding: var(--space-1);
    overflow-wrap: anywhere;
  }
  .matrix strong :global(canvas) { min-width: 0; }
  .matrix button { background: var(--surface-manila-deep); overflow: hidden; }
  .matrix button:is(:hover, :focus-visible) { background: var(--surface-manila); outline-offset: -2px; }
  .matrix button[aria-pressed="true"] { background: var(--surface-saffron); }
  aside { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-3); }
  header { display: flex; align-items: center; justify-content: space-between; }
  .models { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-1); }
  .models button { background: var(--surface-manila-deep); aspect-ratio: 1; padding: var(--space-0-5); }
  .models button[aria-pressed="true"] { background: var(--surface-saffron); }
  .models button:hover { background: var(--surface-sticker); }
  header button { width: 2.5rem; font-size: var(--font-size-overlay-title); }
  .photo { position: relative; aspect-ratio: 430 / 658; background: var(--surface-manila-deep); overflow: hidden; }
  .closeup { aspect-ratio: 4 / 5; }
  .closeup :global(canvas) { position: absolute; left: 50%; top: 0; width: auto !important; height: 198% !important; aspect-ratio: auto !important; translate: calc(-1 * var(--poster-center) - 1%) 0; }
  p { text-align: center; font-size: var(--font-size-card-title); }
</style>
