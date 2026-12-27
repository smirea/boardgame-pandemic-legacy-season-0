<script lang="ts">
  import { pack, type PlayerView, type TableUndoVote, type UndoSubject } from "@repo/game";
  import { canCancelUndoVote, summarizeUndoVote, tablePlayers, type VoteChoice } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { UndoTribunal } from "@stefan.inc/boardgame-engine/svelte";
  import SeatAvatar from "#lib/agents/SeatAvatar.svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { controller, heldSeats, voterSeats } from "#lib/session/attendance.ts";
  import { roomAuthor, type SessionView } from "#lib/session/session.svelte.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { orders } from "./orders.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let { session, view, palette, vote }: {
    session: SessionView;
    view: PlayerView;
    palette: Palette;
    vote: TableUndoVote;
  } = $props();

  function request(subject: UndoSubject): [string, string] {
    const intel = "The intel is already out.";
    const forecast = "The Threat deck has already been read.";
    const security = "The security detail has already been exposed.";
    switch (subject.kind) {
      case "end-actions": return ["End actions", "Mop Up has already revealed new information."];
      case "action": {
        const reason: Partial<Record<typeof subject.action, string>> = {
          "identify-target-city": "The search has already narrowed the field.",
          "acquire-targets": "The team has seen the outcome of the operation.",
          "enter-infiltration": "The team has already crossed the perimeter.",
          infiltrate: "The team has seen what lies beyond the door.",
          "tracking-device-peek": forecast,
          "use-help-from-sabik": "The last favor has already been called in.",
          "disrupt-trial": "The trial report is already on file.",
          "complete-infiltration-objective": "The site report has already reached the desk.",
        };
        return [orders[subject.action][0], reason[subject.action] ?? intel];
      }
      case "play": {
        const reason = subject.play === "forecast" ? forecast
          : subject.play === "airlift" ? "The team already knows what happened on arrival."
          : subject.play === "decryption-book" ? security : intel;
        return [pack.eventById[subject.play].name, reason];
      }
      case "decide":
        const decision: string = subject.decision;
        switch (decision) {
          case "reveal-pearl-tokens": return ["Security check", security];
          case "forecast": return ["Threat order", forecast];
          case "scratch-cover":
          case "cover-mitigation": return ["Cover check", "The mark under the foil is already known."];
          case "hand-limit": return ["Discard", intel];
          case "border-security": return ["Checkpoint order", intel];
          default: return ["Last decision", intel];
        }
    }
  }

  const [subject, reason] = $derived(request(vote.subject));
  const attendance = $derived(session.attendance);
  const connected = $derived(!session.readOnly && (session.mode !== "join" || session.status === "connected"));
  const people = $derived.by(() => {
    if (attendance) {
      const seats = voterSeats(view.table.seats, attendance);
      return tablePlayers({ seats }).map(player => {
        const { name, seat } = roomAuthor(session, player);
        const owned = heldSeats(view.table.seats, attendance, player);
        const passport = passportForSeat(view, seat ?? owned[0]?.seat ?? view.table.seats[0]!.seat);
        const first = owned[0] && vote.votes[owned[0].player];
        const ballot: VoteChoice | null = first && owned.every(s => vote.votes[s.player] === first) ? first : null;
        const away = !attendance.present.some(p => p.id === player);
        return {
          player,
          name,
          passport,
          color: palette.seat[passport].color,
          commandPlayer: owned[0]!.player,
          ballot,
          away,
        };
      });
    }
    return tablePlayers(view.table).map(player => {
      const seat = view.table.seats.find(s => s.player === player)!;
      const passport = passportForSeat(view, seat.seat);
      return {
        player,
        name: seat.name,
        passport,
        color: palette.seat[passport].color,
        commandPlayer: player,
        ballot: vote.votes[player] ?? null,
        away: false,
      };
    });
  });
  const byPlayer = $derived(new Map(people.map(person => [person.player, person])));
  const local = $derived(
    attendance
      ? people.filter(p => p.player === session.player)
      : people.filter(p => session.localPlayers.includes(p.player)),
  );
  const proposerId = $derived(vote.by === null ? null : attendance ? controller(attendance, vote.by) : vote.by);
  const proposer = $derived(proposerId ? byPlayer.get(proposerId) : undefined);
  const withdraw = $derived.by(() => {
    if (!connected) return null;
    if (attendance) {
      const me = local[0];
      if (!me || (proposerId !== null && proposerId !== me.player)) return null;
      return vote.by && controller(attendance, vote.by) === me.player ? vote.by : me.commandPlayer;
    }
    return local.find(p => canCancelUndoVote(vote, p.player))?.commandPlayer ?? null;
  });
  let selected = $state("");
  const individual = $derived(attendance ? undefined : local.find(p => p.player === selected));
  const targets = $derived(individual ? [individual] : local);
  const personVote = $derived.by(() => {
    const votes: Record<string, VoteChoice> = {};
    for (const person of people) {
      if (person.ballot) votes[person.player] = person.ballot;
    }
    return { ...vote, by: proposerId, votes };
  });
  const selfId = $derived(attendance ? session.player : targets.length === 1 ? targets[0]!.player : "");
  const summary = $derived(summarizeUndoVote(personVote, people, selfId));
  const first = $derived(targets[0]?.ballot ?? null);
  const myVote = $derived(first && targets.every(p => p.ballot === first) ? first : null);
  const canVote = $derived(connected && targets.length > 0);
  const pending = $derived(people.filter(person => !person.ballot));

  function cast(choice: VoteChoice | null) {
    if (!canVote) return;
    let sent = false;
    if (attendance) {
      const me = targets[0];
      if (me && me.ballot !== choice && !session.send({ type: "UNDO_VOTE", player: me.commandPlayer, vote: choice })) {
        sent = true;
      }
    } else {
      // Change existing answers before the last outstanding ballot settles the request.
      const ordered = targets.toSorted((a, b) => Number(!!b.ballot) - Number(!!a.ballot));
      for (const person of ordered) {
        if (person.ballot === choice) continue;
        if (!session.view?.table.undoVote || session.send({ type: "UNDO_VOTE", player: person.commandPlayer, vote: choice })) break;
        sent = true;
      }
    }
    if (sent) soundscape.playFoley(choice ? "consensus-vote" : "ui-undo");
  }
