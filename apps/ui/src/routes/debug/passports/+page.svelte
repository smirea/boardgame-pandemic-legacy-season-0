<script lang="ts">
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";
  import {
    AFFILIATIONS, PASSPORT_COLORS, applyFitting, booklets, markSeen, pack,
    type Affiliation, type Command, type EngineState, type PassportColor, type Wardrobe,
  } from "@repo/game";
  import Booklets, { wardrobeControls } from "#lib/campaign/Booklets.svelte";
  import PassportDesk from "#lib/passports/PassportDesk.svelte";
  import PassportBook from "#lib/passports/PassportBook.svelte";
  import Impression from "#lib/passports/travel/Impression.svelte";
  import { readPalette } from "#lib/scene/palette.ts";
  import { example, inventory, mitigation, scenes, turnFixture, visits, type Scene } from "./inventory.ts";

  const palette = readPalette();
  const source = inventory();
  let scene = $state<Scene>("Crowded");
  let color = $state<PassportColor>("green");
  let affiliation = $state<Affiliation>("allied");
  let index = $state(0);
  let revision = $state(0);
  let message = $state("");
  let closed = $state(false);
  let advance = $state(false);
  let away = $state(false);
  let readOnly = $state(false);
  let played = $state.raw<EngineState>();
  const fixture = $derived(turnFixture(scene));
  const turn = $derived(fixture?.(played));
  const track = $derived(pack.passportTracks[`${color}-${affiliation}`]);
  const last = $derived(scene === "Batch" ? track.indexOf("burned") : Math.min(index, track.indexOf("burned")));
  const mark = $derived(scene === "Batch" && !advance ? last - 1 : last);
  const loss = $derived(scene === "Mitigation" ? mitigation(color, affiliation) : undefined);
  let result = $state.raw<typeof source>();
  const view = $derived(result ?? loss?.view ?? example(source, scene, color, affiliation, last));
  provideGuide(() => view.campaign);
  const scratch = $derived.by(() => {
    const pending = loss;
    if (pending && !result) {
      return { affiliation, index: pending.index, onreveal: () => { result = pending.scratch.resolve(); } };
    }
    if (scene === "Scratch" || scene === "Batch") {
      return { affiliation, index: mark, onreveal: () => message = "Revealed · " + track[mark] };
    }
  });

  function send(command: Command) {
    if (!turn) throw new Error("Missing passport turn");
    played = turn.send(command);
    return null;
  }

  function reset() {
    played = undefined;
    away = readOnly = false;
    revision++;
    result = undefined;
    message = "";
    closed = advance = false;
  }

  function edit(change: (wardrobe: Wardrobe) => void) {
    const wardrobe = structuredClone(view.campaign.wardrobe);
    change(wardrobe);
    result = { ...view, campaign: { ...view.campaign, wardrobe } };
  }
</script>

