<script lang="ts">
  import type { RegionId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { DEBUG_ENDPOINT_BY_SLUG, DEBUG_GROUP_BY_ID } from "#lib/debug/catalog.ts";
  import { isEditableTarget, stepItem } from "#lib/debug/keys.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { AFFILIATION_TOKENS, REGION_TOKENS, SEAT_TOKENS } from "#lib/design/tokens.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.tone;
  const group = DEBUG_GROUP_BY_ID[entry.group];

  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DEVICES = ["iris", "blinds", "split", "rings"] as const;
  const FIELDS = ["red", "blue", "yellow", "green", "orange", "ink"] as const;
  const cards = MONTHS.map((month, index) => ({
    month,
    device: DEVICES[index % DEVICES.length]!,
    field: FIELDS[index % FIELDS.length]!,
  }));
  let playing = $state<string | null>(null);

  const regions = Object.entries(REGION_TOKENS) as [RegionId, (typeof REGION_TOKENS)[RegionId]][];
  const affiliations = Object.values(AFFILIATION_TOKENS);
  const seats = Object.values(SEAT_TOKENS);
  const signals = [
    ["Espionage", "--signal-espionage"],
    ["Classified", "--signal-classified"],
    ["Medusa", "--signal-medusa"],
    ["Blueprint", "--signal-blueprint"],
    ["Attention", "--signal-attention"],
    ["Positive", "--signal-positive"],
  ] as const;
  const papers = [
    ["Map margin", "--surface-map-margin"],
    ["Map land", "--surface-map-land"],
    ["Map ocean", "--surface-map-ocean"],
    ["Manila", "--surface-manila"],
    ["Security paper", "--surface-security-paper"],
    ["Allied passport", "--surface-passport-allied"],
    ["Neutral passport", "--surface-passport-neutral"],
    ["Soviet passport", "--surface-passport-soviet"],
  ] as const;

  const TYPE_STEPS = [
    { key: "xs", label: "xs · 0.75rem" },
    { key: "sm", label: "sm · 0.875rem" },
    { key: "base", label: "base · 1rem" },
    { key: "lg", label: "lg · 1.125rem" },
    { key: "xl", label: "xl · 1.25rem" },
    { key: "2xl", label: "2xl · 1.5rem" },
    { key: "3xl", label: "3xl · 1.875rem" },
  ] as const;

  const REGISTER = [
    {
      moment: "A move that is not allowed",
      flat: "Invalid move. Cities are not connected.",
      wry: "No road, no rail, no friendly pilot. Pick somewhere you can actually get to.",
      parody: "Whoa there, secret agent man! That city is a total no-go!",
    },
    {
      moment: "An agent is exposed",
      flat: "Cover reduced by 1.",
      wry: "Somebody in Prague now knows your face. Try to keep the others.",
      parody: "Uh-oh! Looks like somebody blew their cover... literally!",
    },
    {
      moment: "Ending a turn",
      flat: "End turn",
      wry: "That will do. Pass the file.",
      parody: "Another turn in the bag, hotshot!",
    },
    {
      moment: "A month is lost",
      flat: "Game over. You lose.",
      wry: "Washington will want this in writing. You have until morning.",
      parody: "Mission failed! Better luck next time, double-oh-nothing!",
    },
  ];

  const REFERENCES = [
    ["Title sequences of the early 1960s", "Flat saturated fields, cut-paper shapes, type that moves like an object. The month cards come from here."],
    ["The Ipcress File, 1965", "Offices, lamps, things seen past other things. The desk and its lighting."],
    ["Charade, 1963", "Wit that never stops the plot. The register of every line a character speaks."],
    ["The Spy Who Came in from the Cold, 1965", "The weight. What a burned agent or a destroyed card should feel like."],
    ["Painted film posters of the period", "Hard key light, strong silhouettes, a single signature prop. The portraits."],
    ["Jazz record sleeves of the period", "Condensed type, tight crops, two colours and black. The cards and dossiers."],
    ["Spy spoofs of 1966 and after", "The line. Catchphrases, winks at the audience and gadgets as jokes are all on the far side of it."],
  ];

  function handleKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) return;
    if (event.key === "Escape" && playing !== null) {
      playing = null;
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      playing = playing === null ? MONTHS.at(-1)! : stepItem(MONTHS, playing, -1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      playing = playing === null ? MONTHS[0]! : stepItem(MONTHS, playing, 1);
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<svg class="defs" aria-hidden="true"><defs><RegionPatternDefs prefix="tone" /></defs></svg>

<main {@attach feedback("ToneBoard", () => ({ playing }))}>
  <header>
    <div class="crumb-row">
      <a class="crumb" href="/debug">/debug</a>
      <span class="sep" aria-hidden="true">/</span>
      <span class="group-pill">{group.code} · {group.label}</span>
      <span class="status-badge" data-status={entry.status}>IN PROGRESS</span>
    </div>
    <h1>{entry.title}</h1>
    <p class="lede">{entry.summary}</p>
  </header>

  <section>
    <h2>Month title cards</h2>
    <p class="note">Each month opens on one of these, full screen, before the desk. Four devices and six fields make twelve cards. Click one to play its device.</p>
    <div class="cards">
      {#each cards as card, index (card.month)}
        <button
          type="button"
          class="card field-{card.field} device-{card.device}"
          class:playing={playing === card.month}
          onclick={() => (playing = playing === card.month ? null : card.month)}
          {@attach feedback("MonthCard", () => ({ month: card.month, device: card.device }))}
        >
          <span class="shape" aria-hidden="true"></span>
          <span class="words">
            <span class="number">{String(index + 1).padStart(2, "0")}</span>
            <span class="month">{card.month}</span>
            <span class="year">Nineteen sixty-two</span>
          </span>
        </button>
      {/each}
    </div>
  </section>

  <section>
    <h2>Colour under the lamp</h2>
    <p class="note">Saturated print in a dim room. Every swatch is a live token, shown flat on the left and lit on desk wood on the right.</p>
    <div class="light">
      {#each [false, true] as lit (lit)}
        <div class="board" class:lit>
          <div class="row">
            {#each regions as [id, region] (id)}
              <figure>
                <svg viewBox="0 0 64 44" aria-hidden="true"><rect width="64" height="44" rx="6" fill="url(#tone-{region.patternId})" /></svg>
                <figcaption>{region.label}</figcaption>
              </figure>
            {/each}
          </div>
          <div class="row">
            {#each affiliations as affiliation (affiliation.label)}
              <figure><span class="chip round" style:background="var({affiliation.colorToken})"></span><figcaption>{affiliation.label}</figcaption></figure>
            {/each}
            {#each seats as seat (seat.label)}
              <figure>
                <span class="chip round" style:background="var({seat.colorToken})" style:border={seat.rimToken ? `2px solid var(${seat.rimToken})` : null}></span>
                <figcaption>{seat.label} seat</figcaption>
              </figure>
            {/each}
          </div>
          <div class="row">
            {#each signals as [label, token] (token)}
              <figure><span class="chip" style:background="var({token})"></span><figcaption>{label}</figcaption></figure>
            {/each}
          </div>
          <div class="row">
            {#each papers as [label, token] (token)}
              <figure><span class="chip" style:background="var({token})"></span><figcaption>{label}</figcaption></figure>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  </section>

  <section>
    <h2>Type scale</h2>
    <p class="note">
      Base 16px, whole rem fractions via <code>--font-size-*</code> tokens in <code>theme.css</code>, floor <code>0.75rem</code> (<code>xs</code>).
    </p>
    <div class="type">
      {#each [["Display", "display", "MOSCOW · EYES ONLY"], ["Reading", "ui", "Somebody in Prague now knows your face."], ["Typewriter", "typewriter", "SUBJECT: Hargreave, Simone"]] as const as [name, face, sample] (face)}
        <div class="face">
          <h3>{name}</h3>
          {#each TYPE_STEPS as step (step.key)}
            <p class="specimen {face}" data-size={step.key}>
              <span class="px">{step.label}</span><span class="sample">{sample}</span>
            </p>
          {/each}
        </div>
      {/each}
    </div>
  </section>

  <section>
    <h2>The register: wry competence</h2>
    <p class="note">People who are good at a dangerous job and dry about it. Never a wink at the audience. The middle column is the target.</p>
    <table>
      <thead>
        <tr><th>Moment</th><th>Flat</th><th class="target">Wry competence</th><th>Parody</th></tr>
      </thead>
      <tbody>
        {#each REGISTER as line (line.moment)}
          <tr><th>{line.moment}</th><td>{line.flat}</td><td class="target">{line.wry}</td><td class="over">{line.parody}</td></tr>
        {/each}
      </tbody>
    </table>
    <div class="camp">
      <div>
        <h3>Where the camp lives</h3>
        <ul>
          <li>Month title cards and character introductions</li>
          <li>The names of gadgets, covers and aliases</li>
          <li>Captions, stamps and margin notes</li>
          <li>How the desk acknowledges small input</li>
        </ul>
      </div>
      <div>
        <h3>Where it stops</h3>
        <ul>
          <li>Rules text and anything that explains a cost</li>
          <li>An agent burned, a card destroyed, a month lost</li>
          <li>The story as printed: it is adapted to, never rewritten</li>
          <li>Any line that would only be funny to someone outside the room</li>
        </ul>
      </div>
    </div>
  </section>

  <section>
    <h2>Characters</h2>
    <ul class="rules">
      <li>Cast the way a 1962 spy film cast its world: every face belongs to the place and the year the story puts it in.</li>
      <li>Recognisable as a silhouette before any detail. One signature prop each, and it is always in frame.</li>
      <li>Caricature, a little: a jaw, a hat, a posture pushed one step. Never a cartoon, never a joke at the character's expense.</li>
      <li>Painted, not photographed: flat poster colour, one hard key light, deep shadow on the far side of the face.</li>
    </ul>
  </section>

  <section>
    <h2>Where the look is taken from</h2>
    <dl>
      {#each REFERENCES as [source, take] (source)}
        <dt>{source}</dt>
        <dd>{take}</dd>
      {/each}
    </dl>
  </section>
</main>

<style>
  .defs {
    position: absolute;
    width: 0;
    height: 0;
  }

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
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  h3 {
    font-size: var(--font-size-sm);
  }

  h1 {
    margin: var(--space-2-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-5xl);
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .lede {
    margin: var(--space-3) 0 0;
    font-size: var(--font-size-lg);
    line-height: 1.4;
  }

  section {
    margin-top: var(--space-12);
    padding-top: var(--space-6);
    border-top: 1px solid var(--border-strong);
  }

  h2 {
    font-size: var(--font-size-sheet-title);
    font-weight: 700;
    color: var(--ink-primary);
  }

  .note {
    max-width: 52rem;
    margin: var(--space-2) 0 var(--space-5);
    font-size: var(--font-size-base);
    line-height: 1.45;
    color: var(--ink-muted);
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-4);
  }

  .card {
    --field: var(--signal-espionage);
    --shape: var(--surface-manila);
    --type: var(--surface-manila);
    position: relative;
    display: grid;
    align-content: end;
    aspect-ratio: 16 / 10;
    padding: var(--space-4) var(--space-4);
    border: 0;
    background: var(--field);
    color: var(--type);
    text-align: left;
    cursor: pointer;
    overflow: clip;
  }

  .field-blue {
    --field: var(--surface-passport-neutral);
    --shape: var(--signal-attention);
  }

  .field-yellow {
    --field: var(--signal-attention);
    --shape: var(--ink-paper);
    --type: var(--ink-paper);
  }

  .field-green {
    --field: var(--surface-passport-allied);
    --shape: var(--signal-classified);
  }

  .field-orange {
    --field: var(--signal-classified);
    --shape: var(--ink-paper);
    --type: var(--ink-paper);
  }

  .field-ink {
    --field: var(--ink-paper);
    --shape: var(--signal-espionage);
  }

  .shape {
    position: absolute;
    inset: 0;
    transition: clip-path var(--duration-deliberate) var(--ease-mechanical), transform var(--duration-deliberate) var(--ease-mechanical);
  }

  .device-iris .shape {
    background: var(--shape);
    clip-path: circle(34% at 74% 36%);
  }

  .device-iris.playing .shape {
    clip-path: circle(140% at 74% 36%);
  }

  .device-blinds .shape {
    background: repeating-linear-gradient(-24deg, var(--shape) 0 7%, transparent 7% 14%);
    clip-path: inset(0 0 0 46%);
  }

  .device-blinds.playing .shape {
    clip-path: inset(0);
  }

  .device-split .shape {
    background: var(--shape);
    clip-path: polygon(58% 0, 100% 0, 100% 100%, 44% 100%);
  }

  .device-split.playing .shape {
    clip-path: polygon(12% 0, 100% 0, 100% 100%, -2% 100%);
  }

  .device-rings .shape {
    background: repeating-radial-gradient(circle at 78% 30%, var(--shape) 0 5%, transparent 5% 10%);
    clip-path: circle(40% at 78% 30%);
  }

  .device-rings.playing .shape {
    clip-path: circle(150% at 78% 30%);
  }

  /* The words sit on a block of the field colour, so a device can cross the whole card without crossing them out. */
  .words {
    position: relative;
    display: grid;
    justify-self: start;
    margin: calc(-1 * var(--space-1-5)) calc(-1 * var(--space-2-5));
    padding: var(--space-1-5) var(--space-2-5);
    background: var(--field);
  }

  .number,
  .month,
  .year {
    font-family: var(--font-display);
    text-transform: uppercase;
  }

  .number {
    font-size: var(--font-size-base);
    font-weight: 700;
    letter-spacing: 0.2em;
  }

  .month {
    font-size: var(--font-size-4xl);
    font-weight: 800;
    line-height: 0.95;
    letter-spacing: 0.01em;
  }

  .year {
    margin-top: var(--space-1);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-sm);
    font-weight: 700;
    letter-spacing: 0.08em;
  }

  .light {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
  }

  .board {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5);
    background: var(--surface-chrome);
  }

  .board.lit {
    background:
      radial-gradient(ellipse at 28% 20%, color-mix(in srgb, var(--light-lamp) 46%, transparent), transparent 62%),
      linear-gradient(color-mix(in srgb, var(--light-room) 34%, transparent), color-mix(in srgb, var(--light-room) 34%, transparent)),
      var(--surface-desk-wood);
  }

  .lit svg,
  .lit .chip {
    box-shadow: 3px 5px 0 color-mix(in srgb, var(--surface-desk-wood-grain) 70%, transparent);
  }

  .row {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: var(--space-3);
  }

  figure {
    display: grid;
    align-content: start;
    gap: var(--space-1-5);
    margin: 0;
  }

  figure svg,
  .chip {
    display: block;
    width: 100%;
    max-width: 4rem;
    height: 2.75rem;
    border-radius: 6px;
  }

  .chip.round {
    width: 2.75rem;
    border-radius: 50%;
  }

  figcaption {
    font-size: var(--font-size-body);
    font-weight: 600;
    line-height: 1.2;
  }

  .type {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-8);
  }

  .specimen {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    margin: var(--space-2) 0 0;
    line-height: 1.25;
  }

  .specimen.display {
    font-family: var(--font-display);
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .specimen.ui {
    font-family: var(--font-ui);
    font-weight: 500;
  }

  .specimen.typewriter {
    font-family: var(--font-typewriter);
    font-weight: 700;
  }

  .specimen[data-size="xs"] { font-size: var(--font-size-xs); }
  .specimen[data-size="sm"] { font-size: var(--font-size-sm); }
  .specimen[data-size="base"] { font-size: var(--font-size-base); }
  .specimen[data-size="lg"] { font-size: var(--font-size-lg); }
  .specimen[data-size="xl"] { font-size: var(--font-size-xl); }
  .specimen[data-size="2xl"] { font-size: var(--font-size-2xl); }
  .specimen[data-size="3xl"] { font-size: var(--font-size-3xl); }

  .px {
    flex: none;
    width: 7.5rem;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 400;
    letter-spacing: 0;
    color: var(--ink-muted);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--font-size-base);
    line-height: 1.4;
  }

  th,
  td {
    padding: var(--space-3) var(--space-3-5);
    border-bottom: 1px solid var(--border-subtle);
    text-align: left;
    vertical-align: top;
  }

  thead th {
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  tbody th {
    width: 11rem;
    font-weight: 600;
    color: var(--ink-muted);
  }

  .target {
    background: var(--wash-subtle);
    font-weight: 600;
  }

  thead .target {
    color: var(--signal-attention);
  }

  .over {
    color: var(--ink-muted);
    text-decoration: line-through;
    text-decoration-color: var(--signal-espionage);
  }

  .camp {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-12);
    margin-top: var(--space-7);
  }

  ul {
    margin: var(--space-2-5) 0 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--border-subtle);
    font-size: var(--font-size-base);
    line-height: 1.4;
  }

  .rules {
    max-width: 56rem;
  }

  dl {
    display: grid;
    grid-template-columns: 19rem minmax(0, 1fr);
    gap: 0;
    margin: var(--space-4) 0 0;
    font-size: var(--font-size-base);
    line-height: 1.4;
  }

  dt,
  dd {
    margin: 0;
    padding: var(--space-2-5) 0;
    border-bottom: 1px solid var(--border-subtle);
  }

  dt {
    font-weight: 600;
  }

  dd {
    color: var(--ink-muted);
  }
</style>
