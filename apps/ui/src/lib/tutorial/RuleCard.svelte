<script lang="ts">
  import { pack, type CityId, type ObjectiveView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Snippet } from "svelte";
  import CityMarker from "#lib/board/CityMarker.svelte";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import { paintCoverPipCanvas, type CoverPip } from "#lib/passports/passportData.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { notes, type Topic, type FieldNote, type Illustration } from "./topics.ts";

  let { topic, palette, controls, prompt, group, city, agents, goal }: {
    topic: Topic;
    palette: Palette;
    controls?: Snippet;
    prompt?: string;
    group?: number;
    city?: CityId;
    agents?: number;
    goal?: ObjectiveView["positions"][number];
  } = $props();
  const note: FieldNote = $derived(notes[topic]);
  const figure = $derived.by((): Illustration => {
    if (!goal?.required) return note.figure;
    const van = `van-${pack.cityById[goal.city].affiliation}` as const;
    return { kind: "city", city: goal.city, pieces: [...Array<typeof van>(goal.required).fill(van), "target"] };
  });
  const coverMarks: readonly { pip: Exclude<CoverPip, "empty">; label: string; detail: string }[] = [
    { pip: "discard", label: "Discard", detail: "1 Player card" },
    { pip: "liability", label: "Liability", detail: "This alias only" },
    { pip: "burned", label: "Burned", detail: "Lost permanently" },
  ];

  function paintPip(canvas: HTMLCanvasElement, pip: CoverPip) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot paint cover mark");
    paintCoverPipCanvas(ctx, palette, pip, canvas.width);
  }
</script>

