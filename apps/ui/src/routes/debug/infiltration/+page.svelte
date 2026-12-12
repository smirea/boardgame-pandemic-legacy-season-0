<script lang="ts">
  import {
    buildAnimationCues, createGameSession, openDoor, pack, viewFor,
    type AnimationCue, type Command, type InfiltrationSiteId, type PlayerView, type RoomId, type World,
  } from "@repo/game";
  import { tick } from "svelte";
  import Blueprint from "#lib/infiltration/Blueprint.svelte";
  import OrderSheet from "#lib/game/OrderSheet.svelte";
  import { orderFor, type Order } from "#lib/game/orderPlan.ts";
  import { roomLabel, roomOrders, selectToken } from "#lib/infiltration/plan.ts";
  import { loadPaintFonts, readPalette } from "#lib/scene/palette.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import { examples, fixture, project, type Scene } from "#lib/debug/infiltration.ts";

  const palette = readPalette();
  const fonts = loadPaintFonts(palette);
  const sites = Object.values(pack.sites).sort((a, b) => b.rooms.length - a.rooms.length);
  const scenes: Scene[] = ["Entry", "Deal", "Open", "Revisit", "Crowded", "Empty hand", "Spent"];

  type Replay = { before: World; cues: readonly AnimationCue[] };

  function stage(id: InfiltrationSiteId, scene: Scene, room?: RoomId) {
    return {
      ...fixture(id, scene, room), scene, selected: undefined as RoomId | undefined, order: undefined as Order | undefined,
      replay: undefined as Replay | undefined, spectator: undefined as PlayerView | undefined, token: "", output: "",
    };
  }

  let boards = $state.raw(sites.map(site => stage(site.id, "Entry")));
  let readonly = $state(false);
  let slow = $state(false);
  const listeners = new Map<number, (cues: readonly AnimationCue[], view: PlayerView) => void>();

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
    boards = boards.map((board, j) => j === i ? { ...board, ...changes } : board);
  }

  function select(i: number, id: RoomId, kind: string) {
    const { view } = boards[i]!;
    const label = roomLabel(view, id);
    change(i, { selected: id, output: `${kind} · ${label}`, order: orderFor(view, label, roomOrders(view, id)) });
  }

  function dispatch(i: number, command: Command) {
    const session = createGameSession({ world: boards[i]!.world });
    const result = session.dispatch(command);
    if (!result.ok) throw new Error(result.error);
    apply(i, session.state.world, result.cues);
  }

  function apply(i: number, world: World, cues: readonly AnimationCue[]) {
    const next = project(world);
    listeners.get(i)?.(cues, next.view);
    const replay = { before: boards[i]!.world, cues };
    change(i, { ...next, replay, selected: undefined, order: undefined, token: "", output: "Applied" });
  }

  async function replayStep(i: number, replay: Replay) {
    change(i, { spectator: viewFor(replay.before, "spectator"), selected: undefined, order: undefined, token: "" });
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

<main style:background-image={`url(${deskBackdropUrl(palette)})`}>
  <nav>
    {#each sites as site (site.id)}
      <button type="button" onclick={() => document.getElementById(site.id)?.scrollIntoView()}>{site.name}</button>
    {/each}
    <label><input type="checkbox" bind:checked={slow} /> Slow motion</label>
    <label><input type="checkbox" bind:checked={readonly} /> Inspect only</label>
  </nav>
  {#await fonts then}
    {#each sites as site, i (site.id)}
      {@const board = boards[i]!}
      {@const { selected, replay, spectator } = board}
      {@const view = spectator ?? board.view}
      {@const corridors = view.game!.corridors}
      {@const passive = readonly || !!spectator}
      {@const order = board.order}
      {@const pending = view.game!.pendingTop}
      {@const swap = pending?.t === "room-choice" && pending.room === "pearl-access-panel"}
      {@const active = view.game!.players[view.game!.active]}
      {@const alias = active.passport && active.activeAlias && view.campaign.passports[active.passport].aliases[active.activeAlias]}
      {@const decisions = view.options.filter(o => o.category === "decision")}
      <section id={site.id} aria-label={`${site.name} workbench`}>
        <header>
          {#each scenes as scene (scene)}
            <button type="button" aria-pressed={board.scene === scene} onclick={() => change(i, stage(site.id, scene))}>{scene}</button>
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
          {#if ["Open", "Spent", "Revisit", "Visit", "Crowded"].includes(board.scene)}
            <select aria-label="Visit a room" value="" onchange={(event) => change(i, stage(site.id, "Visit", event.currentTarget.value as RoomId))}>
              <option value="" disabled>Visit a room</option>
              {#each site.rooms as room (room.id)}<option value={room.id}>{room.name}</option>{/each}
            </select>
          {/if}
          <button type="button" onclick={() => change(i, stage(site.id, "Entry"))}>Reset site</button>
        </header>
        <div class="sheet">
          <Blueprint {view} site={site.id} {palette} {corridors} {selected} selectedToken={board.token}
            speed={slow ? 0.15 : 1}
            ontransition={listener => {
              listeners.set(i, listener);
              return () => listeners.delete(i);
            }}
            onroom={passive || pending ? undefined : id => select(i, id, "Room")}
            onedge={passive || pending ? undefined : id => select(i, corridors.find(c => c.edgeId === id)!.toRoom, "Route")}
            ontoken={passive ? undefined : id => token(i, id)}
            onclose={() => change(i, { selected: undefined, order: undefined, output: "Map requested" })}
          />
          {#if !passive && order}
            {#key order.choices}
              <OrderSheet {view} {palette} {order} room={selected}
                onchoose={(label, items) => change(i, { order: orderFor(view, label, items) })}
                onchange={order => change(i, { order })}
                oncommit={command => dispatch(i, command)}
                oncancel={() => change(i, { selected: undefined, order: undefined, output: "" })}
              />
            {/key}
          {/if}
        </div>
        <footer>
          {#if alias}<span>Cover scratched · {alias.coverScratched}</span>{/if}
          {#if board.scene === "Observe"}<span>Watching {view.game!.active} from {view.viewerSeat}</span>{/if}
          <output>{spectator ? "Spectating" : board.output}</output>
          {#if replay}<button type="button" onclick={() => replayStep(i, replay)}>Replay as spectator</button>{/if}
          {#if spectator}<button type="button" onclick={() => change(i, { spectator: undefined })}>Return to seat</button>{/if}
          {#if site.id === "pearl" && board.scene === "Open" && !view.campaign.pearlDoor41Placed && !passive}
            <button type="button" onclick={() => overlay(i)}>Place Door 41</button>
          {/if}
          {#if pending?.t === "reveal-pearl-tokens"}
            <strong>Reveal {pending.remaining} face down</strong>
          {:else if pending && !passive}
            {#if swap}
              {@const skip = decisions.find(o => o.key === "room:skip")}
              {#if skip}<button type="button" onclick={() => dispatch(i, skip.command)}>{skip.label}</button>{/if}
            {:else if decisions.length > 5}
              <button type="button" onclick={() => change(i, { order: orderFor(view, "Room decision", decisions) })}>Choose →</button>
            {:else}
              {#each decisions as option (option.key)}
                <button type="button" onclick={() => dispatch(i, option.command)}>{option.label}</button>
              {/each}
            {/if}
          {/if}
        </footer>
      </section>
    {/each}
  {/await}
</main>

<style>
  main { background-size: cover; background-attachment: fixed; padding-bottom: var(--space-16); }
  nav, header, footer { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); background: var(--surface-chrome); padding: var(--space-2); }
  nav { justify-content: center; position: sticky; top: 0; z-index: var(--z-bar); }
  section { width: 73rem; margin: var(--space-5) auto; scroll-margin-top: var(--space-14); }
  .sheet { position: relative; height: 36rem; margin: var(--space-3) auto; }
  button, select { background: var(--surface-desk); padding: var(--space-1) var(--space-2); cursor: pointer; font-size: var(--font-size-control); }
  button:hover, [aria-pressed="true"] { color: var(--signal-attention); }
  footer { min-height: 3rem; }
</style>
