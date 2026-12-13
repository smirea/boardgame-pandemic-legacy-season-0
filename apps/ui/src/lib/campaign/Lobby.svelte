<script lang="ts">
  import { tick } from "svelte";
  import { PASSPORT_COLORS, SEAT_IDS, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import Briefcase from "#lib/resolution/Briefcase.svelte";
  import { controller, isPresent } from "#lib/session/attendance.ts";
  import { actor } from "#lib/motion/layout.svelte.ts";
  import { restoreTrigger } from "#lib/game/tableFocus.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  let { session, view, palette, onmenu, onfiles }: {
    session: SessionView;
    view: PlayerView;
    palette: Palette;
    onmenu?: (event: MouseEvent & { currentTarget: HTMLButtonElement }) => void;
    onfiles: () => void;
  } = $props();
  const seats = $derived(view.table.seats);
  const guide = getGuide();
  const month = $derived(view.campaign.monthName);
  const start = $derived(view.options.find((o) => o.command.type === "START_GAME"));
  const january = $derived(view.options.find((o) => o.command.type === "BEGIN_JANUARY"));
  const vote = $derived(session.ballots.find(b => b.player === session.player)?.type);
  const canVote = $derived(canAdvance(session));
  const solo = $derived(session.mode === "solo");
  const shared = $derived(!solo && seats.some(person => controller(session.attendance, person.player) !== session.player));
  const seated = $derived(!!view.viewerSeat);
  const played = $derived(view.campaign.results.some((r) => r.month === view.campaign.month));
  let skipping = $state(false);
  let training = $state<HTMLButtonElement>();
  let copied = $state("");

  $effect.pre(() => {
    void session.revision;
    void vote;
    skipping = false;
  });

  async function reviewTraining(confirm: boolean) {
    skipping = confirm;
    await tick();
    restoreTrigger(training);
  }

  async function invite() {
    if (!session.room) return;
    const url = new URL("/", location.origin);
    url.searchParams.set("join", session.room);
    try {
      await navigator.clipboard.writeText(url.href);
      copied = "Link copied";
    } catch {
      copied = url.href;
    }
  }
</script>

