<script lang="ts">
  import { pack } from "@repo/game";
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

<section bind:this={list} class:four={seats.length >= 4} class:two={seats.length <= 2} tabindex="-1" aria-label="Players" {@attach feedback("Seats")}>
  {#each seats as entry, i (entry.seat)}
    {@const color = passportForSeat(view, entry.seat)}
    {@const person = people[i]!}
    {@const away = !isPresent(room, entry.player)}
    {@const active = view.game?.players[entry.seat]}
    {@const city = active ? pack.cityById[active.location].name : null}
    {@const ring = color === "black" ? "var(--seat-black-rim)" : palette.seat[color].color}
    <div data-preview data-seat={entry.seat} class="seat" class:away class:you={person.player === me && !away} style:--color={ring}>
      <span class="portrait" aria-hidden="true">
        <AgentPortrait label={entry.name} {palette} seat={color} fill transparent />
      </span>
      <div class="meta">
        <p tabindex="-1">
          <strong>{entry.name}</strong>
          {#if away}<span class="tag away-tag">Away</span>
          {:else if person.player !== entry.player}<span class="tag">Played by {person.player === me ? "you" : person.name}</span>
          {:else if person.player === me}<span class="tag you-tag">You</span>
          {/if}
        </p>
        {#if city}<span class="detail">{city}{#if view.game?.active === entry.seat} · On duty{/if}</span>{/if}
        {#if !request && canRequest(room, entry, me)}
          <button type="button" onclick={() => session.seatAction({ kind: "request", seat: entry.seat })}>
            {entry.player === me ? "Return to seat" : view.viewerSeat ? "Cover seat" : "Request seat"}
          </button>
        {/if}
      </div>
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
          <span class="voter" style:--color={color ? (color === "black" ? "var(--seat-black-rim)" : palette.seat[color].color) : undefined}>
            {#if color}<span class="voter-avatar" aria-hidden="true"><AgentPortrait label={person.name} {palette} seat={color} fill /></span>{/if}
            {person.name}
            {#key request.vote.votes[voter]}<b data-response>{request.vote.votes[voter] === "yes" ? "✓" : "…"}</b>{/key}
          </span>
        {/each}
      </div>
      <div class="approval-actions">
        {#if request.candidate.id === me}
          <button type="button" onclick={() => session.seatAction({ kind: "withdraw", id })}>Cancel request</button>
        {:else if request.voters.includes(me)}
          <button type="button" onclick={() => session.seatAction({ kind: approved ? "withdraw" : "approve", id })}>{approved ? "Withdraw" : "Approve"}</button>
          <button type="button" onclick={() => session.seatAction({ kind: "decline", id })}>Decline</button>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  section {
    display: grid;
    align-content: center;
    gap: var(--space-3);
    height: 100%;
  }
  .seat {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-2) var(--space-4) var(--space-2) var(--space-3);
    background: var(--surface-panel-solid);
    border: 1px solid var(--border-strong);
    border-left: 0.375rem solid var(--color);
    box-shadow: var(--shadow-slip);
  }
  .seat.you {
    border-color: color-mix(in srgb, var(--surface-saffron) 45%, var(--border-strong));
    border-left-color: var(--color);
  }
  .portrait {
    flex: none;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    width: 7.5rem;
    aspect-ratio: 5 / 6;
    overflow: hidden;
    background: var(--surface-photo-backdrop-edge);
    border: 1px solid color-mix(in srgb, var(--color) 55%, var(--border-strong));
    box-shadow: var(--shadow-slip);
  }
  .two .portrait {
    width: 8.75rem;
  }
  .four .portrait {
    width: 6rem;
  }
  .away .portrait {
    opacity: 0.5;
    filter: saturate(0.55);
  }
  .meta {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: var(--space-1-5);
    justify-items: start;
  }
  .meta p {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .meta strong {
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    letter-spacing: 0.03em;
    line-height: 1.05;
    text-transform: uppercase;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    padding: var(--space-0-5) var(--space-2);
    border-radius: 0.2rem;
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    background: var(--surface-chrome);
    color: var(--ink-primary);
  }
  .you-tag {
    background: var(--surface-saffron);
    color: var(--ink-paper);
  }
  .away-tag {
    opacity: 0.72;
  }
  .detail {
    font-size: var(--font-size-body);
    color: var(--surface-manila);
  }
  .voters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) 0;
  }
  .voter {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    font-weight: 600;
  }
  .voter-avatar {
    flex: none;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    width: 1.875rem;
    height: 1.875rem;
    overflow: hidden;
    border-radius: 50%;
    background: var(--surface-photo-backdrop-edge);
    border: 2px solid var(--color, var(--border-strong));
  }
  .voter-avatar :global(canvas) {
    flex: none;
    transform: translateY(-0.2rem) scale(1.18);
    transform-origin: top center;
  }
  .approval {
    padding: var(--space-3);
    background: var(--surface-manila);
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }
  .approval-actions {
    display: flex;
    gap: var(--space-2);
  }
  button {
    cursor: pointer;
    padding: var(--space-1-5) var(--space-3);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-size: var(--font-size-control);
    font-weight: 600;
  }
  button:hover {
    background: var(--surface-saffron);
    color: var(--ink-paper);
  }
</style>
