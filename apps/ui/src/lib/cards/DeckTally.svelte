<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { pack, type CityId, type PlayerView } from "@repo/game";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
  import RegionSwatch from "#lib/design/RegionSwatch.svelte";
  import type { InspectablePile } from "#lib/scene/cardMoves.ts";
  import { anchoredTopLayer } from "@stefan.inc/boardgame-engine/browser";
  import PlayingCard, { incidentNote } from "./PlayingCard.svelte";
  import type { CardStock } from "./print.ts";
  import { NO_MARKS } from "./cityCard.ts";
  import { getCard, playerCard, threatCard, type Card } from "./catalog.ts";
  import {
    certainWithinLabel,
    type DeckTally,
    drawWindow,
    percent,
    playerDiscardGroups,
    riskDetail,
    threatPrints,
    type ThreatEntry,
  } from "./tally.ts";

  type Game = NonNullable<PlayerView["game"]>;
  let { assets, game, live, tally, pile, onknown }: {
    assets: CardStock;
    tally: DeckTally;
    pile: InspectablePile;
    /** The last settled view, so no count runs ahead of a card still in flight. */
    game: Game;
    live: Game;
    onknown: () => void;
  } = $props();

  let sheet = $state<HTMLElement>();
  let focus = $state<number>();
  let active = $state<string>();
  const discards = $derived(playerDiscardGroups(tally.player.discardEntries));
  function discardGroupLabel(group: (typeof discards)[number]) {
    return "label" in group ? group.label : SYMBOL_BY_ID[group.kind].label + " cities";
  }
  function threatPreview(entries: readonly ThreatEntry[], ordered = false) {
    return threatPrints(entries, ordered).map(({ entry, count }) => ({ face: threatCard(entry.card), count }));
  }

  const preview = $derived.by(() => {
    if (pile === "playerDiscard") {
      const group = discards.find(item => active === item.kind);
      const entries = group?.entries ?? tally.player.discardEntries;
      const cards = entries.map(entry => ({ face: playerCard(entry.card), count: entry.count }));
      return { label: group ? discardGroupLabel(group) : "Player discard", cards };
    }
    if (pile === "threatDiscard") return { label: "Threat discard", cards: threatPreview(tally.threat.discard) };
    if (!active) return;
    if (pile === "threat") {
      const layer = tally.threat.layers.find(item => item.key === active);
      if (layer) return { label: layer.title, cards: threatPreview(layer.entries, layer.ordered) };
      return;
    }
    const group = tally.player.cities.find(item => item.affiliation === active);
    if (group) return { label: SYMBOL_BY_ID[group.affiliation].label + " cities", cards: group.cities.map(city => ({ face: getCard(`player/${city.id}`), count: 1 })) };
    const other = tally.player.others.find(item => item.kind === active);
    if (!other) return;
    const { kind, label, count } = other;
    if (kind === "event") {
      const cards = game.insights.playerDeck.remainingEvents.map(id => getCard(`event/${id}`)).sort(byTitle);
      if (cards.length === count) return { label, cards: cards.map(face => ({ face, count: 1 })) };
    }
    // The team knows how many Satellites remain, but not which regions were shuffled in.
    const face = kind === "escalation" || kind === "relapse" ? getCard(`player/${kind}`) : null;
    return { label, cards: [{ face, count }] };
  });
  const faces = $derived(preview?.cards.length ?? 0);
  const inspected = $derived(focus === undefined ? undefined : preview?.cards[focus]?.face);
  const copies = $derived(preview?.cards.reduce((sum, card) => sum + card.count, 0) ?? 0);
  const cols = $derived.by(() => {
    if (faces <= 3) return Math.max(1, faces);
    const maxWidth = Math.min(faces, 9);
    const minWidth = Math.min(maxWidth, Math.max(2, Math.ceil(Math.sqrt(faces))));
    let best = minWidth;
    let score = Infinity;
    for (let width = minWidth; width <= maxWidth; width++) {
      const height = Math.ceil(faces / width);
      const holes = width * height - faces;
      const cost = (holes / width) * 2.2 + Math.abs(width / height - 1.5);
      if (cost < score) {
        best = width;
        score = cost;
      }
    }
    return best;
  });
  const rows = $derived(faces ? Math.ceil(faces / cols) : 0);
  const risks = $derived(game.insights.threat.atRisk);
  const crowded = $derived(pile === "threat" && (risks.length > 0 || tally.threat.layers.length > 1 || tally.threat.count > 48));

  function byTitle(a: Card, b: Card) {
    return a.title.localeCompare(b.title);
  }

  function marks(city: CityId) {
    return {
      ...NO_MARKS,
      ruledOut: game.objectives.some(o => o.status === "active" && o.eliminatedCities.includes(city)),
      target: game.objectives.some(o => o.revealedTargetCity === city),
    };
  }

  const known = $derived(game.peekedThreatCards);
  const escalations = $derived(game.escalationsInPlay?.length ?? 0);

  function same(visible: readonly { id: string }[], filed: readonly { id: string }[]) {
    return visible.length === filed.length && visible.every((card, i) => card.id === filed[i]!.id);
  }
