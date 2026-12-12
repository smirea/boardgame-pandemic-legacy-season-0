<script lang="ts">
  import { identityDetails } from "#lib/passports/identityDetails.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import type { PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { nameOf } from "#lib/game/orders.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let { view, session, palette }: {
    view: PlayerView;
    session: SessionView;
    palette: Palette;
  } = $props();
  const game = $derived(view.game!);
  const color = $derived(view.viewerSeat ? passportForSeat(view, view.viewerSeat) : null);
  const choices = $derived(view.options.flatMap((o) => o.command.type === "CHOOSE_ALIAS" ? [o.command] : []));
</script>

<section {@attach feedback("AliasChoice", () => ({ color }))}>
  {#if color && choices.length}
    <h2>{nameOf(view, view.viewerSeat!)} · Choose an identity</h2>
    <RuleLinks topics={["alias", "cover", "change"]} />
    <div>
      {#each choices as command (command.affiliation)}
        {@const alias = view.campaign.passports[color].aliases[command.affiliation]}
        {@const { occupation, specialty, cover, assets, liabilities } = identityDetails(alias)}
        <button type="button" onclick={() => session.send(command)}>
          <AgentPortrait {palette} seat={color} affiliation={command.affiliation} transparent size="xl" />
          <strong><InlineSymbol id={command.affiliation} /> {alias.name}</strong>
          <small>{specialty ? specialty.name + " · " : ""}Cover {cover}</small>
          {#if occupation}<b>{occupation.name}</b><span><RulesCopy text={occupation.text} /></span>{/if}
          {#if specialty}<span class="special"><RulesCopy text={specialty.text} /></span>{/if}
          {#if assets.length}<span class="assets">{assets.join(" / ")}</span>{/if}
          {#if liabilities.length}<span class="liabilities">{liabilities.length === 1 ? "Liability" : "Liabilities"} · {liabilities.join(" / ")}</span>{/if}
        </button>
      {/each}
    </div>
  {:else}
    <h2>Awaiting identities</h2>
    <p>{game.seats.filter((s) => !game.aliasesChosen.includes(s)).map((s) => nameOf(view, s)).join(" · ")}</p>
  {/if}
</section>

<style>
  section { display: grid; gap: var(--space-6); justify-items: center; }
  div { display: flex; align-items: start; gap: var(--space-6); }
  h2, strong { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; line-height: 1.15; text-transform: uppercase; }
  button { width: 21rem; line-height: 1.3; display: grid; justify-items: center; gap: var(--space-2); cursor: pointer; transition: transform 260ms var(--ease-mechanical); }
  button:is(:hover, :focus-visible) { transform: translateY(-0.75rem); }
  strong { width: 100%; font-size: var(--font-size-overlay-title); color: var(--ink-paper); background: var(--surface-manila); padding: var(--space-3); }
  button:is(:hover, :focus-visible) strong { background: var(--surface-saffron); }
  small { font-size: var(--font-size-label); font-family: var(--font-typewriter); color: var(--surface-saffron); font-variant-numeric: tabular-nums; }
  .assets, .liabilities, .special { font-size: var(--font-size-label); }
  .assets, .liabilities { font-weight: 600; }
  .assets { border-top: 1px solid currentColor; padding-top: var(--space-2); }
  .liabilities { color: var(--surface-saffron); }
</style>
