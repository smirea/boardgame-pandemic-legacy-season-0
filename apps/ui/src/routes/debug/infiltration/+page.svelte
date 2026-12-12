<script lang="ts">
  import { createGameSession, pack, type Command, type InfiltrationSiteId, type RoomId } from "@repo/game";
  import Blueprint from "#lib/infiltration/Blueprint.svelte";
  import { roomLabel } from "#lib/infiltration/plan.ts";
  import { loadPaintFonts, readPalette } from "#lib/scene/palette.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import { commandFor, examples, fixture, project, type Scene } from "./fixtures.ts";

  const palette = readPalette();
  const fonts = loadPaintFonts(palette);
  const sites = Object.values(pack.sites).sort((a, b) => b.rooms.length - a.rooms.length);
  const scenes: Scene[] = ["Entry", "Deal", "Open", "Revisit", "Crowded", "Empty hand", "Spent"];

  function stage(id: InfiltrationSiteId, scene: Scene, room?: RoomId) {
    return { ...fixture(id, scene, room), scene, selected: undefined as RoomId | undefined, token: "", output: "" };
  }

  let boards = $state.raw(sites.map(site => stage(site.id, "Entry")));
  let readonly = $state(false);

  function change(i: number, changes: Partial<(typeof boards)[number]>) {
    boards = boards.map((board, j) => j === i ? { ...board, ...changes } : board);
  }

  function select(i: number, id: RoomId, kind: string) {
    change(i, { selected: id, output: `${kind} · ${roomLabel(boards[i]!.view, id)}` });
  }

  function dispatch(i: number, command: Command) {
    const session = createGameSession({ world: boards[i]!.world });
    const result = session.dispatch(command);
    if (!result.ok) throw new Error(result.error);
    change(i, { ...project(session.state.world), selected: undefined, token: "", output: "Applied" });
  }

  function token(i: number, id: string) {
    const { view, token: first } = boards[i]!;
    const player = view.viewer;
    if (view.game!.pendingTop?.t === "reveal-pearl-tokens") {
      dispatch(i, { type: "DECIDE", player, answer: { t: "reveal-pearl-tokens", tokenId: id } });
    } else if (!first || id === first) {
      change(i, { token: first ? "" : id, output: first ? "" : "Choose a second token" });
    } else {
      dispatch(i, { type: "DECIDE", player, answer: { t: "room-choice", choice: {
        room: "pearl-access-panel", skip: false, tokenA: first, tokenB: id,
      } } });
    }
  }
</script>

<main style:background-image={`url(${deskBackdropUrl(palette)})`}>
  <nav>
    {#each sites as site (site.id)}
      <button type="button" onclick={() => document.getElementById(site.id)?.scrollIntoView()}>{site.name}</button>
    {/each}
    <label><input type="checkbox" bind:checked={readonly} /> Inspect only</label>
  </nav>
  {#await fonts then}
    {#each sites as site, i (site.id)}
      {@const board = boards[i]!}
      {@const { view, selected, corridors } = board}
      {@const command = commandFor(view, selected)}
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
          <Blueprint {view} site={site.id} {palette} {corridors} {selected}
            onroom={readonly || pending ? undefined : id => select(i, id, "Room")}
            onedge={readonly || pending ? undefined : id => select(i, corridors.find(c => c.edgeId === id)!.toRoom, "Route")}
            ontoken={readonly ? undefined : id => token(i, id)}
            onclose={() => change(i, { selected: undefined, output: "Map requested" })}
          />
        </div>
        <footer>
          {#if alias}<span>Cover scratched · {alias.coverScratched}</span>{/if}
          {#if board.scene === "Observe"}<span>Watching {view.game!.active} from {view.viewerSeat}</span>{/if}
          <output>{board.output}</output>
          {#if !readonly && selected}
            {#if command}<button type="button" onclick={() => dispatch(i, command)}>Apply {command.type === "ACTION" ? command.action.a : ""}</button>{/if}
            <button type="button" onclick={() => change(i, { selected: undefined, output: "" })}>Cancel</button>
          {/if}
          {#if pending?.t === "reveal-pearl-tokens"}
            <strong>Reveal {pending.remaining} face down</strong>
          {:else if pending && !readonly}
            {#if swap}
              {@const skip = decisions.find(o => o.key === "room:skip")}
              {#if skip}<button type="button" onclick={() => dispatch(i, skip.command)}>{skip.label}</button>{/if}
            {:else if decisions.length > 5}
              <select aria-label="Room decision" value="" onchange={event => dispatch(i, decisions[event.currentTarget.selectedIndex - 1]!.command)}>
                <option value="" disabled>Choose a response</option>
                {#each decisions as option (option.key)}<option value={option.key}>{option.label}</option>{/each}
              </select>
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
  .sheet { height: 36rem; margin: var(--space-3) auto; }
  button, select { background: var(--surface-desk); padding: var(--space-1) var(--space-2); cursor: pointer; font-size: var(--font-size-control); }
  button:hover, [aria-pressed="true"] { color: var(--signal-attention); }
  footer { min-height: 3rem; }
</style>
