<script lang="ts">
  import { inkOn, type Point2D } from "@stefan.inc/boardgame-engine";
  import { SketchOverlay2D } from "@stefan.inc/boardgame-engine/svelte";
  import { voterSeats } from "#lib/session/attendance.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";

  let { session, palette, surface, eraser, aim }: {
    session: SessionView;
    palette: Palette;
    surface: NonNullable<Table["surface"]>;
    eraser: (Point2D & { radius: number }) | null;
    aim: Point2D | null;
  } = $props();

  function author(id: string) {
    const view = session.view!;
    const seat = voterSeats(view.table.seats, session.attendance).find((s) => s.player === id);
    return {
      name: seat?.name ?? session.peers.find((p) => p.id === id)?.name ?? "Guest",
      color: seat ? palette.seat[passportForSeat(view, seat.seat)].color : palette.attention,
    };
  }

  const drawings = $derived(Object.entries(session.sketch.drawings).map(([id, strokes]) => ({
    id, color: author(id).color,
    strokes: strokes.map(({ id, points }) => ({ id, points: points.map(surface.toScreen) })),
  })));
  const pings = $derived(session.sketch.pings.map((ping) => ({
    ...ping, ...surface.toScreen(ping), ...author(ping.player),
  })));
  const cursors = $derived(session.peers.flatMap(({ id, connected }) => {
    const cursor = session.cursors[id];
    if (!connected || !cursor || id === session.player) return [];
    return [{ id, ...author(id), ...surface.toScreen({ x: cursor.x, y: cursor.z }), tool: cursor.tool }];
  }));

  const labels = $derived.by(() => {
    const groups = new Map<string, { x: number; y: number; above: boolean; people: Map<string, ReturnType<typeof author>> }>();
    for (const mark of [...pings, ...cursors]) {
      const x = mark.x / surface.width;
      const y = mark.y / surface.height;
      const above = y > ("player" in mark ? 0.2 : 0.72);
      const key = `${Math.round(mark.x)},${Math.round(mark.y)},${above}`;
      const group = groups.get(key) ?? { x, y, above, people: new Map() };
      group.people.set("player" in mark ? mark.player : mark.id, mark);
      groups.set(key, group);
    }
    return [...groups.values()];
  });
</script>

<SketchOverlay2D viewBox={`0 0 ${surface.width} ${surface.height}`} {drawings} {cursors}
  pings={pings.map((p) => ({ ...p, name: null }))}
  strokeWidth={4} outlineWidth={6} eraserPreview={eraser} />
{#each labels as { x, y, above, people }}
  <div aria-hidden="true" class:left={x > 0.4} class:above style:left={`${x * 100}%`} style:top={`${y * 100}%`}>
    {#each people as [id, person] (id)}
      <span style:background={person.color} style:color={inkOn(person.color)}>{person.name}</span>
    {/each}
  </div>
{/each}
{#if aim}
  <svg class="aim" viewBox={`0 0 ${surface.width} ${surface.height}`} aria-hidden="true">
    <circle cx={aim.x} cy={aim.y} r="10" />
    <circle cx={aim.x} cy={aim.y} r="2" />
  </svg>
{/if}

<style>
  /* Intrinsic labels fit the table's type scale and the actual width of each name. */
  :global(.map-ink .cursor-label) { display: none; }
  :global(.map-ink .remote-cursor) { transition: none; }
  div {
    position: absolute; z-index: var(--z-draw); width: max-content; max-width: 35%;
    display: grid; justify-items: start;
    translate: var(--offset-x, var(--space-3)) var(--offset-y, var(--space-3));
  }
  span {
    padding: var(--space-0-5) var(--space-2); border: 1px solid var(--ink-paper);
    font-size: var(--font-size-label); line-height: 1.3; font-weight: 600; overflow-wrap: anywhere;
  }
  .left { --offset-x: calc(-100% - var(--space-3)); justify-items: end; }
  .above { --offset-y: calc(-100% - var(--space-3)); }
  .aim { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--ink-paper); stroke-width: 2; filter: drop-shadow(0 0 1px var(--surface-manila)); }
</style>
