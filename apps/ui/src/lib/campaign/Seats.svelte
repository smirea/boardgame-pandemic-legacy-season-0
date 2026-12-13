<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { tick } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { canRequest, isPresent, voterSeats } from "#lib/session/attendance.ts";
  import { roomAuthor, type SessionView } from "#lib/session/session.svelte.ts";

  let { session, palette }: { session: SessionView; palette: Palette } = $props();
  const view = $derived(session.view!);
  const room = $derived(session.attendance!);
  const seats = $derived(view.table.seats);
  const people = $derived(voterSeats(seats, room));
  const request = $derived(room.request);
  const me = $derived(session.player);
  let list: HTMLElement;
  $effect.pre(() => {
    void room;
    void seats;
    const origin = document.activeElement;
    if (!origin || !list?.contains(origin)) return;
    const row = origin.closest<HTMLElement>("[data-seat]");
    if (!row) return;
    const index = Array.from(list.children).indexOf(row);
    void tick().then(() => {
      if (!list?.isConnected || origin.isConnected || document.activeElement !== document.body) return;
      const target = list.querySelector<HTMLElement>(".approval strong") ??
        list.querySelector<HTMLElement>(`.seat[data-seat="${row.dataset.seat}"] p`) ??
        (list.children[index] ?? list.lastElementChild)?.querySelector<HTMLElement>("p") ?? list;
      target.focus({ preventScroll: true });
    });
  });
</script>

<section bind:this={list} tabindex="-1" aria-label="Players" {@attach feedback("Seats")}>
  {#each seats as entry, i (entry.seat)}
    {@const color = passportForSeat(view, entry.seat)}
    {@const person = people[i]!}
    {@const away = !isPresent(room, entry.player)}
    <div data-preview data-seat={entry.seat} class="seat" class:away style:--color={palette.seat[color].color}>
      <span><AgentPortrait label={entry.name} {palette} seat={color} size="xs" transparent /></span>
      <p tabindex="-1">
        <strong>{entry.name}</strong>
        {#if away} · Away
        {:else if person.player !== entry.player} · Played by {person.player === me ? "you" : person.name}
        {:else if person.player === me} · You
        {/if}
      </p>
      {#if !request && canRequest(room, entry, me)}
        <button type="button" onclick={() => session.seatAction({ kind: "request", seat: entry.seat })}>
          {entry.player === me ? "Return to seat" : view.viewerSeat ? "Cover seat" : "Request seat"}
        </button>
      {/if}
    </div>
  {/each}
  {#if request}
    {@const id = request.vote.id}
    {@const target = seats.find((s) => s.seat === request.seat)!}
    {@const approved = request.vote.votes[me] === "yes"}
    <div data-preview class="approval" data-seat={request.seat} aria-live="polite">
      <strong tabindex="-1">{request.candidate.id === target.player ? `Return ${target.name}’s seat?` : `Let ${request.candidate.name} cover ${target.name}?`}</strong>
      <p>Current game votes will reset.</p>
      <div class="voters">
        {#each request.voters as voter (voter)}
          {@const person = roomAuthor(session, voter)}
          {@const color = person.seat && passportForSeat(view, person.seat)}
          <span style:--color={color && palette.seat[color].color}>
            {#if color}<AgentPortrait label={person.name} {palette} seat={color} size="xs" transparent />{/if}
            {person.name}
            {#key request.vote.votes[voter]}<b data-response>{request.vote.votes[voter] === "yes" ? "✓" : "…"}</b>{/key}
          </span>
        {/each}
      </div>
      {#if request.candidate.id === me}
        <button type="button" onclick={() => session.seatAction({ kind: "withdraw", id })}>Cancel request</button>
      {:else if request.voters.includes(me)}
        <button type="button" onclick={() => session.seatAction({ kind: approved ? "withdraw" : "approve", id })}>{approved ? "Withdraw" : "Approve"}</button>
        <button type="button" onclick={() => session.seatAction({ kind: "decline", id })}>Decline</button>
      {/if}
    </div>
  {/if}
</section>

<style>
  section { margin: var(--space-3) 0; }
  .seat, .voters, span { display: flex; align-items: center; gap: var(--space-2); }
  .seat { min-height: 3rem; border-bottom: 1px solid var(--border-strong); }
  span { border-left: 0.25rem solid var(--color); }
  p { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .away span { opacity: 0.55; }
  .voters { flex-wrap: wrap; padding: var(--space-2) 0; }
  .approval { padding: var(--space-3); margin-top: var(--space-2); background: var(--surface-manila); color: var(--ink-paper); }
  button { cursor: pointer; padding: var(--space-1-5) var(--space-2); background: var(--surface-chrome); color: var(--ink-primary); }
  button:hover { background: var(--surface-saffron); color: var(--ink-paper); }
</style>
