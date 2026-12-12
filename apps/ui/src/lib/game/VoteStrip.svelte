<script lang="ts">
  import type { PlayerView } from "@repo/game";
  import { tableVoters } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { voterSeats } from "#lib/session/attendance.ts";
  import { intelOffer, participants, sameProposal, type Proposal } from "#lib/session/agreement.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { reports } from "#lib/files/documents.ts";
  import { playerCard } from "#lib/cards/catalog.ts";
  import { nameOf } from "./orders.ts";
  import { drawName } from "./history.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let { session, view, palette, onagree }: {
    session: SessionView;
    view: PlayerView;
    palette: Palette;
    onagree?: (choice: Proposal) => void;
  } = $props();

  const mine = $derived(session.ballots.find((b) => b.player === session.player));
  const pending = $derived(session.ballots[0]);
  const seats = $derived(participants(voterSeats(view.table.seats, session.attendance), view.game?.active, pending));
  const eligible = $derived(seats.some(s => s.player === session.player));
  const exchange = $derived.by(() => {
    const offer = intelOffer(pending);
    if (!offer || !view.game) return;
    const { active, players } = view.game;
    const giver = offer.direction === "give" ? active : offer.target;
    const recipient = offer.direction === "give" ? offer.target : active;
    const card = players[giver].hand.find(c => c.id === offer.card)?.card;
    const name = card ? playerCard(card).title : drawName(offer.card);
    return `${nameOf(view, giver)} → ${nameOf(view, recipient)} · ${name}`;
  });
  const people = $derived(tableVoters({ seats }, {
    colorOfSeat: (s) => palette.seat[passportForSeat(view, s)].color,
    hasVoted: (id) => session.ballots.some((b) => b.player === id),
  }));

  function summary(choice: Proposal) {
    switch (choice.type) {
      case "ACTION": return "Proposed";
      case "ADVANCE": return "Ready";
      case "START_GAME": return "Start";
      case "BEGIN_JANUARY": return "January";
      case "CONFIRM_EVENTS": return "Deal";
      case "FINISH_UPKEEP": return "Finish";
      case "CONTINUE": return "Debrief";
      case "RESOLVE_DOOR_14": return choice.choice;
      case "DECIDE": {
        const answer = choice.answer;
        if ("choice" in answer && typeof answer.choice === "string") return answer.choice;
        if (answer.t === "file-report") return `File ${answer.chosen}`;
        if (answer.t === "deployment-report") return reports[answer.t][answer.answer];
        if (answer.t === "transmission-report") return reports[answer.t][answer.method];
        if (answer.t === "psych-questions") return Object.values(answer.answers).join(" / ");
        return view.options.find((o) => sameProposal(o.command, choice))?.label ?? "Selected";
      }
      default: return "Ready";
    }
  }
</script>

{#if session.mode !== "solo"}
  <section aria-label="Table votes" aria-live="polite" {@attach feedback("VoteStrip", () => ({ voters: people.length }))}>
    {#if exchange}<strong class="exchange">{exchange}</strong>{/if}
    {#each people as person (person.player)}
      {@const seat = seats.find((s) => s.player === person.player)!.seat}
      {@const away = session.attendance && !session.attendance.present.some((p) => p.id === person.player)}
      {@const ballot = session.ballots.find((b) => b.player === person.player)}
      <div class:voted={person.voted} class:differs={mine && ballot && !sameProposal(mine, ballot)} style:--color={person.color}>
        <span><AgentPortrait {palette} seat={passportForSeat(view, seat)} size="xs" transparent /></span>
        <p><strong>{person.name}</strong><br />{away ? "Away" : ballot ? `✓ ${summary(ballot)}` : "Waiting"}</p>
        {#if ballot && person.player === session.player}
          <button type="button" onclick={() => session.withdraw()}>Withdraw</button>
        {:else if ballot && onagree && eligible && (!mine || !sameProposal(mine, ballot)) && view.viewerSeat && session.ballots.find((b) => sameProposal(b, ballot)) === ballot}
          <button type="button" onclick={() => onagree?.(ballot)}>Agree</button>
          {#if exchange}<button type="button" onclick={() => session.withdraw()}>Decline</button>{/if}
        {/if}
      </div>
    {/each}
  </section>
{/if}

<style>
  section { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-3); }
  div { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-1) var(--space-2); color: var(--ink-primary); background: var(--surface-chrome); }
  span { border-bottom: 0.25rem solid var(--color); }
  p { font-size: var(--font-size-label); line-height: 1.2; max-width: 12rem; overflow-wrap: anywhere; }
  .exchange { padding: var(--space-3); background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-slip); }
  .voted p { color: var(--signal-positive); }
  .differs p { color: var(--signal-warning); }
  strong { color: var(--ink-primary); }
  button { cursor: pointer; text-decoration: underline; font-size: var(--font-size-control); }
  button:hover { color: var(--signal-attention); }
</style>
