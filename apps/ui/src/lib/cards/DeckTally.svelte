<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { pack, type PlayerView } from "@repo/game";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
  import { playerCard } from "./catalog.ts";
  import {
    certainWithinLabel,
    deckTally,
    drawWindow,
    percent,
    supplyReserve,
    type ThreatEntry,
  } from "./tally.ts";

  type Campaign = PlayerView["campaign"];
  type Game = NonNullable<PlayerView["game"]>;
  type Pile = "player" | "threat" | "end";

  type Piles = Record<"playerDiscard" | "threatDiscard" | "end", readonly { id: string }[]>;
  let { campaign, game, stock, live, only, onfiles, onknown }: {
    campaign: Campaign;
    only?: Exclude<Pile, "end">;
    /** The last settled view, so no count runs ahead of a card still in flight. */
    game: Game;
    stock: Piles;
    /** A pile's folder stays shut while its filed cards differ from the ones shown here. */
    live: Game;
    onfiles: (pile: Pile) => void;
    onknown: () => void;
  } = $props();

  const tally = $derived(deckTally(game));
  const reserve = $derived(supplyReserve(campaign, game));
  const risks = $derived(game.insights.threat.atRisk);
  const known = $derived(game.peekedThreatCards);
  const escalations = $derived(game.escalationsInPlay?.length ?? 0);

  function same(visible: readonly { id: string }[], filed: readonly { id: string }[]) {
    return visible.length === filed.length && visible.every((card, i) => card.id === filed[i]!.id);
  }
</script>

