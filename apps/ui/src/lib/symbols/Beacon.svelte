<script lang="ts">
  import { beaconIntents, beaconOutline, targetElement, traceElements, type BeaconIntent, type BeaconMotion, type BeaconShape, type BeaconTarget, type BeaconTone } from "./beacon.ts";
  type Props = {
    shape?: BeaconShape;
    targets?: readonly BeaconTarget[];
    intent?: BeaconIntent;
    tone?: BeaconTone;
    color?: string;
    secondary?: string;
    motion?: BeaconMotion;
    turns?: number;
    speed?: number;
    gap?: number;
    width?: number;
    radius?: number;
    glow?: number;
    progress?: number;
    dashed?: boolean;
  };
  let { shape = "circle", targets, intent = "highlight", tone, color, secondary, motion, turns, speed = 1,
    gap = 3, width = 2.5, radius = 5, glow = 4, progress = 1, dashed = false }: Props = $props();
  const preset = $derived(beaconIntents[intent]);
  const mode = $derived(motion ?? preset.motion);
  const cycles = $derived(turns ?? (mode !== "still" && !preset.turns ? 1 : preset.turns));
  const duration = $derived.by(() => {
    if (!(speed > 0 && Number.isFinite(speed)) || !Number.isInteger(cycles) || cycles < 0 || ![gap, width, radius, glow].every(n => Number.isFinite(n) && n >= 0)) {
      throw new Error("Invalid beacon speed, turns or dimensions");
    }
    return (motion && motion !== preset.motion ? { sweep: 1800, draw: 220, pulse: 720, still: 0 }[motion] : preset.duration) / speed;
  });
  let host = $state<HTMLSpanElement>();
  let w = $state(0);
  let h = $state(0);
  let perimeter = $state("");
  const outline = $derived(targets ? { d: perimeter, viewBox: `0 0 ${w} ${h}` } : beaconOutline(shape, w, h, radius));
  const id = $props.id();
  $effect(() => {
    const root = host;
    const group = targets;
    if (!root || !group) return;
    const padding = gap + width / 2;
    const update = () => { perimeter = traceElements(group, root.getBoundingClientRect(), padding); };
    const resize = new ResizeObserver(update);
    const changes = new MutationObserver(update);
    resize.observe(root);
    for (const target of group) {
      const element = targetElement(target);
      resize.observe(element);
      changes.observe(element, { attributes: true });
    }
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    update();
    return () => {
      resize.disconnect();
      changes.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  });
</script>

<span bind:this={host} bind:clientWidth={w} bind:clientHeight={h} data-beacon data-ambient-animation aria-hidden="true"
  class={tone ?? preset.tone} style:--bleed={targets ? "0px" : gap + width / 2 + "px"}
  style:--paint={color} style:--stroke={width + "px"} style:--blur={glow + "px"}
  style:--duration={duration + "ms"} style:--cycles={cycles}>
  {#if w && h && outline.d}
    <svg viewBox={outline.viewBox} preserveAspectRatio="none">
      {#if secondary}
        <defs><linearGradient id={id} x2="0" y2="1">
          <stop offset="50%" stop-color="currentColor" /><stop offset="50%" stop-color={secondary} />
        </linearGradient></defs>
      {/if}
      {#key [intent, mode, cycles, speed].join("/")}
        <g class:pulse={mode === "pulse"} class:draw={mode === "draw"} stroke-dasharray={progress < 1 ? `${100 * progress} 100` : undefined}>
          <path class="edge" d={outline.d} pathLength="100" />
          <path class="line" d={outline.d} pathLength="100" stroke={secondary ? `url(#${id})` : "currentColor"} stroke-dasharray={dashed ? "6 4" : undefined} />
          {#if mode === "sweep" && cycles > 0}
            <path class="light" d={outline.d} pathLength="100" />
          {/if}
        </g>
      {/key}
    </svg>
  {/if}
</span>

<style>
  span { position: absolute; inset: calc(-1 * var(--bleed)); z-index: 1; pointer-events: none; color: var(--paint, var(--tone)); }
  .attention { --tone: var(--signal-attention); }
  .info { --tone: var(--signal-blueprint); }
  .accent { --tone: var(--signal-accent); }
  .danger { --tone: var(--signal-danger); }
  .warn { --tone: var(--signal-warning); }
  .muted { --tone: var(--ink-muted); }
  svg { display: block; width: 100%; height: 100%; overflow: visible; fill: none; }
  path { vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; stroke-width: var(--stroke); }
  .edge { stroke: var(--ink-paper); stroke-width: calc(var(--stroke) + 2px); }
  .line { filter: drop-shadow(0 0 var(--blur) currentColor); }
  .light { stroke: var(--surface-sticker); stroke-dasharray: 10 40; opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    .light { animation: sweep var(--duration) linear var(--cycles); }
    .pulse { transform-box: fill-box; transform-origin: center; animation: ping var(--duration) ease-out var(--cycles); }
    .draw { animation: trace var(--duration) ease-out var(--cycles); }
    :global(html[data-window-inactive]) :is(.light, .pulse, .draw) { animation-play-state: paused; }
  }
  @keyframes sweep { from { stroke-dashoffset: 0; opacity: 1; } to { stroke-dashoffset: -100; opacity: 1; } }
  @keyframes ping { 0%, 100% { opacity: 1; } 65% { transform: scale(1.12); opacity: 0.34; } }
  @keyframes trace { from { stroke-dasharray: 0 100; } to { stroke-dasharray: 100 100; } }
</style>
