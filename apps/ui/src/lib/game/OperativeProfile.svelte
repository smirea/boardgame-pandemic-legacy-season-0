<script lang="ts">
  import { pack, type PlayerView, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { identityDetails, occupationDetails } from "#lib/passports/identityDetails.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { entryText, turnActions } from "./history.ts";
  import { nameOf } from "./orders.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let { view, seat, palette, introducing = false }: {
    view: PlayerView;
    seat: SeatId;
    palette: Palette;
    introducing?: boolean;
  } = $props();

  const game = $derived(view.game!);
  const owner = $derived(game.players[seat]);
  const name = $derived(nameOf(view, seat));
  const color = $derived(passportForSeat(view, seat));
  const alias = $derived(owner.passport && owner.activeAlias
    ? view.campaign.passports[owner.passport].aliases[owner.activeAlias] : null);
  const identity = $derived(alias?.created && !alias.burned && !owner.needsTempAlias && !owner.tempAlias
    ? identityDetails(alias, owner.usedThisTurn) : null);
  const trade = $derived(owner.tempAlias ? occupationDetails(owner.tempAlias, owner.usedThisTurn) : identity);
  const actions = $derived(introducing ? [] : turnActions(view, seat));
</script>

<div class="profile" class:compact={!introducing} class:dense={!introducing && (actions.length > 1 || !!identity?.assets.length || !!identity?.liabilities.length)} style:--stripe={palette.seat[color].color} {@attach feedback("Operative profile", () => ({ seat, introducing }))}>
  <div class="art"><AgentPortrait label={name} {palette} seat={color} poster={introducing} transparent fill /></div>
  <div class="record">
    <div class="credentials">
      <h2>{name}</h2>
      {#if identity && alias && owner.activeAlias}
        <strong><InlineSymbol id={owner.activeAlias} /> {alias.name}</strong>
      {:else if owner.tempAlias}
        <strong>Temporary</strong>
      {:else if owner.needsTempAlias || alias?.burned}
        <strong>Cover blown</strong>
      {/if}
      {#if introducing}
        <p>{pack.cityById[owner.location].name} · {owner.hand.length}/{owner.handLimit} cards</p>
      {/if}
    </div>
    {#if !introducing}
      <p class="counts">
        {pack.cityById[owner.location].name}
        <span>{owner.hand.length}/{owner.handLimit} cards</span>
        {#if game.active === seat && view.phase === "playing.actions"}
          <span><InlineSymbol id="action" /> {game.actionsLeft} left</span>
        {/if}
        {#if view.campaign.rules.includes("E")}
          <span><InlineSymbol id="action-token" /> {owner.actionTokens}</span>
        {/if}
      </p>
    {/if}
    {#if trade?.occupation}
      <h3>{trade.occupation.name}</h3>
      <p><RulesCopy text={trade.occupation.text} /></p>
      {#if trade.occupationStatus}<strong>{trade.occupationStatus}</strong>{/if}
    {/if}
    {#if identity}
      <p><InlineSymbol id="cover" /> {identity.cover}{#if !introducing && alias}/{alias.coverTrackLength}{/if} cover left{identity.specialty ? " · " + identity.specialty.name : ""}</p>
      {#if !introducing}
        {#if identity.assets.length}<p><b>Assets</b> · {identity.assets.join(", ")}</p>{/if}
        {#if identity.liabilities.length}<p><b>Liabilities</b> · {identity.liabilities.join(", ")}</p>{/if}
      {/if}
    {/if}
    {#if actions.length}
      <h3>Turn {game.turn}</h3>
      {#each actions.slice(-4) as action (action.seq)}
        <p>{entryText(view, action).slice(name.length).replace(/^ · /, "")}</p>
      {/each}
    {/if}
  </div>
</div>

<style>
  .profile {
    width: 100%; height: 100%; display: grid; grid-template-columns: 53% 47%; grid-template-rows: 100%; align-items: center;
    font-weight: 500; font-size: var(--font-size-body); line-height: 1.26; font-family: var(--font-ui); text-align: left;
    color: var(--ink-primary); font-variant-numeric: tabular-nums;
  }
  .art { height: 100%; min-height: 0; z-index: 1; align-self: end; }
  .record {
    margin-left: calc(-1 * var(--space-16)); padding: var(--space-5) var(--space-5) var(--space-5) var(--space-20);
    box-shadow: var(--shadow-slip); background: var(--surface-chrome); border-block: 0.4rem solid var(--stripe);
    display: grid; gap: var(--space-2); overflow-wrap: anywhere;
  }
  h2, h3 { font-weight: 800; font-size: var(--font-size-poster); line-height: 1; font-family: var(--font-display); text-transform: uppercase; }
  h3 { font-size: var(--font-size-overlay-title); margin-top: var(--space-2); color: var(--signal-attention); }
  strong { font-size: var(--font-size-card-title); }
  .credentials { display: grid; gap: var(--space-2); }
  .compact {
    width: var(--dossier-width, 19rem); height: auto; grid-template-columns: 6rem minmax(0, 1fr); grid-template-rows: auto;
    box-shadow: var(--shadow-document); outline: var(--dossier-outline, none);
    background: var(--surface-manila); color: var(--ink-paper); border-top: 0.375rem solid var(--stripe);
  }
  .compact .art { background: var(--surface-map-margin); align-content: end; }
  .compact .record { display: contents; }
  .compact .credentials {
    padding: var(--space-2) var(--space-3); gap: var(--space-1); align-content: center; align-self: stretch;
    color: var(--ink-primary); background: var(--surface-chrome); border-left: 0.25rem solid var(--stripe);
  }
  .compact h2 { font-size: var(--font-size-sheet-title); }
  .compact strong { font-size: var(--font-size-body); }
  .counts {
    display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-1) var(--space-2);
    justify-content: space-between; font-size: var(--font-size-label); font-weight: 700;
  }
  .counts span { white-space: nowrap; }
  .compact .record > :not(.credentials) { grid-column: 1 / -1; margin-inline: var(--space-4); margin-top: var(--space-2); }
  .compact.dense { width: max(var(--dossier-width, 19rem), 22rem); }
  .compact.dense .record > :not(.credentials) { margin-top: var(--space-1); }
  .compact .record > h3 {
    color: var(--ink-paper); font-size: var(--font-size-card-title); margin-top: var(--space-3);
    border-bottom: 1px solid var(--border-paper); padding-bottom: var(--space-1);
  }
  .compact .record > :last-child:not(.credentials) { margin-bottom: var(--space-4); }
</style>