</script>

<div class="tribunal" data-ping-group="undo-tribunal"
  {@attach feedback("UndoVote", () => ({ subject: vote.subject, voters: people.length, pending: pending.length }))}>
  {#if !attendance && local.length > 1}
    <div class="seats" role="group" aria-label="Voting for">
      <button type="button" aria-pressed={!individual} data-ping="undo-tribunal:all" onclick={() => selected = ""}>All local seats</button>
      {#each local as person (person.player)}
        <button type="button" aria-pressed={individual === person} data-ping={`undo-tribunal:seat:${person.player}`}
          onclick={() => selected = person.player}>{person.name}</button>
      {/each}
    </div>
  {/if}
  <UndoTribunal
    stamp="Classified · Undo request"
    headline={`Undo “${subject}”?`}
    detail={`${proposer ? proposer.name + " wants to amend the record." : "The request is still open."} ${reason}`}
    yesLabel="Approve" yesCaption={myVote === "yes" ? "Click again to retract" : "Undo the move"}
    noLabel="Deny" noCaption={myVote === "no" ? "Click again to retract" : "Let it stand"}
    {...summary} {myVote}
    {canVote}
    canWithdraw={!!withdraw}
    onvote={cast}
    onwithdraw={() => {
      if (withdraw && !session.send({ type: "CANCEL_UNDO_VOTE", player: withdraw })) soundscape.playFoley("ui-undo");
    }}
    feedbackSource="UndoVote.svelte"
    feedbackData={() => ({ subject: vote.subject, votes: vote.votes })}
    pingFallback="action:undo"
  >
    {#snippet voterList(voters, choice)}
      {#each voters.filter(voter => voter.voted) as voter (voter.player)}
        {const person = $derived(byPlayer.get(voter.player))}
        {#if person}
          <div class="voter voted" data-ping={`undo-tribunal:${choice}:${voter.player}`}>
            <SeatAvatar {palette} seat={person.passport} label={person.name} size="sm" onLight />
            <strong>{person.name}</strong>
            <span>✓ {choice === "yes" ? "Yes" : "No"}</span>
          </div>
        {/if}
      {/each}
    {/snippet}
  </UndoTribunal>
  {#if pending.length}
    <div class="pending" aria-label="Awaiting votes">
      {#each pending as person (person.player)}
        <div class="voter" data-ping={`undo-tribunal:pending:${person.player}`}>
          <SeatAvatar {palette} seat={person.passport} label={person.name} size="sm" onLight dimmed />
          <strong>{person.name}</strong>
          <span>{person.away ? "Away" : "Pending"}</span>
        </div>
      {/each}
    </div>
  {/if}
  {#if canVote && !myVote}
    <Beacon shape="box" preset="nextAction" />
  {/if}
</div>

<style>
  .tribunal {
    position: relative;
    width: min(40rem, 92cqw);
    max-height: calc(100cqh - var(--space-6));
    overflow-y: auto; /* lint-design:allow-scroll */
    overscroll-behavior: contain;
    --signal-danger: var(--signal-espionage-deep);
    --bge-tribunal-width: 100%;
    --bge-tribunal-bg: var(--surface-manila);
    --bge-tribunal-shadow: var(--shadow-document);
    --bge-vote-font-weight: 700;
    --bge-vote-on-color: var(--ink-paper);
    --bge-vote-outline-border: thin solid var(--border-paper);
    --bge-vote-outline-bg: var(--surface-manila-deep);
    overflow-wrap: anywhere;
  }
  .seats {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: var(--space-3);
    background: var(--surface-desk);
    padding: var(--space-2);
  }
  button {
    min-width: 0;
    min-height: var(--touch-target, 0rem);
    background: var(--surface-chrome);
    padding: var(--space-1) var(--space-2);
    cursor: pointer;
    font-size: var(--font-size-label);
  }
  button:hover, button[aria-pressed="true"] { color: var(--ink-paper); background: var(--signal-attention); }
  .voter {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
    text-align: left;
    color: var(--ink-paper-muted);
    font-size: var(--font-size-label);
  }
  .voted { color: var(--ink-paper); font-weight: 700; }
  .pending {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-2) var(--space-4);
    background: var(--surface-manila-deep);
    border-top: thin solid var(--border-paper);
    padding: var(--space-2) var(--space-4);
  }
</style>
