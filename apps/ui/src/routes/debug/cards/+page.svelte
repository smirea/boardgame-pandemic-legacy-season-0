<script lang="ts">
  import { pack } from "@repo/game";
  import type { CityId, PassportColor, RegionId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import CityCard from "#lib/cards/CityCard.svelte";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import type { DeckArtSet, DeckCardKind } from "#lib/cards/deckCards.ts";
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
  let deckArt = $state.raw<DeckArtSet>({});
  onMount(async () => {
    const read = readPalette();
    const [loadedMap, eventAirlift, escalationAlert, satelliteOrbit, symptomMemory] = await Promise.all([
      loadMapBase(),
      loadImageAsset("/art/cards/event-airlift.webp").catch(() => undefined),
      loadImageAsset("/art/cards/escalation-alert.webp").catch(() => undefined),
      loadImageAsset("/art/cards/satellite-orbit.webp").catch(() => undefined),
      loadImageAsset("/art/cards/symptom-memory.webp").catch(() => undefined),
      loadPaintFonts(read),
    ]);
    mapBase = loadedMap;
    deckArt = { eventAirlift, escalationAlert, satelliteOrbit, symptomMemory };
    palette = read;
  });

  const SEASON_DECK_SAMPLES: {
    kind: DeckCardKind;
    heading: string;
    note: string;
    city?: CityId;
    region?: RegionId;
    seat?: PassportColor;
    title?: string;
    code?: string;
    body?: string;
    timing?: string;
  }[] = [
    {
      kind: "threat",
      heading: "Threat Card (Moscow)",
      note: "Black border, inverted map crop, and bottom red Exposure clause — immediately distinct from Player cards.",
      city: "moscow",
      title: "Recognized",
      body: "Players in Europe or Africa not in a safehouse each lose 1 cover.",
    },
    {
      kind: "event",
      heading: "Matchbook Event (Airlift)",
      note: "Folded 1962 matchbook cover with Grok 2D woodcut artwork, striker-strip footing, and out-of-turn play rule.",
      title: "Airlift",
      body: "Move a pawn to any city or move a team to any city.",
      timing: "Play any time. Not an action.",
    },
    {
      kind: "escalation",
      heading: "Escalation Card",
      note: "Crimson-hatched header, canonical 3-step procedure, and Grok 1962 halftone spy woodcut matching player/escalation.",
    },
    {
      kind: "satellite",
      heading: "Satellite Launch (Europe)",
      note: "Box 0008 orbital porthole card shuffled into the Player deck, pairing region pattern with the inline Surveillance Eye symbol.",
      region: "europe",
    },
    {
      kind: "symptom",
      heading: "MEDUSA Symptom (Memory Loss)",
      note: "Clinical olive-green lab record card with Grok medical woodcut; permanently occupies a hand slot once contracted.",
      title: "Memory Loss",
      body: "Cannot be discarded. Counts toward hand limit while in hand.",
    },
    {
      kind: "operations",
      heading: "Operations Card (62)",
      note: "Pinned dossier mission slip with objective code, target procedure, and Allied/Neutral clearance footer.",
      code: "62",
      title: "Acquire Sabik's Intel",
      body: "Move an active Allied or Neutral team into the identified target city and execute Acquire Targets.",
    },
    {
      kind: "temp-alias",
      heading: "Temporary Alias (Prologue)",
      note: "Cream manila clearance pass issued before permanent leather passports enter play in January.",
      title: "Field Courier",
      body: "When you Drive/Ferry to an Allied city, you may move 1 additional connected city.",
    },
    {
      kind: "reference",
      heading: "Player Reference Card",
      note: "Landscape 2-column 1962 actions card with inline action glyphs matching original printed scan REF-01.",
      seat: "green",
    },
  ];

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
    { title: "As dealt", note: "Name on a label, keypad on a key, region down the spine, allegiance medallion beside the region.", city: "paris", marks: NO_MARKS },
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
    <h1>Cards &amp; Deck Typography</h1>
    <p class="lede">
      City cards are cut directly out of the world map on the desk so each card shows the exact coast your agent stands on, marked with physical
      table marks. Below them sit all eight non-city Season 0 deck archetypes: Threat, matchbook Event, Escalation, Recon Satellite, MEDUSA Symptom,
      Operations, Temporary Alias, and Player Reference.
    </p>
  </header>

  {#if palette && mapBase}
    <section class="bench" {@attach feedback("CardBench", () => ({ featured, marks }))}>
      <div class="featured">
        <CityCard {palette} {mapBase} city={featured} {marks} size="3xl" fill />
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

    <section {@attach feedback("SeasonDeckSamples", () => ({ count: SEASON_DECK_SAMPLES.length }))}>
      <h2>Season 0 Non-City Deck Archetypes <span>{SEASON_DECK_SAMPLES.length} card classes</span></h2>
      <ul class="examples deck-samples">
        {#each SEASON_DECK_SAMPLES as sample (sample.heading)}
          <li
            class:landscape={sample.kind === "reference"}
            {@attach feedback("DeckCardSample", () => ({ kind: sample.kind, heading: sample.heading }))}
          >
            <DeckCard
              {palette}
              {mapBase}
              art={deckArt}
              kind={sample.kind}
              city={sample.city}
              region={sample.region}
              seat={sample.seat}
              title={sample.title}
              code={sample.code}
              body={sample.body}
              timing={sample.timing}
              size={sample.kind === "reference" ? "4xl" : "xl"}
            />
            <h3>{sample.heading}</h3>
            <p>{sample.note}</p>
          </li>
        {/each}
      </ul>
    </section>

    <section>
      <h2>One of each circumstance</h2>
      <ul class="examples">
        {#each EXAMPLES as example (example.title)}
          <li {@attach feedback("CardExample", () => ({ title: example.title, city: example.city }))}>
            <CityCard {palette} {mapBase} city={example.city} marks={example.marks} size="xl" fill />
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
                <CityCard {palette} {mapBase} city={city.id} size="lg" fill />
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
    padding: var(--space-8) var(--space-10) var(--space-20);
  }

  .crumb-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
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
    padding: var(--space-0-5) var(--space-2);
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
    margin: var(--space-2-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-poster);
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .lede {
    max-width: 52rem;
    margin: var(--space-3) 0 0;
    font-size: var(--font-size-card-title);
    line-height: 1.4;
  }

  section {
    margin-top: var(--space-10);
    padding-top: var(--space-6);
    border-top: 1px solid var(--border-strong);
  }

  h2 {
    font-size: var(--font-size-sheet-title);
  }

  h2 span {
    margin-left: var(--space-2-5);
    font-size: var(--font-size-body);
    color: var(--ink-muted);
  }

  h3 {
    margin-top: var(--space-3);
    font-size: var(--font-size-card-title);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .bench {
    display: grid;
    grid-template-columns: var(--card-width-3xl) minmax(0, 1fr);
    gap: var(--space-10);
    align-items: start;
  }

  .controls ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4) var(--space-6);
    margin-top: var(--space-4);
  }

  .controls p,
  .examples p {
    margin: var(--space-1-5) 0 0;
    font-size: var(--font-size-body);
    line-height: 1.4;
    color: var(--ink-muted);
  }

  .controls button {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--border-strong);
    background: transparent;
    font: inherit;
    font-size: var(--font-size-button);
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
    gap: var(--space-1-5);
    margin-top: var(--space-2);
  }

  .quiet {
    margin: var(--space-5) 0 0;
    font-size: var(--font-size-body);
    color: var(--ink-muted);
  }

  .examples {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-7) var(--space-8);
    margin-top: var(--space-5);
  }

  .deck-samples .landscape {
    grid-column: span 2;
  }

  .deck {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-4);
    margin-top: var(--space-5);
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
