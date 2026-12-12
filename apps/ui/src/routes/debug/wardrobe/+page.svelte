<script lang="ts">
  import {
    appearanceFor, applyFitting, booklets, booklet, createWardrobe, fittedLook, gearById,
    pack, people, peopleIds, wardrobeCatalog, type Booklet, type Person,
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
  const look = $derived(fittedLook(appearanceFor(workbench, book), { slot: "baseId", value: model }, true));

  function wear(hair: string, hat: string) {
    applyFitting(workbench, { ...book, slot: "baseId", value: model }, "preview");
    applyFitting(workbench, { ...book, slot: "hair", value: hair }, "preview");
    applyFitting(workbench, { ...book, slot: "hat", value: hat }, "preview");
    dialog.close();
  }

  function collection(slot: "hat" | "hair") {
    const frame = people[look.baseId].frame;
    return wardrobeCatalog.filter((item) => item.slot === slot)
      .sort((a, b) => Number(b.frame === frame) - Number(a.frame === frame));
  }
  const cuts = $derived(collection("hair"));
  const hats = $derived([{ id: "none", label: "No hat" }, ...collection("hat")]);
  let dialog: HTMLDialogElement;
  let open = $state(false);
  let sample = $state.raw<{ hair: string; hat: string }>();
  const preview = $derived({ ...look, ...sample });

  async function compare(selected: Booklet) {
    book = selected;
    model = workbench.operatives[selected.color].person;
    open = true;
    await tick();
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.matrix [aria-pressed="true"]')?.focus();
  }

  function move(e: KeyboardEvent & { currentTarget: HTMLButtonElement }, index: number) {
    const by: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -hats.length, ArrowDown: hats.length };
    const step = by[e.key];
    if (!step) return;
    e.preventDefault();
    dialog.querySelectorAll<HTMLButtonElement>(".matrix button")[index + step]?.focus();
  }
</script>

<CharacterBuilder {palette} {workbench}>
  {#snippet workbenchTools(selected)}
    <button type="button" class="compare" aria-haspopup="dialog" onclick={() => compare(selected)}>Compare hats</button>
  {/snippet}
</CharacterBuilder>

<dialog
  bind:this={dialog}
  aria-label="Hair and hats"
  onclose={() => { open = false; sample = undefined; }}
  {@attach feedback("HatComparison", () => ({ ...book, ...preview }))}
>
  {#if open}
    <div class="sheet">
      <div class="matrix" style:--cols={hats.length}>
        {#each hats as hat (hat.id)}
          <strong aria-label={hat.label}>
            {#if hat.id === "none"}No hat
            {:else}<GearSwatch {palette} face={look.baseId} slot="hat" value={hat.id} />{/if}
          </strong>
        {/each}
        {#each cuts as cut, row (cut.id)}
          {#each hats as hat, col (hat.id)}
            {@const pair = { hair: cut.id, hat: hat.id }}
            {@const active = look.hair === cut.id && look.hat === hat.id}
            <button
              type="button"
              aria-pressed={active}
              aria-label={cut.label + " · " + hat.label}
              tabindex={active ? 0 : -1}
              onpointerenter={() => (sample = pair)}
              onfocus={() => (sample = pair)}
              onkeydown={(e) => move(e, row * hats.length + col)}
              onclick={() => wear(cut.id, hat.id)}
            >
              <AgentPortrait {palette} seat={book.color} appearance={{ ...look, ...pair }} headOnly />
            </button>
          {/each}
        {/each}
      </div>
      <aside>
        <header>
          <strong>{people[model].name}</strong>
          <button type="button" aria-label="Close" onclick={() => dialog.close()}>×</button>
        </header>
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
        <div class="photo"><AgentPortrait {palette} seat={book.color} appearance={preview} poster fill /></div>
        <p>{gearById(preview.hair).label} · {preview.hat === "none" ? "No hat" : gearById(preview.hat).label}</p>
      </aside>
    </div>
  {/if}
</dialog>

<style>
  button { cursor: pointer; }
  .compare {
    padding: var(--space-2);
    color: var(--surface-passport-allied);
    border: 1px solid currentColor;
    font-size: var(--font-size-card-title);
  }
  .compare:hover { background-color: var(--surface-sticker); }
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
  .matrix button[aria-pressed="true"] { background: var(--surface-saffron); }
  .matrix button:is(:hover, :focus-visible) { background: var(--surface-sticker); outline-offset: -2px; }
  aside { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-3); }
  header { display: flex; align-items: center; justify-content: space-between; }
  .models { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-1); }
  .models button { background: var(--surface-manila-deep); aspect-ratio: 1; padding: var(--space-0-5); }
  .models button[aria-pressed="true"] { background: var(--surface-saffron); }
  .models button:hover { background: var(--surface-sticker); }
  header button { width: 2.5rem; font-size: var(--font-size-overlay-title); }
  .photo { position: relative; aspect-ratio: 4 / 5; background: var(--surface-manila-deep); overflow: hidden; }
  .photo :global(canvas) { position: absolute; inset: 0; height: 198% !important; object-position: 53% top; }
  p { text-align: center; font-size: var(--font-size-card-title); }
</style>
