<script lang="ts">
  import { pack, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import { readingMoments } from "#lib/session/presentation.ts";
  import { briefingCopy, readingTitle } from "./digital.ts";
  import ReadingPrint from "./ReadingPrint.svelte";

  let { campaign, palette }: { campaign: PlayerView["campaign"]; palette: Palette } = $props();
  let query = $state("");
  let selected = $state<string>();
  let list: HTMLElement;
  const entries = $derived(campaign.readings.flatMap(entry =>
    readingMoments(entry, campaign.pearlDoor41Placed).filter(moment => moment.kind === "reading")
      .map(({ reading, line }) => {
        const copy = briefingCopy(reading, line, true);
        const title = copy?.title ?? readingTitle(reading);
        const month = pack.monthNames[reading.month]!;
        const excerpt = (copy ? copy.quote ?? copy.detail ?? copy.photo?.caption ?? "" : reading.text).replace(/^\[FRONT\]\s*/, "").replace(/\s+/g, " ");
        const text = [month, title, copy?.subtitle, copy?.photo?.caption, copy?.detail, excerpt].join(" ").replace(/\s+/g, " ").toLowerCase();
        const lead = excerpt.split(" ", 9).join(" ");
        return { key: reading.id + "/" + line, reading, line, month, title, excerpt: lead === excerpt ? lead : lead + "…", text };
      })).reverse());
  const term = $derived(query.trim().toLowerCase());
  const matches = $derived(entries.filter(entry => entry.text.includes(term)));
  const groups = $derived(Map.groupBy(matches, entry => entry.month));
  const current = $derived(matches.find(entry => entry.key === selected) ?? matches[0]);

  function jump(month: typeof pack.monthNames[number]) {
    selected = groups.get(month)?.[0]?.key;
    list.querySelector(`[data-month="${month}"]`)?.scrollIntoView({ block: "start" });
  }
</script>

<section class="archive" data-ping-group="hud:readings" {@attach feedback("Legacy readings", () => ({ ref: current?.reading.ref }))}>
  <div class="catalog">
    <h2>Legacy readings</h2>
    <input type="search" autocomplete="off" aria-label="Search readings" placeholder="Search readings" value={query}
      oninput={event => { query = event.currentTarget.value; selected = undefined; list.scrollTop = 0; }} />
    <nav aria-label="Jump to month">
      {#each groups.keys() as month (month)}
        <button type="button" aria-label={month} data-ping={`readings:${month}`} onclick={() => jump(month)}>{month.slice(0, 3)}</button>
      {/each}
    </nav>
    <div class="list" bind:this={list}>
      {#each groups as [month, items] (month)}
        <h3 data-month={month}>{month} · {items.length}</h3>
        <div class="grid">
          {#each items as item (item.key)}
            <button type="button" data-ping={`reading-index:${item.key}`} aria-current={current?.key === item.key} onclick={() => selected = item.key}>
              {#if item.title !== `${month} briefing`}<strong>{item.title}</strong>{/if}
              <span>{item.excerpt}</span>
            </button>
          {/each}
        </div>
      {:else}
        <p role="status">{entries.length ? "No matching readings" : "No readings filed yet"}</p>
      {/each}
    </div>
  </div>
  {#if current}
    {#key current.key}
      <div class="reading" data-preview data-ping={`reading:${current.reading.ref}`}>
        <ReadingPrint reading={current.reading} line={current.line} {palette} />
      </div>
    {/key}
  {/if}
</section>

<style>
  .archive { display: grid; grid-template: minmax(0, 1fr) / 43% minmax(0, 1fr); gap: var(--space-5); height: min(74vh, 50rem); white-space: normal; font-size: var(--font-size-body); color: var(--ink-paper); }
  .catalog { display: flex; flex-direction: column; gap: var(--space-3); min-height: 0; }
  h2, h3 { font-family: var(--font-display); font-weight: 700; text-transform: uppercase; }
  h2 { font-size: var(--font-size-display); }
  h3 { padding-block: var(--space-2); font-size: var(--font-size-card-title); color: var(--ink-stamp-soviet); }
  input { padding: var(--space-2); background: var(--surface-sticker); border-bottom: 0.12rem solid; }
  nav { display: flex; flex-wrap: wrap; gap: var(--space-1); }
  button { cursor: pointer; padding: var(--space-2); background: var(--surface-sticker); }
  nav button { border-radius: 2rem; padding-block: var(--space-1); }
  .list {
    /* lint-design:allow-scroll */
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); margin-bottom: var(--space-3); }
  .grid button { text-align: left; align-content: start; box-shadow: var(--shadow-slip); }
  button[aria-current=true] { color: var(--surface-sticker); background: var(--ink-stamp-allied); }
  button:hover { background: var(--signal-attention); color: var(--ink-paper); }
  span { display: block; font-size: var(--font-size-label); margin-top: var(--space-1); }
  .reading { min-height: 0; }
</style>
