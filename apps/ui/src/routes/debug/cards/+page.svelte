<script lang="ts">
  import { createMilestoneScenario, effectiveSurveillance, pack, PASSPORT_COLORS, type CityId, type PassportColor } from "@repo/game";
  import PlayingCard, { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { groups, infection, inspectionCopy, intensities, markReference, referenceStickers, type Card } from "#lib/cards/catalog.ts";
  import { NO_MARKS, type CardMarks } from "#lib/cards/cityCard.ts";
  import { loadCardStock, PrintFailures } from "#lib/cards/print.ts";
  import { isEditableTarget } from "#lib/debug/keys.ts";
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";

  import { editions, initialEditions, provideEditions, provideKeypads } from "#lib/cards/editions.ts";

  const decks = ["player", "threat"] as const;
  let prints = $state({ ...initialEditions });
  let issued = $state(false);
  let handSize = $state(false);
  provideEditions(() => prints);
  provideKeypads(() => issued);
  provideGuide();
  const failures = new PrintFailures();
  const assets = loadCardStock(failures);
  const marks = {
    here: "Here", shown: "Shown", counted: "Counted", ruledOut: "Ruled out",
    target: "Target", report: "Report", locked: "Locked",
  } satisfies Record<keyof CardMarks, string>;
  const keys = Object.keys(marks) as (keyof CardMarks)[];
  const { world } = createMilestoneScenario("october-play").state;
  let query = $state("");
  let picked = $state("");
  let reverse = $state(false);
  let stickers = $state<string[]>([]);
  let pin = $state<PassportColor>("green");
  let flags = $state<(keyof CardMarks)[]>([]);
  let intensity = $state(0);
  let gallery = $state<HTMLElement>();
  let details = $state<HTMLElement>();
  let inspector = $state<HTMLDialogElement>();

  const needle = $derived(query.toLowerCase().trim());
  const matches = $derived(groups.map((group) => ({
    ...group,
    cards: group.cards.filter((card) =>
      !needle || [card.id, card.source, card.title, inspectionCopy(card, false, issued),
        card.face.kind === "reference" && referenceStickers.map(s => s.title).join(" "),
        typeof card.back === "object" && card.back?.text, group.name,
        "city" in card.face && card.face.city && pack.regionNames[pack.cityById[card.face.city].region],
      ].some((field) => field && field.toLowerCase().includes(needle)),
    ),
  })));
  const visible = $derived(matches.filter((group) => group.cards.length));
  const cards = $derived(visible.flatMap((group) => group.cards));
  const selected = $derived(cards.find((item) => item.id === picked) ?? cards[0]);
  const active = $derived(picked && visible.find((group) => group.cards.includes(selected!))?.id);
  const item = $derived(selected && updated(selected));
  const text = $derived(item && inspectionCopy(item, reverse, issued));

  function updated(card: Card) {
    if (card.face.kind === "reference") return markReference(card, referenceStickers.filter(s => stickers.includes(s.title)));
    return card.face.kind === "infection" && card.face.city && intensity ? infection(card.face.city, intensity) : card;
  }

  function stateOf(card: Card): CardMarks {
    if (card.face.kind !== "city") return NO_MARKS;
    return {
      here: flags.includes("here") ? pin : null,
      shown: flags.includes("shown"),
      counted: flags.includes("counted") ? { place: 2, of: 3 } : null,
      ruledOut: flags.includes("ruledOut"),
      target: flags.includes("target"),
      report: flags.includes("report") ? report(card.face.city) : null,
      locked: flags.includes("locked"),
    };
  }

  function report(city: CityId) {
    const location = world.game!.locations[city];
    return {
      agents: location.agents, safehouse: location.safehouse, incident: location.incidents > 0,
      surveillance: effectiveSurveillance(world, city),
      team: Object.values(world.game!.teams).find((team) => team.city === city)?.affiliation ?? null,
    };
  }

  function select(id: string) {
    picked = id;
    reverse = false;
    details?.scrollTo(0, 0);
  }

  function jump(id: string) {
    select(visible.find((group) => group.id === id)?.cards[0]?.id ?? "");
    if (id) gallery?.querySelector(`[data-group="${id}"]`)?.scrollIntoView({ block: "start" });
    else if (gallery) gallery.scrollTop = 0;
  }

  function keydown(event: KeyboardEvent) {
    if (event.metaKey || event.altKey || event.ctrlKey || isEditableTarget(event.target)) return;
    if (!event.repeat && event.key.toLowerCase() === "f" && item?.back) reverse = !reverse;
  }
</script>

<svelte:window onkeydown={keydown} />

{#snippet controls()}
  <div class="tools">
    <button type="button" disabled={!item?.back} onclick={() => reverse = !reverse}>{reverse ? "Show front" : "Show back"} (F)</button>
    {#if item}<a href={`/debug/originals?id=${encodeURIComponent(item.source)}`}>Original ↗</a>{/if}
    {#if item?.copies && item.copies > 1}<span>{item.copies} copies</span>{/if}
  </div>
{/snippet}

<main>
  <div class="status">{@render printNotice(failures, ".focus")}</div>
  <nav aria-label="Card groups">
    <p>Read the edge in a fan and the effect at hand size. Inspect for full rules.</p>
    {#each decks as deck (deck)}
      <label>{deck === "player" ? "Player" : "Threat"}
        <select bind:value={prints[deck]}>
          {#each Object.entries(editions) as [value, title] (value)}<option {value}>{title}</option>{/each}
        </select>
      </label>
    {/each}
    <label><input type="checkbox" bind:checked={issued} /> Keypad stickers</label>
    <label><input type="checkbox" bind:checked={handSize} /> Hand size</label>
    <button type="button" onclick={() => { prints = { ...initialEditions }; issued = handSize = false; flags = []; reverse = false; }}>Reset prints</button>
    <input type="search" autocomplete="off" aria-label="Search cards" placeholder="Search cards" bind:value={query} oninput={() => jump("")} />
    <button type="button" aria-pressed={!active && !needle} onclick={() => { query = ""; jump(""); }}>
      {needle ? "Clear search" : "All cards"} <span>{cards.length}</span>
    </button>
    {#each matches as group (group.id)}
      <button type="button" aria-pressed={active === group.id} disabled={!group.cards.length} onclick={() => jump(group.id)}>
        {group.name} <span>{group.cards.length}</span>
      </button>
    {/each}
  </nav>

  {#await assets}
    <p>Loading cards…</p>
  {:then stock}
    <div class="gallery" bind:this={gallery}>
      {#each visible as group (group.id)}
        <section data-group={group.id}>
          <h2>{group.name}</h2>
          <div class="prints" class:handSize={handSize && group.id !== "references"} class:wide={group.id === "references"}>
            {#each group.cards as card (card.id)}
              <button
                type="button"
                class="tile"
                data-id={card.id}
                aria-pressed={selected === card}
                onclick={() => select(card.id)}
              >
                <PlayingCard {stock} card={updated(card)} marks={stateOf(card)} thumbnail="gallery" />
                <span>{card.title}{card.copies > 1 ? ` ×${card.copies}` : ""}</span>
              </button>
            {/each}
          </div>
        </section>
      {:else}
        <p>No matching cards.</p>
      {/each}
    </div>

    {#if item}
      <aside bind:this={details}>
        {@render controls()}
        <button type="button" class="focus" class:wide={item.face.kind === "reference"} aria-label="Enlarge card" onclick={() => inspector?.showModal()}>
          <PlayingCard {stock} card={item} marks={stateOf(item)} {reverse} />
        </button>
        <h2>{item.title}</h2>
        {#if item.face.kind === "reference"}
          <fieldset>
            <legend>Reference stickers</legend>
            {#each referenceStickers as sticker (sticker.title)}
              <label><input type="checkbox" bind:group={stickers} value={sticker.title} />{sticker.title}</label>
            {/each}
            <button type="button" onclick={() => stickers = referenceStickers.map(s => s.title)}>Apply all</button>
            <button type="button" disabled={!stickers.length} onclick={() => stickers = []}>Clear</button>
          </fieldset>
        {:else if item.face.kind === "city"}
          <fieldset>
            {#each keys as key (key)}
              <label><input type="checkbox" bind:group={flags} value={key} />{marks[key]}</label>
            {/each}
            <select aria-label="Pin color" bind:value={pin}>
              {#each PASSPORT_COLORS as color (color)}<option value={color}>{color}</option>{/each}
            </select>
            <button type="button" disabled={!flags.length} onclick={() => flags = []}>Clear</button>
          </fieldset>
          {#if flags.includes("report")}<small>Report from the October setup</small>{/if}
        {:else if item.face.kind === "infection" && item.face.city}
          <label>Starting intensity
            <select bind:value={intensity}>
              {#each intensities as level (level)}<option value={level}>{level}</option>{/each}
            </select>
          </label>
        {/if}
        {#key item.id + reverse}<RuleLinks card={item} {reverse} />{/key}
        <p>{text}</p>
        <small>{item.source}</small>
      </aside>
      <dialog bind:this={inspector} aria-label="Card inspection">
        <div class="closeup" class:wide={item.face.kind === "reference"}>
          <PlayingCard {stock} card={item} marks={stateOf(item)} {reverse} />
          <div>
            {@render printNotice(failures, ".tools button:enabled, .closeup button.close")}
            {@render controls()}
            <h2>{item.title}</h2>
            {#key text}<RuleLinks card={item} {reverse} /><p>{text}</p>{/key}
            <button class="close" type="button" onclick={() => inspector?.close()}>Close</button>
          </div>
        </div>
      </dialog>
    {/if}
  {/await}
</main>

<style>
  .status { grid-column: 1 / -1; }
  main { grid-template-rows: auto minmax(0, 1fr); display: grid; height: 100%; grid-template-columns: 14rem minmax(0, 1fr) 22rem; }
  nav, aside, .gallery { overflow: auto; padding: var(--space-4); scrollbar-width: thin; }
  nav, aside { background: var(--surface-chrome); }
  nav { padding: var(--space-3); }
  nav button { display: flex; width: 100%; justify-content: space-between; padding: var(--space-1-5) var(--space-2); }
  nav span, .tools { font-variant-numeric: tabular-nums; }
  nav button[aria-pressed="true"] { color: var(--signal-attention); background: var(--surface-desk); }
  input[type="search"] {
    width: 100%;
    padding: var(--space-2);
    margin-bottom: var(--space-2);
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
  }
  button:enabled, label, select, input[type="checkbox"] { cursor: pointer; }
  button:disabled { opacity: 0.45; }
  a, button:enabled:hover { color: var(--signal-attention); }
  h2 { font-size: var(--font-size-sheet-title); font-weight: 600; }
  nav p, nav label { margin-bottom: var(--space-2); font-size: var(--font-size-label); }
  nav select { min-width: 0; }
  .gallery { padding: var(--space-4) var(--space-5) var(--space-10); }
  section { scroll-margin-top: var(--space-3); }
  section + section { margin-top: var(--space-5); }
  .prints {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
    gap: var(--space-4) var(--space-3);
    margin-top: var(--space-3);
  }
  .prints.wide { grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }
  .prints.handSize { grid-template-columns: repeat(auto-fill, 7.25rem); }
  .tile { min-width: 0; display: grid; align-content: start; gap: var(--space-2); line-height: 1.2; }
  .tile[aria-pressed="true"] { color: var(--signal-attention); }
  .tile[aria-pressed="true"] :global(.playing-card) { outline: 2px solid currentColor; outline-offset: 2px; }
  aside { display: flex; flex-direction: column; gap: var(--space-3); }
  .focus { display: block; width: min(100%, 32vh); margin: 0 auto; cursor: zoom-in !important; }
  .focus.wide { width: 100%; }
  .tools, fieldset, label { display: flex; gap: var(--space-2); align-items: center; }
  .tools { justify-content: space-between; flex-wrap: wrap; }
  .tools button, fieldset button, select, .closeup button {
    background: var(--surface-desk);
    padding: var(--space-1) var(--space-2-5);
  }
  fieldset { flex-wrap: wrap; font-size: var(--font-size-control); gap: var(--space-2) var(--space-3); }
  input { accent-color: var(--signal-attention); }
  p { white-space: pre-line; line-height: 1.35; }
  small { color: var(--ink-muted); font-size: var(--font-size-label); }
  dialog {
    background: var(--surface-chrome);
    margin: auto;
    padding: var(--space-6);
    color: var(--ink-primary);
  }
  dialog::backdrop { background: var(--signal-attention-halo); }
  .closeup { display: grid; align-items: start; gap: var(--space-6); grid-template-columns: 62vh 22rem; }
  .closeup.wide { grid-template-columns: min(54vw, 72vh) 22rem; }
  .closeup:has(:global(.wide.missing)) { grid-template-columns: 64vw 22rem; }
  .closeup > div { display: flex; flex-direction: column; gap: var(--space-4); max-height: 87vh; }
  .closeup > div > :not(p) { flex: none; }
  .closeup p { overflow: auto; }
</style>
