<script lang="ts">
  import { pack, type Decision } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";

  type Step = Extract<Decision, { t: "escalation" }>["step"];
  type Scene =
    | { kind: "draw"; progress: number }
    | { kind: "increase"; progress: number; from: number; to: number }
    | { kind: "orders"; step: Step };

  let { scene, pursuit = false, reduced = false }: { scene: Scene; pursuit?: boolean; reduced?: boolean } = $props();
  const stages: { step: Step; name: string }[] = [
    { step: "increase", name: "Increase" },
    { step: "add-agents", name: "Bottom Threat" },
    { step: "intensify", name: "Intensify" },
    { step: "pursuit", name: "Pursuit" },
  ];
  const visible = $derived(pursuit ? stages : stages.slice(0, 3));
  const current = $derived(scene.kind === "orders" ? scene.step : "increase");
  const index = $derived(stages.findIndex(s => s.step === current));
  const clamp = (t: number) => Math.max(0, Math.min(1, t));
  const p = $derived(scene.kind === "orders" ? 1 : scene.progress);
  const opening = $derived(reduced ? 1 : scene.kind === "draw" ? clamp((p - 0.29) / 0.21) : clamp(p / 0.18));
  const close = $derived(reduced ? 0 : scene.kind === "draw" ? clamp((p - 0.51) / 0.37) : clamp((p - 0.8) / 0.2));
  const advance = $derived(reduced ? 1 : clamp((p - 0.31) / 0.21));
  const glide = $derived(advance * advance * (3 - 2 * advance));
</script>

{#snippet steps(compact: boolean)}
  <ol class={{ compact }}>
    {#each visible as stage, i (stage.step)}
      <li aria-current={compact && stage.step === current ? "step" : undefined} class={{ done: i < index }}>
        <b>{i < index ? "✓" : i + 1}</b>{stage.name}
      </li>
    {/each}
  </ol>
{/snippet}

{#if scene.kind === "orders"}
  {@render steps(true)}
{:else}
  <div class={['alarm', { rise: scene.kind === "increase" }]} role="status"
    style:opacity={opening * (1 - close)}
    {@attach feedback("Escalation", () => ({ stage: scene.kind }))}>
    <svg viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
      <g transform={scene.kind === "draw" ? "translate(418 440)" : "translate(605 450)"}>
        {#each Array(24) as _, i (i)}
          <path d="M0 0 L1300 -92 L1300 92Z" transform={`rotate(${15 * i + 5 * opening})`} />
        {/each}
        <circle r="290" /><circle r="304" />
      </g>
    </svg>
    <div class="dispatch" style:transform={`translateX(${(1 - opening) * 15 + close * 22}%)`}>
      {#if scene.kind === "draw"}
        <h2>Escalation</h2>
        {@render steps(false)}
      {:else}
        {const slot = $derived(scene.from + (scene.to - scene.from) * glide)}
        {const landed = $derived(advance === 1)}
        {const previous = $derived(pack.threatTrack[scene.from])}
        {const next = $derived(pack.threatTrack[scene.to])}
        <h2>Threat level</h2>
        <div class="track" style:--slots={pack.threatTrack.length} aria-hidden="true">
          {#each pack.threatTrack as level, i (i)}
            <b class={{ passed: i < Math.round(slot), marked: landed && i === scene.to }}>{level}</b>
          {/each}
          <i style:translate={slot * 100 + "% 0"} style:scale={1 + Math.sin(advance * Math.PI) * 0.18}></i>
        </div>
        <strong class={{ raised: landed && previous !== next }}>
          {#if scene.from === scene.to}Last space · {next} Threat draws
          {:else if !landed}{previous} Threat draws
          {:else if previous === next}Still {next} Threat draws
          {:else}{previous} → {next} Threat draws{/if}
        </strong>
      {/if}
    </div>
  </div>
{/if}

<style>
  .alarm {
    position: absolute; inset: 0; z-index: var(--z-draw); pointer-events: none;
    background: color-mix(in srgb, var(--ink-stamp-soviet) 90%, transparent);
    color: var(--surface-manila); font-family: var(--font-display); font-weight: 800; text-transform: uppercase;
    display: grid; align-items: center; font-variant-numeric: tabular-nums;
  }
  svg { position: absolute; width: 100%; height: 100%; fill: var(--surface-chrome); opacity: 0.34; }
  circle { fill: none; stroke: var(--surface-manila); stroke-width: 3; }
  .dispatch { position: relative; width: 31%; left: 44%; rotate: -3deg; }
  h2 {
    font-size: var(--font-size-poster); line-height: 1; letter-spacing: 0.035em;
    padding: var(--space-3) var(--space-4); background: var(--surface-manila); color: var(--ink-stamp-soviet);
    border-bottom: 0.35rem solid var(--signal-attention); box-shadow: var(--shadow-slip);
  }
  ol { display: grid; gap: var(--space-1); margin-top: var(--space-3); }
  li {
    display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) var(--space-4);
    background: var(--surface-chrome); font-size: var(--font-size-overlay-title); line-height: 1.1;
  }
  li b { color: var(--signal-attention); min-width: 1.1em; text-align: center; }
  .compact { margin: 0; gap: var(--space-0-5); }
  .compact li { padding: var(--space-1); font-size: var(--font-size-label); gap: var(--space-1); color: var(--surface-manila); }
  .compact .done { background: transparent; color: var(--ink-paper); }
  .done b { color: inherit; }
  li[aria-current] { background: var(--ink-stamp-soviet); font-weight: 800; }
  .rise {
    background: color-mix(in srgb, var(--ink-stamp-soviet) 78%, transparent);
  }
  .rise .dispatch {
    width: 46%; left: 19%; rotate: 0deg; text-align: center;
    background: var(--surface-chrome); box-shadow: var(--shadow-lifted);
  }
  .track { display: flex; position: relative; margin: var(--space-6) var(--space-5); }
  .track b, .track i { width: calc(100% / var(--slots)); aspect-ratio: 1; border-radius: 50%; }
  .track b {
    display: grid; place-items: center; background: var(--ink-stamp-soviet);
    border: 0.4rem solid var(--surface-chrome); font-size: var(--font-size-poster);
  }
  .track .passed { background: var(--surface-chrome); color: var(--surface-manila-deep); }
  .track .marked { background: var(--signal-espionage); }
  .track i { position: absolute; left: 0; border: 0.32rem solid var(--signal-attention); box-shadow: var(--shadow-slip); }
  strong { display: block; padding: var(--space-2); background: var(--ink-stamp-soviet); font-size: var(--font-size-display); }
  .raised { background: var(--signal-attention); color: var(--ink-paper); }
  @container campaign (width < 84rem) or (height < 49rem) {
    .alarm { inset: var(--map-top) var(--table-side) var(--table-hand) 0; }
    .dispatch { width: 54%; left: 42%; }
    .rise .dispatch { width: 74%; left: 13%; }
    h2, .track b { font-size: var(--font-size-display); }
    h2, li { padding: var(--space-2); }
    li, strong { font-size: var(--font-size-sheet-title); }
    .track { margin: var(--space-2); }
  }
</style>
