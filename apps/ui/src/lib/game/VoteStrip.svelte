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
      <div class="exchange" class:answer={!!reply} data-ping="vote:exchange">
        <div class="terms">
          {#if reply}<b>{offer && "a" in offer ? "Share intel" : "Card swap"} · Your agreement needed</b>{/if}
          <strong>{exchange}</strong>
        </div>
        <div class="actions">
          {#if reply && pending && onagree}
            <button type="button" class="agree" aria-label={`Agree with ${reply.name} · ${exchange}`} onclick={() => onagree?.(pending!)}>Agree</button>
            <button type="button" class="decline" onclick={() => session.withdraw()}>Decline</button>
          {/if}
          {#each hands as hand (hand.seat)}
            {#if hand.cards.length}
              {#if editing === hand.seat}
                <span class="hint">Choose another card from {hand.name}’s hand.</span>
                <button type="button" class="swap" onclick={() => onedit()}>Cancel change · Esc</button>
              {:else}
                <button type="button" class="swap" onclick={() => onedit(hand)}>Change {hand.name}’s card</button>
              {/if}
            {/if}
          {/each}
        </div>
      </div>
    {/if}
    <div class="voters">
      {#each people as person (person.player)}
        {@const away = session.attendance && !session.attendance.present.some((p) => p.id === person.player)}
        {@const ballot = person.ballot}
        {@const label = ballot && summary(ballot)}
        {@const differs = Boolean(mine && ballot && !sameProposal(mine, ballot))}
        {@const black = person.color === "black"}
        <div
          class="entry"
          data-ping={`vote:${person.player}`}
          class:voted={!!ballot}
          class:differs
          class:away={away && !ballot}
          class:black
          style:--color={palette.seat[person.color].color}
          style:--ring={black ? "var(--seat-black-rim)" : palette.seat[person.color].color}
        >
          <span class="avatar">
            <span class="portrait"><AgentPortrait label={person.name} {palette} seat={person.color} fill /></span>
            {#if ballot}
              <span class="badge" aria-hidden="true">{differs ? "!" : "✓"}</span>
            {/if}
          </span>
          <p class="meta" aria-live="polite" aria-atomic="true">
            {#key label}
              <span data-response>
                <strong>{person.name}{#if away && ballot}<em> · Away</em>{/if}</strong>
                <span class="status">
                  {#if ballot}
                    <span class="sr-only">{differs ? "Differs: " : "Ready: "}</span>{label}
                  {:else}
                    {away ? "Away" : "Waiting"}
                  {/if}
                </span>
              </span>
            {/key}
          </p>
          {#if eligible && ballot && person.player === session.player}
            <button type="button" class="withdraw" data-withdraw onclick={() => session.withdraw()}>Withdraw</button>
          {:else if !exchange && ballot && ballot.type !== "FINISH_UPKEEP" && onagree && eligible && (!mine || !sameProposal(mine, ballot)) && session.ballots.find((b) => sameProposal(b, ballot)) === ballot}
            <button type="button" class="join" aria-label={`Agree with ${person.name} · ${label}`} onclick={() => onagree?.(ballot)}>Agree</button>
          {/if}
        </div>
      {/each}
    </div>
  </section>
{/if}

<style>
  section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
  }

  .voters {
    display: flex;
    flex-wrap: wrap;
    align-items: stretch;
    justify-content: center;
    background: var(--surface-panel);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-lifted);
  }

  .entry {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2-5);
    min-width: 11.5rem;
    padding: var(--space-3) var(--space-3-5) var(--space-2);
    color: var(--ink-primary);
    transition: background-color var(--duration-fast) var(--ease-mechanical);
  }

  .entry::before {
    content: "";
    position: absolute;
    inset: 0 0 auto;
    height: 0.25rem;
    background: var(--color);
  }

  .entry.black::before {
    border-bottom: 1px solid var(--seat-black-rim);
  }

  .entry + .entry {
    border-left: 1px solid var(--border-subtle);
  }

  .entry.voted {
    background: color-mix(in srgb, var(--signal-positive) 9%, var(--surface-panel-solid));
  }

  .entry.differs {
    background: color-mix(in srgb, var(--signal-warning) 13%, var(--surface-panel-solid));
  }

  .avatar {
    position: relative;
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
  }

  .portrait {
    display: flex;
    justify-content: center;
    align-items: flex-start;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 50%;
    background: var(--surface-photo-backdrop-edge);
    border: 2px solid var(--ring);
    box-shadow: 0 0 0 1px var(--surface-desk);
    opacity: 0.62;
    filter: saturate(0.7);
    transition:
      opacity var(--duration-fast) var(--ease-mechanical),
      filter var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .portrait :global(canvas) {
    flex: none;
    transform: translateY(-0.3125rem) scale(1.18);
    transform-origin: top center;
  }

  .voted .portrait {
    opacity: 1;
    filter: none;
  }

  .badge {
    position: absolute;
    right: -0.1875rem;
    bottom: -0.125rem;
    display: grid;
    place-items: center;
    width: 1.125rem;
    height: 1.125rem;
    border-radius: 50%;
    background: var(--signal-positive);
    color: var(--ink-paper);
    border: 2px solid var(--surface-panel-solid);
    font-size: var(--font-size-label);
    font-weight: 800;
    line-height: 1;
  }

  .differs .badge {
    background: var(--signal-warning);
  }

  .meta {
    min-width: 0;
    max-width: 12.5rem;
    margin: 0;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  .meta > span {
    display: grid;
    gap: var(--space-0-5);
  }

  .meta strong {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    letter-spacing: 0.04em;
    line-height: 1.05;
    text-transform: uppercase;
    color: var(--ink-primary);
  }

  .meta em {
    font-family: var(--font-ui);
    font-style: normal;
    font-size: var(--font-size-label);
    font-weight: 500;
    letter-spacing: 0;
    text-transform: none;
    color: var(--ink-muted);
  }

  .status {
    font-size: var(--font-size-label);
    font-weight: 600;
    line-height: 1.15;
    color: var(--ink-muted);
  }

  .voted .status {
    color: var(--signal-positive);
  }

  .differs .status {
    color: var(--signal-warning);
  }

  .withdraw,
  .join {
    margin-left: auto;
    cursor: pointer;
    white-space: nowrap;
    text-decoration: none;
    transition:
      background-color var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical),
      color var(--duration-fast) var(--ease-mechanical);
  }

  .withdraw {
    padding: var(--space-1) var(--space-2-5);
    background: var(--surface-desk);
    border: 1px solid var(--border-strong);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .withdraw:is(:hover, :focus-visible) {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .join {
    padding: var(--space-1) var(--space-3);
    background: var(--surface-saffron);
    border: 1px solid var(--surface-saffron);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .join:is(:hover, :focus-visible) {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--ink-paper);
  }

  .exchange {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    max-width: 100%;
    padding: var(--space-2-5) var(--space-4);
    background: var(--surface-manila);
    color: var(--ink-paper);
    border-left: 0.375rem solid var(--ink-stamp-allied);
    box-shadow: var(--shadow-slip);
    line-height: 1.25;
  }

  .exchange.answer {
    border-left-color: var(--ink-stamp-soviet);
    background: var(--surface-saffron);
  }

  .terms {
    display: grid;
    flex: 1 1 16rem;
    gap: var(--space-0-5);
    overflow-wrap: anywhere;
  }

  .terms b {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1.1;
    text-transform: uppercase;
  }

  .terms strong {
    color: inherit;
    font-weight: 600;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .hint {
    font-size: var(--font-size-label);
    font-weight: 600;
  }

  .exchange button {
    cursor: pointer;
    padding: var(--space-1-5) var(--space-3);
    font-size: var(--font-size-control);
    font-weight: 700;
    text-decoration: none;
    white-space: nowrap;
  }

  .exchange .agree {
    background: var(--surface-desk);
    color: var(--surface-manila);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .exchange .decline {
    background: transparent;
    border: 1px solid var(--border-paper);
    color: var(--ink-paper);
  }

  .exchange .swap {
    background: transparent;
    border: 1px solid var(--ink-stamp-allied);
    color: var(--ink-stamp-allied);
  }

  .exchange button:is(:hover, :focus-visible) {
    background: var(--surface-sticker);
    color: var(--ink-paper);
  }
</style>