<div class="example" id="desk">
  <header>
    <select aria-label="Example" bind:value={scene} onchange={reset}>
      {#each scenes as label (label)}<option>{label}</option>{/each}
    </select>
    {#if turn}
      {const { player, burn } = $derived(turn)}
      {#each turn.choices as item (item.key)}
        <button type="button" onclick={() => send(item.command)}>{item.label}</button>
      {/each}
      <button type="button" disabled={!turn.canUndo} onclick={() => send({ type: "UNDO", player })}>Undo</button>
      <button type="button" onmousedown={event => event.preventDefault()} onclick={() => away = !away}>{away ? "Reclaim control" : "Pass control"}</button>
      <button type="button" aria-pressed={readOnly} onclick={() => readOnly = !readOnly}>Read only</button>
      <button type="button" disabled={!turn.active} onmousedown={event => event.preventDefault()} onclick={() => played = burn()}>Burn active alias</button>
    {:else}
      <select aria-label="Operative" bind:value={color} onchange={reset}>
        {#each PASSPORT_COLORS as option (option)}<option>{option}</option>{/each}
      </select>
      {#if scene !== "First issue" && scene !== "No issue" && scene !== "Prologue"}
        <select aria-label="Open booklet" bind:value={affiliation} onchange={reset}>
          {#each AFFILIATIONS as option (option)}<option>{option}</option>{/each}
        </select>
      {/if}
      {#if scene === "Scratch"}
        <select aria-label="Cover index" value={mark} onchange={(e) => { index = Number(e.currentTarget.value); reset(); }}>
          {#each track.slice(0, track.indexOf("burned") + 1) as _, n (n)}<option value={n}>Index {n}</option>{/each}
        </select>
      {/if}
    {/if}
    <button type="button" onclick={reset}>Replay</button>
    {#if loss && !result && !closed}
      {#each loss.prevent as option (option.key)}
        <button type="button" onclick={() => {
          result = option.resolve();
          message = option.label;
        }}>{option.label}</button>
      {/each}
    {/if}
    {#if scene === "Batch" && !advance && message && !closed}
      <button type="button" onclick={() => { advance = true; message = ""; }}>Next mark</button>
    {/if}
    <output>{message}</output>
    {#if !loss && !turn}
      <a href="/character-builder">Character builder</a>
      <a href="#inventory">All booklets ↓</a>
      <a href="#visas">All visas ↓</a>
    {/if}
  </header>
  {#key revision}
    {#if turn}
      {const { player } = $derived(turn)}
      {#if closed}
        <button type="button" onclick={() => closed = false} {@attach button => { button.focus({ preventScroll: true }); }}>Reopen desk</button>
      {:else}
        <Booklets inline {palette} view={turn.view} color={turn.color} onclose={() => closed = true}
          controls={wardrobeControls({ player, localPlayers: away ? [] : [player], readOnly, send }, turn.view, turn.color)} />
      {/if}
    {:else if closed}
      <button type="button" onclick={reset}>Reopen desk</button>
    {:else if loss || scratch}
      <PassportDesk {view} {palette} {color} initial={affiliation} onclose={() => closed = true} {scratch} />
    {:else}
      <Booklets inline {view} {palette} {color} initial={affiliation} onclose={() => closed = true}
        controls={scene === "Read only" ? undefined : {
          owner: view.viewer,
          viewer: view.viewer,
          onfit: fit => edit(wardrobe => applyFitting(wardrobe, fit, "wardrobe", view.wardrobeViewer)),
          onseen: items => edit(wardrobe => markSeen(wardrobe, view.viewer, items)),
        }} />
    {/if}
  {/key}
</div>

<section id="inventory">
  <header>
    <strong>{booklets.length} booklets · {pack.occupations.length} occupations · {pack.specializations.length} specialties ·
      {pack.assets.length} assets · {pack.liabilities.length} liabilities</strong>
    <a href="#desk">Desk ↑</a>
  </header>
  {#each booklets as book (book.color + book.affiliation)}
    {const alias = $derived(source.campaign.passports[book.color].aliases[book.affiliation])}
    <h2>{book.color} · {book.affiliation} · {pack.occupationById[alias.occupation!].name}</h2>
    <div class="specimen">
      <PassportBook {palette} {alias} color={book.color} wardrobe={source.campaign.wardrobe} />
    </div>
  {/each}
</section>
<section id="visas">
  <header><strong>{visits.length} entry stamps</strong><a href="#desk">Desk ↑</a></header>
  <div class="stamps">
    {#each visits as entry, i (entry.city)}
      <Impression {palette} visit={{ entry, index: i }} />
    {/each}
  </div>
</section>

<style>
  .example { height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr); }
  header, h2 {
    display: flex;
    align-items: center;
    background: var(--surface-chrome);
    padding: var(--space-2) var(--space-4);
    gap: var(--space-3);
  }
  h2 { text-transform: capitalize; }
  output, header strong { margin-right: auto; }
  a:hover { text-decoration: underline; }
  button, select { background: var(--surface-desk); padding: var(--space-1) var(--space-2); cursor: pointer; }
  .example header { flex-wrap: wrap; }
  button:disabled { opacity: 0.5; }
  button[aria-pressed="true"] { outline: 0.1rem solid; }
  section header { position: sticky; top: 0; z-index: 1; }
  .specimen { width: 74rem; height: 49rem; margin: var(--space-3) auto; }
  .stamps {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    padding: var(--space-8);
    background: var(--surface-manila);
    gap: var(--space-5);
  }
</style>
