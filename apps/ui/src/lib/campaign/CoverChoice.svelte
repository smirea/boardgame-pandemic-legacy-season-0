<script lang="ts">
  import { pack, type AttachedAsset } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import OccupationSlip from "#lib/passports/OccupationSlip.svelte";
  import { fitLine, papers } from "#lib/passports/prints.ts";
  import { paintPassportCover } from "#lib/scene/art.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import type { CampaignDesk } from "./campaign.ts";

  let { view, game, session, palette, inspect }: CampaignDesk = $props();
  const temp = $derived(game.pendingTop?.t === "pick-temp-alias" ? game.pendingTop : null);
  const seat = $derived(temp?.seat ?? view.viewerSeat);
  const color = $derived(seat && passportForSeat(view, seat));
  const owner = $derived(view.table.seats.find((item) => item.seat === seat));
  const choices = $derived(view.options.flatMap(({ command }) => command.type === "CHOOSE_ALIAS" ? [command] : []));
  const occupations = $derived(view.options.flatMap(({ command }) =>
    command.type === "DECIDE" && command.answer.t === "pick-temp-alias"
      ? [{ id: command.answer.occupation, command }]
      : [],
  ));
  const waiting = $derived(temp ? !occupations.length : !choices.length);
  const pending = $derived(view.table.seats
    .filter((s) => temp ? s.seat === temp.seat : !game.aliasesChosen.includes(s.seat))
    .map((s) => s.name).join(", "));

  function assetName(asset: AttachedAsset) {
    return pack.assetById[asset.id].name + (asset.city ? " · " + pack.cityById[asset.city].name : "");
  }
</script>

<section
  class="lineup"
  class:temporary={!!temp}
  aria-label={temp ? "Temporary Alias Selection" : "Choose Starting Cover Identity"}
  {@attach feedback(temp ? "TempAliasSpread" : "StartingAliasSpread", () => ({
    seat, options: temp ? occupations.length : choices.length,
  }))}
