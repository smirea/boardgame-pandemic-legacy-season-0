<script lang="ts">
  import {
    buildAnimationCues, openDoor, pack, passageRoom, step, viewFor,
    type AnimationCue, type Command, type InfiltrationSiteId, type PlayerView, type RoomId, type UndoEntry, type World,
  } from "@repo/game";
  import { tick } from "svelte";
  import Blueprint from "#lib/infiltration/Blueprint.svelte";
  import { drawName, entryText, visibleHistory } from "#lib/game/history.ts";
  import { decisionTitles } from "#lib/game/orders.ts";
  import { rememberTrigger } from "@stefan.inc/boardgame-engine/svelte";
  import OrderSheet from "#lib/game/OrderSheet.svelte";
  import { orderFor, selectedOrder, type Order } from "#lib/game/orderPlan.ts";
  import { roomLabel, roomOrders, securityReveals, selectedRoomFor, selectToken } from "#lib/infiltration/plan.ts";
  import { loadCardStock } from "#lib/cards/print.ts";
  import { readPalette } from "#lib/scene/palette.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import { examples, fixture, missions, project, type Scenario, type Scene } from "#lib/debug/infiltration.ts";

  const stockPromise = loadCardStock();
  const palette = readPalette();
  const sites = Object.values(pack.sites).sort((a, b) => b.rooms.length - a.rooms.length);
  const scenes: Scene[] = ["Entry", "Deal", "Open", "Revisit", "Crowded", "Empty hand", "Spent"];

  const burn = ["pearl-courtyard", "pearl-directors-office", "lg-briefing-room"];
  const exhausted = [...burn, "lg-armory", "hq-office", "pearl-manufacturing-facility", "pearl-records-room",
    "pearl-archives", "pearl-loading-dock", "pearl-monitoring-room", "pearl-control-room", "pearl-access-panel"];

  const visitModes = {
    Visit: undefined,
    Exhausted: exhausted,
    Shortfall: ["pearl-courtyard", "pearl-directors-office", "pearl-loading-dock"],
    Burn: burn,
  };

  type Replay = { before: World; cues: readonly AnimationCue[] };

  function stage(id: InfiltrationSiteId, scene: Scene, room?: RoomId, scenario?: Scenario) {
    const state = fixture(id, scene, room, scenario);
    const last = state.view.game!.recentLog.at(-1);
    const output = scene === "Approach" ? `Approach · ${roomLabel(state.view, room!)}`
      : scene === "Revisit" ? `Fresh deal · seed ${scenario?.seed} · retained discoveries`
      : last && last.t !== "turn" ? entryText(state.view, last, true) : "";
    return {
      ...state, scene, seed: scenario?.seed ?? 42, order: undefined as Order | undefined,
      replay: undefined as Replay | undefined, spectator: undefined as PlayerView | undefined, token: "", output,
    };
  }

  let boards = $state.raw(sites.map(site => stage(site.id, "Entry")));
  let readonly = $state(false);
  let slow = $state(false);
  const listeners = new Map<number, (cues: readonly AnimationCue[], view: PlayerView) => void>();

  rememberTrigger(() => boards.some(board => !!board.order));

  function sceneChange(i: number, scene: Scene) {
    const board = boards[i]!;
    const next = scene === "Revisit" ? { revisit: board.world.campaign, seed: board.seed + 1 } : undefined;
    change(i, stage(sites[i]!.id, scene, undefined, next));
  }

  function cancel(i: number) {
    change(i, { order: undefined });
  }

  function escape(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const i = boards.findIndex(board => !!board.order);
    if (i >= 0) cancel(i);
  }

  function courtyard(i: number) {
    const board = stage("pearl", "Visit", "pearl-courtyard");
    board.world.campaign.pearlOpenedDoors = [1, 6];
    change(i, { ...board, ...project(board.world) });
  }

  function overlay(i: number) {
    const before = boards[i]!.world;
    const world = structuredClone(before);
    openDoor(world, "41");
    apply(i, world, buildAnimationCues(before, world));
  }

  function change(i: number, changes: Partial<(typeof boards)[number]>) {
    boards = boards.map((board, j) => {
      if (j === i) return { ...board, ...changes };
      return changes.order && board.order ? { ...board, order: undefined } : board;
    });
  }

  function select(i: number, id: RoomId, via: "door" | "passage" = "door") {
    const { view } = boards[i]!;
    const label = roomLabel(view, id);
    change(i, { order: orderFor(view, label, roomOrders(view, id, via)) });
  }

  function dispatch(i: number, command: Command) {
    const { world, undo } = boards[i]!;
    const result = step({ world, undo }, command);
    if (!result.ok) throw new Error(result.error);
    const { order, view } = boards[i]!;
    const option = order ? selectedOrder(order) : view.options.find(o => o.command === command);
    apply(i, result.state.world, result.cues, result.state.undo, option?.label ?? command.type);
  }

  function apply(i: number, world: World, cues: readonly AnimationCue[], undo: UndoEntry[] = [], fallback = "Door 41") {
    const next = project(world, boards[i]!.scene === "Observe", undo);
    const previous = boards[i]!.view.game!.recentLog.at(-1)?.seq ?? -1;
    const lines = visibleHistory(next.view).filter(line => line.seq > previous).reverse();
    // The raw tunnel log can name a room behind a closed door. The offer uses the visible door title.
    const output = lines.map(line => line.t === "action" && line.action === "unlock-hatchway"
      ? fallback : entryText(next.view, line, true)).join(" · ") || fallback;
    listeners.get(i)?.(cues, next.view);
    const replay = { before: boards[i]!.world, cues };
    change(i, { ...next, replay, order: undefined, token: "", output });
  }

  async function replayStep(i: number, replay: Replay) {
    change(i, { spectator: viewFor(replay.before, "spectator"), order: undefined, token: "" });
    await tick();
    const spectator = viewFor(boards[i]!.world, "spectator");
    listeners.get(i)?.(replay.cues, spectator);
    change(i, { spectator });
  }

  function token(i: number, id: string) {
    const { view, token: first } = boards[i]!;
    const pick = selectToken(view, first, id);
    if (typeof pick === "string") change(i, { token: pick, output: pick ? "Choose a second token" : "" });
    else dispatch(i, pick);
  }
