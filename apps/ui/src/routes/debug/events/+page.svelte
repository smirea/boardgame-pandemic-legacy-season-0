<script lang="ts">
  import { keypadsIssued, provideKeypads } from "#lib/cards/editions.ts";
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";
  import { pack, viewFor, type EventId, type Play, type SeatId, type World } from "@repo/game";
  import { getCard } from "#lib/cards/catalog.ts";
  import PlayingCard, { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { loadCardStock, PrintFailures } from "#lib/cards/print.ts";
  import { EventSelection } from "#lib/events/selection.svelte.ts";
  import EventBar from "#lib/events/EventBar.svelte";
  import { nameOf } from "#lib/game/orders.ts";
  import { entryText, visibleHistory } from "#lib/game/history.ts";
  import { syncRosterFromView } from "#lib/agents/identity.svelte.ts";
  import { deal, send, table, windows, type Window } from "./fixture.ts";

  const failures = new PrintFailures();
  const stockPromise = loadCardStock(failures);
  const base = table();
  let event = $state<EventId>("airlift");
  let holder = $state<SeatId>("seat-1");
  let timing = $state<Window>("Actions");
  let crowded = $state(false);
  let mode = $state<"Holder" | "Teammate" | "Observer">("Holder");
  let closed = $state(false);
  let result = $state.raw<World>();
  let revision = $state(0);
  let staged = $state.raw<World>();
  const initial = $derived(deal(base, event, holder, timing, crowded));
  const world = $derived(staged ?? initial);
  const viewer = $derived(mode === "Observer" ? "observer"
    : world.table.seats.find(s => (s.seat === holder) === (mode === "Holder"))!.player);
  const view = $derived(viewFor(result ?? world, viewer));
  provideGuide(() => view.campaign);
  provideKeypads(() => keypadsIssued(view.campaign));
  const game = $derived(view.game!);
  const cardId = $derived("event:" + event);
  const selection = $derived.by(() => {
    void revision;
    return new EventSelection(() => view, holder, cardId);
  });
  const sample = $derived.by(() => {
    const actor = world.table.seats.find(s => s.seat === game.active)!;
    const options = viewFor(world, actor.player).options;
    return options.filter(({ command: c }) => c.type === "END_ACTIONS" || c.type === "DRAW_PLAYER_CARDS" ||
      c.type === "ACTION" && (c.action.a === "drive" || c.action.a === "drive-team" || c.action.a === "neutralize-agent"));
  });
  const payment = $derived(game.playerDiscard.find(c => c.id === cardId));
  const logs = $derived(visibleHistory(view).filter(line => line.seq > (world.game!.log.at(-1)?.seq ?? -1)).reverse());
  $effect(() => syncRosterFromView(view));

  function reset(id: EventId = event) {
    event = id;
    closed = false;
    staged = undefined;
    result = undefined;
    revision++;
  }

  function play(play: Play) {
    const player = view.table.seats.find(s => s.seat === holder)!.player;
    result = send(world, { type: "PLAY", player, play });
  }
</script>

{#await stockPromise}
  <p>Loading Events…</p>
{:then stock}
  <main>
    <nav aria-label="Event cards" style:--count={pack.events.length}>
      {#each pack.events as item (item.id)}
        <button type="button" aria-pressed={event === item.id} onclick={() => reset(item.id)}>
          <span><PlayingCard {stock} card={getCard("event/" + item.id)} thumbnail /></span>
          {item.name}
        </button>
      {/each}
    </nav>
    <div class="bench">
      <header>
        <label>Holder
          <select bind:value={holder} onchange={() => reset()}>
            {#each view.table.seats as s (s.seat)}<option value={s.seat}>{s.name}</option>{/each}
          </select>
        </label>
        <label>Window
          <select bind:value={timing} onchange={() => reset()}>
            {#each windows as w (w)}<option>{w}</option>{/each}
          </select>
        </label>
        <label><input type="checkbox" bind:checked={crowded} onchange={() => reset()} /> All pieces out</label>
        <label>View
          <select bind:value={mode} onchange={() => reset()}>
            <option>Holder</option><option>Teammate</option><option>Observer</option>
          </select>
        </label>
        {#if !result && !closed && sample.length}
          <select aria-label="Advance the table" onchange={e => {
            const picked = sample.find(s => s.key === e.currentTarget.value);
            e.currentTarget.value = "";
            if (picked) staged = send(world, picked.command);
          }}>
            <option value="">Advance the table…</option>
            {#each sample as action (action.key)}<option value={action.key}>{action.label}</option>{/each}
          </select>
        {/if}
        <a href={`/debug/actions?event=${event}&holder=${holder}&window=${encodeURIComponent(timing)}${crowded ? "&crowded" : ""}`}>Deal at table →</a>
        <button type="button" onclick={() => reset()}>Deal again</button>
      </header>
      {#if closed || result}
        <section aria-live="polite">
          <div class="played"><PlayingCard {stock} card={getCard("event/" + event)} /></div>
          <div>
            <h2>{payment ? "Player discard" : "Still in hand"}</h2>
            <p>{nameOf(view, holder)} · Hand {game.players[holder].hand.length}/{game.players[holder].handLimit}</p>
            {#if result}
              {#each logs as log (log.seq)}<p>{entryText(view, log)}</p>{/each}
              <p>Now waiting for {game.pendingTop?.t.replaceAll("-", " ") ?? view.phase.split(".")[1]}
                {#if view.decisionOwner} · {nameOf(view, view.decisionOwner)}{/if}
              </p>
            {/if}
            <button type="button" onclick={() => reset()}>{result ? "Restore before play" : "Reopen"}</button>
          </div>
        </section>
      {:else}
        {#key revision}
          <EventBar standalone {selection} {stock} onplay={mode === "Holder" ? play : undefined}
            onclose={() => closed = true} />
        {/key}
      {/if}
      <footer>
        {@render printNotice(failures, 'nav button[aria-pressed="true"]')}
        <span>October · Seed 42 · {mode}</span>
        <span>Active · {nameOf(view, game.active)} · {game.actionsLeft} actions</span>
        <span>Threat discard {game.threatDiscard.length} · Game end {game.gameEndArea.length}</span>
      </footer>
    </div>
  </main>
{/await}

<style>
  main { display: grid; grid-template-rows: minmax(0, 1fr); height: 100%; grid-template-columns: 16rem minmax(0, 1fr); gap: var(--space-4); padding: var(--space-3); }
  nav { display: grid; grid-template-rows: repeat(var(--count), minmax(0, 1fr)); overflow: auto; gap: var(--space-1); }
  button, select { background: var(--surface-chrome); cursor: pointer; padding: var(--space-1) var(--space-2); }
  button:hover, button[aria-pressed="true"] { background: var(--surface-manila); color: var(--ink-paper); }
  nav button { display: flex; gap: var(--space-3); align-items: center; text-align: left; line-height: 1.1; container-type: size; }
  nav button span { width: min(70cqh, 2.25rem); flex: none; }
  nav :global(.missing) { border: 2px solid currentColor; }
  .bench { overflow: auto; /* lint-design:allow-scroll */ display: grid; grid-template-rows: auto 1fr auto; align-items: start; gap: var(--space-3); }
  header, footer, label, section { display: flex; align-items: center; gap: var(--space-4); }
  label { gap: var(--space-2); cursor: pointer; }
  header button { margin-left: auto; }
  header { flex-wrap: wrap; gap: var(--space-3); }
  select { max-width: 14rem; }
  footer { justify-content: space-between; min-height: 2.5rem; font-variant-numeric: tabular-nums; }
  section { overflow: auto; justify-content: center; gap: var(--space-10); }
  section p { margin-block: var(--space-2); }
  .played { width: var(--card-width-2xl); }
  h2 { font-family: var(--font-display); font-size: var(--font-size-display); }
</style>
