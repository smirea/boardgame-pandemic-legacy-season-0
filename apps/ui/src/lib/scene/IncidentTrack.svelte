<script lang="ts">
  import { pack } from "@repo/game";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { BoardMotion } from "./boardMotion.svelte.ts";

  let { motion, left }: { motion: BoardMotion; left: number } = $props();
  const total = pack.supplies.incidentOutbreakTokens;
  const spent = $derived(total - left);
  const hit = $derived(motion.impact);
  const moving = $derived(!!motion.table.previousBoard);
  const p = $derived(motion.table.stage.poses.beat!.p!);
  const zoom = $derived(!hit ? 0 : motion.table.reduced ? 1 : moving
    ? Math.min(1, motion.table.stage.poses.transfer!.p! * 1.45) : Math.min(1, (1 - p) * 4));
  const lift = $derived(zoom * zoom * (3 - 2 * zoom));
  const shock = $derived(hit && !moving && !motion.table.reduced ? Math.max(0, 1 - 3 * p) : 0);
</script>

<span class="gauge" data-spent={spent} class:danger={spent >= 5} class:alarm={spent >= 6} data-ambient-animation>
  <span class="dial"><InlineSymbol id="incident" size="fill" /></span>
  <span class="count">{left} left</span>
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
          {@const used = i < spent}
          {@const fresh = hit && used && i >= total - hit.from}
          <i class:spent={used} class:fresh style:scale={fresh ? 1 + shock * 0.7 : 1}>
            {#if fresh}<InlineSymbol id={hit.kind} size="fill" />
            {:else if used}<span class="stamp"><InlineSymbol id="incident" size="fill" /></span>
            {:else if hit}<b style:opacity={lift}>{total - i}</b>{/if}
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
</span>

<style>
  .gauge {
    --brass: color-mix(in srgb, var(--ink-passport-foil) 55%, var(--surface-manila-deep));
    --rim: var(--brass);
    --glow: 0 0 transparent;
    position: relative; display: inline-flex; align-items: center; gap: var(--space-1);
    padding: var(--space-1) var(--space-1-5) var(--space-1) var(--space-1);
    background: var(--surface-reference-card); border: 0.125rem solid var(--rim); border-radius: var(--space-1-5);
    box-shadow: inset 0 0 0 1px var(--surface-valise-well), inset 0 2px 1px var(--surface-cover-foil),
      0 0 0 1px var(--ink-paper), 0 0.15rem 0 var(--surface-liability), var(--shadow-slip), var(--glow);
  }
  .dial {
    display: grid; place-items: center; width: 1.125rem; height: 1.125rem; border-radius: 50%;
    background: var(--surface-map-margin); box-shadow: 0 0 0 1px var(--surface-valise-well), 0 0 0 2px var(--brass);
  }
  .count {
    font-family: var(--font-display); font-size: var(--font-size-label); font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums;
    text-transform: uppercase; white-space: nowrap; color: var(--surface-manila);
  }
  .gauge[data-spent="4"] {
    --rim: var(--signal-warning);
    --glow: 0 0 0.38rem 0.13rem var(--signal-warning), 0 0 0.9rem 0.16rem var(--signal-danger);
  }
  .danger {
    --rim: var(--signal-danger);
    --glow: 0 0 0.45rem 0.18rem var(--signal-danger), 0 0 1.1rem 0.28rem var(--ink-stamp-soviet);
  }
  .alarm {
    --glow: 0 0 0.3rem 0.15rem var(--signal-warning), 0 0 0.8rem 0.3rem var(--signal-danger),
      0 0 1.4rem 0.4rem var(--signal-danger-deep);
    background: var(--surface-passport-soviet);
  }
  .alarm[data-spent="7"] {
    --rim: var(--signal-attention);
    --glow: 0 0 0.45rem 0.2rem var(--signal-danger), 0 0 1rem 0.5rem var(--signal-danger),
      0 0 1.8rem 0.65rem var(--signal-danger-deep);
    background: var(--ink-stamp-soviet);
  }
  .alarm::after {
    content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
    box-shadow: 0 0 0.7rem 0.4rem var(--signal-danger), inset 0 0 0.3rem var(--signal-warning);
    opacity: 0.4;
  }
  @media (prefers-reduced-motion: no-preference) {
    .alarm::after { animation: siren 1.15s ease-in-out infinite alternate; }
    .alarm[data-spent="7"]::after { animation-duration: 0.65s; }
  }
  @keyframes siren {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  .anchor { position: relative; width: calc(var(--slots) * 0.97rem); height: 1rem; }
  .strip {
    position: absolute; top: 50%; left: 50%; width: calc(var(--slots) * 3.88rem); pointer-events: none;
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
  .wells { display: flex; align-items: center; justify-content: space-around; position: relative; padding-block: var(--space-3); }
  i {
    display: grid; place-items: center; width: 3rem; height: 3rem; border-radius: 50%;
    background: var(--surface-valise-well); border: 0.25rem solid var(--brass); color: var(--surface-manila);
    font-style: normal; font-size: var(--font-size-overlay-title);
    box-shadow: 0 -0.2rem 0 0.1rem var(--ink-paper), 0 0.2rem 0 var(--surface-manila-deep),
      inset 0 0.5rem 0.25rem var(--surface-desk);
  }
  i:last-child {
    outline: 0.26rem solid var(--signal-danger); outline-offset: 0.12rem;
    border-color: var(--signal-danger); background: var(--surface-passport-soviet);
  }
  i.spent {
    background: var(--signal-danger); border-color: var(--surface-manila);
    box-shadow: inset 0 -0.5rem 0 var(--ink-stamp-soviet), 0 0.2rem 0.12rem var(--surface-desk);
  }
  .stamp { display: grid; width: 2.25rem; height: 2.25rem; filter: brightness(0) invert(1); }
  .danger i:not(.spent) { border-color: var(--signal-warning); background: var(--surface-passport-soviet); }
  .alarm i:last-child { outline-color: var(--signal-attention); box-shadow: 0 0 1.1rem var(--signal-warning); }
  i.fresh { background: var(--surface-manila); border-color: var(--signal-attention); z-index: 1; }
</style>
