<script lang="ts" module>
  import type { SeatId } from "@repo/game";
  export type SwapHand = { seat: SeatId; cards: string[]; change: (id: string) => void };
</script>

<script lang="ts">
  import { exchangeRefusal, findEventCardInHand, pack, type PlayerView } from "@repo/game";
  import { summary as eventSummary } from "#lib/events/labels.ts";
  import { tablePlayers } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { voterSeats } from "#lib/session/attendance.ts";
  import { exchangeOffer, exchangeSource, participants, sameProposal, type Proposal } from "#lib/session/agreement.ts";
  import { canAdvance, roomAuthor, type SessionView } from "#lib/session/session.svelte.ts";
  import { reports } from "#lib/files/documents.ts";
  import { decisionLabel, exchangeLabel, nameOf } from "./orders.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let { session, view, palette, onagree, editing, onedit }: {
    editing?: SeatId;
    onedit: (hand?: SwapHand) => void;
    session: SessionView;
    view: PlayerView;
    palette: Palette;
    onagree?: (choice: Proposal) => void;
  } = $props();

  const mine = $derived(session.ballots.find((b) => b.player === session.player));
  const pending = $derived(session.ballots[0]);
  const source = $derived(exchangeSource(view, pending));
  const seats = $derived(participants(voterSeats(view.table.seats, session.attendance), source, pending));
  const eligible = $derived(canAdvance(session) && seats.some(s => s.player === session.player));
  const offer = $derived(exchangeOffer(pending));
  const exchange = $derived(offer && view.game && ("a" in offer
    ? exchangeLabel(view, offer) : `Encoded Messages · ${eventSummary(view, offer)}`));
  const hands = $derived.by(() => {
    if (!eligible || !offer || !("e" in offer) || !source || !view.game || !onagree) return [];
    const game = view.game;
    const payment = findEventCardInHand(view, source, offer.e);
    if (!payment) return [];
    const swap = offer;
    return seats.filter(s => s.player === session.player && (s.seat === swap.seatA || s.seat === swap.seatB))
      .map(({ seat }) => {
        const field = seat === swap.seatA ? "cardA" : "cardB";
        const cards = game.players[seat].hand.filter(c => c.id !== swap[field] && !exchangeRefusal(game, payment, seat, c.id)).map(c => c.id);
        return { seat, name: nameOf(view, seat), cards, change: (id: string) => {
          if (id !== swap[field]) onagree?.({ type: "PLAY", player: view.viewer, play: { ...swap, [field]: id } });
        } };
      });
  });
  const people = $derived(tablePlayers({ seats }).map(player => {
    const { name, seat } = roomAuthor(session, player);
    if (!seat) throw new Error("Missing seat for voter " + player);
    const color = passportForSeat(view, seat);
    const ballot = session.ballots.find(b => b.player === player);
    return { player, name, color, ballot };
  }));

  const reply = $derived(exchange && eligible && !mine && onagree && pending
    ? people.find(person => person.player === pending.player) : undefined);

  const briefcase = { open: "Open", "blow-up": "Blow up", ignore: "Set aside" };

  function summary(choice: Proposal) {
    switch (choice.type) {
      case "PLAY":
      case "ACTION": return choice.player === pending?.player ? "Proposed" : "Agreed";
      case "ADVANCE": return "Ready";
      case "START_GAME": return "Start";
      case "BEGIN_JANUARY": return "January";
      case "CONFIRM_EVENTS": return "Deal";
      case "FINISH_UPKEEP": return "Finish";
      case "CONTINUE": return "Debrief";
      case "RESOLVE_DOOR_14": return briefcase[choice.choice];
      case "DECIDE": {
        const answer = choice.answer;
        if (answer.t === "create-aliases") return "File passports";
        if (answer.t === "door14-briefcase") return briefcase[answer.choice];
        if (answer.t === "place-counter-surveillance") return pack.cityById[answer.city].name;
        if (answer.t === "sabik-offer") return answer.choice === "accept" ? "Accept" : "Decline";
        if (answer.t === "file-report") return `File ${answer.chosen}`;
        if (answer.t === "deployment-report") return reports[answer.t][answer.answer];
        if (answer.t === "transmission-report") return reports[answer.t][answer.method];
        if (answer.t === "psych-questions") return Object.entries(answer.answers).map(([n, mark]) => `Q${n} = ${mark}`).join(" · ");
        return decisionLabel(view, answer) ?? view.options.find((o) => sameProposal(o.command, choice))?.label ?? "Selected";
      }
      default: return "Ready";
    }
  }
</script>