{#snippet names(entries: readonly ThreatEntry[], ordered = false, taken = 0)}
  <p class="names">
    {#each entries as entry, i (entry.key)}
      <span class:next={ordered && i < taken}>
        {#if ordered}<i>{i + 1}</i>{/if}
        {#if entry.infection}<InlineSymbol id="medusa" labeled />{/if}
        {entry.name}{i < entries.length - 1 ? "," : ""}
      </span>
    {/each}
  </p>
{/snippet}

<div class="tally" class:single={!!only} {@attach feedback("DeckTally", () => ({ only, player: tally.player.count, threat: tally.threat.count, risks: risks.length }))}>
  {#if risks.length && only !== "player"}
    <section class="danger" data-ping-fallback="deck:threat hud:supplies">
      <h3>At risk</h3>
      <ul class:columns={risks.length > 4} aria-label="Threat risks">
        {#each risks as risk (risk.kind + risk.city)}
          <li data-ping={`risk:${risk.kind}:${risk.city}`}>
            <InlineSymbol id={risk.kind} />
            <span><strong>{pack.cityById[risk.city].name}</strong> · {percent(risk.odds)} {risk.kind}{risk.chainCities.length ? ` → ${risk.chainCities.map(id => pack.cityById[id].name).join(", ")}` : ""}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
  {#if !only}
    <section class="reserve" aria-label="Pieces in reserve" data-ping-fallback="hud:supplies">
      {#each reserve as item (item.key)}
        <span class:hot={item.warn} data-ping={`supply:${item.key}`}><InlineSymbol id={item.icon} /><b>{item.count}</b> {item.label}</span>
      {/each}
    </section>
  {/if}
  <div class="decks">
    {#if only !== "threat"}
    <section aria-label="Player deck" data-ping-fallback="deck:player hud:supplies">
      {#if !only}<h3 data-ping="deck:player"><span>Player deck</span><b>{tally.player.count}</b></h3>{/if}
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
            One city below is a face-down objective, outside the deck.
          {:else}
            {tally.player.setAside} cities below are face-down objectives, outside the deck.
          {/if}
        </p>
      {/if}
      {#each tally.player.cities as group (group.affiliation)}
        <h4><span><InlineSymbol id={group.affiliation} /> {SYMBOL_BY_ID[group.affiliation].label} cities</span><b>{group.cities.length}</b></h4>
        <p class="names">
          {#each group.cities as city, i (city.id)}<span>{city.name}{i < group.cities.length - 1 ? "," : ""}</span>{/each}
        </p>
      {/each}
      {#if tally.player.others.length}
        <p class="others">
          {#each tally.player.others as kind (kind.label)}<span><b>{kind.count}</b> {kind.label}</span>{/each}
        </p>
      {/if}
      {#if !only && tally.player.discardEntries.length}
        <h4><span>Discard pile</span><b>{tally.player.discard}</b></h4>
        <p class="names">
          {#each tally.player.discardEntries as entry, i (entry.key)}
            <span class="entry">{#if entry.icon}<InlineSymbol id={entry.icon} />{" "}{/if}{entry.label}{#if entry.count > 1}{" "}×{entry.count}{/if}{i < tally.player.discardEntries.length - 1 ? "," : ""}</span>
          {/each}
        </p>
      {/if}
      <div class="piles" data-preview>
        <button type="button" data-ping="deck:player-discard" disabled={!same(stock.playerDiscard, game.playerDiscard)} onclick={() => onfiles("player")}>Player discard · {tally.player.discard}</button>
      </div>
    </section>
    {/if}
    {#if only !== "player"}
    <section aria-label="Threat deck" data-ping-fallback="deck:threat hud:supplies">
      {#if !only}<h3 data-ping="deck:threat"><span>Threat deck</span><b>{tally.threat.count}</b></h3>{/if}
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
      {:else}
        {#if tally.threat.count}<p class="note">Only seated agents can count the deck.</p>{/if}
      {/each}
      {#if !only}
        <h4><span>Discard pile</span>{#if tally.threat.discard.length}<em>An Escalation returns these to the top</em>{/if}<b>{tally.threat.discard.length}</b></h4>
        {#if tally.threat.discard.length}{@render names(tally.threat.discard)}{/if}
        {#if tally.threat.end.length}
          <h4><span>Game end area</span><em>Out of play until mission end</em><b>{tally.threat.end.length}</b></h4>
          {@render names(tally.threat.end)}
        {/if}
      {/if}
      <div class="piles" data-preview>
        <button type="button" data-ping="deck:threat-discard" disabled={!same(stock.threatDiscard, game.threatDiscard)} onclick={() => onfiles("threat")}>Threat discard · {tally.threat.discard.length}</button>
        <button type="button" data-ping="deck:game-end" disabled={!same(stock.end, game.gameEndArea)} onclick={() => onfiles("end")}>Game end area · {tally.threat.end.length}</button>
        {#if known.length}
          <button type="button" class="known" data-ping="deck:known-threats" disabled={!same(known, live.peekedThreatCards)} onclick={onknown}>Inspect {known.length} known threat{known.length === 1 ? "" : "s"} →</button>
        {/if}
      </div>
    </section>
    {/if}
  </div>
</div>

<style>
  .tally { display: grid; gap: var(--space-2-5); margin-top: var(--space-2); white-space: normal; font-size: var(--font-size-body); font-variant-numeric: tabular-nums; }
  .reserve { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-3-5); padding-block: var(--space-1-5); border-top: 1px solid var(--border-paper); border-bottom: 1px solid var(--border-paper); font-size: var(--font-size-label); }
  .reserve span { display: inline-flex; align-items: center; gap: var(--space-1); white-space: nowrap; }
  .decks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-6); align-items: start; }
  .single { margin-top: 0; gap: var(--space-2); font-size: var(--font-size-label); }
  .single .decks { grid-template-columns: minmax(0, 1fr); }
  .single dl { margin-top: 0; }
  .single .danger ul { columns: 2; column-gap: var(--space-4); }
  .single .piles { margin-top: var(--space-2); }
  h3, h4 { display: flex; align-items: baseline; gap: var(--space-3); font-family: var(--font-display); font-weight: 700; line-height: 1.08; text-transform: uppercase; }
  h3 { font-size: var(--font-size-sheet-title); padding-bottom: var(--space-1); border-bottom: 2px solid; }
  h4 { font-size: var(--font-size-body); margin-top: var(--space-2-5); padding-top: var(--space-1); border-top: 1px solid var(--border-paper); }
  h3 b, h4 b { margin-left: auto; }
  h4 em { font-family: var(--font-ui); font-size: var(--font-size-label); font-style: normal; font-weight: 400; text-transform: none; color: var(--ink-paper-muted); }
  dl { display: grid; grid-template-columns: 1fr auto; gap: var(--space-0-5) var(--space-4); margin-top: var(--space-2); }
  dd { font-weight: 700; text-align: right; }
  .hot { color: var(--ink-stamp-soviet); font-weight: 700; }
  .faceup { margin-top: var(--space-2); font-weight: 600; color: var(--ink-stamp-soviet); }
  .names { display: flex; flex-wrap: wrap; gap: 0 var(--space-1-5); margin-top: var(--space-1); font-size: var(--font-size-label); line-height: 1.4; }
  .names span { white-space: nowrap; }
  .names i { font-style: normal; font-weight: 700; color: var(--ink-paper-muted); }
  .names .next { font-weight: 700; color: var(--ink-stamp-soviet); }
  .others { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); margin-top: var(--space-3); padding-top: var(--space-1-5); border-top: 1px solid var(--border-paper); }
  .note { margin-top: var(--space-2); font-size: var(--font-size-label); color: var(--ink-paper-muted); }
  .track { display: inline-flex; gap: var(--space-1); }
  .track span { display: grid; place-items: center; width: 1.5rem; height: 1.5rem; border: 1px solid var(--border-paper); border-radius: 50%; font-size: var(--font-size-label); font-weight: 600; color: var(--ink-paper-muted); }
  .track .passed { opacity: 0.5; }
  .track .current { background: var(--ink-paper); border-color: var(--ink-paper); color: var(--surface-manila); font-weight: 700; }
  .danger h3 { color: var(--ink-stamp-soviet); }
  ul { margin-top: var(--space-1); }
  ul.columns { columns: 3; column-gap: var(--space-6); }
  li { display: flex; align-items: baseline; gap: var(--space-1-5); break-inside: avoid; padding-block: var(--space-0-5); }
  .piles { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-4); }
  button { cursor: pointer; background: var(--ink-paper); color: var(--surface-manila); padding: var(--space-1-5) var(--space-3); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:enabled:hover, button:focus-visible { background: var(--ink-stamp-allied); }
  button:focus-visible { outline-color: var(--ink-paper); }
  .known { background: var(--ink-stamp-allied); color: var(--ink-primary); }
</style>
