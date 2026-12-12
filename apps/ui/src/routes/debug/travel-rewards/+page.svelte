<script lang="ts">
  import {
    AFFILIATIONS, PASSPORT_COLORS, SEAT_IDS, applyFitting, bareLook, booklet, booklets, createWardrobe, sameBook, travelAwards,
    defaultAliasEntries, fitsPerson, pack, people, peopleIds, recordSharedSections,
    type Affiliation, type CityId, type PassportColor, type Person,
  } from "@repo/game";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import GearSwatch from "#lib/passports/GearSwatch.svelte";
  import Impression from "#lib/passports/travel/Impression.svelte";
  import TravelNotice from "#lib/passports/TravelNotice.svelte";
  import { arrivals, type Arrival } from "#lib/passports/travel/arrivals.svelte.ts";
  import { readPalette } from "#lib/scene/palette.ts";

  const levels = ["Arrival", "Repeat", "Region", "Passport"] as const;
  const seats = [2, 3, 4, "Already shared"] as const;
  const palette = readPalette();
  let color = $state<PassportColor>("black");
  let affiliation = $state<Affiliation>("allied");
  let person = $state<Person>("simone");
  let city = $state<CityId>("paris");
  let table = $state<(typeof seats)[number]>(2);
  let hovering = $state<string>();
  let queue = $state.raw<Arrival[]>([]);
  let together = $state(false);
  let reduced = $state(false);
  let paused = $state(false);
  let result = $state("");
  const current = $derived(queue[0]);
  const selected = $derived({ color, affiliation });
  const name = $derived(defaultAliasEntries(affiliation)[color].name);
  const region = $derived(pack.cityById[city].region);
  const look = $derived({ ...bareLook(person), baseId: person });

  const editions = booklets.map((book) => ({
    ...book, awards: travelAwards.filter((award) => sameBook(award, book)),
  }));
  const destinations = [...new Set(travelAwards.map((award) => award.region))];

  function playAward(award: (typeof travelAwards)[number]) {
    color = award.color;
    affiliation = award.affiliation;
    if (!award.cities.includes(city)) city = award.cities.at(-1)!;
    replay(award.region === "world" ? "Passport" : "Region");
  }

  function replay(level: (typeof levels)[number]) {
    const before = createWardrobe();
    const op = before.operatives[color];
    const original = PASSPORT_COLORS.find((c) => before.operatives[c].person === person);
    if (original) applyFitting(before, { color: original, affiliation, slot: "baseId", value: op.person }, "preview");
    applyFitting(before, { color, affiliation, slot: "baseId", value: person }, "preview");
    const others = PASSPORT_COLORS.filter((c) => c !== color);
    const colors = table === "Already shared" ? others.slice(0, 2)
      : [color, ...others].slice(0, table);
    const seating = colors.map((passport, i) => ({ passport, seat: SEAT_IDS[i]! }));
    const stamps = pack.cities
      .filter((c) => level === "Passport" || (level === "Region" && c.region === region))
      .map((c) => ({ city: c.id, month: 12, attempt: 1 as const }));
    const travelers = together && table !== "Already shared" ? colors : [color];
    for (const other of colors) booklet(before, { color: other, affiliation }).stamps = [...stamps];
    const entry = { city, month: 12, attempt: 1 } as const;
    for (const traveler of travelers) {
      booklet(before, { color: traveler, affiliation }).stamps = level === "Repeat"
        ? [entry] : stamps.filter((s) => s.city !== city);
    }
    recordSharedSections({ wardrobe: before, seating });
    const after = structuredClone(before);
    if (level !== "Repeat") {
      for (const traveler of travelers) booklet(after, { color: traveler, affiliation }).stamps.push(entry);
    }
    recordSharedSections({ wardrobe: after, seating });
    queue = arrivals(before, after, travelers.map((color) => ({ color, city })),
      (book) => defaultAliasEntries(book.affiliation)[book.color].name);
    if (level !== "Repeat" && !queue.length) throw new Error("Preview did not earn a visa");
    result = queue.length ? "" : "Already stamped · no new entry";
  }
</script>

