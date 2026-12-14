<script lang="ts">
  import { pack, type PlayerView, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { identityDetails, occupationDetails } from "#lib/passports/identityDetails.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import SymbolTrack from "#lib/symbols/SymbolTrack.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { nameOf } from "./orders.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let { view, seat, palette }: {
    view: PlayerView;
    seat: SeatId;
    palette: Palette;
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
</script>

<div class="profile" style:--stripe={palette.seat[color].color} {@attach feedback("Operative profile", () => ({ seat }))}>
  <div class="art"><AgentPortrait label={name} {palette} seat={color} poster transparent fill /></div>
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
      <p>{pack.cityById[owner.location].name} · {owner.hand.length}/{owner.handLimit} cards</p>
    </div>
    {#if trade?.occupation}
      <h3>{trade.occupation.name}</h3>
      <p><RulesCopy text={trade.occupation.text} /></p>
      {#if trade.occupationStatus}<strong>{trade.occupationStatus}</strong>{/if}
    {/if}
    {#if identity && alias}
      <p><SymbolTrack id="cover" filled={identity.cover} total={alias.coverTrackLength} size="base" /> cover left{identity.specialty ? " · " + identity.specialty.name : ""}</p>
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
</style>