</script>

{#snippet band(region: typeof pack.regions[number])}
  <RegionSwatch {region} width={9} height={16} radius={1} labeled />
{/snippet}

{#snippet marking(city: CityId, infection = false)}
  {@const def = pack.cityById[city]}
  {@render band(def.region)}
  <InlineSymbol id={infection ? "medusa" : def.affiliation} labeled />
{/snippet}

{#snippet names(entries: readonly ThreatEntry[], ordered = false, taken = 0)}
  {#if !ordered && entries.length > 12 && crowded}
    <p class="names">
      {#each pack.regions as region (region)}
        {@const group = entries.filter(entry => pack.cityById[entry.city].region === region)}
        {#if group.length}
          <span>{@render band(region)}{pack.regionNames[region]} <b>{group.length}</b></span>
        {/if}
      {/each}
    </p>
  {:else}
    <p class="names" class:columns={!ordered}>
      {#each threatPrints(entries, ordered) as { entry, count }, i (entry.key)}
        <span class:next={ordered && i < taken} onpointerenter={() => focus = i} onpointerleave={() => focus = undefined}>
          {#if ordered}<b>{i + 1}</b>{/if}
          {@render marking(entry.city, entry.infection)}{entry.name}{count > 1 ? ` ×${count}` : ""}
        </span>
      {/each}
    </p>
  {/if}
{/snippet}

{#snippet playerNames(entries: DeckTally["player"]["discardEntries"])}
  <p class="names discarded" class:columns={entries.every(entry => entry.card.kind === "city")}>
    {#each entries as entry, i (entry.key)}
      <span onpointerenter={() => focus = i} onpointerleave={() => focus = undefined}>
        {#if entry.card.kind === "city"}{@render marking(entry.card.city)}{:else}<InlineSymbol id={entry.icon} />{/if}
        {entry.label}{entry.count > 1 ? ` ×${entry.count}` : ""}
      </span>
    {/each}
  </p>
{/snippet}

{#snippet playerGroup(key: string, icon: typeof discards[number]["icon"], label: string, count: number, entries?: DeckTally["player"]["discardEntries"])}
  <div class="group" class:selected={active === key} onpointerenter={() => active = key}>
    <h4><InlineSymbol id={icon} /> {label} <b>{count}</b></h4>
    {#if entries}{@render playerNames(entries)}{/if}
  </div>
{/snippet}

<div bind:this={sheet} class="tally" data-ping-fallback={`deck:${pile.replace("Discard", "-discard")} hud:supplies`}
  {@attach feedback("DeckTally", () => ({ pile, player: tally.player.count, threat: tally.threat.count, risks: risks.length }))}>
  {#if risks.length && pile === "threat"}
    <section class="danger" data-ping-fallback="deck:threat hud:supplies">
      <h3>At risk</h3>
      <ul aria-label="Threat risks">
        {#each risks as risk (risk.kind + risk.city)}
          <li data-ping={`risk:${risk.kind}:${risk.city}`}>
            <InlineSymbol id={risk.kind} />
            <span><strong>{pack.cityById[risk.city].name}</strong> · {riskDetail(risk)}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
  {#if pile === "player"}
    <section aria-label="Player deck">
      {#if game.firstDraw}
        <p class="faceup">First draw · {playerCard(game.firstDraw.card).title}</p>
      {:else if escalations}
        <p class="faceup">{escalations === 2 ? "Two Escalations" : "Escalation"} faceup</p>
      {/if}
      <dl>
        <dt>Turns of Player cards</dt>
        <dd class:hot={tally.player.turnsLeft === 0}>{tally.player.turnsLeft}</dd>
        <dt>Escalation next draw</dt>
        <dd class:hot={tally.player.escalation.hot}>{percent(tally.player.escalation.next)}</dd>
        {#if tally.player.escalation.within}
          <dt>Escalation guaranteed within</dt>
          <dd class:hot={tally.player.escalation.withinTurns === 1}>{certainWithinLabel(tally.player.escalation.within, tally.player.escalation.withinTurns)}</dd>
        {/if}
        {#if tally.player.escalation.drawn + tally.player.escalation.left}
          <dt>Escalations drawn</dt>
          <dd>{tally.player.escalation.drawn} of {tally.player.escalation.drawn + tally.player.escalation.left}</dd>
        {/if}
        {#if tally.player.satellite}
          {#if tally.player.satellite.left}
            <dt>Satellite next draw</dt>
            <dd>{percent(tally.player.satellite.next)}</dd>
          {/if}
          <dt>Satellites drawn</dt>
          <dd>{tally.player.satellite.drawn} of {tally.player.satellite.drawn + tally.player.satellite.left}</dd>
        {/if}
      </dl>
      {#if tally.player.setAside}
        <p class="note">
          {#if tally.player.setAside === 1}
            One of these cities is a face-down objective, outside the deck.
          {:else}
            {tally.player.setAside} of these cities are face-down objectives, outside the deck.
          {/if}
        </p>
      {/if}
      {#each tally.player.cities as group (group.affiliation)}
        {@render playerGroup(group.affiliation, group.affiliation, SYMBOL_BY_ID[group.affiliation].label + " cities", group.cities.length)}
      {/each}
      {#each tally.player.others as other (other.kind)}
        {@render playerGroup(other.kind, other.icon, other.label, other.count)}
      {/each}
    </section>
  {:else if pile === "threat"}
    <section aria-label="Threat deck">
      <dl>
        <dt>Threat level</dt>
        <dd>
          <span class="track" data-ping="hud:threat-level" role="img" aria-label={`Threat level ${game.insights.threat.level}, step ${game.threatLevelIndex + 1} of ${tally.threat.track.length}`}>
            {#each tally.threat.track as step, i (i)}
              <span class:current={step.current} class:passed={step.passed}>{step.level}</span>
            {/each}
          </span>
        </dd>
      </dl>
      {#each tally.threat.layers as layer (layer.key)}
        <div class="group" class:selected={active === layer.key} onpointerenter={() => active = layer.key}>
          <h4>
            <span>{layer.title}</span>
            {#if layer.ordered}
              {#if layer.taken}<em>{layer.taken === layer.entries.length ? "Drawn next" : `First ${layer.taken} drawn next`}</em>{/if}
            {:else if layer.odds > 0 && tally.threat.draws}
              <em>{percent(layer.odds)} each {drawWindow(tally.threat.draws)}</em>
            {/if}
            <b>{layer.entries.length}</b>
          </h4>
          {@render names(layer.entries, layer.ordered, layer.taken)}
        </div>
      {:else}
        {#if tally.threat.count}<p class="note">Only seated agents can count the deck.</p>{/if}
      {/each}
      {#if known.length}
        <button type="button" class="known" data-ping="deck:known-threats" disabled={!same(known, live.peekedThreatCards)} onclick={onknown}>Inspect {known.length} known threat{known.length === 1 ? "" : "s"} →</button>
      {/if}
    </section>
  {:else if pile === "playerDiscard"}
    {#each discards as group (group.kind)}
      {@const label = discardGroupLabel(group)}
      {@render playerGroup(group.kind, group.icon, label, group.count, group.kind === "escalation" || group.kind === "relapse" ? undefined : group.entries)}
    {/each}
  {:else}
    {@render names(tally.threat.discard)}
    <p class="note">An Escalation returns these to the top.</p>
  {/if}
  {#if preview?.cards.length}
    <div class="preview" style:--rows={rows} style:--cols={cols} data-preview {@attach anchoredTopLayer(() => sheet?.closest<HTMLElement>("[data-top-layer]"), { placement: "beside", gap: 0 })}>
      <div class="tray">
        <h4>{preview.label} <b>{copies}</b></h4>
        <div class="prints" role="group" aria-label={preview.label}>
          {#each preview.cards as { face, count }, index (index)}
            <div class="face" class:focused={focus === index}
              onpointerenter={() => focus = index} onpointerleave={() => focus = undefined}
              style:--shift={index >= (rows - 1) * cols ? (rows * cols - faces) / 2 : 0}>
              {#if face}
                <PlayingCard stock={assets} card={face} marks={face.face.kind === "city" ? marks(face.face.city) : NO_MARKS} thumbnail />
              {:else}
                <PlayingCard stock={assets} card={null} reverse thumbnail />
              {/if}
              {#if count > 1}<b class="copies" aria-label={`${count} copies`}>×{count}</b>{/if}
            </div>
          {/each}
        </div>
        {#if pile === "threat" || pile === "threatDiscard"}
          <div class="consequence">
            {#if inspected}{@render incidentNote(inspected)}{:else}Hover a city to see its bottom-card effect.{/if}
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .tally { white-space: normal; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .preview {
    position: fixed; inset: auto; margin: 0; padding: var(--space-2);
    background: transparent; border: none; overflow: visible;
  }
  .tray {
    padding: var(--space-4);
    background: var(--surface-chrome); color: var(--surface-manila);
    border: 1px solid var(--ink-passport-foil); border-radius: var(--space-2);
    box-shadow: var(--shadow-lifted);
  }
  .consequence {
    display: grid; align-items: center; text-align: center; contain: inline-size; min-height: 4.75rem;
    margin-top: var(--space-3); border-top: 1px solid var(--ink-passport-foil); padding-top: var(--space-2);
  }
  .tray h4 {
    margin-bottom: var(--space-3); padding-bottom: var(--space-2);
    border-bottom: 1px solid var(--ink-passport-foil); font-size: var(--font-size-card-title);
  }
  .tray h4 b { color: var(--ink-passport-foil); }
  .prints {
    display: grid; grid-template-columns: repeat(var(--cols), max-content); gap: var(--space-3);
  }
  .face {
    position: relative; left: calc(var(--shift) * (100% + var(--space-3)));
    width: min(13rem,
      calc((var(--anchor-room) - 3.25rem + var(--space-3)) / var(--cols) - var(--space-3)),
      calc(((var(--anchor-bottom) - 7rem + var(--space-3)) / var(--rows) - var(--space-3)) / 1.4));
    border-radius: 3.5% / 2.5%; box-shadow: var(--shadow-slip);
  }
  .face.focused, .face:hover { outline: 2px solid var(--signal-attention); outline-offset: 0.125rem; }
  .copies {
    position: absolute; bottom: var(--space-1); right: var(--space-1);
    padding: var(--space-0-5) var(--space-1-5); border: 1px solid var(--surface-manila); border-radius: var(--space-1);
    background: var(--ink-paper); color: var(--surface-manila); box-shadow: var(--shadow-slip);
    font-family: var(--font-ui); font-size: var(--font-size-body); line-height: 1.15; font-variant-numeric: tabular-nums;
  }
  .group { padding: var(--space-1-5) var(--space-1); border-top: 1px solid var(--border-paper); }
  .selected { background: var(--surface-sticker); }
  h3, h4 { display: flex; align-items: center; gap: var(--space-2); font-family: var(--font-display); font-weight: 700; line-height: 1.15; text-transform: uppercase; font-size: var(--font-size-body); }
  h4 b { margin-left: auto; }
  h4 em { font-family: var(--font-ui); font-size: var(--font-size-label); font-style: normal; font-weight: 400; text-transform: none; color: var(--ink-paper-muted); }
  dl { display: grid; grid-template-columns: 1fr auto; gap: var(--space-0-5) var(--space-3); margin-bottom: var(--space-2); }
  dd { font-weight: 700; text-align: right; }
  .hot, .faceup, .names .next { color: var(--ink-stamp-soviet); font-weight: 700; }
  .names { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-2); margin-top: var(--space-1); }
  .names span { display: inline-flex; align-items: center; gap: var(--space-0-5); white-space: nowrap; }
  .columns { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-0-5); }
  .discarded span:hover, .columns span:hover { text-decoration: underline; }
  .note { margin-block: var(--space-1); color: var(--ink-paper-muted); }
  .track { display: inline-flex; gap: var(--space-1); }
  .track span { display: grid; place-items: center; width: 1.5rem; height: 1.5rem; border: 1px solid var(--border-paper); border-radius: 50%; font-size: var(--font-size-label); font-weight: 600; color: var(--ink-paper-muted); }
  .track .passed { opacity: 0.5; }
  .track .current { background: var(--ink-paper); border-color: var(--ink-paper); color: var(--surface-manila); font-weight: 700; }
  .danger h3 { color: var(--ink-stamp-soviet); }
  ul { margin-top: var(--space-1); columns: 2; column-gap: var(--space-4); }
  li { display: flex; align-items: baseline; gap: var(--space-1-5); break-inside: avoid; padding-block: var(--space-0-5); }
  button { cursor: pointer; background: var(--ink-paper); color: var(--surface-manila); padding: var(--space-1-5) var(--space-3); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:enabled:hover { background: var(--ink-stamp-allied); }
  .known { background: var(--ink-stamp-allied); color: var(--ink-primary); }
</style>
