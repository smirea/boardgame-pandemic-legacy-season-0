<script lang="ts">
  import { pack, type PlayerView } from "@repo/game";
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
    <div>
      {#each choices as command (command.affiliation)}
        {@const alias = view.campaign.passports[color].aliases[command.affiliation]}
        {@const occupation = alias.occupation && pack.occupationById[alias.occupation]}
        <button type="button" onclick={() => session.send(command)}>
          <AgentPortrait {palette} seat={color} affiliation={command.affiliation} transparent size="xl" />
          <strong><InlineSymbol id={command.affiliation} /> {alias.name}</strong>
          {#if occupation}<b>{occupation.name}</b><span>{occupation.text}</span>{/if}
          <small>Cover · {alias.coverTrackLength - alias.coverScratched}</small>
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
  button { width: 19rem; display: grid; justify-items: center; gap: var(--space-2); cursor: pointer; transition: transform 260ms var(--ease-mechanical); }
  button:hover { transform: translateY(-0.75rem); }
  strong { width: 100%; font-size: var(--font-size-overlay-title); color: var(--ink-paper); background: var(--surface-manila); padding: var(--space-3); }
  button:hover strong { background: var(--surface-saffron); }
  small { font-size: var(--font-size-label); font-family: var(--font-typewriter); }
</style>