<main>
  <div class="controls" onchange={() => { queue = []; result = ""; }}>
    <label>Booklet<select bind:value={color}>
      {#each PASSPORT_COLORS as c (c)}<option value={c}>{c}</option>{/each}
    </select></label>
    <label>Alias<select bind:value={affiliation}>
      {#each AFFILIATIONS as a (a)}<option value={a}>{a}</option>{/each}
    </select></label>
    <label>Model<select bind:value={person}>
      {#each peopleIds as id (id)}<option value={id}>{people[id].name}</option>{/each}
    </select></label>
    <label>Arrival<select bind:value={city}>
      {#each pack.cities as c (c)}<option value={c.id}>{c.name}</option>{/each}
    </select></label>
    <label>Last traveler<select bind:value={table}>
      {#each seats as value (value)}<option {value}>{typeof value === "number" ? value + " seats" : value}</option>{/each}
    </select></label>
  </div>
  <div class="desk">
    <div class="corner">
      <AgentPortrait {palette} seat={current?.book.color ?? color} appearance={current?.look ?? look} fill transparent />
      <strong>{current?.name ?? name}</strong>
      {#if current}
        {#key current}
          <TravelNotice visit={current} {palette} featured {reduced} {paused} busy={queue.length > 1} onfinish={() => queue = queue.slice(1)} />
        {/key}
      {/if}
    </div>
    <section>
      <h2>{pack.cityById[city].name}</h2>
      <p>{pack.regionNames[region]} · {affiliation}</p>
      <div class="levels">
        {#each levels as level (level)}
          <button type="button" onclick={() => replay(level)}>Play {level}</button>
        {/each}
      </div>
      <label><input type="checkbox" disabled={table === "Already shared"} bind:checked={together} /> Arrive together</label>
      <label><input type="checkbox" bind:checked={reduced} /> Reduced motion</label>
      <label><input type="checkbox" bind:checked={paused} /> Pause travel</label>
      <output>{current ? queue.length + " remaining" : result}</output>
    </section>
  </div>
  <aside aria-label="Travel rewards index">
    <h3>Wardrobe · {travelAwards.length} <span>{hovering ?? ""}</span></h3>
    <table>
      <thead>
        <tr>
          <th>Booklet</th>
          {#each destinations as destination (destination)}
            <th scope="col">{destination === "world" ? "Full passport" : pack.regionNames[destination]}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each editions as edition (edition.color + edition.affiliation)}
          <tr class:active={sameBook(edition, selected)}>
            <th scope="row">{edition.color}<br />{edition.affiliation}</th>
            {#each edition.awards as award (award.item.id)}
              {@const item = award.item}
              <td>
                <button type="button" class="award"
                  aria-label={item.label + " · " + edition.color + " " + edition.affiliation + " · " + (award.region === "world" ? "Full passport" : pack.regionNames[award.region])}
                  onpointerenter={() => hovering = item.label} onpointerleave={() => hovering = undefined}
                  onfocus={() => hovering = item.label} onblur={() => hovering = undefined}
                  onclick={() => playAward(award)}>
                  <GearSwatch {palette} face={person} slot={item.slot} value={item.id} loose={!fitsPerson(person, item)} />
                </button>
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
    <h3>Arrivals · {pack.cities.length}</h3>
    <div class="visas">
      {#each pack.cities as cityEntry, index (cityEntry.id)}
        <button type="button" aria-label={"Stamp " + cityEntry.name}
          onclick={() => { city = cityEntry.id; replay("Arrival"); }}>
          <Impression {palette} visit={{ entry: { city: cityEntry.id, month: 12, attempt: 1 }, index }} />
        </button>
      {/each}
    </div>
  </aside>
</main>

<style>
  main {
    height: 100%;
    display: grid;
    grid-template-columns: 40% minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-3);
    padding: var(--space-3);
  }
  .controls { display: flex; gap: var(--space-3); grid-column: 1 / -1; }
  .controls label { display: grid; flex: 1; gap: var(--space-1); font-size: var(--font-size-label); }
  select, section button {
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    padding: var(--space-2) var(--space-3);
    text-transform: capitalize;
    cursor: pointer;
  }
  .desk {
    position: relative;
    background: url("../../../lib/passports/art/desk.webp") center/cover;
    box-shadow: inset 0 0 4rem var(--surface-desk);
  }
  .corner {
    position: absolute;
    width: min(14vw, 23vh);
    bottom: 7%;
    left: 4%;
    text-align: center;
    background: var(--surface-saffron) url("../../../lib/game/art/grain.svg");
    color: var(--ink-paper);
    box-shadow: var(--shadow-document);
  }
  section {
    position: absolute;
    top: 5%;
    right: 4%;
    width: 51%;
    min-width: 13rem;
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--surface-desk) url("../../../lib/game/art/grain.svg");
    box-shadow: var(--shadow-document);
    text-align: center;
  }
  h2 { font-family: var(--font-print); font-size: var(--font-size-overlay-title); }
  .levels { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); }
  section button { font-size: var(--font-size-button); padding-inline: var(--space-1); }
  section label { display: flex; align-items: center; gap: var(--space-2); cursor: pointer; }
  output { min-height: 1.5em; color: var(--signal-attention); }
  button:hover, button:focus-visible { background-color: var(--surface-saffron); }
  aside { overflow-y: auto; scrollbar-width: thin; }
  h3 span { float: right; color: var(--signal-attention); }
  h3 { font-size: var(--font-size-card-title); margin-bottom: var(--space-2); }
  table {
    width: 100%;
    border-collapse: separate;
    table-layout: fixed;
    border-spacing: var(--space-0-5);
    font-size: var(--font-size-label);
    margin-bottom: var(--space-4);
  }
  thead th { position: sticky; top: 0; z-index: 1; background: var(--surface-chrome); }
  th { padding: var(--space-0-5); line-height: 1.1; font-weight: 500; text-transform: capitalize; }
  tbody th { text-align: left; }
  tr.active th { color: var(--signal-attention); }
  aside button {
    display: block;
    background: var(--surface-map-margin);
    padding: var(--space-1);
    width: 100%;
    cursor: pointer;
  }
  .award { height: clamp(2.25rem, 5.25vh, 4rem); }
  .visas { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-1); }
  .visas button { padding: var(--space-2); }
</style>