<aside aria-label={note.title} data-ping={`guide-topic:${topic}`} {@attach feedback("RuleCard", () => ({ topic }))}>
  <PaperSheet {palette} stock="security" elevated>
    <div class="note">
      <h3><InlineSymbol id={note.symbol} {palette} />{note.title}</h3>
      {#if figure.kind === "regions"}
        <div class="map-key">
          <div class="badges">
            {#each pack.affiliations as id (id)}
              <span><InlineSymbol {id} />{palette.affiliation[id].label}<small>{{ allied: "Show card", neutral: "Discard card", soviet: "No service" }[id]}</small></span>
            {/each}
          </div>
          <div class="bands">
            {#each pack.regions as id (id)}
              <span><CityBadge region={id} size="xl" />{pack.regionNames[id]}</span>
            {/each}
          </div>
        </div>
      {:else if figure.kind === "opening"}
        <div class="triples">
          {#each [3, 2, 1] as count, i (count)}
            <div class={{ current: i === group }}>
              <strong>Cards {i * 3 + 1}–{i * 3 + 3}</strong>
              <span>{#each Array(count) as _, j (j)}<InlineSymbol id="agent" />{/each}</span>
              <b>{count} per city</b>
            </div>
          {/each}
        </div>
      {:else if figure.kind === "flights"}
        <div class="triples">
          {#each pack.affiliations as id (id)}
            <div>
              <span><InlineSymbol {id} />{palette.affiliation[id].label}</span>
              <b>{{ allied: "Show", neutral: "Discard", soviet: "No service" }[id]}</b>
            </div>
          {/each}
        </div>
      {:else if figure.kind === "teams-key"}
        <div class="teams-key">
          <div class="triples">
            {#each pack.affiliations as id (id)}
              <div>
                <span class="van"><InlineSymbol id={`van-${id}`} /></span>
                <b>{palette.affiliation[id].label} team</b>
                <small>{palette.affiliation[id].label} cities</small>
              </div>
            {/each}
          </div>
          <p class="banner">All three work for the CIA · Any player can use them</p>
        </div>
      {:else if figure.kind === "active-team"}
        <div class="active-team">
          <div class="stop">
            <div class="city"><CityMarker city="cairo" {palette} /></div>
            <span class="state inactive"><InlineSymbol id="van-allied" /> Inactive</span>
          </div>
          <b aria-hidden="true">→</b>
          <div class="stop">
            <div class="city"><CityMarker city="algiers" {palette} /></div>
            <span class="state active"><InlineSymbol id="van-allied" /> Active</span>
          </div>
        </div>
      {:else if figure.kind === "cover-marks"}
        <div class="triples marks">
          {#each coverMarks as item (item.pip)}
            <div>
              <canvas width="96" height="96" aria-hidden="true" {@attach (c) => paintPip(c, item.pip)}></canvas>
              <b>{item.label}</b>
              <small>{item.detail}</small>
            </div>
          {/each}
        </div>
      {:else if figure.kind === "steps"}
        <div class="steps">
          {#each figure.steps as step, i (step.label)}
            {#if i}<b aria-hidden="true">→</b>{/if}
            <span><InlineSymbol id={step.symbol} {palette} copies={step.copies} />{step.label}</span>
          {/each}
        </div>
      {:else if figure.kind === "city"}
        <div class="example">
          <div class="city"><CityMarker city={city ?? figure.city} {palette} /></div>
          <div class="pieces">
            {#each agents === undefined ? figure.pieces : Array<"agent">(agents).fill("agent") as id, i (i)}
              <InlineSymbol {id} labeled />
            {/each}
          </div>
        </div>
      {/if}
      <ul>
        {#if prompt}<li>{prompt}</li>{/if}
        {#each note.points as point (point)}
          <li>{point}</li>
        {/each}
      </ul>
      {#if controls}<footer>{@render controls()}</footer>{/if}
    </div>
  </PaperSheet>
</aside>

<style>
  aside { width: 100%; text-align: left; font-family: var(--font-ui); font-size: var(--font-size-body);
    font-weight: 400; line-height: 1.24; letter-spacing: normal; white-space: normal; text-transform: none; }
  .note { border-top: 0.25rem solid var(--surface-lagoon); padding: var(--space-3) var(--space-4); display: grid; gap: var(--space-2); align-content: start; }
  h3 { display: flex; align-items: center; gap: var(--space-2); font-family: var(--font-display);
    font-size: var(--font-size-overlay-title); font-weight: 800; text-transform: uppercase; line-height: 1.05; }
  .map-key, .triples, .steps, .example, .teams-key, .active-team { background: var(--surface-map-margin); border-block: 1px solid var(--border-paper); }
  .teams-key .triples { border-block: 0; }
  .banner { border-top: 1px solid var(--border-paper); padding: var(--space-1) var(--space-2); text-align: center;
    font-size: var(--font-size-label); font-weight: 600; color: var(--ink-stamp-allied); }
  .map-key { padding: var(--space-2); position: relative; }
  .badges, .bands, .triples { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-1); }
  span { display: flex; align-items: center; gap: var(--space-1); font-weight: 600; }
  .badges { padding-bottom: var(--space-2); border-bottom: 1px solid var(--border-paper); }
  .badges span { display: grid; grid-template-columns: auto 1fr; row-gap: 0; }
  .badges :global(.sym) { grid-row: span 2; font-size: var(--font-size-sheet-title); }
  small { font-size: var(--font-size-label); font-weight: 400; }
  .bands { margin-top: var(--space-2); }
  .bands span { font-size: var(--font-size-label); font-weight: 500; }
  .steps, .example, .triples > div, .active-team { display: flex; align-items: center; justify-content: space-evenly; }
  .steps { padding: var(--space-2) var(--space-1); }
  .steps span, .triples > div { flex-direction: column; text-align: center; }
  .steps span { font-size: var(--font-size-label); }
  .steps :global(.sym), .steps :global(.cards), .pieces, .van :global(.sym) { font-size: var(--font-size-overlay-title); }
  .triples { font-variant-numeric: tabular-nums; }
  .triples > div { padding: var(--space-2) var(--space-1); gap: var(--space-1); }
  .triples strong { font-size: var(--font-size-label); font-weight: 500; }
  .triples .current { background: var(--surface-saffron); }
  .marks canvas { width: 2.25rem; height: 2.25rem; }
  .active-team { padding: var(--space-1-5) var(--space-2); gap: var(--space-2); }
  .stop { display: grid; justify-items: center; gap: var(--space-1); }
  .stop .city { width: 9.5rem; }
  .state { font-size: var(--font-size-label); padding: var(--space-0-5) var(--space-2); border-radius: 0.2rem; }
  .state.inactive { background: var(--surface-manila-deep); color: var(--ink-paper-muted); }
  .state.active { background: var(--surface-saffron); color: var(--ink-paper); }
  .example { justify-content: center; }
  .city { width: 11rem; }
  .pieces { display: flex; gap: var(--space-1); }
  ul { display: grid; gap: var(--space-1); padding: 0; }
  li { display: grid; grid-template-columns: 0.4rem 1fr; gap: var(--space-2); }
  li::before { content: ""; background: var(--ink-stamp-soviet); height: 0.4rem; margin-top: var(--space-2); }
  footer { border-top: 1px solid var(--border-paper); padding-top: var(--space-2); display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
  @container campaign (width < 84rem) or (height < 49rem) {
    .note { padding: var(--space-2); gap: var(--space-1) var(--space-3); }
    .note:has(footer) { grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); }
    .note:has(footer):has(.map-key) { grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr); }
    .note:has(footer):has(.teams-key) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    h3 { font-size: var(--font-size-sheet-title); }
    .note:has(footer) > div { grid-column: 1; align-self: center; }
    .note:has(footer) ul { grid-column: 2; grid-row: 1 / 3; align-self: center; font-size: var(--font-size-label); }
    .map-key { padding-block: var(--space-1); }
    .badges, .bands { grid-template-columns: repeat(auto-fit, minmax(max(30%, 6rem), 1fr)); }
    .badges { padding-bottom: var(--space-1); }
    .bands { margin-top: var(--space-1); }
    .teams-key { font-size: var(--font-size-label); }
    .city, .stop .city { width: min(7.5rem, 14cqw); }
    .steps, .triples > div { padding-block: var(--space-1); }
    footer { grid-column: 1 / -1; position: sticky; bottom: 0; padding-top: var(--space-1); row-gap: var(--space-1); background: var(--surface-manila); }
  }
  /* A card in a narrow column reads top to bottom. */
  @container lesson (width < 24rem) {
    .note.note:has(footer) { grid-template-columns: minmax(0, 1fr); }
    .note.note:has(footer) > div, .note.note:has(footer) ul { grid-area: auto; }
  }
</style>