{#if session.mode !== "solo"}
  <section aria-label="Table votes" aria-live="polite" {@attach feedback("VoteStrip", () => ({ voters: people.length }))}>
    {#if exchange}
      <div class="exchange" class:answer={!!reply}>
        <div class="terms">
          {#if reply}<b>{offer && "a" in offer ? "Share intel" : "Card swap"} · Your agreement needed</b>{/if}
          <strong>{exchange}</strong>
        </div>
        {#if reply && pending && onagree}
          <button type="button" class="agree" aria-label={`Agree with ${reply.name} · ${exchange}`} onclick={() => onagree?.(pending!)}>Agree</button>
          <button type="button" onclick={() => session.withdraw()}>Decline</button>
        {/if}
        {#each hands as hand (hand.seat)}
          {#if hand.cards.length}
            {#if editing === hand.seat}
              <span>Choose another card from {hand.name}’s hand.</span>
              <button type="button" onclick={() => onedit()}>Cancel change · Esc</button>
            {:else}
              <button type="button" onclick={() => onedit(hand)}>Change {hand.name}’s card</button>
            {/if}
          {/if}
        {/each}
      </div>
    {/if}
    {#each people as person (person.player)}
      {@const away = session.attendance && !session.attendance.present.some((p) => p.id === person.player)}
      {@const ballot = person.ballot}
      {@const label = ballot && summary(ballot)}
      <div class:voted={!!ballot} class:differs={mine && ballot && !sameProposal(mine, ballot)} style:--color={palette.seat[person.color].color}>
        <span><AgentPortrait label={person.name} {palette} seat={person.color} size="xs" transparent /></span>
        <p aria-live="polite" aria-atomic="true">
          {#key label}
            <span data-response>
              <strong>{person.name}{away && ballot ? " · Away" : ""}</strong><br />
              {ballot ? `✓ ${label}` : away ? "Away" : "Waiting"}
            </span>
          {/key}
        </p>
        {#if eligible && ballot && person.player === session.player}
          <button type="button" data-withdraw onclick={() => session.withdraw()}>Withdraw</button>
        {:else if !exchange && ballot && ballot.type !== "FINISH_UPKEEP" && onagree && eligible && (!mine || !sameProposal(mine, ballot)) && session.ballots.find((b) => sameProposal(b, ballot)) === ballot}
          <button type="button" aria-label={`Agree with ${person.name} · ${label}`} onclick={() => onagree?.(ballot)}>Agree</button>
        {/if}
      </div>
    {/each}
  </section>
{/if}

<style>
  section { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-3); }
  div { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-1) var(--space-2); color: var(--ink-primary); background: var(--surface-chrome); }
  div:not(.exchange) > span::after {
    content: ""; display: block; height: 0.25rem; background: var(--color);
    box-shadow: 0 0 0 1px var(--seat-black-rim);
  }
  p { font-variant-numeric: tabular-nums; font-size: var(--font-size-label); line-height: 1.2; max-width: 12rem; overflow-wrap: anywhere; }
  p > span { display: block; }
  .exchange { flex: 1 1 18rem; flex-wrap: wrap; line-height: 1.25; padding: var(--space-3); background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-slip); }
  .terms { display: grid; flex: 1 1 17rem; gap: var(--space-1); color: inherit; background: transparent; padding: 0; overflow-wrap: anywhere; }
  .terms b { font-family: var(--font-display); font-size: var(--font-size-card-title); line-height: 1.1; text-transform: uppercase; }
  .terms strong { color: inherit; }
  .answer { border-left: 0.375rem solid var(--ink-stamp-soviet); background: var(--surface-saffron); }
  .answer button { padding: var(--space-2) var(--space-3); color: var(--ink-paper); }
  .answer .agree { background: var(--surface-desk); color: var(--surface-manila); text-decoration: none; }
  .answer button:is(:hover, :focus-visible) { color: var(--ink-paper); background: var(--surface-sticker); }
  .exchange span { font-size: var(--font-size-label); }
  .exchange button { font-weight: 700; }
  .exchange:not(.answer) button { color: var(--ink-stamp-allied); }
  div > span { transition: translate var(--duration-fast) var(--ease-mechanical); }
  .voted > span { translate: 0 -0.2rem; }
  .voted p { color: var(--signal-positive); }
  .differs p { color: var(--signal-warning); }
  strong { color: var(--ink-primary); }
  button { cursor: pointer; padding: var(--space-2) var(--space-1); text-decoration: underline; font-size: var(--font-size-control); }
  button:hover { color: var(--signal-attention); }
</style>
