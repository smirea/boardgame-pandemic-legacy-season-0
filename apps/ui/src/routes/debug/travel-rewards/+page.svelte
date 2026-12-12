<script lang="ts">
  import {
    AFFILIATIONS, PASSPORT_COLORS, SEAT_IDS, appearanceFor, booklet, createWardrobe,
    defaultAliasEntries, pack, peopleIds, recordSharedSections,
    type Affiliation, type CityId, type PassportColor, type Person,
  } from "@repo/game";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import TravelNotice from "#lib/passports/TravelNotice.svelte";
  import { arrivals, type Arrival } from "#lib/passports/travel/arrivals.svelte.ts";
  import { readPalette } from "#lib/scene/palette.ts";

  const levels = ["Arrival", "Region", "Passport"] as const;
  const seats = [2, 3, 4, "Already shared"] as const;
  const palette = readPalette();
  let color = $state<PassportColor>("black");
  let affiliation = $state<Affiliation>("allied");
  let person = $state<Person>("simone");
  let city = $state<CityId>("paris");
  let table = $state<(typeof seats)[number]>(2);
  let current = $state.raw<Arrival>();
  const selected = $derived({ color, affiliation });
  const name = $derived(defaultAliasEntries(affiliation)[color].name);
  const region = $derived(pack.cityById[city].region);
  const look = $derived({ ...appearanceFor(createWardrobe(), selected), baseId: person });

  function replay(level: (typeof levels)[number]) {
    const before = createWardrobe();
    const op = before.operatives[color];
    const original = PASSPORT_COLORS.find((c) => before.operatives[c].person === person);
    if (original) before.operatives[original].person = op.person;
    op.person = person;
    const others = PASSPORT_COLORS.filter((c) => c !== color);
    const colors = table === "Already shared" ? others.slice(0, 2)
      : [color, ...others].slice(0, table);
    const seating = colors.map((passport, i) => ({ passport, seat: SEAT_IDS[i]! }));
    const stamps = pack.cities
      .filter((c) => level === "Passport" || (level === "Region" && c.region === region))
      .map((c) => ({ city: c.id, month: 12, attempt: 1 as const }));
    for (const other of colors) booklet(before, { color: other, affiliation }).stamps = stamps;
    booklet(before, selected).stamps = stamps.filter((s) => s.city !== city);
    recordSharedSections({ wardrobe: before, seating });
    const after = structuredClone(before);
    booklet(after, selected).stamps.push({ city, month: 12, attempt: 1 });
    recordSharedSections({ wardrobe: after, seating });
    const [arrival] = arrivals(before, after, [{ color, city }], () => name);
    if (!arrival) throw new Error("Preview did not earn a visa");
    current = arrival;
  }
</script>

<svelte:head><title>Travel rewards</title></svelte:head>

<main>
  <BenchHeader slug="travel-rewards" compact />
  <div class="controls">
    <label>Booklet<select bind:value={color}>
      {#each PASSPORT_COLORS as c (c)}<option value={c}>{c}</option>{/each}
    </select></label>
    <label>Alias<select bind:value={affiliation}>
      {#each AFFILIATIONS as a (a)}<option value={a}>{a}</option>{/each}
    </select></label>
    <label>Model<select bind:value={person}>
      {#each peopleIds as id (id)}<option value={id}>{id}</option>{/each}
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
      <AgentPortrait {palette} seat={color} appearance={look} fill transparent />
      <strong>{name}</strong>
      {#if current}
        {#key current}
          <TravelNotice visit={current} {palette} onfinish={() => current = undefined} />
        {/key}
      {/if}
    </div>
    <section>
      <h2>{pack.cityById[city].name}</h2>
      <p>{pack.regionNames[region]} · {affiliation}</p>
      {#each levels as level (level)}
        <button type="button" onclick={() => replay(level)}>Play {level}</button>
      {/each}
    </section>
  </div>
</main>

<style>
  main { height: 100vh; display: flex; flex-direction: column; padding: var(--space-6); }
  .controls { display: flex; gap: var(--space-3); margin-bottom: var(--space-6); }
  label { display: grid; flex: 1; gap: var(--space-1); font-size: var(--font-size-label); }
  select, button {
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    padding: var(--space-2) var(--space-3);
    text-transform: capitalize;
    cursor: pointer;
  }
  .desk {
    position: relative;
    flex: 1;
    background: url("../../../lib/passports/art/desk.webp") center/cover;
    box-shadow: inset 0 0 4rem var(--surface-desk);
  }
  .corner {
    position: absolute;
    width: min(15vw, 25vh);
    bottom: 10%;
    left: 6%;
    text-align: center;
    background: var(--surface-saffron) url("../../../lib/game/art/grain.svg");
    color: var(--ink-paper);
    box-shadow: var(--shadow-document);
  }
  section {
    position: absolute;
    top: 50%;
    right: 6%;
    translate: 0 -50%;
    min-width: 34%;
    display: grid;
    gap: var(--space-3);
    padding: var(--space-7);
    background: var(--surface-desk) url("../../../lib/game/art/grain.svg");
    box-shadow: var(--shadow-document);
    text-align: center;
  }
  h2 { font-family: var(--font-print); font-size: var(--font-size-hero); }
  button { font-size: var(--font-size-card-title); }
  button:hover { background-color: var(--surface-saffron); }
</style>
