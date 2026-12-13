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

<div class="profile" class:preview={!introducing} class:dense={!introducing && (actions.length > 1 || !!identity?.assets.length || !!identity?.liabilities.length)} style:--stripe={palette.seat[color].color} {@attach feedback("Operative profile", () => ({ seat, introducing }))}>
  <div class="art"><AgentPortrait label={name} {palette} seat={color} poster fill /></div>
  <div class="record">
    <h2>{name}</h2>
    {#if identity && alias && owner.activeAlias}
      <strong><InlineSymbol id={owner.activeAlias} /> {alias.name}</strong>
    {:else if owner.needsTempAlias}
      <strong>Cover blown</strong>
    {/if}
    <p>{pack.cityById[owner.location].name} · {owner.hand.length}/{owner.handLimit} cards</p>
    {#if trade?.occupation}
      <h3>{trade.occupation.name}</h3>
      <RulesCopy text={trade.occupation.text} />
      {#if trade.occupationStatus}<strong>{trade.occupationStatus}</strong>{/if}
    {/if}
    {#if identity}
      <p><InlineSymbol id="cover" /> {identity.cover} cover left{identity.specialty ? " · " + identity.specialty.name : ""}</p>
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
  .preview {
    width: min(44rem, 72vw); height: auto; grid-template-rows: auto;
    grid-template-columns: min(23rem, 36vw) 1fr;
  }
  .preview .art { height: min(36rem, 64vh); }
  .dense { width: min(55rem, 72vw); }
  .dense .record { gap: var(--space-1); }
  .record {
    margin-left: calc(-1 * var(--space-16)); padding: var(--space-5) var(--space-5) var(--space-5) var(--space-20);
    box-shadow: var(--shadow-slip); background: var(--surface-chrome); border-block: 0.4rem solid var(--stripe);
    display: grid; gap: var(--space-2); overflow-wrap: anywhere;
  }
  h2, h3 { font-weight: 800; font-size: var(--font-size-poster); line-height: 1; font-family: var(--font-display); text-transform: uppercase; }
  h3 { font-size: var(--font-size-overlay-title); margin-top: var(--space-2); color: var(--signal-attention); }
  strong { font-size: var(--font-size-card-title); }
</style>
