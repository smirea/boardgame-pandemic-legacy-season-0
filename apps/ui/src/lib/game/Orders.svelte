<script lang="ts">
  import TracedIcon from "#lib/symbols/TracedIcon.svelte";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { eventRefusal, pack, playerDrawLabel, type Command, type PlayerId, type SeatId, type OptionItem, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { motionMs } from "#lib/design/tokens.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Placement } from "#lib/scene/boardMotion.svelte.ts";
  import { securityReveals } from "#lib/infiltration/plan.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard, playerCard, type Card } from "#lib/cards/catalog.ts";
  import type { CardStock } from "#lib/cards/print.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import SymbolTrack from "#lib/symbols/SymbolTrack.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { decisionNotes } from "#lib/tutorial/references.ts";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import EscalationSequence from "#lib/scene/EscalationSequence.svelte";
  import { rehearsal } from "./rehearsal.ts";
  import { actionRows, decisionTitle, decisionTitles, escalationStep, liabilityTarget, nameOf, readable } from "./orders.ts";
  import type { Order } from "./orderPlan.ts";
  import OrderCost from "./OrderCost.svelte";
  import { compromisedSafehouses, turnSteps } from "./history.ts";
  import type { DeckPrompt } from "#lib/scene/cardMoves.ts";
  import { AnchoredPopover, restoreTrigger } from "@stefan.inc/boardgame-engine/svelte";

  let { view, cleanup, placement, drawingPair, resolvingDraw, localPlayers, stock, oncard, oninspect, passive, presenting, choosing, order, aiming = false, deckPrompt = null, firstToken, viewingTokens, onsecurity, onchoose, oncancel, oncommand, reopen }: {
    view: PlayerView;
    cleanup?: { count: number; reserve: boolean };
    placement?: Placement;
    drawingPair: boolean;
    resolvingDraw: boolean;
    localPlayers: readonly PlayerId[];
    passive: boolean;
    presenting: boolean;
    choosing: boolean;
    /** The order being given. While it is aimed on the map, this panel holds what it still needs to say. */
    order?: Order | null;
    aiming?: boolean;
    deckPrompt?: DeckPrompt | null;
    firstToken: string;
    viewingTokens: boolean;
    onsecurity: () => void;
    stock: CardStock;
    oncard: (card: Card, id: string, seat: SeatId) => void;
    oninspect: (card: Card) => void;
    onchoose: (label: string, options: OptionItem[]) => void;
    oncancel: () => void;
    oncommand: (command: Command) => void;
    reopen: boolean;
  } = $props();
  const palette = $derived(stock.palette);
  const guide = getGuide();
  const game = $derived(view.game!);
  const active = $derived(game.players[game.active]);
  const here = $derived(pack.cityById[active.location]);
  const finished = $derived(view.phase === "finished");
  const lead = $derived(finished || cleanup ? null : view.phase.startsWith("setup.") || game.pendingTop ? view.decisionOwner : game.active);
  const heading = $derived(finished ? "Campaign complete" : cleanup ? "Game End" : lead ? nameOf(view, lead) : "Together");
  const phaseLabel = $derived(cleanup ? "Debrief" : view.phase.startsWith("setup.") ? "Setup" : view.phase === "postgame" ? "Debrief"
    : view.phase === "upkeep" ? "Upgrades" : finished ? pack.monthNames[view.campaign.month] : null);
  const paused = $derived(presenting && (passive || game.pendingTop || game.escalationsInPlay?.length));
  const showActions = $derived(view.phase === "playing.actions" && !game.pendingTop &&
    !placement && !drawingPair && !resolvingDraw && !cleanup && !paused);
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
  const focus = rehearsal();
  const rows = $derived(actionRows(view));
  const steps = $derived(turnSteps(view));
  const legal = $derived(rows.filter(row => !row.reason));
  const blocked = $derived(rows.filter(row => row.reason));
  let showBlocked = $state(false);
  const visible = $derived(showBlocked ? [...legal, ...blocked] : legal);
  const crowded = $derived(visible.length > 17);
  const chosen = $derived.by(() => {
    const kinds = new Set(order?.choices.map(({ command }) => command.type === "ACTION" ? command.action.a : undefined));
    return kinds.size === 1 ? [...kinds][0] : undefined;
  });
  const aim = $derived(aiming && order?.plan.kind === "cities" ? order.plan.prompt : undefined);
  const settle = $derived({ duration: prefersReducedMotion() ? 0 : motionMs.fast });
  const mine = $derived(!passive && view.viewerSeat === game.active);
  const undo = $derived(!passive && !drawingPair && !resolvingDraw && !placement && !cleanup && !finished &&
    !(presenting && (game.pendingTop || game.escalationsInPlay?.length)) && (mine ? view.options : view.observedActions)
    .find(o => o.command.type === "UNDO" && localPlayers.includes(o.command.player))?.command);
  const compactTrack = $derived(game.actionsLeft > 4);
  const end = $derived(view.options.find((item) => item.command.type === "END_ACTIONS"));
  let doneButton = $state<HTMLButtonElement>();
  let confirming = $state(false);
  $effect(() => {
    void game.actionsLeft;
    void game.turn;
    void game.active;
    void view.phase;
    void end;
    void choosing;
    void doneButton;
    confirming = false;
  });
  const next = $derived(view.options.find((item) => ["BEGIN_TURN", "DRAW_PLAYER_CARDS", "DRAW_THREAT", "FLIP_OPENING_THREAT"].includes(item.command.type)));
  const decisions = $derived(view.options.filter((item) => item.category === "decision"));
  let panel: HTMLElement;
  let obscured = $state(false);
  const idle = $derived.by(() => {
    if (passive || presenting || choosing || obscured || finished || next || decisions.length) return;
    if (mine && end && game.actionsLeft && !game.pendingTop) {
      return `${game.actionsLeft} ${game.actionsLeft === 1 ? "action" : "actions"} left. Click Done to end early.`;
    }
    if (lead && view.viewerSeat && lead !== view.viewerSeat) return `Waiting for ${nameOf(view, lead)}.`;
  });
  $effect(() => {
    const el = panel;
    if (!el) return;
    const sync = () => { obscured = !!el.closest("[inert]"); };
    sync();
    const observer = new MutationObserver(sync);
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      observer.observe(parent, { attributeFilter: ["inert"] });
    }
    return () => observer.disconnect();
  });

  export function orderReturn(origin: Element | null) {
    if (!origin || origin === document.body) return;
    const index = [...panel.querySelectorAll(".row")].indexOf(origin);
    const trigger = origin instanceof HTMLElement && (index >= 0 || origin.matches("[data-deck-action]")) ? origin : undefined;
    return () => focusOrder(index, trigger);
  }

  export function focusOrder(index = 0, trigger?: HTMLElement) {
    if (!panel?.isConnected || passive || presenting || choosing || !localPlayers.length) return;
    const rows = [...panel.querySelectorAll<HTMLButtonElement>(".row")];
    const position = Math.max(0, index);
    const nearby = [...rows.slice(position), ...rows.slice(0, position).reverse()];
    const target = nearby.find(button => button.ariaDisabled !== "true")
      ?? panel.querySelector<HTMLElement>(".go:enabled, [data-decision]:enabled")
      ?? panel.closest(".table")?.querySelector<HTMLElement>("[data-deck-action]:enabled")
      ?? panel.querySelector<HTMLElement>("[data-vote-return]");
    restoreTrigger(target, { returnButton: () => trigger ?? panel.querySelector<HTMLElement>("[data-vote-return]") ?? undefined });
  }

  let autoBeginStalled = $state(false);
  const pauseSurveillance = $derived(game.surveillanceLoss > 0 || Boolean(outbreak) || losses.length > 0);
  const drawLabel = $derived.by(() => {
    switch (view.phase) {
      case "playing.draw": return playerDrawLabel(game.playerDeckCount, !!game.firstDraw);
      case "playing.threat": return `Draw threat · ${game.threatsLeft} left`;
      case "setup.threat": return `Reveal threat · ${game.openingThreatsLeft} left`;
      case "playing.surveillance":
        return game.surveillanceLoss ? "Check surveillance"
          : (outbreak || losses.length) ? "Continue"
          : (autoBeginStalled || undo) ? "Begin turn"
          : null;
      default: return null;
    }
  });
  const autoBegin = $derived(
    view.phase === "playing.surveillance" &&
    !pauseSurveillance &&
    !undo &&
    !obscured &&
    !game.pendingTop &&
    !passive &&
    !presenting &&
    !choosing &&
    !drawingPair &&
    !resolvingDraw &&
    !placement &&
    next?.command.type === "BEGIN_TURN"
      ? next.command
      : null,
  );
  let lastAutoBegin = "";
  $effect(() => {
    const cmd = autoBegin;
    if (!cmd) {
      if (view.phase !== "playing.surveillance") {
        lastAutoBegin = "";
        autoBeginStalled = false;
      }
      return;
    }
    const key = `${game.turn}:${game.active}:${cmd.player}:${game.totalLogCount}`;
    if (lastAutoBegin !== key) {
      lastAutoBegin = key;
      autoBeginStalled = false;
      untrack(() => oncommand(cmd));
    }
    if (!autoBeginStalled) {
      const timer = setTimeout(() => { autoBeginStalled = true; }, 1500);
      return () => clearTimeout(timer);
    }
  });
  const showDraw = $derived(
    !!drawLabel && !deckPrompt && !game.pendingTop && !placement && !drawingPair && !resolvingDraw && !cleanup && !finished && !paused,
  );
  const showSheet = $derived(Boolean(
    (outbreak && !placement) || (losses.length && !placement) || placement || drawingPair || resolvingDraw
    || cleanup || finished || paused || showActions || view.phase === "playing.surveillance" || game.pendingTop || showDraw || undo,
  ));
