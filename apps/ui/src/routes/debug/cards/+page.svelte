<script lang="ts">
  import { pack } from "@repo/game";
  import type { CityId, PassportColor, RegionId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import CityCard from "#lib/cards/CityCard.svelte";
  import { NO_MARKS } from "#lib/cards/cityCard.ts";
  import type { CardMarks, CityReport } from "#lib/cards/cityCard.ts";
  import { DEBUG_ENDPOINT_BY_SLUG, DEBUG_GROUP_BY_ID } from "#lib/debug/catalog.ts";
  import { isEditableTarget, stepItem } from "#lib/debug/keys.ts";
  import { REGION_TOKENS, SEAT_TOKENS } from "#lib/design/tokens.ts";
  import { loadPaintFonts, readPalette } from "#lib/scene/palette.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.cards;
  const group = DEBUG_GROUP_BY_ID[entry.group];

  let palette = $state<Palette>();
  let mapBase = $state.raw<HTMLImageElement>();
  onMount(async () => {
    const read = readPalette();
    const [loadedMap] = await Promise.all([loadMapBase(), loadPaintFonts(read)]);
    mapBase = loadedMap;
    palette = read;
  });

  const QUIET: CityReport = { agents: 1, surveillance: 0, safehouse: true, incident: false, team: null };
  const HOT: CityReport = { agents: 3, surveillance: 2, safehouse: false, incident: true, team: "soviet" };

  let featured = $state<CityId>("istanbul");
  let seat = $state<PassportColor>("green");
  let report = $state<"quiet" | "hot">("quiet");
  let on = $state({ here: false, shown: false, counted: false, ruledOut: false, target: false, report: false, locked: false });
  const marks = $derived<CardMarks>({
    here: on.here ? seat : null,
    shown: on.shown,
    counted: on.counted ? { place: 2, of: 3 } : null,
    ruledOut: on.ruledOut,
    target: on.target,
    report: on.report ? (report === "hot" ? HOT : QUIET) : null,
    locked: on.locked,
  });

  const TOGGLES: { key: keyof typeof on; label: string; rule: string }[] = [
    { key: "here", label: "Your pawn stands here", rule: "The card an unrecorded flight spends, and the only one Share Intel can hand over." },
    { key: "shown", label: "Shown at the gate", rule: "A commercial flight shows an Allied card and keeps it." },
    { key: "counted", label: "Clipped into a set", rule: "Three of a region identifies a target. Five of an allegiance assembles a team." },
    { key: "ruledOut", label: "Ruled out", rule: "Drawn while its region hides a target, so the target is somewhere else." },
    { key: "target", label: "The target", rule: "Turned over from under an objective when the teams move in." },
    { key: "report", label: "City report stapled on", rule: "What the city holds right now, so nobody has to find it on the map to know." },
    { key: "locked", label: "No use for this", rule: "Dimmed while the action being chosen cannot be paid with it." },
  ];

  const with_ = (marks: Partial<CardMarks>): CardMarks => ({ ...NO_MARKS, ...marks });
  const EXAMPLES: { title: string; note: string; city: CityId; marks: CardMarks }[] = [
    { title: "As dealt", note: "Name on a label, keypad on a key, region down the spine, allegiance as the watermark.", city: "paris", marks: NO_MARKS },
    { title: "Standing in it", note: "Your pin, in your colour.", city: "cairo", marks: with_({ here: "pink" }) },
    { title: "Shown at the gate", note: "Stamped, not spent.", city: "london", marks: with_({ shown: true }) },
    { title: "Clipped into a set", note: "Second of the three it takes.", city: "lagos", marks: with_({ counted: { place: 2, of: 3 } }) },
    { title: "Ruled out", note: "Wherever the target is, it is not here.", city: "warsaw", marks: with_({ ruledOut: true }) },
    { title: "The target", note: "Circled, and stamped so nobody argues.", city: "leningrad", marks: with_({ target: true }) },
    { title: "Quiet city", note: "One agent, and a safehouse to sleep in.", city: "bogota", marks: with_({ report: QUIET }) },
    { title: "Hot city", note: "Full of agents, watched twice, and it has already gone wrong once.", city: "hanoi", marks: with_({ report: HOT }) },
    { title: "No use for this", note: "The wrong region for the set being counted.", city: "sydney", marks: with_({ locked: true }) },
    { title: "Here, and counted", note: "Two marks that have to share the right-hand side.", city: "tokyo", marks: with_({ here: "white", counted: { place: 4, of: 5 } }) },
    { title: "Here, with a report", note: "The pin and the slip keep clear of each other.", city: "washington", marks: with_({ here: "black", report: QUIET }) },
    {
      title: "Everything at once",
      note: "The worst case: every mark the rules allow together.",
      city: "moscow",
      marks: with_({ here: "green", shown: true, counted: { place: 1, of: 3 }, target: true, report: HOT }),
    },
  ];

  const regions = (Object.keys(REGION_TOKENS) as RegionId[]).map((id) => ({
    id,
    label: REGION_TOKENS[id].label,
    cities: pack.cities.filter((city) => city.region === id),
  }));
  const orderedCities: readonly CityId[] = regions.flatMap((region) => region.cities.map((city) => city.id));
  const seats = Object.keys(SEAT_TOKENS) as PassportColor[];
  const name = (id: CityId) => pack.cities.find((city) => city.id === id)!.name;

  function handleKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      featured = stepItem(orderedCities, featured, -1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      featured = stepItem(orderedCities, featured, 1);
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<main {@attach feedback("CardsBoard", () => ({ featured, marks }))}>
  <header>
    <div class="crumb-row">
      <a class="crumb" href="/debug">/debug</a>
      <span class="sep" aria-hidden="true">/</span>
      <span class="group-pill">{group.code} · {group.label}</span>
      <span class="status-badge" data-status={entry.status}>IN PROGRESS</span>
    </div>
    <h1>City cards</h1>
    <p class="lede">
      The card is a piece cut out of the map on the desk, with the city where the pawn would stand. Nothing in Season 0 is ever stuck to a Player
      card, and there are no searches on them, so what a card carries here is the state of play, drawn as something a person at the desk would
      do to it.
    </p>
  </header>

  {#if palette && mapBase}
    <section class="bench" {@attach feedback("CardBench", () => ({ featured, marks }))}>
      <div class="featured">
        <CityCard {palette} {mapBase} city={featured} {marks} shownAt={340} />
      </div>
      <div class="controls">
        <h2>{name(featured)}, with</h2>
        <ul>
          {#each TOGGLES as toggle (toggle.key)}
            <li>
              <button type="button" aria-pressed={on[toggle.key]} onclick={() => (on[toggle.key] = !on[toggle.key])}>{toggle.label}</button>
              <p>{toggle.rule}</p>
              {#if toggle.key === "here" && on.here}
                <div class="choice" role="group" aria-label="Whose pin">
                  {#each seats as option (option)}
                    <button type="button" aria-pressed={seat === option} onclick={() => (seat = option)}>{SEAT_TOKENS[option].label}</button>
                  {/each}
                </div>
              {/if}
              {#if toggle.key === "report" && on.report}
                <div class="choice" role="group" aria-label="Which report">
                  <button type="button" aria-pressed={report === "quiet"} onclick={() => (report = "quiet")}>Quiet</button>
                  <button type="button" aria-pressed={report === "hot"} onclick={() => (report = "hot")}>Hot</button>
                </div>
              {/if}
            </li>
          {/each}
        </ul>
        <p class="quiet">Pick any card further down to put it here, or step through all {orderedCities.length} with ← / →.</p>
      </div>
    </section>

    <section>
      <h2>One of each circumstance</h2>
      <ul class="examples">
        {#each EXAMPLES as example (example.title)}
          <li {@attach feedback("CardExample", () => ({ title: example.title, city: example.city }))}>
            <CityCard {palette} {mapBase} city={example.city} marks={example.marks} shownAt={210} />
            <h3>{example.title}</h3>
            <p>{example.note}</p>
          </li>
        {/each}
      </ul>
    </section>

    {#each regions as region (region.id)}
      <section>
        <h2>{region.label} <span>{region.cities.length} cards</span></h2>
        <ul class="deck">
          {#each region.cities as city (city.id)}
            <li>
              <button type="button" class="pick" aria-pressed={featured === city.id} aria-label={`Put ${city.name} on the bench`} onclick={() => (featured = city.id)}>
                <CityCard {palette} {mapBase} city={city.id} shownAt={172} />
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {/if}
</main>

<style>
  main {
    max-width: 78rem;
    padding: 2rem 2.5rem 5rem;
  }

  .crumb-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    font-family: var(--font-typewriter);
    font-size: 0.75rem;
  }

  .crumb {
    color: var(--ink-muted);
    text-decoration: none;
  }

  .crumb:hover {
    color: var(--signal-attention);
  }

  .sep {
    color: var(--border-strong);
  }

  .group-pill {
    color: var(--ink-primary);
    letter-spacing: 0.04em;
  }

  .status-badge {
    margin-left: auto;
    padding: 0.18rem 0.55rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--signal-warning);
    background: color-mix(in srgb, var(--signal-warning) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--signal-warning) 45%, transparent);
  }

  h2,
  h3 {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  h1 {
    margin: 0.6rem 0 0;
    font-family: var(--font-display);
    font-size: 2.75rem;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .lede {
    max-width: 52rem;
    margin: 0.75rem 0 0;
    font-size: 1.125rem;
    line-height: 1.4;
  }

  section {
    margin-top: 2.5rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--border-strong);
  }

  h2 {
    font-size: 1.25rem;
  }

  h2 span {
    margin-left: 0.6rem;
    font-size: 0.875rem;
    color: var(--ink-muted);
  }

  h3 {
    margin-top: 0.75rem;
    font-size: 1rem;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .bench {
    display: grid;
    grid-template-columns: 340px minmax(0, 1fr);
    gap: 2.5rem;
    align-items: start;
  }

  .controls ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem 1.5rem;
    margin-top: 1rem;
  }

  .controls p,
  .examples p {
    margin: 0.35rem 0 0;
    font-size: 1rem;
    line-height: 1.4;
    color: var(--ink-muted);
  }

  .controls button {
    padding: 0.45rem 0.8rem;
    border: 1px solid var(--border-strong);
    background: transparent;
    font: inherit;
    font-size: 1rem;
    font-weight: 600;
    color: var(--ink-primary);
    cursor: pointer;
  }

  .controls button:hover {
    border-color: var(--signal-attention);
  }

  .controls button[aria-pressed="true"] {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .choice {
    display: flex;
    gap: 0.4rem;
    margin-top: 0.5rem;
  }

  .quiet {
    margin: 1.25rem 0 0;
    font-size: 1rem;
    color: var(--ink-muted);
  }

  .examples {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1.75rem 2rem;
    margin-top: 1.25rem;
  }

  .deck {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 1rem;
    margin-top: 1.25rem;
  }

  .pick {
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    outline: 2px solid transparent;
    outline-offset: 4px;
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .pick:hover {
    transform: translateY(-4px) rotate(-0.6deg);
  }

  .pick[aria-pressed="true"] {
    outline-color: var(--signal-attention);
  }
</style>
