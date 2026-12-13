<script lang="ts">
  import { assemblyReadiness, eventRefusal, isFreeAction, mopUpReturn, pack, playerDrawLabel, roomTitle, type Command, type PlayerId, type SeatId, type OptionItem, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Placement } from "#lib/scene/boardMotion.svelte.ts";
  import { securityReveals } from "#lib/infiltration/plan.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard, playerCard, type Card } from "#lib/cards/catalog.ts";
  import type { CardStock } from "#lib/cards/print.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { decisionNotes } from "#lib/tutorial/references.ts";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { actionHint, actionRows, decisionTitles, escalationStep, liabilityTarget, nameOf, readable, supplyWarning, teamLabel } from "./orders.ts";
  import { compromisedSafehouses, entryText, type visibleHistory } from "./history.ts";
  import { restoreTrigger } from "./tableFocus.svelte.ts";

  let { view, history, placement, drawingPair, resolvingDraw, localPlayers, stock, oncard, oninspect, passive, presenting, choosing, firstToken, viewingTokens, onsecurity, onchoose, oncommand, onforecast, onlog }: {
    view: PlayerView;
    history: ReturnType<typeof visibleHistory>;
    placement?: Placement;
    drawingPair: boolean;
    resolvingDraw: boolean;
    localPlayers: readonly PlayerId[];
    passive: boolean;
    presenting: boolean;
    choosing: boolean;
    firstToken: string;
    viewingTokens: boolean;
    onsecurity: () => void;
    stock: CardStock;
    oncard: (card: Card, id: string, seat: SeatId) => void;
    oninspect: (card: Card) => void;
    onchoose: (label: string, options: OptionItem[]) => void;
    oncommand: (command: Command) => void;
    onforecast: () => void;
    onlog: () => void;
  } = $props();
  const alternatives = new Intl.ListFormat("en", { type: "disjunction" });
  const palette = $derived(stock.palette);
  const guide = getGuide();
  const game = $derived(view.game!);
  const active = $derived(game.players[game.active]);
  const here = $derived(pack.cityById[active.location]);
  const finished = $derived(view.phase === "finished");
  const lead = $derived(finished ? null : view.phase.startsWith("setup.") || game.pendingTop?.t === "place-counter-surveillance" ? view.decisionOwner : game.active);
  const heading = $derived(finished ? "Campaign complete" : lead ? nameOf(view, lead) : "Together");
  const phaseLabel = $derived(view.phase.startsWith("setup.") ? "Setup" : view.phase === "postgame" ? "Debrief"
    : view.phase === "upkeep" ? "Upgrades" : finished ? pack.monthNames[view.campaign.month] : `Turn ${game.turn}`);
  const alert = $derived(supplyWarning(view));
  const tokenWarning = $derived(alert?.includes("Incident"));
  const riskCount = $derived.by(() => {
    if (!tokenWarning || presenting || resolvingDraw || placement) return 0;
    return new Set(game.insights.threat.atRisk.map(risk => risk.city)).size;
  });
  const resolvingThreats = $derived(view.phase === "playing.threat" || view.phase === "playing.surveillance" || game.pendingTop?.t === "escalation");
  const losses = $derived(resolvingThreats ? compromisedSafehouses(view) : []);
  const outbreak = $derived.by(() => {
    if (!resolvingThreats) return;
    const start = game.recentLog.findLastIndex(e => e.t === "outbreak" && !e.chain);
    if (start <= game.recentLog.findLastIndex(e => e.t === "turn")) return;
    const [origin, ...chain] = game.recentLog.slice(start).flatMap(e => e.t === "outbreak" ? [pack.cityById[e.city].name] : []);
    return { origin, chain, seq: game.recentLog[start].seq };
  });
  const escalation = getCard("player/escalation");
  const counter = $derived.by(() => {
    if (game.pendingTop?.t !== "escalation" || game.pendingTop.step !== "intensify") return;
    for (const seat of game.seats) {
      const item = game.players[seat].hand.find(h => h.card.kind === "event" && h.card.event === "counter-intelligence");
      if (item && !eventRefusal(view, seat, item.id)) return { seat, id: item.id, card: playerCard(item.card) };
    }
  });
  const rows = $derived(actionRows(view));
  const crowded = $derived(rows.length + (alert ? 2 : 0) > 17);
  const mine = $derived(!passive && view.viewerSeat === game.active);
  const undo = $derived(!passive && (mine ? view.options : view.observedActions)
    .find(o => o.command.type === "UNDO" && localPlayers.includes(o.command.player))?.command);
  const end = $derived(view.options.find((item) => item.command.type === "END_ACTIONS"));
  const next = $derived(view.options.find((item) => ["BEGIN_TURN", "DRAW_PLAYER_CARDS", "DRAW_THREAT", "FLIP_OPENING_THREAT"].includes(item.command.type)));
  const logId = $props.id();
  const log = $derived.by(() => {
    if (game.pendingTop || view.phase !== "playing.actions") return history.slice(0, history[0]?.recalls ? 1 : 3);
    if (history[0]?.t === "turn" && history[1]?.recalls) return [history[1]];
    if (crowded && tokenWarning) return history.slice(0, 1);
    const count = rows.length + (alert ? 1 : 0);
    const lines = crowded ? 2 : count > 15 ? 3 : count > 12 ? 5 : 8;
    let remaining = lines;
    return history.slice(0, 3).filter((item, index) => {
      remaining -= Math.ceil(entryText(view, item).length / 29);
      return !index || remaining >= 0;
    });
  });
  const decisions = $derived(view.options.filter((item) => item.category === "decision"));
  let panel: HTMLElement;

  export function orderReturn(origin: Element | null) {
    if (!origin || origin === document.body) return;
    const index = [...panel.querySelectorAll(".row")].indexOf(origin);
    return () => focusOrder(index);
  }

  export function focusOrder(index = 0) {
    if (!panel?.isConnected || passive || presenting || choosing || !localPlayers.length) return;
    const rows = [...panel.querySelectorAll<HTMLButtonElement>(".row")];
    const position = Math.max(0, index);
    const nearby = [...rows.slice(position), ...rows.slice(0, position).reverse()];
    const target = nearby.find(button => button.ariaDisabled !== "true")
      ?? panel.querySelector<HTMLElement>(".go:enabled, [data-decision]:enabled")
      ?? panel.querySelector<HTMLElement>("[data-vote-return]");
    restoreTrigger(target, { returnButton: () => panel.querySelector<HTMLElement>("[data-vote-return]") ?? undefined });
  }

  const drawLabel = $derived.by(() => {
    switch (view.phase) {
      case "playing.draw": return playerDrawLabel(game.playerDeckCount, !!game.firstDraw);
      case "playing.threat": return `Draw threat · ${game.threatsLeft} left`;
      case "setup.threat": return `Reveal threat · ${game.openingThreatsLeft} left`;
      case "playing.surveillance": return "Begin turn";
      default: return null;
    }
  });
