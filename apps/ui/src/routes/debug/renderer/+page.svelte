<script lang="ts">
  import { keypadsIssued, provideKeypads } from "#lib/cards/editions.ts";
  import { pack, type SeatId } from "@repo/game";
  import { onMount, untrack } from "svelte";
  import { isEditableTarget, stepItem } from "#lib/debug/keys.ts";
  import { registerFeedbackSource } from "#lib/feedback.ts";
  import PlayerHand from "#lib/game/PlayerHand.svelte";
  import Desk from "#lib/scene/Desk.svelte";
  import BoardSurface from "#lib/game/BoardSurface.svelte";
  import { loadDeskAssets } from "#lib/scene/deskAssets.svelte.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import { Table } from "#lib/scene/table.svelte.ts";
  import { ReplaySessionView } from "#lib/session/replay.svelte.ts";
  import { retryFocus } from "#lib/surfaces/retryFocus.ts";
  import { cases, frames, type Case } from "./frames.ts";

  let assets = $state.raw(loadDeskAssets());
  let scenario: HTMLSelectElement;
  const tableFocus = retryFocus();
  const session = new ReplaySessionView();
  provideKeypads(() => !!session.view && keypadsIssued(session.view.campaign));
  let table = $state.raw(new Table());
  let ambient = $state<"auto" | "on" | "off">("auto");
  let fixture = $state<Case | "Free play">("Opening");
  let sequence = $state.raw(untrack(() => frames("Opening")));
  let index = $state(0);
  let inspected = $state("");
  let speed = $state(1);

  function go(step: number, animate = true) {
    index = step;
    inspected = "";
    session.setFrame(sequence[step]!, step, animate);
  }

  function load(next: typeof fixture) {
    if (next === "Free play" || fixture === "Free play") table = new Table();
    fixture = next;
    if (next !== "Free play") {
      sequence = frames(next);
      go(0, false);
    }
  }
  const show = (label: string) => inspected = label;
  const person = (seat: SeatId) => show(seat);
  function next() {
    if (index + 1 < sequence.length) go(index + 1);
  }
  $effect(() => { table.stage.speed = speed; });
  onMount(() => {
    go(0, false);
    const unregisterFeedback = registerFeedbackSource({
      kind: "debug-renderer",
      label: () => (fixture === "Free play" ? null : fixture),
      session: () => (fixture === "Free play" ? null : session),
      world: () => (fixture === "Free play" ? null : (sequence[index]?.world ?? null)),
      extra: () =>
        fixture === "Free play"
          ? null
          : {
              fixture,
              frame: index,
              total: sequence.length - 1,
              speed,
              inspected: inspected || null,
            },
    });
    return () => {
      unregisterFeedback();
      session.dispose();
    };
  });
  $effect(() => {
    const host = window as typeof window & { __desk?: Table };
    host.__desk = table;
    return () => { delete host.__desk; };
  });

  function keydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) return;
    if (fixture !== "Free play") return;
    if (event.key.toLowerCase() === "z") table.undo();
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      table.pickPawn(stepItem(SEATS, table.inHand, event.key === "ArrowLeft" ? -1 : 1));
    }
  }
</script>

<svelte:window onkeydown={keydown} />

<main>
  <section>
    {#await assets}
      <p>Loading table…</p>
    {:then bundle}
      {#if fixture === "Free play"}
        <Desk {table} {...bundle} {ambient} />
      {:else if session.view?.game}
        {const view = $derived(session.view)}
        <BoardSurface {table} assets={bundle} {session} {view} legalCities={new Set()}
          oncity={(city) => show(pack.cityById[city].name)} onperson={person} ondeck={next} onthreat={next}
          onmonth={(month) => show(pack.monthNames[month]!)} onbox={() => show("Box")} oninspect={() => show("Supplies")} />
        <div class="hands">
          {#each view.game!.seats as seat, i (seat)}
            <PlayerHand {view} {seat} stock={bundle} small spreadUp position={Math.min(i, 2)} onportrait={person} oncard={(card) => show(card.title)} />
          {/each}
        </div>
      {/if}
    {:catch error}
      <div role="alert">
        <p>Unable to prepare the table · {String(error)}</p>
        <button type="button" {@attach tableFocus.restore} onclick={event => {
          tableFocus.start(event.currentTarget, scenario);
          assets = loadDeskAssets();
        }}>Retry loading</button>
      </div>
    {/await}
  </section>
  <footer>
    <select bind:this={scenario} aria-label="Scenario" value={fixture} onchange={(e) => load(e.currentTarget.value as typeof fixture)}>
      {#each [...cases, "Free play"] as example (example)}<option>{example}</option>{/each}
    </select>
    {#if fixture === "Free play"}
      {#each SEATS as seat (seat)}
        <button type="button" aria-pressed={table.inHand === seat} onclick={() => table.pickPawn(seat)}>{seat}</button>
      {/each}
      <button type="button" onclick={() => table.clickDeck()}>{table.deck.length ? `Draw · ${table.deck.length}` : "Restack"}</button>
      <button type="button" disabled={!table.stage.canUndo} onclick={() => table.undo()}>Undo (Z)</button>
      <output>{table.stats.fps} fps · {table.stats.calls} calls</output>
      <select aria-label="Smoke and steam" bind:value={ambient}>
        {#each ["auto", "on", "off"] as mode (mode)}<option value={mode}>{mode}</option>{/each}
      </select>
    {:else}
      <button type="button" onclick={() => go(0, false)}>Restart</button>
      <button type="button" disabled={index === 0} onclick={() => go(index - 1, false)}>Seek back</button>
      <button type="button" disabled={index + 1 === sequence.length} onclick={next}>Next · {index}/{sequence.length - 1}</button>
      <button type="button" disabled={index + 1 === sequence.length} onclick={() => { while (index + 1 < sequence.length) next(); }}>Burst</button>
      {#if fixture === "Travel"}
        <button type="button" disabled={!index} onclick={() => {
          const previous = sequence[--index]!;
          session.setFrame({ ...previous, cues: [] }, index, true);
        }}>Undo</button>
      {/if}
      <button type="button" onclick={() => go(index, false)}>Reconnect</button>
      <label><input type="checkbox" bind:checked={table.reduceMotion} /> Reduced motion</label>
      <output>{inspected || table.stage.recent[0]?.name || "Ready"}</output>
    {/if}
    <select aria-label="Motion speed" bind:value={speed}>
      {#each [0.25, 0.5, 1, 2] as rate (rate)}<option value={rate}>{rate}×</option>{/each}
    </select>
  </footer>
</main>

<style>
  main { height: 100%; display: grid; grid-template-rows: minmax(0, 1fr) auto; }
  section { position: relative; overflow: hidden; }
  .hands { position: absolute; inset: auto var(--space-4) var(--space-3); display: flex; justify-content: space-around; }
  p { place-self: center; }
  [role="alert"] { display: grid; justify-items: center; gap: var(--space-3); max-width: 42rem; margin: var(--space-4) auto; overflow-wrap: anywhere; }
  footer { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-4); }
  output { margin-left: auto; font-variant-numeric: tabular-nums; color: var(--ink-muted); }
  button, select { padding: var(--space-1) var(--space-3); background: var(--surface-chrome); cursor: pointer; }
  button[aria-pressed="true"], button:hover:enabled { color: var(--signal-attention); }
  button:disabled { opacity: 0.45; cursor: default; }
</style>
