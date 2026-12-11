<script lang="ts">
  import type { RegionId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import Desk from "#lib/scene/Desk.svelte";
  import { CALM_DREAD, type DreadState } from "#lib/scene/dread.ts";
  import type { DeskModels } from "#lib/scene/models.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { Table } from "#lib/scene/table.svelte.ts";

  let {
    palette,
    models,
    mapBase,
  }: {
    palette: Palette;
    models: DeskModels;
    mapBase: HTMLImageElement;
  } = $props();

  const INITIAL_DREAD: DreadState = {
    threatRate: 2,
    primedAgents: ["moscow"],
    primedMedusa: [],
    medusaIntensity: 0,
    satelliteRegion: null,
    december: false,
  };

  const table = new Table();
  let ambient = $state<"auto" | "on" | "off">("auto");
  let moving = $state(false);
  let speed = $state<0.25 | 0.5 | 1 | 2>(1);
  // Single source of truth: derive active toggle state directly from table.dread so Z Undo stays in lockstep.
  const dread = $derived(table.dread);
  table.setDread(INITIAL_DREAD, "Initial tension: Moscow primed", { kind: "passing" });

  function updateDread(next: DreadState, label: string, threatSlot?: number) {
    table.setDread(next, label, { threatSlot });
    watchActor("dread");
  }

  // Live pose-continuity sampler: confirms zero teleportation across overlapping sequences.
  let maxStepCm = $state(0);
  let sampledFrames = $state(0);
  let lastPose: { x: number; y: number; z: number } | null = null;
  let raf = 0;

  function watchActor(actor: string) {
    cancelAnimationFrame(raf);
    maxStepCm = 0;
    sampledFrames = 0;
    lastPose = null;
    const started = performance.now();
    const tick = () => {
      const p = table.stage.poses[actor];
      if (p) {
        if ("x" in p || "y" in p || "z" in p) {
          const cur = { x: p.x ?? 0, y: p.y ?? 0, z: p.z ?? 0 };
          if (lastPose) {
            const step = Math.hypot(cur.x - lastPose.x, cur.y - lastPose.y, cur.z - lastPose.z) * 100;
            if (step > maxStepCm) maxStepCm = Number(step.toFixed(2));
          }
          lastPose = cur;
        }
        sampledFrames += 1;
      }
      if (performance.now() - started < 1200) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  onDestroy(() => cancelAnimationFrame(raf));

  $effect(() => {
    table.stage.speed = speed;
  });

  const SPEEDS: readonly (0.25 | 0.5 | 1 | 2)[] = [0.25, 0.5, 1, 2];

  type PacingCue = {
    tier: "Routine" | "Beat" | "Setpiece" | "Showstopper";
    label: string;
    cueType: string;
    run: () => void;
  };

  const CUES: readonly PacingCue[] = [
    {
      tier: "Routine",
      label: "Hop Green Pawn → London",
      cueType: "pawn-move",
      run: () => {
        table.pickPawn("green");
        table.clickCity(table.at.green === "london" ? "washington" : "london");
        watchActor("pawn-green");
      },
    },
    {
      tier: "Routine",
      label: "Draw Player Card",
      cueType: "card-drawn",
      run: () => {
        table.clickDeck();
        watchActor("card-4");
      },
    },
    {
      tier: "Beat",
      label: "Advance Threat Marker",
      cueType: "escalation",
      run: () => {
        const nextSlot = table.threatSlot >= 5 ? 0 : table.threatSlot + 1;
        const rate: 2 | 3 | 4 = nextSlot >= 5 ? 4 : nextSlot >= 3 ? 3 : 2;
        updateDread(
          {
            ...dread,
            threatRate: rate,
            primedAgents: ["moscow", "prague"],
          },
          `Threat advances to slot ${nextSlot + 1} (rate ${rate})`,
          nextSlot,
        );
        watchActor("threat-marker");
      },
    },
    {
      tier: "Setpiece",
      label: "Throw Passport Open",
      cueType: "passport-open",
      run: () => {
        table.togglePassport("green");
        watchActor("passport-green");
      },
    },
    {
      tier: "Showstopper",
      label: "December Crisis + MEDUSA + Satellite",
      cueType: "outbreak + satellite",
      run: () => {
        updateDread(
          {
            threatRate: 4,
            primedAgents: ["moscow", "prague"],
            primedMedusa: ["cairo", "lagos"],
            medusaIntensity: 3,
            satelliteRegion: "europe",
            december: true,
          },
          "December midnight crisis",
          5,
        );
      },
    },
  ];

  function resetCalm() {
    if (table.open) table.closePassport();
    updateDread({ ...CALM_DREAD }, "Return to calm espionage footing", 0);
  }

  function toggleSatellite(region: RegionId | null) {
    updateDread({ ...dread, satelliteRegion: region }, region ? `Satellite sweeps ${region}` : "Satellite clears orbit");
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "z" || event.key === "Z") table.undo();
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="lab" {@attach feedback("MotionLab", () => ({ speed, ambient, moving, dread, maxStepCm }))}>
  <div class="stage-frame">
    <Desk {table} {palette} {models} {mapBase} {ambient} onambient={(next) => (moving = next)} />
  </div>

  <div class="deck-controls">
    <section class="panel" {@attach feedback("MotionCuePanel")}>
      <h2>Animation Cues & Pacing Tiers</h2>
      <div class="cue-list">
        {#each CUES as item (item.label)}
          <button type="button" class="cue-btn" onclick={item.run}>
            <span class="tier" data-tier={item.tier}>{item.tier}</span>
            <span class="cue-label">{item.label}</span>
            <code class="cue-code">{item.cueType}</code>
          </button>
        {/each}
      </div>

      <div class="transport-row">
        <div class="speed-group" role="group" aria-label="Playback speed">
          {#each SPEEDS as value (value)}
            <button type="button" aria-pressed={speed === value} onclick={() => (speed = value)}>{value}×</button>
          {/each}
        </div>
        <button type="button" class="undo-btn" disabled={!table.stage.canUndo} onclick={() => table.undo()}>
          Reverse Undo <kbd>Z</kbd>
        </button>
        <button type="button" class="calm-btn" onclick={resetCalm}>Reset Calm</button>
      </div>
    </section>

    <section class="panel" {@attach feedback("DreadChannelsPanel")}>
      <h2>Living Dread Channels</h2>
      <div class="dread-grid">
        <div class="dread-row">
          <span class="dread-label">Threat Rate</span>
          <div class="seg" role="group" aria-label="Threat rate">
            {#each [2, 3, 4] as const as rate (rate)}
              <button
                type="button"
                aria-pressed={dread.threatRate === rate}
                onclick={() => updateDread({ ...dread, threatRate: rate }, `Threat rate ${rate}`)}
              >
                {rate}
              </button>
            {/each}
          </div>
        </div>

        <div class="dread-row">
          <span class="dread-label">MEDUSA Cast</span>
          <div class="seg" role="group" aria-label="MEDUSA era intensity">
            {#each [0, 1, 2, 3] as const as lvl (lvl)}
              <button
                type="button"
                aria-pressed={dread.medusaIntensity === lvl}
                onclick={() =>
                  updateDread(
                    {
                      ...dread,
                      medusaIntensity: lvl,
                      primedMedusa: lvl === 0 ? [] : lvl === 1 ? ["cairo"] : ["cairo", "lagos"],
                    },
                    lvl === 0 ? "MEDUSA cleared" : `MEDUSA intensity ${lvl}`,
                  )}
              >
                {lvl === 0 ? "Off" : `M${lvl}`}
              </button>
            {/each}
          </div>
        </div>

        <div class="dread-row">
          <span class="dread-label">Satellite Pass</span>
          <div class="seg" role="group" aria-label="Satellite region">
            <button type="button" aria-pressed={dread.satelliteRegion === null} onclick={() => toggleSatellite(null)}>None</button>
            <button type="button" aria-pressed={dread.satelliteRegion === "europe"} onclick={() => toggleSatellite("europe")}>Europe</button>
            <button type="button" aria-pressed={dread.satelliteRegion === "asia"} onclick={() => toggleSatellite("asia")}>Asia</button>
          </div>
        </div>

        <div class="dread-row">
          <span class="dread-label">Mode & Focus</span>
          <div class="seg" role="group" aria-label="Crisis and ambient controls">
            <button
              type="button"
              aria-pressed={dread.december}
              onclick={() => updateDread({ ...dread, december: !dread.december }, dread.december ? "Standard desk lamp" : "December crisis lamp")}
            >
              December
            </button>
            <button
              type="button"
              aria-pressed={ambient === "off"}
              onclick={() => (ambient = ambient === "off" ? "auto" : "off")}
            >
              {ambient === "off" ? "Tab Blurred" : "Tab Focused"}
            </button>
          </div>
        </div>
      </div>

      <dl class="telemetry">
        <dt>Ambient</dt>
        <dd>{moving ? "Moving (focused)" : "Paused (0 idle frames)"}</dd>
        <dt>Pose continuity</dt>
        <dd>{sampledFrames > 0 ? `${sampledFrames} frames · max ${maxStepCm} cm/frame` : "Trigger any cue"}</dd>
      </dl>
    </section>

    <section class="panel" {@attach feedback("SequenceDescriptionLog")}>
      <h2>Self-Describing Sequence Log</h2>
      {#each table.stage.log.slice(0, 3) as item (item.id)}
        <ol class="seq-log">
          {#each item.lines as line, index (index)}
            <li class:head={index === 0}>{line}</li>
          {/each}
        </ol>
      {:else}
        <p class="quiet">Trigger any cue or click straight on the 3D map to record pose continuity and sequence wording.</p>
      {/each}
    </section>
  </div>
</div>

<style>
  .lab {
    display: grid;
    gap: var(--space-4);
  }

  .stage-frame {
    aspect-ratio: 16 / 10;
    max-height: calc(100vh - 15rem);
    width: 100%;
    background: var(--surface-desk-wood-grain);
    box-shadow: var(--shadow-document);
  }

  .deck-controls {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-5);
    align-items: start;
  }

  .panel {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-1) 0 0;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .cue-list {
    display: grid;
    gap: var(--space-1-5);
  }

  .cue-btn {
    display: grid;
    grid-template-columns: 5.8rem minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1-5) var(--space-2);
    border: 1px solid var(--border-strong);
    background: var(--wash-subtle);
    color: var(--ink-primary);
    text-align: left;
    cursor: pointer;
  }

  .cue-btn:hover {
    border-color: var(--signal-attention);
  }

  .tier {
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--signal-positive);
  }

  .tier[data-tier="Beat"] {
    color: var(--signal-warning);
  }

  .tier[data-tier="Setpiece"] {
    color: var(--signal-classified);
  }

  .tier[data-tier="Showstopper"] {
    color: var(--signal-espionage);
  }

  .cue-label {
    font-size: var(--font-size-label);
    font-weight: 600;
  }

  .cue-code {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  .transport-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding-top: var(--space-1-5);
    border-top: 1px solid var(--border-subtle);
  }

  .speed-group,
  .seg {
    display: inline-flex;
    gap: var(--space-1);
  }

  button {
    padding: var(--space-1-5) var(--space-2-5);
    border: 1px solid var(--border-strong);
    background: var(--wash-subtle);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    font-weight: 700;
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  button[aria-pressed="true"] {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .dread-grid {
    display: grid;
    gap: var(--space-2);
  }

  .dread-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2-5);
  }

  .dread-label {
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  .telemetry {
    margin: var(--space-1) 0 0;
    padding-top: var(--space-2);
    border-top: 1px solid var(--border-subtle);
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-1) var(--space-3);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-variant-numeric: tabular-nums;
  }

  dt {
    color: var(--ink-muted);
  }

  dd {
    margin: 0;
    color: var(--ink-primary);
  }

  .seq-log {
    margin: 0;
    padding: 0 0 var(--space-2);
    list-style: none;
    border-bottom: 1px solid var(--border-subtle);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    line-height: 1.42;
    color: var(--ink-muted);
  }

  .seq-log .head {
    color: var(--ink-primary);
    font-weight: 700;
  }

  .quiet {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.45;
    color: var(--ink-muted);
  }
</style>