<section {@attach feedback("Lobby", () => ({ month, count: seats.length, mode: session.mode }))}>
  <div class="coast"></div>
  <header class:shared={!solo}>
    {#if onmenu}
      <button type="button" class="back" data-lobby-menu onclick={onmenu}>☰ &nbsp; {session.roomTitle}</button>
    {:else}
      <span class="back">{session.roomTitle}</span>
    {/if}
    {#if !session.readOnly}
      <div class="tools">
        {#if guide}
          <button type="button" data-ping="hud:guide" onclick={() => guide.showHandbook(view.campaign.month >= 1 ? "characters" : "concepts")}>Field guide</button>
        {/if}
        <button type="button" data-ping="hud:files" onclick={onfiles}>Field files</button>
      </div>
    {/if}
    {#if session.room}
      <button type="button" onclick={invite}>{session.locked ? "Private room" : "Room"} · {session.room} &nbsp; {#key copied}<span data-response>{copied || "Copy invitation ↗"}</span>{/key}</button>
    {/if}
  </header>
  <main>
    <div class="slate">
      <p>{view.campaign.month ? `1962 · Attempt ${view.campaign.attempt}` : "Training exercise"}</p>
      <h1 data-vote-return tabindex="-1">{month}</h1>
      <p>{solo ? "One screen" : "Shared table"} · {seats.length} / 4</p>
    </div>
    <div class="lineup">
      {#each SEAT_IDS as seat (seat)}
        {@const person = seats.find((s) => s.seat === seat)}
        {@const color = passportForSeat(view, seat)}
        {#if person}
          {@const mine = session.localPlayers.includes(person.player)}
          {@const holder = controller(session.attendance, person.player)}
          <article data-motion={actor("slot", person.player)} data-ping={`seat:${seat}`} style:--color={palette.seat[color].color}>
            {#key color}<div data-present class="portrait"><AgentPortrait label={person.name} {palette} seat={color} transparent size="xl" /></div>{/key}
            <div class="plate">
              {#if mine}
                <input autocomplete="off" disabled={!canAdvance(session)} aria-label={`Name for ${seat}`} value={person.name} maxlength="28"
                  onkeydown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                  onchange={(e) => {
                    const field = e.currentTarget;
                    const name = field.value.trim();
                    field.value = person.name;
                    if (name && name !== person.name) session.renameSeat(person.player, name);
                  }} />
              {:else}
                <strong>{person.name}</strong>
              {/if}
              {#if solo && seats.length > 2}
                <button type="button" class="remove" aria-label={`Remove ${person.name}`} onclick={() => session.send({ type: "LEAVE", player: person.player })}>×</button>
              {/if}
            </div>
            {#if session.mode !== "join" && seated}
              <div class="colors">
                {#each PASSPORT_COLORS as choice (choice)}
                  <button type="button" data-ping={`seat-color:${seat}:${choice}`} style:--chip={palette.seat[choice].color} aria-label={`${choice} passport for ${person.name}`}
                    aria-pressed={color === choice}
                    onclick={() => { if (color !== choice) session.send({ type: "ASSIGN_PASSPORT", player: view.viewer, seat, passport: choice }); }}>
                    {color === choice ? "✓" : ""}
                  </button>
                {/each}
              </div>
            {/if}
            {#if onmenu && !isPresent(session.attendance, person.player)}
              <button type="button" data-seat-menu onclick={onmenu}>Away · Manage seats</button>
            {:else if !solo && mine}
              <button type="button" onclick={() => session.send({ type: "LEAVE", player: person.player })}>{holder === person.player ? "Leave seat" : "Remove seat"}</button>
            {:else if holder !== person.player}
              <p>Played by {session.attendance?.present.find((p) => p.id === holder)?.name}</p>
            {/if}
          </article>
        {:else if !solo || seat === SEAT_IDS.find((s) => !seats.some((person) => person.seat === s))}
          <div class="empty" data-present data-ping={`seat:${seat}`}>
            {#if seated}
              <button type="button" onclick={() => session.seatAction({ kind: "add", seat })}>
                <span aria-hidden="true">+</span>{solo ? "Add player" : "Add operative"}
              </button>
              {#if !solo}
                <button type="button" onclick={() => session.send({ type: "SEAT", seat, player: view.viewer })}>Move here</button>
              {/if}
            {:else}
              <button type="button" onclick={() => session.send({ type: "JOIN", seat, player: session.player, name: session.playerName })}>Take seat</button>
            {/if}
          </div>
        {/if}
      {/each}
    </div>
    <footer>
      {#if skipping && january}
        <p data-response>Leave training for January? You can’t replay training once you leave.</p>
        <button type="button" data-briefing-step bind:this={training} onclick={() => reviewTraining(false)}>Stay here</button>
        <button type="button" data-vote class="primary" disabled={!canVote} onclick={() => session.send(january!.command)}>
          {shared ? "Vote to leave training" : "Leave training"} →
        </button>
      {:else}
        <Briefcase {view} {session} oncommand={canVote ? cmd => session.send(cmd) : undefined} />
        {#if january}
          <button type="button" data-ping="lobby:skip-training" data-vote={played ? "" : undefined} bind:this={training} data-briefing-step={played ? "" : undefined} class:primary={played}
            disabled={!canVote || vote === "BEGIN_JANUARY"} onclick={() => reviewTraining(true)}>
            {vote === "BEGIN_JANUARY" ? "Voted to leave training ✓" : played ? "Review leaving training" : "Skip training"}
          </button>
        {/if}
        {#if start}
          <button type="button" data-ping="lobby:start" data-vote data-briefing-step class:primary={!played || !january}
            disabled={!canVote || vote === "START_GAME"} onclick={() => session.send(start!.command)}>
            {played ? "Replay" : "Start"} {month} {vote === "START_GAME" ? "✓" : "→"}
          </button>
        {:else}<p>{seated ? solo ? "Add a second player to start." : "Invite a second player to start." : "Take a seat to join the operation."}</p>{/if}
      {/if}
    </footer>
  </main>
</section>

<style>
  section { position: absolute; inset: 0; background: var(--surface-desk); display: grid; align-items: end; color: var(--ink-primary); }
  .coast { position: absolute; inset: 0 0 auto; height: 51%; background: url("./corniche.webp") center / cover; }
  header.shared { left: var(--space-16); }
  header { position: absolute; top: var(--space-6); left: var(--space-8); right: var(--space-8); display: flex; justify-content: space-between; align-items: center; }
  .tools { display: flex; gap: var(--space-2); }
  button, .back { padding: var(--space-2) var(--space-4); background: var(--surface-desk); }
  button:enabled { cursor: pointer; }
  button:enabled:hover, button:focus-visible { color: var(--signal-attention); }
  header button, .back { font-weight: 600; max-width: 39rem; overflow-wrap: anywhere; }
  main { position: relative; display: grid; gap: var(--space-7); width: 89%; justify-self: center; padding-bottom: var(--space-24); }
  .slate { position: absolute; bottom: 100%; left: 0; width: fit-content; transform: rotate(-4deg); margin-bottom: var(--space-8); }
  .slate p { font-weight: 700; width: fit-content; text-transform: uppercase; letter-spacing: 0.12em; padding: var(--space-1) var(--space-4); background: var(--surface-desk); }
  h1 { font-family: var(--font-display); font-size: var(--font-size-poster); font-style: italic; font-weight: 800; line-height: 1; text-transform: uppercase; background: var(--surface-manila); color: var(--ink-paper); padding: var(--space-1) var(--space-4) var(--space-2); }
  .lineup { display: flex; align-items: flex-start; justify-content: center; gap: var(--space-10); min-height: 23.5rem; }
  article, .empty { width: 16.25rem; text-align: center; }
  .portrait { display: flex; justify-content: center; align-items: flex-end; height: 17.5rem; filter: drop-shadow(0.15rem 0.25rem 0 var(--surface-desk)); }
  .plate { position: relative; display: flex; justify-content: center; align-items: center; min-height: 3.25rem; background: var(--surface-manila); color: var(--ink-paper); border-top: 0.5rem solid var(--color); }
  input, strong { padding: var(--space-1) var(--space-3); width: 100%; min-width: 0; text-align: center; font-family: var(--font-display); font-size: var(--font-size-sheet-title); font-weight: 700; overflow-wrap: anywhere; }
  input:hover { text-decoration: underline; text-decoration-style: dotted; }
  .remove { padding: 0 var(--space-2); margin-right: var(--space-1); background: none; font-size: var(--font-size-overlay-title); color: var(--ink-paper-muted); }
  .remove:hover { color: var(--ink-stamp-soviet); }
  .colors { display: flex; gap: var(--space-2); margin: var(--space-3) 0 var(--space-1); justify-content: center; }
  .colors button { width: 1.65rem; height: 1.65rem; padding: 0; border-radius: 50%; background: var(--chip); color: var(--surface-sticker); text-shadow: 1px 1px 2px var(--ink-paper); font-weight: 800; }
  .colors button:hover, .colors [aria-pressed="true"] { box-shadow: 0 0 0 2px var(--surface-desk), 0 0 0 3px var(--surface-manila); }
  .empty { align-self: center; transform: translateY(5.75rem); display: grid; place-content: center; height: 6.5rem; font-size: var(--font-size-card-title); border: 1px solid var(--border-strong); }
  .empty button { display: flex; align-items: center; justify-content: center; gap: var(--space-2); }
  .empty button:hover { color: var(--signal-attention); }
  .empty span { font-family: var(--font-display); font-size: var(--font-size-hero); font-weight: 600; line-height: 1; }
  footer { display: flex; justify-content: center; align-items: center; gap: var(--space-6); min-height: 3.5rem; }
  footer button { font-size: var(--font-size-card-title); }
  .primary { background: var(--surface-saffron); color: var(--ink-paper); font-family: var(--font-display); font-size: var(--font-size-overlay-title); font-style: italic; font-weight: 800; text-transform: uppercase; padding-inline: var(--space-10); }
  .primary:enabled:hover { background: var(--signal-attention); color: var(--ink-paper); }
</style>
