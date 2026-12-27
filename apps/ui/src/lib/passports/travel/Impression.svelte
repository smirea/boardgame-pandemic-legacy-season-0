<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import { paintSingleVisaStamp, type TravelStamp } from "../passportData.ts";
  import type { Arrival } from "./arrivals.svelte.ts";

  let { visit, palette, compact = false }: {
    visit: Pick<Arrival, "entry" | "index">;
    palette: Palette;
    compact?: boolean;
  } = $props();
  const city = $derived(pack.cityById[visit.entry.city]);
  const stamp = $derived<TravelStamp>({
    id: city.id,
    city: city.name.toUpperCase(),
    region: city.region,
    date: `${pack.monthNames[visit.entry.month]!.slice(0, 3).toUpperCase()} 62 · ${visit.entry.attempt}`,
    tilt: (((visit.index * 11) % 13) - 6) * 0.035,
    shape: (["box", "round", "hex", "oval"] as const)[visit.index % 4]!,
  });

  function print(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot print the arrival visa");
    ctx.reset();
    ctx.scale(2, 2);
    paintSingleVisaStamp(ctx, palette, stamp, visit.index);
  }
</script>

<canvas aria-label={city.name + " · " + stamp.date} width="336" height="208"
  class={{ enlarge: compact && stamp.shape === "round" && city.id !== "paris" && city.id !== "istanbul" }}
  style:rotate={stamp.tilt + "rad"} {@attach print}
  {@attach feedback("VisaImpression", () => ({ ...visit.entry, index: visit.index }))}></canvas>

<style>
  canvas { display: block; width: 100%; mix-blend-mode: multiply; }
  .enlarge { scale: 1.35; }
</style>
