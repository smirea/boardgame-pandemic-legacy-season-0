<script lang="ts">
  import { pack } from "@repo/game";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { BoardMotion } from "./boardMotion.svelte.ts";

  let { motion, left }: { motion: BoardMotion; left: number } = $props();
  const total = pack.supplies.incidentOutbreakTokens;
  const hit = $derived(motion.impact);
  const moving = $derived(!!motion.table.previousBoard);
  const p = $derived(motion.table.stage.poses.beat!.p!);
  const zoom = $derived(!hit ? 0 : motion.table.reduced ? 1 : moving
    ? Math.min(1, motion.table.stage.poses.transfer!.p! * 1.45) : Math.min(1, (1 - p) * 4));
  const lift = $derived(zoom * zoom * (3 - 2 * zoom));
  const shock = $derived(hit && !moving && !motion.table.reduced ? Math.max(0, 1 - 3 * p) : 0);
</script>

<span class="gauge" class:danger={left <= 2}>
  <InlineSymbol id="incident" />
  <span class="anchor" style:--slots={total} aria-hidden="true">
    <span class="strip" class:active={!!hit} style:--lift={lift}
      style:transform={`translate(-50%, -50%) translate(${-17 * lift}vw, ${20 * lift}vh) scale(${0.25 + 0.75 * lift})`}>
      {#if hit}
        <strong style:opacity={lift}>
          {hit.kind === "incident" ? "Incident" : "Outbreak"} · {hit.cities.map(city => pack.cityById[city].name).join(", ")}
        </strong>
      {/if}
      <span class="wells">
        {#each Array(total) as _, i (i)}
          {@const spent = i < total - left}
          {@const fresh = hit && spent && i >= total - hit.from}
          <i class:spent class:fresh style:scale={fresh ? 1 + shock * 0.7 : 1}>
            {#if fresh}<InlineSymbol id={hit.kind} size="fill" />
            {:else if hit && !spent}<b style:opacity={lift}>{total - i}</b>{/if}
          </i>
        {/each}
      </span>
      {#if hit}
        <em style:opacity={lift}>
          {#if !left}Next {hit.outbreaks ? "Incident or Outbreak" : "Incident"} ends the mission
          {:else if left === 1}Last token
          {:else}{left} tokens left{/if}
        </em>
      {/if}
    </span>
  </span>
  {left}
</span>

<style>
  .gauge { display: inline-flex; align-items: center; gap: var(--space-1); }
  .danger { color: var(--ink-stamp-soviet); font-weight: 800; }
  .anchor { position: relative; width: calc(var(--slots) * 0.875rem); height: 0.875rem; }
  .strip {
    position: absolute; top: 50%; left: 50%; width: calc(var(--slots) * 3.5rem); pointer-events: none;
    color: var(--surface-manila); font-family: var(--font-display); text-transform: uppercase;
    text-align: center; line-height: 1.1; white-space: normal;
  }
  .active { z-index: 1; }
  .active::before {
    content: ""; position: absolute; inset: 0; opacity: var(--lift); background: var(--surface-chrome); box-shadow: var(--shadow-lifted);
  }
  strong, em {
    position: absolute; width: 100%; left: 0; padding: var(--space-2); background: var(--surface-chrome);
    font-size: var(--font-size-overlay-title); font-weight: 800; font-style: normal;
  }
  strong { bottom: 100%; background: var(--ink-stamp-soviet); }
  em { top: 100%; border-bottom: 0.25rem solid var(--ink-stamp-soviet); }
  .danger em { background: var(--signal-attention); color: var(--ink-paper); }
  .wells { display: flex; position: relative; padding-block: var(--space-3); }
  i {
    display: grid; place-items: center; width: 3rem; height: 3rem; border-radius: 50%; margin-inline: var(--space-1);
    background: var(--surface-manila); border: 0.25rem solid var(--ink-paper); color: var(--ink-paper);
    font-style: normal; font-size: var(--font-size-overlay-title);
  }
  .active i { border-color: color-mix(in srgb, var(--surface-manila-deep) calc(var(--lift) * 100%), var(--ink-paper)); }
  i.spent { background: var(--ink-stamp-soviet); border-color: var(--ink-stamp-soviet); }
  .danger i:not(.spent) { background: var(--signal-attention); }
  i.fresh { background: var(--surface-manila); border-color: var(--signal-attention); z-index: 1; }
</style>
