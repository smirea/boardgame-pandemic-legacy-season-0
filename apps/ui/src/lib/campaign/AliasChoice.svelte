<script lang="ts">
  import { identityDetails } from "#lib/passports/identityDetails.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { referencedMechanics } from "#lib/tutorial/mechanics.ts";
  import MechanicSlip from "#lib/tutorial/MechanicSlip.svelte";
  import type { PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import SeatAvatar from "#lib/agents/SeatAvatar.svelte";
  import { nameOf } from "#lib/game/orders.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { temporaryAliases } from "#lib/cards/catalog.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let { view, session, assets }: {
    view: PlayerView;
    session: SessionView;
    assets: DeskAssetBundle;
  } = $props();
  const palette = $derived(assets.palette);
  const guide = getGuide();
  const game = $derived(view.game!);
  const id = $props.id();
  const pendingSeats = $derived(game.seats.filter(s => !game.aliasesChosen.includes(s)));
  const waiting = $derived(pendingSeats.map(s => nameOf(view, s)).join(" · "));
  const temporary = $derived(game.seats.some(s => !game.players[s].passport) &&
    (!view.viewerSeat || !game.players[view.viewerSeat].passport || game.aliasesChosen.includes(view.viewerSeat)));
  const color = $derived(view.viewerSeat ? passportForSeat(view, view.viewerSeat) : null);
  const commands = $derived(view.options.flatMap((o) => o.command.type === "CHOOSE_ALIAS" ? [o.command] : []));
  const choices = $derived(commands.filter(c => c.affiliation !== undefined));
  const returns = $derived(commands.flatMap(command => {
    const owner = view.table.seats.find(s => s.player === command.player);
    return owner && command.temporary === null ? [{ owner, command }] : [];
  }));

</script>

