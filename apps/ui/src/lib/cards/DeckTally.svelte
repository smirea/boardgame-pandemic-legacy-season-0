<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CardSpread } from "@stefan.inc/boardgame-engine/svelte";
  import { pack, type CityId, type PlayerView } from "@repo/game";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import { anchoredTopLayer } from "#lib/surfaces/portal.ts";
  import PlayingCard from "./PlayingCard.svelte";
  import type { CardStock } from "./print.ts";
  import { NO_MARKS } from "./cityCard.ts";
  import { getCard, playerCard, threatCard, type Card } from "./catalog.ts";
  import {
    certainWithinLabel,
    type DeckTally,
    drawWindow,
    percent,
    playerDiscardGroups,
    threatPrints,
    type ThreatEntry,
  } from "./tally.ts";

  type Game = NonNullable<PlayerView["game"]>;
  type Pile = "player" | "threat" | "end";

  type Piles = Record<"playerDiscard" | "threatDiscard" | "end", readonly { id: string }[]>;
  let { assets, game, stock, live, tally, pile, onfiles, onknown }: {
    assets: CardStock;
    tally: DeckTally;
    pile: "player" | "threat" | keyof Piles;
    /** The last settled view, so no count runs ahead of a card still in flight. */
    game: Game;
    stock: Piles;
    /** A pile's folder stays shut while its filed cards differ from the ones shown here. */
    live: Game;
    onfiles: (pile: Pile) => void;
    onknown: () => void;
  } = $props();

  const prefix = $props.id();
  let sheet = $state<HTMLElement>();
  let focus = $state<number>();
  let hovered = $state<string>();
  const discards = $derived(playerDiscardGroups(tally.player.discardEntries));
  const active = $derived(hovered ?? (pile === "player" || pile === "threat" ? undefined : pile));
  function threatPreview(entries: readonly ThreatEntry[], ordered = false) {
    return threatPrints(entries, ordered).map(({ entry, count }) => ({ face: threatCard(entry.card), count }));
  }

  const preview = $derived.by(() => {
    if (!active) return;
    if (active === "playerDiscard" || active.startsWith("discard:")) {
      const entries = active === "playerDiscard" ? tally.player.discardEntries
        : discards.find(group => active === `discard:${group.kind}`)?.entries;
      if (!entries) return;
      const cards = entries.map(entry => ({ face: playerCard(entry.card), count: entry.count }));
      return { label: "Player discard", cards };
    }
    if (active === "threatDiscard" || active === "end") {
      const end = active === "end";
      return { label: end ? "Game end area" : "Threat discard", cards: threatPreview(end ? tally.threat.end : tally.threat.discard) };
    }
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
      const visible = [...game.playerDiscard, ...game.seats.flatMap(seat => game.players[seat].hand)];
      if (game.firstDraw) visible.push(game.firstDraw);
      const out = new Set(visible.flatMap(({ card }) => card.kind === "event" ? [card.event] : []));
      const cards = game.pickedEvents.filter(id => !out.has(id)).map(id => getCard(`event/${id}`)).sort(byTitle);
      if (cards.length === count) return { label, cards: cards.map(face => ({ face, count: 1 })) };
    }
    // The team knows how many Satellites remain, but not which regions were shuffled in.
    const face = kind === "escalation" || kind === "relapse" ? getCard(`player/${kind}`) : null;
    return { label, cards: [{ face, count }] };
  });
  const faces = $derived(preview?.cards.length ?? 0);
  const cols = $derived(Math.min(faces, Math.ceil(Math.sqrt(faces * 1.5))));
  const rows = $derived(faces ? Math.ceil(faces / cols) : 0);
  const risks = $derived(game.insights.threat.atRisk);
  const crowded = $derived(pile === "threat" && (risks.length > 0 || tally.threat.layers.length > 1 ||
    tally.threat.count + tally.threat.discard.length + tally.threat.end.length > 48));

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
  <svg width="9" height="16" aria-label={pack.regionNames[region]}>
    <rect width="100%" height="100%" rx="1" fill={`url(#${prefix}-${REGION_TOKENS[region].patternId})`} />
  </svg>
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
  <div class="group" class:selected={active === key} onpointerenter={() => hovered = key}>
    <h4><InlineSymbol id={icon} /> {label} <b>{count}</b></h4>
    {#if entries}{@render playerNames(entries)}{/if}
  </div>
{/snippet}

{#snippet discardGroups(compact: boolean)}
  <div class:compact>
    {#each discards as group (group.kind)}
      {@const label = "label" in group ? group.label : SYMBOL_BY_ID[group.kind].label + " cities"}
      {@render playerGroup(`discard:${group.kind}`, group.icon, label, group.count, compact || group.kind === "escalation" || group.kind === "relapse" ? undefined : group.entries)}
    {/each}
  </div>
{/snippet}

{#snippet contents(key: keyof Piles)}
  {#if key === "playerDiscard"}
    {#if pile === "playerDiscard"}
      {@render discardGroups(false)}
    {:else if tally.player.discard > 12}
      {@render discardGroups(true)}
    {:else}
      {@render playerNames(tally.player.discardEntries)}
    {/if}
  {:else}
    {@render names(key === "end" ? tally.threat.end : tally.threat.discard)}
  {/if}
{/snippet}

{#snippet folder(key: keyof Piles, title: string, destination: Pile, filed: readonly { id: string }[])}
  <div class="group" class:selected={active === key && filed.length > 0} onpointerenter={() => hovered = key}>
    <button type="button" onpointerenter={() => hovered = key} data-ping={key === "end" ? "deck:game-end" : `deck:${destination}-discard`}
      disabled={!same(stock[key], filed)} onclick={() => onfiles(destination)}>{title} · {filed.length} →</button>
    {#if filed.length}{@render contents(key)}{/if}
  </div>
{/snippet}

<div bind:this={sheet} class="tally" data-ping-fallback={`deck:${pile.startsWith("player") ? "player" : "threat"} hud:supplies`}
  {@attach feedback("DeckTally", () => ({ pile, player: tally.player.count, threat: tally.threat.count, risks: risks.length }))}>
  <svg class="defs" width="0" height="0" aria-hidden="true"><defs><RegionPatternDefs {prefix} /></defs></svg>
  {#if risks.length && pile === "threat"}
    <section class="danger" data-ping-fallback="deck:threat hud:supplies">
      <h3>At risk</h3>
      <ul aria-label="Threat risks">
        {#each risks as risk (risk.kind + risk.city)}
          <li data-ping={`risk:${risk.kind}:${risk.city}`}>
            <InlineSymbol id={risk.kind} />
            <span><strong>{pack.cityById[risk.city].name}</strong> · {percent(risk.odds)} {risk.kind}</span>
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
      {@render folder("playerDiscard", "Player discard", "player", game.playerDiscard)}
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
        <div class="group" class:selected={active === layer.key} onpointerenter={() => hovered = layer.key}>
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
      {@render folder("threatDiscard", "Threat discard", "threat", game.threatDiscard)}
      {@render folder("end", "Game end area", "end", game.gameEndArea)}
      {#if known.length}
        <button type="button" class="known" data-ping="deck:known-threats" disabled={!same(known, live.peekedThreatCards)} onclick={onknown}>Inspect {known.length} known threat{known.length === 1 ? "" : "s"} →</button>
      {/if}
    </section>
  {:else}
    {#if pile === "playerDiscard" || pile === "threatDiscard"}
      {@const player = pile === "playerDiscard"}
      <button type="button" onpointerenter={() => hovered = pile} disabled={!same(stock[pile], game[pile])}
        onclick={() => onfiles(player ? "player" : "threat")}>Open discard folder →</button>
    {/if}
    {@render contents(pile)}
    {#if pile === "threatDiscard"}<p class="note">An Escalation returns these to the top.</p>{/if}
    {#if pile === "end"}<p class="note">Set aside until game end.</p>{/if}
  {/if}
  {#if preview?.cards.length}
    <div class="preview" data-preview {@attach anchoredTopLayer(() => sheet?.closest<HTMLElement>("[data-top-layer]"), { placement: "beside", gap: "0" })}>
      <CardSpread label={preview.label} items={preview.cards} keyOf={(_, index) => index} {cols} from={0}>
        {#snippet card({ face, count }, index)}
          <div class="face" class:focused={focus === index} style:--rows={rows} style:--cols={cols}
            style:--origin={`${cols === 1 ? "var(--anchor-edge)" : index % cols / (cols - 1) * 100 + "%"} ${rows === 1 ? 75 : Math.floor(index / cols) / (rows - 1) * 100}%`}>
            <div class="print">
              {#if face}
                <PlayingCard stock={assets} card={face} marks={face.face.kind === "city" ? marks(face.face.city) : NO_MARKS} thumbnail />
              {:else}
                <PlayingCard stock={assets} card={null} reverse thumbnail />
              {/if}
              {#if count > 1}<b class="copies" aria-label={`${count} copies`}>×{count}</b>{/if}
            </div>
          </div>
        {/snippet}
      </CardSpread>
    </div>
  {/if}
</div>

<style>
  .tally { white-space: normal; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .defs { position: absolute; }
  .preview { position: fixed; inset: auto; margin: 0; padding: var(--space-2); overflow: visible; background: transparent; border: none; }
  .preview :global(.bge-spread) { position: relative; }
  .face { width: min(13rem, calc((var(--anchor-room) - 2rem) / var(--cols) - 0.4rem), calc((var(--anchor-bottom) - 3rem) / var(--rows) / 1.4 - 0.4rem)); }
  .face:hover, .face.focused { position: relative; z-index: 1; }
  .print { position: relative; pointer-events: none; }
  .copies {
    position: absolute; bottom: var(--space-1); right: var(--space-1);
    padding: var(--space-0-5) var(--space-1-5); border: 1px solid var(--surface-manila); border-radius: var(--space-1);
    background: var(--ink-paper); color: var(--surface-manila); box-shadow: var(--shadow-slip);
    font-family: var(--font-ui); font-size: var(--font-size-body); line-height: 1.15; font-variant-numeric: tabular-nums;
  }
  .face:hover .print, .face.focused .print {
    transform-origin: var(--origin); transform: scale(min(3, max(1.25, var(--rows)), max(1.6, var(--cols) / 2.5))); box-shadow: var(--shadow-lifted);
  }
  .compact { display: grid; grid-template-columns: 1fr 1fr; margin-top: var(--space-1); }
  .compact .group { padding-block: var(--space-1); }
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
  button:enabled:hover, button:focus-visible { background: var(--ink-stamp-allied); }
  button:focus-visible { outline-color: var(--ink-paper); }
  .known { background: var(--ink-stamp-allied); color: var(--ink-primary); }
</style>
