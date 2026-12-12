<script lang="ts">
  import type { Point2D } from "@stefan.inc/boardgame-engine";
  import { SketchOverlay2D } from "@stefan.inc/boardgame-engine/svelte";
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
    const seat = view.table.seats.find((s) => s.player === id);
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
</script>

<SketchOverlay2D viewBox={`0 0 ${surface.width} ${surface.height}`} {drawings} {pings} {cursors}
  strokeWidth={4} outlineWidth={6} eraserPreview={eraser} />
{#if aim}
  <svg class="aim" viewBox={`0 0 ${surface.width} ${surface.height}`} aria-hidden="true">
    <circle cx={aim.x} cy={aim.y} r="10" />
    <circle cx={aim.x} cy={aim.y} r="2" />
  </svg>
{/if}

<style>
  :global(.map-ink .bge-sketch-2d text) { font-size: var(--font-size-label); }
  :global(.map-ink .remote-cursor) { transition: none; }
  .aim { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--ink-paper); stroke-width: 2; filter: drop-shadow(0 0 1px var(--surface-manila)); }
</style>