</script>

<svelte:window onkeydown={escape} />

<main style:background-image={`url(${deskBackdropUrl(palette)})`}>
  <nav>
    {#each sites as site (site.id)}
      <button type="button" onclick={() => document.getElementById(site.id)?.scrollIntoView()}>{site.name}</button>
    {/each}
    <label><input type="checkbox" bind:checked={slow} /> Slow motion</label>
    <label><input type="checkbox" bind:checked={readonly} /> Inspect only</label>
  </nav>
  {#await stockPromise then stock}
    {#each sites as site, i (site.id)}
      {const board = $derived(boards[i]!)}
      {const { replay, spectator } = $derived(board)}
      {const view = $derived(spectator ?? board.view)}
      {const corridors = $derived(view.game!.corridors)}
      {const passive = $derived(readonly || !!spectator || board.scene === "Observe")}
      {const order = $derived(board.order)}
      {const selected = $derived(selectedRoomFor(view, order?.choices))}
      {const game = $derived(view.game!)}
      {const pending = $derived(game.pendingTop)}
      {const end = $derived(view.options.find(o => o.command.type === "END_ACTIONS"))}
      {const undo = $derived(view.options.find(o => o.command.type === "UNDO"))}
      {const swap = $derived(pending?.t === "room-choice" && pending.room === "pearl-access-panel")}
      {const active = $derived(game.players[game.active])}
      {const alias = $derived(active.passport && active.activeAlias && view.campaign.passports[active.passport].aliases[active.activeAlias])}
      {const decisions = $derived(view.options.filter(o => o.category === "decision"))}
      <section id={site.id} aria-label={`${site.name} workbench`}>
        <header>
          {#each scenes as scene (scene)}
            <button type="button" aria-pressed={board.scene === scene} onclick={() => sceneChange(i, scene)}>{scene}</button>
          {/each}
          {#if site.id === "pearl"}
            <button type="button" onclick={() => change(i, stage(site.id, "Visit", "pearl-monitoring-room"))}>Reveal</button>
            <button type="button" onclick={() => change(i, stage(site.id, "Visit", "pearl-access-panel"))}>Swap</button>
            <button type="button" onclick={() => courtyard(i)}>Paired door</button>
            <button type="button" onclick={() => change(i, stage(site.id, "Visit", "pearl-gatehouse"))}>Hatchway</button>
            <select aria-label="Scenario" value={examples.find(e => e === board.scene) ?? ""} onchange={event => change(i, stage(site.id, event.currentTarget.value as Scene))}>
              <option value="" disabled>Scenarios</option>
              {#each examples as example (example)}<option value={example}>{example}</option>{/each}
            </select>
          {/if}
          <button type="button" onclick={() => sceneChange(i, "Entry")}>Reset site</button>
          <div class="cases">
            <select aria-label="Visit a room" onchange={event => {
              const [scene, room] = event.currentTarget.value.split("/");
              change(i, stage(site.id, scene as Scene, room as RoomId));
              event.currentTarget.selectedIndex = 0;
            }}>
              <option value="" disabled selected>Visit a room</option>
              {#each Object.entries(visitModes) as [mode, ids] (mode)}
                {const rooms = $derived(site.rooms.filter(r => !ids || ids.includes(r.id)))}
                {#if rooms.length}
                  <optgroup label={mode}>
                    {#each rooms as room (room.id)}
                      <option value={`${mode}/${room.id}`}>{mode} · {room.name}</option>
                    {/each}
                  </optgroup>
                {/if}
              {/each}
            </select>
            <select aria-label="Approach a room" onchange={event => {
              const [edgeId, room] = event.currentTarget.value.split("/");
              const edge = site.edges.find(e => e.id === edgeId);
              change(i, stage(site.id, "Approach", room as RoomId, { edge }));
              event.currentTarget.selectedIndex = 0;
            }}>
              <option value="" disabled selected>Approach a room</option>
              {#each site.edges as edge (edge.id)}
                {#each [edge.b, edge.a] as to (to)}
                  <option value={`${edge.id}/${to}`}>{edge.hatchway ? "Hatchway · " : ""}{pack.roomById[edge.a === to ? edge.b : edge.a].name} → {pack.roomById[to].name}</option>
                {/each}
              {/each}
            </select>
            {#if site.id === "pearl"}
              <select aria-label="Objective" onchange={event => {
                change(i, stage(site.id, "Mission", undefined, { mission: event.currentTarget.value as typeof missions[number] }));
                event.currentTarget.selectedIndex = 0;
              }}>
                <option value="" disabled selected>Objective</option>
                {#each missions as mission (mission)}<option value={mission}>{mission}</option>{/each}
              </select>
            {:else}
              <button type="button" onclick={() => sceneChange(i, "Mission")}>Objective</button>
            {/if}
          </div>
        </header>
        <div class="sheet">
          <Blueprint {view} site={site.id} {palette} {corridors} {selected} selectedToken={board.token}
            speed={slow ? 0.15 : 1}
            ontransition={listener => {
              listeners.set(i, listener);
              return () => listeners.delete(i);
            }}
            onroom={passive ? undefined : id => select(i, id)}
            onedge={passive || pending ? undefined : id => select(i, passageRoom(view, id), "passage")}
            ontoken={passive ? undefined : id => token(i, id)}
            onclose={() => change(i, { order: undefined, output: "Map requested" })}
          />
          {#if !passive && order}
            {#key order.choices}
              <OrderSheet {stock} {view} {palette} {order} room={selected}
                onchoose={(label, items) => change(i, { order: orderFor(view, label, items, order) })}
                onchange={order => change(i, { order })}
                oncommit={command => dispatch(i, command)}
                oncancel={() => cancel(i)}
              />
            {/key}
          {/if}
        </div>
        <footer>
          <span>Actions · {game.actionsLeft}</span>
          <span>Tokens · {active.actionTokens}</span>
          {#if alias}<span>Cover scratched · {alias.coverScratched}</span>{/if}
          {#if board.scene === "Observe"}<span>Watching {view.game!.active} from {view.viewerSeat}</span>{/if}
          {#if !passive && !order}
            {#if undo}<button type="button" onclick={() => dispatch(i, undo.command)}>Undo</button>{/if}
            {#if end}<button type="button" onclick={() => dispatch(i, end.command)}>Mop up</button>{/if}
          {/if}
          {#if replay}<button type="button" onclick={() => replayStep(i, replay)}>Replay as spectator</button>{/if}
          {#if spectator}<button type="button" onclick={() => change(i, { spectator: undefined })}>Return to seat</button>{/if}
          {#if site.id === "pearl" && view.campaign.month === 12 && !view.campaign.pearlDoor41Placed && !passive && !pending && !order}
            <button type="button" onclick={() => overlay(i)}>Place Door 41</button>
          {/if}
          {#if pending?.t === "reveal-pearl-tokens"}
            {const reveal = $derived(securityReveals(pending.remaining, decisions))}
            <strong>{reveal.instruction}</strong>
            {#if !passive && reveal.stop}
              {const stop = $derived(reveal.stop)}
              <button type="button" onclick={() => dispatch(i, stop.command)}>{stop.label}</button>
            {/if}
          {:else if pending && !passive && !order}
            {#if swap}
              {const skip = $derived(decisions.find(o => o.key === "room:skip"))}
              {#if skip}<button type="button" onclick={() => dispatch(i, skip.command)}>{skip.label}</button>{/if}
            {:else if decisions.length}
              {const title = $derived(pending.t === "room-choice" ? roomLabel(view, pending.room) : decisionTitles[pending.t])}
              <button type="button" onclick={() => pending.t === "room-choice"
                ? select(i, pending.room)
                : change(i, { order: orderFor(view, title, decisions) })}>{title} →</button>
            {/if}
          {/if}
          <span class="line">Hand · {active.hand.map(({ id, card }) => card.kind === "city"
            ? `${drawName(id)} #${pack.cityById[card.city].keypad}` : drawName(id)).join(", ") || "Empty"}</span>
          <output class="line">{spectator ? "Spectating" : board.output}</output>
        </footer>
      </section>
    {/each}
  {/await}
</main>

<style>
  main { background-size: cover; background-attachment: fixed; padding-bottom: var(--space-16); }
  .cases, nav, header, footer { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); background: var(--surface-chrome); padding: var(--space-2); }
  .cases, .line { width: 100%; padding: 0; }
  footer { line-height: 1.15; font-size: var(--font-size-body); }
  nav { justify-content: center; position: sticky; top: 0; z-index: var(--z-bar); }
  section { width: 73rem; margin: var(--space-5) auto; scroll-margin-top: var(--space-14); }
  .sheet { position: relative; height: min(36rem, 58vh); margin: var(--space-3) auto; }
  button, select { background: var(--surface-desk); padding: var(--space-1) var(--space-2); cursor: pointer; font-size: var(--font-size-control); }
  button:hover, [aria-pressed="true"] { color: var(--signal-attention); }
  footer { min-height: 3rem; }
  .sheet:has(> :global([aria-busy="true"])) + footer output { visibility: hidden; }
</style>