</script>

{#snippet undoButton()}
  {const ask = $derived(undo && view.undoReveals)}
  {#if ask && showActions}
    <InspectSlip {palette} headline="Ask to undo" subtle align="right" disabled={choosing}>
      {#snippet trigger()}
        <button class="undo" type="button" data-ping="action:undo" aria-keyshortcuts="Z" aria-disabled={!undo}
          aria-label="Ask to undo" onclick={() => { if (undo) oncommand(undo); }}><TracedIcon id="undo" /> Undo</button>
      {/snippet}
      Unanimous vote
    </InspectSlip>
  {:else}
    <button class="undo" type="button" data-ping="action:undo" aria-keyshortcuts="Z" aria-disabled={!undo}
      aria-label={ask ? "Ask to undo" : "Undo"} onclick={() => { if (undo) oncommand(undo); }}>
      <TracedIcon id="undo" /> {ask ? "Ask to undo" : "Undo"}
    </button>
  {/if}
{/snippet}

<aside bind:this={panel} data-orders data-idle-hint={idle} data-ping-fallback="hud:orders" class={{ crowded }} aria-label="Active orders" {@attach feedback("Orders", () => ({ phase: view.phase, active: game.active }))}>
  {#if showSheet}
  <PaperSheet {palette} stock="manila" seed={28} tilt={0.45} crease>
    <header data-ping="hud:orders" {@attach showActions ? guide?.mark("actions") : undefined}>
      <div class={{ actions: showActions }} tabindex="-1" data-vote-return
        data-mission={`${pack.monthNames[view.campaign.month]} · ${view.campaign.attempt}`}
        data-turn={phaseLabel === null ? game.turn : undefined}>
        {#if showActions}
          <InspectSlip {palette} headline="This turn" subtle align="right" disabled={choosing || !steps.length}>
            {#snippet trigger()}
              <SymbolTrack id="action" ping="hud:actions" filled={game.actionsLeft} total={Math.max(4, game.actionsLeft)}
                rows={compactTrack ? 2 : undefined}
                label={`${game.actionsLeft} ${game.actionsLeft === 1 ? "action" : "actions"} left`} size={compactTrack ? "base" : "lg"} />
            {/snippet}
            {steps.map(({ label, count }) => count > 1 ? `${label} ×${count}` : label).join(" · ")}
          </InspectSlip>
        {:else}
          <h2 class={{ long: heading.length > 12 }}>{#key lead}<span data-ink>{heading}</span>{/key}</h2>
        {/if}
      </div>
      {#if showActions}
        {#if mine || undo}{@render undoButton()}{/if}
        {#if end && mine}
          <button bind:this={doneButton} class="go" data-ping="action:end-actions" aria-expanded={game.actionsLeft ? confirming : undefined} type="button" aria-keyshortcuts={game.actionsLeft ? undefined : "Space"}
            onclick={() => { if (game.actionsLeft) confirming = !confirming; else oncommand(end.command); }}>
            {#if !game.actionsLeft && !choosing}<Beacon shape="box" preset="nextAction" />{/if}
            Done
          </button>
          {#if confirming}
            <AnchoredPopover anchor={doneButton} pinned interactive disabled={choosing} role="dialog" aria-label="End actions early" placement="left" ondismiss={() => confirming = false}>
              <div class="confirm">
                <strong>End turn with {game.actionsLeft} {game.actionsLeft === 1 ? "action" : "actions"} left?</strong>
                <button type="button" data-ping="action:cancel-end" onclick={() => confirming = false}>Cancel</button>
                <button type="button" class="go" data-ping="action:confirm-end" onclick={() => { confirming = false; oncommand(end.command); }}>Confirm</button>
              </div>
            </AnchoredPopover>
          {/if}
        {/if}
      {:else if phaseLabel}
        <span>{phaseLabel}</span>
      {/if}
    </header>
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
            {#if placement.bottom.detail}<p>{placement.bottom.detail}</p>{/if}
            {#if placement.bottom.recall}<p>{placement.bottom.recall}</p>{/if}
          </div>
        {/if}
      </div>
    {:else if resolvingDraw && game.pendingTop?.t === "escalation"}
      <div class="task" data-present role="status">
        <h2>Escalation</h2>
        <EscalationSequence scene={{ kind: "orders", step: game.pendingTop.step }} pursuit={game.escalationIncludesPursuit} />
      </div>
    {:else if drawingPair || resolvingDraw}
      <div class="task" role="status" data-present><h2>{drawingPair ? "Revealing the pair" : "Resolving the draw"}</h2></div>
    {:else if cleanup}
      {#key cleanup}
        <div class="task" data-present>
          <h2 data-ink>{cleanup.count} {cleanup.reserve ? "Infection " : ""}{cleanup.count === 1 ? "card" : "cards"}</h2>
          <p>Returning to {cleanup.reserve ? "the reserve" : "the Threat discard"}</p>
        </div>
      {/key}
    {:else if finished}
      <div class="task" role="status" data-present>
        {#key presenting}<h2 data-ink>{presenting ? "Returning the last cards" : "Annual review"}</h2>{/key}
        {#if view.campaign.finalScore !== null}<p>Final score · {view.campaign.finalScore}</p>{/if}
      </div>
    {:else if paused}
      <div class="task" data-present><h2>Turn paused</h2></div>
    {:else if showActions}
      <div class={['list', { dense: visible.length > 11 }]} data-present>
        {#each visible as row (row.kind)}
          <div class={['order', { blocked: !!row.reason }]} animate:flip={settle} in:fade={settle}>
            <InspectSlip {palette} headline={row.name} align="right" placement="left" disabled={choosing} compact tone={row.reason ? "refusal" : "legal"}>
              {#snippet trigger()}
                <button
                  type="button" class="row" data-ping={`action:${row.kind}`} aria-disabled={!!row.reason || !mine} aria-pressed={chosen === row.kind}
                  onclick={() => {
                    if (!mine) return;
                    if (chosen === row.kind) oncancel();
                    else if (row.choices.length) onchoose(row.name, row.choices);
                    else if (row.reason) soundscape.playFoley("ui-reject", { intensity: 0.55 });
                  }}
                >
                  {#if focus?.action === row.kind}<Beacon shape="box" preset="rehearsal" />{/if}
                  <InlineSymbol id={row.kind === "assemble-team" ? `van-${here.affiliation}` : row.symbol} />
                  <span class="order-name">{row.name}</span>
                  {#if !row.reason}<OrderCost {view} choices={row.choices} />{/if}
                </button>
              {/snippet}
              <p><RulesCopy text={row.description} rich /></p>
              {#each row.restrictions as { opsNumber } (opsNumber)}<p class="status">Changed by Operations {opsNumber}</p>{/each}
              {#if row.status}<p class={['status', { refusal: !!row.reason }]}><RulesCopy text={row.status} rich /></p>{/if}
            </InspectSlip>
          </div>
        {/each}
      </div>
      {#if aim}
        <p class="aside" role="status">{aim}</p>
      {:else if blocked.length}
        <button type="button" class="aside" data-ping="hud:unavailable" aria-expanded={showBlocked} onclick={() => showBlocked = !showBlocked}>
          {showBlocked ? "Hide" : ""} {blocked.length} unavailable
        </button>
      {/if}
    {:else if game.pendingTop?.t === "escalation"}
      {const effect = $derived(escalationStep(game, game.pendingTop))}
      {const resolve = $derived(decisions.find(o => o.command.type === "DECIDE" && o.command.answer.t === "escalation"))}
      <div class="task" data-present data-ping="decision:escalation">
        <h2><RuleTerm topic={decisionNotes.escalation} text={decisionTitles.escalation} />{#if game.escalationsInPlay?.length === 2} · {3 - game.pendingTop.escalationsLeft} of 2{/if}</h2>
        <div class="crisis">
          <button class="print" type="button" data-ping="card:escalation" aria-label="Inspect Escalation" onclick={() => oninspect(escalation)}>
            <PlayingCard {stock} card={escalation} thumbnail />
          </button>
          <EscalationSequence scene={{ kind: "orders", step: game.pendingTop.step }} pursuit={game.escalationIncludesPursuit} />
        </div>
        <p>{effect.detail}</p>
        {#if counter}
          {const hold = $derived(counter)}
          <button type="button" class="intercept" data-ping={`card:${hold.id}`} onclick={() => oncard(hold.card, hold.id, hold.seat)}>
            {nameOf(view, hold.seat)} can play {hold.card.title} now ↗
          </button>
        {/if}
        {#if resolve && !passive}
          <button class="go" type="button" data-ping="action:next" aria-keyshortcuts={choosing ? undefined : "Space"} onclick={() => oncommand(resolve.command)}>{#if !choosing}{#key effect.action}<Beacon shape="box" preset="urgentAction" />{/key}{/if}{effect.action} →</button>
        {:else}
          <strong>{effect.action}</strong>
          {#if view.decisionOwner}<p>Waiting for {nameOf(view, view.decisionOwner)}</p>{/if}
        {/if}
      </div>
    {:else if game.pendingTop}
      {const pending = $derived(game.pendingTop)}
      {const title = $derived(decisionTitle(view, pending))}
      <div class="task" data-present data-ping={`decision:${pending.t}`}>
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
          {const holder = $derived(game.players[pending.seat])}
          <p>{holder.hand.length} cards · limit {holder.handLimit}</p>
        {/if}
        {#if passive || (view.decisionOwner && view.decisionOwner !== view.viewerSeat)}
          {#if view.decisionOwner}
            <p>Waiting for {nameOf(view, view.decisionOwner)}{#if pending.t === "reveal-pearl-tokens"}{" · "}{pending.remaining} {pending.remaining === 1 ? "reveal" : "reveals"} left{/if}</p>
          {/if}
        {:else if pending.t === "hand-limit" || pending.t === "discard-card"}
          {const hand = $derived(game.players[pending.seat].hand)}
          {const canPlay = $derived(hand.some(h => h.card.kind === "event" && !eventRefusal(view, pending.seat, h.id)))}
          <p>Choose a card in your hand{canPlay ? " or play an Event" : ""}.</p>
          {#if hand.some(h => h.card.kind === "symptom")}<p>Symptoms must stay.</p>{/if}
          {#if decisions.length}
            <button class="go" type="button" data-ping="action:discards" onclick={() => onchoose(title, decisions)}>List discards →</button>
          {/if}
        {:else if pending.t === "reveal-pearl-tokens"}
          {const reveal = $derived(securityReveals(pending.remaining, decisions))}
          <p><strong>Your choice</strong> · {reveal.instruction}</p>
          {#if !viewingTokens}<button class="go" type="button" data-ping="action:security" onclick={onsecurity}>{#if !choosing}<Beacon shape="box" preset="nextAction" />{/if}Open blueprint →</button>{/if}
          {#if reveal.stop}
            {const stop = $derived(reveal.stop)}
            <button type="button" data-decision onclick={() => oncommand(stop.command)}>{stop.label}</button>
          {/if}
        {:else if pending.t === "room-choice" && pending.room === "pearl-access-panel"}
          {const skip = $derived(decisions.find(o => o.command.type === "DECIDE" && o.command.answer.t === "room-choice" && "skip" in o.command.answer.choice && o.command.answer.choice.skip))}
          <p>{firstToken ? "Pick a second token or tap the first to put it back." : "Choose two face-up tokens to swap."}</p>
          {#if !viewingTokens}<button class="go" type="button" data-ping="action:security" onclick={onsecurity}>{#if !choosing}<Beacon shape="box" preset="nextAction" />{/if}Open blueprint →</button>{/if}
          {#if skip}<button type="button" data-decision onclick={() => oncommand(skip.command)}>Leave them in place</button>{/if}
        {:else}
          {#if pending.t === "remove-agents-board" && pending.remaining > 1}
            <p>Remove {pending.remaining} agents, one at a time.</p>
          {:else if pending.t === "place-counter-surveillance"}
            <p>{pending.remaining} {pending.remaining === 1 ? "sticker" : "stickers"} left · Cover a surveillance mark.</p>
          {/if}
          {#if aim}<p role="status">{aim}</p>{/if}
          {#if aiming && order?.decline}
            {const decline = $derived(order.decline)}
            <button type="button" data-decision data-ping="order:decline" onclick={() => onchoose(order!.label, [decline])}>{decline.label}</button>
          {/if}
          {#if reopen && !choosing && decisions.length}
            <button class="go" type="button" data-ping="action:resume" onclick={() => onchoose(title, decisions)}><Beacon shape="box" preset="nextAction" />Resume choice →</button>
          {/if}
        {/if}
      </div>
    {:else if showDraw}
      {#if view.phase === "playing.draw" && game.playerDeckCount < (game.firstDraw ? 1 : 2)}
        <div class="task" data-present role="status">
          <p>Cannot draw {game.firstDraw ? "a second Player card" : "2 Player cards"}.</p>
        </div>
      {:else if view.phase === "playing.surveillance" && game.surveillanceLoss}
        <div class="task" data-present>
          <strong><InlineSymbol id="surveillance" /> {pack.cityById[active.location].name} · Surveillance {game.surveillanceLoss}</strong>
          {#if active.tempAlias}
            {const count = $derived(Math.min(game.surveillanceLoss, active.hand.filter(card => card.card.kind !== "symptom").length))}
            <p>Temporary alias · {count ? `discard ${count} ${count === 1 ? "card" : "cards"}` : "no cards to discard"}.</p>
          {:else}
            <p>{game.surveillanceLoss} cover at risk. A flame burns this alias permanently.</p>
          {/if}
        </div>
      {/if}
    {:else if view.phase === "playing.surveillance"}
      <div class="task" role="status">
        <p>{next && !passive ? "Starting turn…" : `Waiting for ${nameOf(view, game.active)}…`}</p>
      </div>
    {/if}
    {#if !showActions && (undo || showDraw)}
      <footer>
        {#if undo}{@render undoButton()}{/if}
        {#if showDraw && next && !passive}
          <button type="button" class="go" data-ping="action:next" aria-keyshortcuts="Space" onclick={() => oncommand(next.command)}>{#key drawLabel}{#if !choosing}<Beacon shape="box" preset="nextAction" />{/if}<span data-ink>{drawLabel} →</span>{/key}</button>
        {:else if showDraw}
          <span data-ping="action:next">{drawLabel}</span>
        {/if}
      </footer>
    {/if}
  </PaperSheet>
  {/if}
</aside>

<style>
  aside {
    flex: 1; min-height: 0; gap: var(--space-2);
    width: 100%; min-width: 0; display: flex; flex-direction: column;
    font-size: var(--font-size-label); font-variant-numeric: tabular-nums; pointer-events: none;
  }
  aside > :global(*) { pointer-events: auto; }
  aside > :global(.paper-sheet) { display: flex; flex-direction: column; min-height: 0; }
  header, footer { flex: none; }
  header, footer, .row { display: flex; align-items: center; }
  header, footer { justify-content: space-between; gap: var(--space-2); padding: var(--space-2) var(--space-3); }
  header { background: var(--ink-paper); color: var(--surface-manila); }
  header:has(.actions) { justify-content: flex-start; padding: var(--space-1-5) var(--space-2); gap: var(--space-1); }
  .crowded header, .crowded footer { padding-block: var(--space-1); }
  .crowded .row { line-height: 1.15; }
  h2.long { font-size: var(--font-size-card-title); }
  header > span { white-space: nowrap; }
  h2 { font-family: var(--font-display); font-size: var(--font-size-sheet-title); font-weight: 700; line-height: 1.15; text-transform: uppercase; overflow-wrap: anywhere; }
  .actions { display: flex; color: var(--signal-attention); }
  .aside { flex: none; width: 100%; padding: var(--space-1-5) var(--space-3) var(--space-2); text-align: left; line-height: 1.25; color: var(--ink-paper-muted); }
  button.aside:hover { color: var(--ink-paper); }
  /* lint-design:allow-scroll */
  .list { overflow-y: auto; overscroll-behavior: contain; padding: 0 var(--space-2); display: flex; flex-direction: column; min-height: 0; }
  .order + .order { border-top: 1px solid var(--border-paper); }
  .order { flex: 0 1 2.125rem; min-height: min-content; display: flex; }
  .order :global(.inspect-anchor) { display: block; width: 100%; height: 100%; }
  button { cursor: pointer; }
  .row { width: 100%; height: 100%; text-align: left; gap: var(--space-2); padding-inline: var(--space-1); font-size: var(--font-size-body); line-height: 1.18; font-weight: 500; transition: background var(--duration-fast), translate var(--duration-fast); }
  .dense .order { flex-basis: 1.625rem; }
  .dense .row { font-size: var(--font-size-label); }
  .order-name { flex: 1; }
  .status { margin-top: var(--space-1); color: var(--ink-paper-muted); font-size: var(--font-size-label); }
  .status.refusal { color: var(--signal-espionage-deep); }
  .row[aria-disabled="true"] { cursor: help; }
  .row[aria-pressed="true"] { background: var(--surface-saffron); font-weight: 600; }
  .blocked .row { color: var(--ink-paper-muted); font-style: italic; opacity: 0.7; }
  .row { position: relative; }
  @media (hover: hover) {
    .row:hover { translate: -0.25rem 0; }
    .row:not([aria-pressed="true"]):hover { background: var(--surface-sticker); }
  }
  .loss { padding: var(--space-2) var(--space-3); line-height: 1.2; }
  .effect { display: block; font-size: var(--font-size-label); margin-top: var(--space-1); }
  .loss strong, .effect { color: var(--ink-stamp-soviet); }
  .crisis { display: grid; align-items: center; grid-template-columns: 30% 1fr; gap: var(--space-2); }
  .crisis .print { width: 100%; }
  .task:has(.crisis) { border-top: 0.35rem solid var(--ink-stamp-soviet); }
  .task:has(.crisis) .go { background: var(--ink-stamp-soviet); }
  .print { width: 6rem; justify-self: center; box-shadow: var(--shadow-slip); transform: rotate(-2deg); transition: transform var(--duration-fast); }
  .print:hover { transform: rotate(0) scale(1.06); }
  .intercept { text-align: left; color: var(--ink-stamp-soviet); font-weight: 600; }
  .task { display: grid; gap: var(--space-3); padding: var(--space-3); }
  .go { position: relative; background: var(--ink-stamp-allied); color: var(--surface-manila); padding: var(--space-1-5) var(--space-2); font-weight: 600; }
  .go:hover { background: var(--ink-paper); }
  header > .go { margin-left: auto; background: var(--surface-manila); color: var(--ink-paper); }
  header > .go:hover { background: var(--signal-attention); }
  .confirm { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); padding: var(--space-3); background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-slip); }
  .confirm strong { grid-column: 1 / -1; }
  .confirm button:hover { background: var(--signal-attention); color: var(--ink-paper); }
  .undo { display: inline-flex; align-items: center; gap: var(--space-1); white-space: nowrap; }
  header .undo { padding: var(--space-1-5) var(--space-1); color: var(--surface-manila); }
  header .undo[aria-disabled="false"]:hover { color: var(--signal-attention); }
  footer .go { text-align: right; text-wrap: balance; }
  .undo[aria-disabled="true"] { opacity: 0.45; cursor: default; }
  @media (any-pointer: coarse) {
    .list .order { flex-shrink: 0; min-height: var(--touch-target); }
    .row, .undo, .go, .confirm button, button.aside { min-height: var(--touch-target); }
  }
  @container campaign (width < 84rem) or (height < 49rem) {
    aside > :global(.paper-sheet) {
      overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain; scroll-padding-block: 3.5rem;
    }
    header, footer {
      position: sticky; z-index: 1; flex-wrap: wrap; padding: var(--space-1) var(--space-2);
    }
    header { top: 0; }
    header:has(.actions) { padding: var(--space-1); gap: var(--space-0-5); }
    header > .go { padding-inline: var(--space-1-5); }
    footer { bottom: 0; background: var(--surface-manila); }
    .task { gap: var(--space-2); padding: var(--space-2); }
    .task, .loss, .list { flex-shrink: 0; }
    .list { padding-inline: var(--space-1); overflow: visible; }
    .order { min-height: 2.125rem; }
    .row { gap: var(--space-1); }
  }
</style>