>
  <header>
    <div>
      <span class="type">{view.campaign.monthName} / {owner?.name}</span>
      <h2 class="headline">{waiting ? "Awaiting cover" : temp ? "Choose temporary cover" : "Choose your starting cover"}</h2>
    </div>
    <button class="action quiet" type="button" onclick={inspect} data-testid="campaign-step-aside">Inspect board</button>
  </header>

  {#if waiting}
    <p class="waiting" role="status">Waiting for {pending} to choose.</p>
  {:else if color && temp}
    <div class="field">
      <article class="id deal-in">
        <h3 class="headline">Field ID</h3>
        <AgentPortrait {palette} seat={color} fill />
        <strong>{agentRoster[color].given} {agentRoster[color].surname}</strong>
        <p>When you lose cover, discard one card if possible.</p>
      </article>
      <div class="slips">
        {#each occupations as { id, command }, i (id)}
          <button
            type="button"
            class="slip deal-in"
            style:--delay={`${i * 55}ms`}
            onclick={() => {
              if (!session.send(command)) soundscape.playFoley("stamp-thump");
            }}
            data-testid={`temp-alias-${id}`}
            {@attach feedback("TempAliasCard", () => ({ occupation: id }))}
          >
            <OccupationSlip {id} />
          </button>
        {/each}
      </div>
    </div>
  {:else if color}
    <div class="covers">
      {#each choices as command, index (command.affiliation)}
        {@const aff = command.affiliation}
        {@const alias = view.campaign.passports[color].aliases[aff]}
        {@const agent = agentRoster[color]}
        {@const occupation = alias.occupation && pack.occupationById[alias.occupation]}
        {@const cover = paintPassportCover(palette, color, {
          ...agent, ...agent.aliases[aff], affiliation: aff,
        }).toDataURL()}
        <button
          type="button"
          class="choice deal-in"
          style:--delay={`${index * 65}ms`}
          style:--ink={`var(--surface-passport-${aff})`}
          style:rotate={`${(index - (choices.length - 1) / 2) * 2.3}deg`}
          onclick={() => {
            if (!session.send(command)) soundscape.playFoley("paper-slide");
          }}
          data-testid={`choose-alias-${aff}`}
          {@attach feedback("StartingAliasCard", () => ({ seat: color, affiliation: aff }))}
        >
          <div class="scene" style:background-image={`url("${papers[aff].scene}")`}>
            <AgentPortrait {palette} seat={color} affiliation={aff} fill transparent />
            <img class="cover" src={cover} alt={`${aff} passport`} draggable="false" />
          </div>
          <div class="identity">
            <div class="name"><strong {@attach fitLine}>{alias.name}</strong></div>
            <span><InlineSymbol id={aff} size="lg" /> Cover {alias.coverTrackLength - alias.coverScratched}</span>
          </div>
          <div class="notes">
            {#if occupation}
              <h3>{occupation.name}</h3>
              <p><RulesCopy text={occupation.text} /></p>
            {/if}
            {#if alias.assets.length}
              <div class="equipment">
                {#each alias.assets as asset}
                  <span class:lost={asset.dead}>{assetName(asset)}</span>
                {/each}
              </div>
            {/if}
          </div>
        </button>
      {/each}
    </div>
  {/if}
</section>

<style>
  .lineup {
    display: grid;
    gap: var(--space-7);
    justify-items: center;
    width: 100%;
  }
  header, .waiting, .id, .choice {
    background: var(--stock) center/cover;
    box-shadow: var(--shadow-document);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-10);
    padding: var(--space-3) var(--space-5);
    border-left: 0.55rem solid var(--surface-vermilion);
    rotate: -0.5deg;
  }
  .type { color: var(--signal-espionage-deep); }
  .waiting { padding: var(--space-5); }
  .covers, .field {
    display: flex;
    justify-content: center;
    align-items: stretch;
    gap: var(--space-6);
  }
  .choice {
    padding: var(--space-2-5);
    width: 22.5rem;
    height: min(40rem, 73dvh);
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto auto;
    text-align: left;
  }
  .scene {
    position: relative;
    min-height: 0;
    background-size: 100% 100%;
    display: flex;
    align-items: flex-end;
  }
  .scene :global(canvas) {
    height: 100%;
    object-fit: cover;
    object-position: center top;
  }
  .cover {
    position: absolute;
    width: 26%;
    left: -0.9rem;
    bottom: -0.45rem;
    border-radius: 4%;
    rotate: -11deg;
    box-shadow: var(--shadow-slip);
    transition: rotate var(--duration-standard) var(--ease-mechanical);
  }
  .choice, .slip {
    transition: translate var(--duration-fast), scale var(--duration-fast);
  }
  .choice:is(:hover, :focus-visible), .slip:is(:hover, :focus-visible) {
    translate: 0 -0.55rem;
    scale: 1.025;
    z-index: 1;
  }
  .choice:is(:hover, :focus-visible) .cover { rotate: -4deg; }
  .identity {
    display: grid;
    align-items: center;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-2);
    background: var(--ink) var(--paper);
    background-blend-mode: multiply;
    color: var(--ink-primary);
    padding: var(--space-2) var(--space-3);
    font-family: var(--font-display);
    text-transform: uppercase;
    font-weight: 800;
  }
  .name { display: flex; }
  .name strong {
    width: max-content;
    flex: none;
    transform-origin: left;
    font-size: var(--font-size-overlay-title);
    font-style: italic;
  }
  .identity span { display: flex; align-items: center; gap: var(--space-1); }
  .notes {
    padding: var(--space-3) var(--space-2) var(--space-1);
    min-height: 9.5rem;
    font-family: var(--font-print);
    font-weight: 600;
    font-size: var(--font-size-card-title);
    line-height: 1.08;
  }
  .notes h3 {
    margin-bottom: var(--space-1);
    color: var(--ink);
    font-style: italic;
    font-size: var(--font-size-sheet-title);
  }
  .equipment {
    border-top: 1px solid var(--border-paper);
    margin-top: var(--space-2);
    padding-top: var(--space-1);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
  }
  .equipment span + span::before { content: " / "; color: var(--surface-vermilion); }
  .lost { text-decoration: line-through; }
  .field {
    align-items: center;
    gap: var(--space-10);
    font-family: var(--font-print);
    font-weight: 600;
  }
  .id {
    width: 16rem;
    rotate: -4deg;
    padding: var(--space-3);
    text-align: center;
  }
  .id h3 {
    color: var(--surface-sticker);
    background: var(--ink-stamp-allied);
    font-size: var(--font-size-overlay-title);
    padding: var(--space-1);
    margin-bottom: var(--space-2);
  }
  .id strong { display: block; text-transform: uppercase; margin: var(--space-2) 0; }
  .id p { color: var(--ink-stamp-soviet); }
  .slips {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    max-width: 46rem;
    gap: var(--space-6);
  }
  .slip {
    display: grid;
    width: 21rem;
    height: min(20rem, 35dvh);
    text-align: left;
  }
  .slip:nth-child(even) { rotate: 3deg; }
</style>
