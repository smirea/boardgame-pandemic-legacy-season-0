<script lang="ts">
  import { AFFILIATIONS, PASSPORT_COLORS, booklets, pack, type Affiliation, type PassportColor } from "@repo/game";
  import PassportDesk from "#lib/passports/PassportDesk.svelte";
  import PassportBook from "#lib/passports/PassportBook.svelte";
  import Impression from "#lib/passports/travel/Impression.svelte";
  import { readPalette } from "#lib/scene/palette.ts";
  import { example, inventory, mitigation, scenes, visits, type Scene } from "./inventory.ts";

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
  const track = $derived(pack.passportTracks[`${color}-${affiliation}`]);
  const last = $derived(scene === "Batch" ? track.indexOf("burned") : Math.min(index, track.indexOf("burned")));
  const mark = $derived(scene === "Batch" && !advance ? last - 1 : last);
  const loss = $derived(scene === "Mitigation" ? mitigation(color, affiliation) : undefined);
  let result = $state.raw<typeof source>();
  const view = $derived(loss ? result ?? loss.view : example(source, scene, color, affiliation, last));
  const scratch = $derived.by(() => {
    const pending = loss;
    if (pending && !result) {
      return { affiliation, index: pending.index, onreveal: () => { result = pending.scratch.resolve(); } };
    }
    if (scene === "Scratch" || scene === "Batch") {
      return { affiliation, index: mark, onreveal: () => message = "Revealed · " + track[mark] };
    }
  });

  function reset() {
    revision++;
    result = undefined;
    message = "";
    closed = advance = false;
  }
</script>

<div class="example" id="desk">
  <header>
    <select aria-label="Example" bind:value={scene} onchange={reset}>
      {#each scenes as label (label)}<option>{label}</option>{/each}
    </select>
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
    {#if !loss}
      <a href="/character-builder">Character builder</a>
      <a href="#inventory">All booklets ↓</a>
      <a href="#visas">All visas ↓</a>
    {/if}
  </header>
  {#key revision}
    {#if closed}
      <button type="button" onclick={reset}>Reopen desk</button>
    {:else}
      <PassportDesk {view} {palette} {color} initial={affiliation} onclose={() => closed = true}
        onfit={scene === "Read only" || loss ? undefined : (id) => message = "Outfit requested · " + id}
        {scratch} />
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
    {@const alias = source.campaign.passports[book.color].aliases[book.affiliation]}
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