</script>

<aside bind:this={panel} data-orders class:crowded aria-label="Active orders and action log" {@attach feedback("Orders", () => ({ phase: view.phase, active: game.active }))}>
  <PaperSheet {palette} stock="manila" seed={28} tilt={0.45} crease>
    <header>
      {#key lead}<h2 data-ink class:long={heading.length > 12}>{heading}</h2>{/key}
      <span tabindex="-1" data-vote-return>{phaseLabel}</span>
    </header>
    {#if alert}
      {#key alert}
        <p class="alert" data-present role="status">
          {alert}
          {#if riskCount}
            <span>{riskCount} {riskCount === 1 ? "city" : "cities"} at risk · See Decks</span>
          {/if}
        </p>
      {/key}
    {/if}
    {#if outbreak && !placement}
      {#key outbreak.seq}
        <div class="loss" data-present role="status">
          <strong><InlineSymbol id="outbreak" /> Outbreak in {outbreak.origin}</strong>
          {#if outbreak.chain.length}<p>Spread to {outbreak.chain.join(", ")}</p>{/if}
        </div>
      {/key}
    {/if}
    {#if losses.length && !placement}
      {#key losses.join()}
        <div class="loss" data-present role="status">
          <strong><InlineSymbol id="safehouse" /> {losses.length === 1 ? "Safehouse lost" : "Safehouses lost"}</strong>
          {#each losses as id (id)}
            <p>{pack.cityById[id].name}{game.cities[id].permanentSafehouse ? " · Returns next setup" : ""}</p>
          {/each}
        </div>
      {/key}
    {/if}
    {#if placement}
      <div class="task" data-present role="status" aria-atomic="true">
        {#key placement.cities.join()}
          <h2 data-ink>{placement.kind === "outbreak" ? "Outbreak" : placement.cities.length > 1 ? "Incidents" : "Incident"} in {placement.cities.map(id => pack.cityById[id].name).join(", ")}</h2>
        {/key}
        {#if placement.bottom}
          <div data-ink>
            <p>Bottom card · {placement.bottom.title}</p>
            <strong class="effect">{placement.bottom.effect}</strong>
          </div>
        {/if}
      </div>
    {:else if drawingPair || resolvingDraw}
      <div class="task" role="status" data-present><h2>{drawingPair ? "Revealing the pair" : "Resolving the draw"}</h2></div>
    {:else if finished}
      <div class="task" role="status" data-present>
        {#key presenting}<h2 data-ink>{presenting ? "Returning the last cards" : "Annual review"}</h2>{/key}
        {#if view.campaign.finalScore !== null}<p>Final score · {view.campaign.finalScore}</p>{/if}
      </div>
    {:else if presenting && (passive || game.pendingTop || game.escalationsInPlay?.length)}
      <div class="task" data-present><h2>Turn paused</h2></div>
    {:else if view.phase === "playing.actions" && !game.pendingTop}
      <div class="tally" data-present {@attach guide?.mark("actions")}>
        {#key game.actionsLeft}<strong data-ink>{game.actionsLeft} {game.actionsLeft === 1 ? "action" : "actions"}</strong>{/key}
        {#each Array(game.actionsLeft) as _, i (i)}<InlineSymbol id="action" />{/each}
      </div>
      <div class="list" data-present class:dense={rows.length > 13}>
        {#each rows as row (row.kind)}
          {@const first = row.choices[0]?.command}
          {@const free = first?.type === "ACTION" && isFreeAction(first.action)}
          <div class="order" class:blocked={!!row.reason}>
            <InspectSlip {palette} headline={row.name} align="right" placement="left" disabled={choosing} compact tone={row.reason ? "refusal" : "legal"}>
              {#snippet trigger()}
                <button
                  type="button" class="row" aria-disabled={!!row.reason || !mine}
                  onclick={() => {
                    if (!mine) return;
                    if (row.choices.length) onchoose(row.name, row.choices);
                    else if (row.reason) soundscape.playFoley("ui-reject", { intensity: 0.55 });
                  }}
                >
                  <InlineSymbol id={row.kind === "assemble-team" ? `van-${here.affiliation}` : row.symbol} />
                  <span class="order-name">{row.name}</span>
                  {#if row.restrictions.length}
                    <small class="restriction" aria-label="Operations {row.restrictions.map(r => r.opsNumber).join(', ')}">{row.restrictions.map(r => r.opsNumber).join("·")}</small>
                  {/if}
                  {#if row.reason}<span aria-label="Unavailable">—</span>
                  {:else if free}<small>Free</small>
                  {:else if mine}<span aria-hidden="true">›</span>{/if}
                </button>
              {/snippet}
              {#if row.reason}
                {row.kind === "auth-715-clear" ? readable(view, row.reason) : row.reason}
              {:else}
                <p>{free ? "Free action" : "One action"}</p>
                {@const item = row.choices[0]!}
                {#if row.kind === "create-checkpoint" && item.payment}
                  <p>{item.payment.instruction}</p>
                  {#if view.viewerSeat}
                    <p><strong>{alternatives.format(item.payment.pool.map(id => readable(view, id)))}</strong></p>
                  {/if}
                  {#if item.moveCheckpoint}<p>Move an existing checkpoint.</p>{/if}
                {:else}
                  {@const count = row.choices.reduce((n, option) => n + (option.payment?.site?.choices ?? 1), 0)}
                  <p>{count > 1 && row.choices.length === 1 ? "Example · " : ""}{actionHint(view, row.kind, row.choices)}</p>
                  {#if item.payment?.instruction}<p>{readable(view, item.payment.instruction)}</p>{/if}
                  {#if count > 1}<p>{count} choices</p>{/if}
                {/if}
              {/if}
              {#if row.kind === "assemble-team"}
                <div class="assembly">
                  <strong>{here.name} · {palette.affiliation[here.affiliation].label} teams only</strong>
                  <p>Assemble at a safehouse. The team must match the city’s affiliation.</p>
                  {#each assemblyReadiness(active.assembly) as { id, held, needed, needsExtra } (id)}
                    {@const label = palette.affiliation[id].label}
                    <span class:local={id === here.affiliation}>
                      <InlineSymbol {id} />{label}
                      <b>{held}/{active.assembly.matching}</b>
                      <span>
                        {#if needed}{needed} more{needsExtra ? " + 1 extra" : ""}
                        {:else if needsExtra}Need 1 extra
                        {:else if id !== here.affiliation}{label} city only
                        {:else}Cards ready{/if}
                      </span>
                    </span>
                  {/each}
                </div>
              {/if}
              {#each row.restrictions as restriction (restriction.id)}
                <p><strong>Operations {restriction.opsNumber}</strong> · {restriction.text}</p>
              {/each}
            </InspectSlip>
          </div>
        {/each}
      </div>
    {:else if game.pendingTop?.t === "escalation"}
      {@const effect = escalationStep(game, game.pendingTop)}
      {@const resolve = decisions.find(o => o.command.type === "DECIDE" && o.command.answer.t === "escalation")}
      <div class="task" data-present>
        <h2><RuleTerm topic={decisionNotes.escalation} text={decisionTitles.escalation} />{#if game.escalationsInPlay?.length === 2} · {3 - game.pendingTop.escalationsLeft} of 2{/if}</h2>
        <button class="print" type="button" aria-label="Inspect Escalation" onclick={() => oninspect(escalation)}>
          <PlayingCard {stock} card={escalation} thumbnail />
        </button>
        <p>{effect.detail}</p>
        {#if counter}
          {@const hold = counter}
          <button type="button" class="intercept" onclick={() => oncard(hold.card, hold.id, hold.seat)}>
            {nameOf(view, hold.seat)} can play {hold.card.title} now ↗
          </button>
        {/if}
        {#if resolve && !passive}
          <button class="go" type="button" onclick={() => oncommand(resolve.command)}>{effect.action} →</button>
        {:else}
          <strong>{effect.action}</strong>
          {#if view.decisionOwner}<p>Waiting for {nameOf(view, view.decisionOwner)}</p>{/if}
        {/if}
      </div>
    {:else if game.pendingTop}
      {@const pending = game.pendingTop}
      {@const title = pending.t === "room-choice" ? roomTitle(view.campaign, pending.room)
        : pending.t === "distribute-action-tokens" ? `${decisionTitles[pending.t]} · ${pending.remaining} left`
        : decisionTitles[pending.t]}
      <div class="task" data-present>
        <h2><RuleTerm topic={decisionNotes[pending.t]} text={title} /></h2>
        {#if pending.t === "choose-liability"}
          <strong>{liabilityTarget(view)}</strong>
        {/if}
        {#if pending.t === "discard-card" || pending.t === "hand-limit"}
          <strong>{nameOf(view, pending.seat)}’s hand</strong>
        {/if}
        {#if pending.t === "discard-card"}
          <p>{readable(view, pending.source)}</p>
        {:else if pending.t === "hand-limit"}
          {@const holder = game.players[pending.seat]}
          <p>{holder.hand.length} cards · limit {holder.handLimit}</p>
        {/if}
        {#if passive || (view.decisionOwner && view.decisionOwner !== view.viewerSeat)}
          {#if view.decisionOwner}
            <p>Waiting for {nameOf(view, view.decisionOwner)}{#if pending.t === "reveal-pearl-tokens"}{" · "}{pending.remaining} {pending.remaining === 1 ? "reveal" : "reveals"} left{/if}</p>
          {/if}
          {#if !passive && pending.t === "forecast" && pending.cards.length}
            <button type="button" class="go" data-forecast onclick={onforecast}>Inspect Forecast</button>
          {/if}
        {:else if pending.t === "hand-limit" || pending.t === "discard-card"}
          {@const hand = game.players[pending.seat].hand}
          {@const canPlay = hand.some(h => h.card.kind === "event" && !eventRefusal(view, pending.seat, h.id))}
          <p>Choose a card in your hand{canPlay ? " or play an Event" : ""}.</p>
          {#if hand.some(h => h.card.kind === "symptom")}<p>Symptoms must stay.</p>{/if}
          {#if decisions.length}
            <button class="go" type="button" onclick={() => onchoose(title, decisions)}>List discards →</button>
          {/if}
        {:else if pending.t === "place-free-checkpoint" || pending.t === "remove-agents-board" || pending.t === "free-infrared-goggles"}
          {@const decline = decisions.find(o => o.command.type === "DECIDE" && "skip" in o.command.answer && o.command.answer.skip)}
          {@const grants = decisions.filter(o => o !== decline)}
          {#if pending.t === "remove-agents-board" && pending.remaining > 1}
            <p>Remove {pending.remaining} agents, one at a time.</p>
          {/if}
          {#if grants.length}
            <button class="go" type="button" onclick={() => onchoose(title, grants)}>
              {pending.t === "place-free-checkpoint" ? "Choose route" : pending.t === "remove-agents-board" ? "Choose city" : "Choose alias"} →
            </button>
          {/if}
          {#if decline}
            <button type="button" data-decision onclick={() => onchoose(title, [decline])}>{decline.label}</button>
          {/if}
        {:else if pending.t === "place-counter-surveillance"}
          <p>{pending.remaining} {pending.remaining === 1 ? "sticker" : "stickers"} left · Cover a surveillance mark.</p>
          <button class="go" type="button" onclick={() => onchoose(title, decisions)}>Choose city →</button>
        {:else if pending.t === "reveal-pearl-tokens"}
          {@const reveal = securityReveals(pending.remaining, decisions)}
          <p><strong>Your choice</strong> · {reveal.instruction}</p>
          {#if !viewingTokens}<button class="go" type="button" onclick={onsecurity}>Open blueprint →</button>{/if}
          {#if reveal.stop}
            {@const stop = reveal.stop}
            <button type="button" data-decision onclick={() => oncommand(stop.command)}>{stop.label}</button>
          {/if}
        {:else if pending.t === "room-choice" && pending.room === "pearl-access-panel"}
          {@const skip = decisions.find(o => o.command.type === "DECIDE" && o.command.answer.t === "room-choice" && "skip" in o.command.answer.choice && o.command.answer.choice.skip)}
          <p>{firstToken ? "Pick a second token or tap the first to put it back." : "Choose two face-up tokens to swap."}</p>
          {#if !viewingTokens}<button class="go" type="button" onclick={onsecurity}>Open blueprint →</button>{/if}
          {#if skip}<button type="button" data-decision onclick={() => oncommand(skip.command)}>Leave them in place</button>{/if}
        {:else if decisions.length}
          <button class="go" type="button" onclick={() => onchoose(title, decisions)}>Choose →</button>
        {/if}
      </div>
    {:else if drawLabel}
      {#if view.phase === "playing.surveillance" && game.surveillanceLoss}
        <div class="task" data-present>
          <strong><InlineSymbol id="surveillance" /> {pack.cityById[active.location].name} · Surveillance {game.surveillanceLoss}</strong>
          {#if active.tempAlias}
            {@const count = Math.min(game.surveillanceLoss, active.hand.filter(card => card.card.kind !== "symptom").length)}
            <p>Temporary alias · {count ? `discard ${count} ${count === 1 ? "card" : "cards"}` : "no cards to discard"}.</p>
          {:else}
            <p>{game.surveillanceLoss} cover at risk. A flame burns this alias permanently.</p>
          {/if}
        </div>
      {/if}
      <footer>
        {#if next && !passive}
          <button type="button" class="go" aria-keyshortcuts="Space" onclick={() => oncommand(next.command)}>{#key drawLabel}<span data-ink>{drawLabel} →</span>{/key}</button>
        {:else}<span>{drawLabel}</span>{/if}
      </footer>
    {/if}
    {#if undo || (mine && view.phase === "playing.actions" && !game.pendingTop)}
      <footer>
        <button type="button" aria-keyshortcuts="Z" aria-disabled={!undo} onclick={() => { if (undo) oncommand(undo); }}>↶ Undo</button>
        {#if end && mine && !game.pendingTop}
          <button class="go" class:leaving={active.infiltration !== null} type="button" aria-keyshortcuts={game.actionsLeft ? undefined : "Space"} onclick={() => game.actionsLeft ? onchoose("End actions", [end]) : oncommand(end.command)}>
            End actions →
            {#if active.infiltration}
              {#each mopUpReturn(active.infiltration) as line (line)}<br />{line}{/each}
            {/if}
          </button>
        {/if}
      </footer>
    {/if}
  </PaperSheet>
  <button class="history" type="button" onclick={onlog} aria-label="Open full action log" aria-describedby={log.length ? logId : undefined}>
    <strong>Action log <span>↗</span></strong>
    {#each log as item, index (item.seq)}
      <span class="line" data-ink id={index === 0 ? logId : undefined} class:recalling={!!item.recalls}>{entryText(view, item)}
        {#if item.recalls && view.phase !== "playing.actions"}
          {#each item.recalls as move}
            <span class="recall">{teamLabel(move.team)} from {pack.cityById[move.from].name}</span>
          {/each}
        {/if}
      </span>
    {/each}
  </button>
</aside>

<style>
  aside {
    flex: 1; min-height: 0; gap: var(--space-2);
    width: 15.25rem; display: flex; flex-direction: column; justify-content: space-between;
    font-size: var(--font-size-label); font-variant-numeric: tabular-nums; pointer-events: none;
  }
  aside > :global(*) { pointer-events: auto; }
  aside > :global(.paper-sheet) { display: flex; flex-direction: column; min-height: 0; }
  header, .tally, footer, .alert, .history { flex: none; }
  .crowded header, .crowded .tally, .crowded footer, .crowded .history { padding-block: var(--space-1); }
  .crowded .alert, .crowded .tally { padding-block: var(--space-0-5); }
  .crowded .order { min-height: 1.125rem; }
  .crowded .row { line-height: 1.15; }
  h2.long { font-size: var(--font-size-card-title); }
  header, footer, .tally, .row, .history strong { display: flex; align-items: center; }
  header, footer { justify-content: space-between; padding: var(--space-2) var(--space-3); }
  header { background: var(--ink-paper); color: var(--surface-manila); gap: var(--space-2); }
  header span { white-space: nowrap; }
  h2, .history strong { font-family: var(--font-display); font-size: var(--font-size-sheet-title); font-weight: 700; line-height: 1.15; text-transform: uppercase; }
  h2 { overflow-wrap: anywhere; }
  .tally { padding: var(--space-2) var(--space-3); gap: var(--space-1); color: var(--ink-stamp-soviet); }
  .tally strong { flex: 1; font-family: var(--font-typewriter); }
  .list { padding: 0 var(--space-2); display: flex; flex-direction: column; min-height: 0; }
  .order { border-top: 1px solid var(--border-paper); height: 2.125rem; min-height: 1.1875rem; }
  .order :global(.inspect-anchor) { display: block; width: 100%; height: 100%; }
  button { cursor: pointer; }
  .row { width: 100%; height: 100%; text-align: left; gap: var(--space-2); padding-inline: var(--space-1); font-size: var(--font-size-body); line-height: 1.18; font-weight: 500; transition: background var(--duration-fast), translate var(--duration-fast); }
  .dense .order { height: 1.625rem; }
  .dense .row { font-size: var(--font-size-label); }
  .order-name { flex: 1; }
  .assembly { margin-top: var(--space-2); border-top: 1px solid var(--border-paper); padding-top: var(--space-1); font-variant-numeric: tabular-nums; }
  .assembly > span { display: grid; grid-template-columns: auto 1fr 2.25rem 7.25rem; gap: var(--space-1); align-items: center; font-size: var(--font-size-label); }
  .assembly span span { text-align: right; }
  .assembly .local { font-weight: 700; }
  .row .restriction { background: var(--ink-stamp-soviet); color: var(--surface-manila); font-weight: 700; line-height: 1.15; padding-inline: var(--space-1); }
  .row small { font-size: var(--font-size-label); }
  .row[aria-disabled="true"] { cursor: help; }
  .blocked .row { color: var(--ink-paper-muted); }
  .row:hover, .row:focus-visible { background: var(--surface-sticker); translate: -0.25rem 0; }
  .loss { padding: var(--space-2) var(--space-3); line-height: 1.2; }
  .effect { display: block; font-size: var(--font-size-label); margin-top: var(--space-1); }
  .loss strong, .effect { color: var(--ink-stamp-soviet); }
  .alert { text-wrap: balance; background: var(--ink-stamp-soviet); color: var(--surface-manila); font-weight: 700; line-height: 1.17; padding: var(--space-1-5) var(--space-3); }
  .alert span { display: block; font-weight: 500; }
  :global(.table:has(> .board[aria-busy="true"])) .alert span { display: none; }
  .print { width: 6rem; justify-self: center; box-shadow: var(--shadow-slip); transform: rotate(-2deg); transition: transform var(--duration-fast); }
  .print:hover, .print:focus-visible { transform: rotate(0) scale(1.06); }
  .intercept { text-align: left; color: var(--ink-stamp-soviet); font-weight: 600; }
  .task { display: grid; gap: var(--space-3); padding: var(--space-3); }
  .go { background: var(--ink-stamp-allied); color: var(--surface-manila); padding: var(--space-1-5) var(--space-2); font-weight: 600; }
  .go.leaving { max-width: 75%; text-wrap: balance; font-size: var(--font-size-label); }
  .go:hover { background: var(--ink-paper); }
  footer button[aria-disabled="true"] { opacity: 0.45; cursor: default; }
  .history {
    display: grid; gap: var(--space-1); background: var(--surface-panel); color: var(--ink-primary); text-align: left;
    padding: var(--space-3); box-shadow: var(--shadow-slip); line-height: 1.22; overflow-wrap: anywhere;
  }
  .history strong { justify-content: space-between; color: var(--signal-attention); font-size: var(--font-size-card-title); }
  .recalling { color: var(--signal-attention); }
  .recall { display: block; color: var(--ink-primary); margin-top: var(--space-1); }
  .line { border-top: 1px solid var(--border-strong); padding-top: var(--space-1); }
</style>