{#snippet avatar(seat: typeof game.seats[number], compact = false, onLight = false)}
  <SeatAvatar {palette} seat={passportForSeat(view, seat)} label={nameOf(view, seat)} size={compact ? "sm" : "md"} {onLight} shadow />
{/snippet}

<section {@attach feedback("AliasChoice", () => ({ color }))}>
  {#if temporary}
    {const choosing = $derived(view.viewerSeat && !game.aliasesChosen.includes(view.viewerSeat))}
    <h2 data-present tabindex="-1" data-vote-return aria-live="polite" class="heading">
      {#if choosing && view.viewerSeat}
        {@render avatar(view.viewerSeat)}
        <span>{nameOf(view, view.viewerSeat)} · Choose a temporary alias</span>
      {:else}
        <span>Waiting for</span>
        {#each pendingSeats as seat, i (seat)}
          {#if i > 0}<span aria-hidden="true">·</span>{/if}
          <span class="waiting-seat">{@render avatar(seat, true)}{nameOf(view, seat)}</span>
        {/each}
      {/if}
    </h2>
    {#if guide}
      <div class="guide-note">
        {#if guide.enabled}
          <p>A temporary alias gives you an occupation ability but no cover track. Discard 1 Player card whenever you would lose cover.</p>
        {/if}
        {#if !session.readOnly}
          <div class="guide-links">
            <RuleLinks topics={["temporary", "surveillance", "alias"]} />
            <button type="button" class="open-guide" data-ping="hud:guide" onclick={() => guide.showHandbook("characters")}>Field guide</button>
          </div>
        {/if}
      </div>
    {/if}
    <div data-present class="temporary">
      {#each temporaryAliases as { occupation, card } (occupation)}
        {const holder = $derived(game.seats.find(s => game.players[s].tempAlias === occupation))}
        {const take = $derived(commands.find(c => c.temporary === occupation))}
        {const release = $derived(returns.find(r => r.owner.seat === holder))}
        {const available = $derived(take && canAdvance(session))}
        {const label = $derived(holder ? card.title + " · " + nameOf(view, holder) : "Take " + card.title)}
        <article class={{ taken: !!holder }} data-ping={`temp-alias:${occupation}`}>
          <InspectSlip {palette} headline={card.title} compact>
            {#snippet trigger()}
              <button type="button" data-briefing-step={available ? "" : undefined} aria-disabled={!available} aria-label={label}
                aria-describedby={`${id}-${occupation}`} onclick={() => available && session.send(take!)}>
                <PlayingCard stock={assets} {card} />
                <span hidden id={`${id}-${occupation}`}>{card.text}</span>
              </button>
            {/snippet}
            {#if card.face.kind === "alias"}<RulesCopy text={card.face.ability + " " + card.face.cover} />{/if}
          </InspectSlip>
          {#if holder}
            {#if release && canAdvance(session)}
              <button type="button" class="holder" data-ink aria-label={`Return ${card.title} for ${nameOf(view, holder)}`}
                onclick={event => {
                  const cardButton = event.currentTarget.previousElementSibling;
                  if (cardButton instanceof HTMLButtonElement) cardButton.focus({ preventScroll: true });
                  session.send(release.command);
                }}>
                {@render avatar(holder, true, true)}
                <span class="holder-name">{nameOf(view, holder)}</span>
                <span class="holder-return">Return</span>
              </button>
            {:else}
              <strong class="holder" data-ink>
                {@render avatar(holder, true, true)}
                <span class="holder-name">{nameOf(view, holder)}</span>
              </strong>
            {/if}
          {/if}
        </article>
      {/each}
    </div>
  {:else if color && choices.length}
    <h2 data-present tabindex="-1" data-vote-return class="heading">
      {@render avatar(view.viewerSeat!)}
      <span>{nameOf(view, view.viewerSeat!)} · Choose an identity</span>
    </h2>
    {#if !session.readOnly}
      <div class="guide-links">
        <RuleLinks topics={["alias", "cover", "change"]} />
        {#if guide}<button type="button" class="open-guide" data-ping="hud:guide" onclick={() => guide.showHandbook("characters")}>Field guide</button>{/if}
      </div>
    {/if}
    <div class="identities">
      {#each choices as command (command.affiliation)}
        {const alias = $derived(view.campaign.passports[color].aliases[command.affiliation])}
        {const { occupation, specialty, cover, assets, liabilities } = $derived(identityDetails(alias))}
        {const mechanics = $derived(referencedMechanics([occupation?.text, specialty?.text].filter(Boolean).join(" "), topic => guide?.allows(topic) ?? true))}
        <button data-present type="button" data-ping={`alias:${color}:${command.affiliation}`} data-briefing-step disabled={!canAdvance(session)} onclick={() => session.send(command)}>
          <div class="portrait"><AgentPortrait label={alias.name} {palette} seat={color} affiliation={command.affiliation} transparent fill size="xl" /></div>
          <strong><InlineSymbol id={command.affiliation} /> {alias.name}</strong>
          <small>{specialty ? specialty.name + " · " : ""}Cover {cover}</small>
          {#if occupation}<b>{occupation.name}</b><span><RulesCopy text={occupation.text} /></span>{/if}
          {#if specialty}<span class="special"><RulesCopy text={specialty.text} /></span>{/if}
          {#if assets.length}<span class="assets">{assets.join(" / ")}</span>{/if}
          {#if liabilities.length}<span class="liabilities">{liabilities.length === 1 ? "Liability" : "Liabilities"} · {liabilities.join(" / ")}</span>{/if}
          {#if mechanics.length}<MechanicSlip items={mechanics} {palette} />{/if}
        </button>
      {/each}
    </div>
    {#if returns.length && canAdvance(session)}
      <div>
        {#each returns as { owner, command } (owner.seat)}
          <button type="button" class="return-card" onclick={() => session.send(command)}>
            {@render avatar(owner.seat, true)}
            <span>Return temporary card for {owner.name}</span>
          </button>
        {/each}
      </div>
    {/if}
  {:else}
    <h2 data-present tabindex="-1" data-vote-return>Awaiting identities</h2>
    {#key waiting}
      <div class="waiting-list" data-ink>
        {#each pendingSeats as seat (seat)}
          <span class="waiting-seat">{@render avatar(seat, true)}{nameOf(view, seat)}</span>
        {/each}
      </div>
    {/key}
  {/if}
  {#if canAdvance(session) && commands.some(command => command.temporary !== undefined)}
    <p>You can return a temporary alias until everyone has an identity.</p>
  {/if}
</section>

<style>
  section { display: grid; gap: var(--space-6); justify-items: center; }
  div { display: flex; align-items: start; gap: var(--space-6); }
  h2, strong { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; line-height: 1.15; text-transform: uppercase; }
  button { width: 21rem; line-height: 1.3; display: grid; justify-items: center; gap: var(--space-2); cursor: pointer; transition: transform 260ms var(--ease-mechanical); }
  @media (hover: hover) {
    button:not(.return-card, .open-guide, [aria-disabled="true"]):hover { transform: translateY(-0.75rem); }
  }
  .portrait { width: var(--portrait-width-xl); }
  .guide-note { display: grid; gap: var(--space-2); justify-items: center; max-width: 56rem; text-align: center; }
  .guide-note p { font-size: var(--font-size-body); color: var(--ink-primary); line-height: 1.3; }
  .guide-links { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-3); }
  .open-guide {
    width: auto;
    display: inline-flex;
    align-items: center;
    padding: var(--space-1) var(--space-3);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-size: var(--font-size-label);
    font-weight: 600;
    box-shadow: var(--shadow-slip);
  }
  .open-guide:hover { color: var(--signal-attention); }
  .return-card {
    width: auto;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 2.75rem;
    color: var(--surface-saffron);
  }
  .return-card:hover { text-decoration: underline; text-underline-offset: 0.2em; }
  h2 { max-width: 88vw; text-align: center; overflow-wrap: anywhere; }
  .heading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
  }
  .waiting-list {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    font-size: var(--font-size-sheet-title);
  }
  .waiting-seat {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .temporary { padding-bottom: var(--space-16); }
  .temporary article { position: relative; width: min(21.5vw, 38vh); }
  .temporary button { display: block; width: 100%; }
  .temporary button[aria-disabled="true"] { cursor: default; }
  .temporary .holder {
    position: absolute;
    top: 100%;
    left: 5%;
    width: 90%;
    rotate: -2deg;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1-5) var(--space-2-5);
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    line-height: 1.1;
    text-transform: uppercase;
    color: var(--ink-paper);
    text-align: left;
    box-shadow: var(--shadow-slip);
  }
  .holder-name {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .holder-return {
    margin-left: auto;
    flex: none;
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: var(--space-0-5) var(--space-1-5);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 35%, transparent);
    border-radius: 0.2rem;
  }
  .temporary button.holder { background: var(--surface-saffron); }
  .temporary button.holder:hover { background: var(--signal-attention); transform: none; }
  .taken :global(.playing-card) { opacity: 0.84; }
  strong { width: 100%; font-size: var(--font-size-overlay-title); color: var(--ink-paper); background: var(--surface-manila); padding: var(--space-3); }
  button:hover strong { background: var(--surface-saffron); }
  small { font-size: var(--font-size-label); font-family: var(--font-typewriter); color: var(--surface-saffron); font-variant-numeric: tabular-nums; }
  .assets, .liabilities, .special { font-size: var(--font-size-label); }
  .assets, .liabilities { font-weight: 600; }
  .assets { border-top: 1px solid currentColor; padding-top: var(--space-2); }
  .liabilities { color: var(--surface-saffron); }
  @container campaign (width < 84rem) or (height < 49rem) {
    section {
      width: 100%; max-height: 100cqh; padding: var(--space-3);
      overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain;
    }
    section, div { gap: var(--space-3); }
    .heading { max-width: calc(100% - 23rem); font-size: var(--font-size-overlay-title); }
    .guide-note p { font-size: var(--font-size-label); }
    .open-guide { min-height: var(--touch-target, 0rem); }
    .temporary article { width: min(21.5cqw, 37cqh); }
    .identities button { width: min(29cqw, 21rem); }
    .portrait { width: min(15rem, 28cqh); }
    strong { font-size: var(--font-size-sheet-title); padding: var(--space-2); }
  }
</style>
