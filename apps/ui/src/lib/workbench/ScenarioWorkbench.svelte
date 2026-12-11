<script lang="ts">
  import { createMilestoneScenario, MILESTONES, type MilestoneId, viewFor } from "@repo/game";
  import type { ReplayMarker } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { ReplayCaption, ReplayTransport } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paintMap } from "#lib/board/mapTexture.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TransportHoverTip from "#lib/surfaces/TransportHoverTip.svelte";
  import ScanPeek from "#lib/symbols/ScanPeek.svelte";

  export type WorkbenchTab = "scenarios" | "replay" | "archive";

  let {
    palette,
    mapBase,
    tab = "scenarios",
  }: {
    palette: Palette;
    mapBase?: HTMLImageElement;
    tab?: WorkbenchTab;
  } = $props();

  let selectedMilestone = $state<MilestoneId>("september-pearl");
  let playerCount = $state<2 | 3 | 4>(3);
  let seed = $state(1962);

  // Replay scrubber state using shared ReplayTransport & ReplayCaption
  let replayFrame = $state(4);
  let replayPlaying = $state(false);
  let replaySpeedIdx = $state(0);
  let keysOpen = $state(false);
  const REPLAY_SPEEDS = [1, 2, 4] as const;
  let replayTimer: ReturnType<typeof setInterval> | null = null;

  type StepColorKey = "green" | "black" | "pink" | "white" | "escalation" | "sabik";
  const REPLAY_STEPS: readonly {
    frame: number;
    turn: number;
    who: string;
    colorKey: StepColorKey;
    text: string;
    by: string;
    results: readonly { tone: "info" | "good" | "bad"; text: string }[];
  }[] = [
    {
      frame: 0,
      turn: 1,
      who: "HARGREAVE",
      colorKey: "green",
      text: "Sails Washington → London by Coastal Spy Launch",
      by: "Allied Passport",
      results: [{ tone: "info", text: "1 action spent" }],
    },
    {
      frame: 1,
      turn: 1,
      who: "HARGREAVE",
      colorKey: "green",
      text: "Builds permanent Allied Safehouse in London",
      by: "Clinic Planner",
      results: [{ tone: "good", text: "No City card required" }],
    },
    {
      frame: 2,
      turn: 1,
      who: "VOSS",
      colorKey: "black",
      text: "Assembles Neutral Team in Cairo",
      by: "4 City cards",
      results: [{ tone: "good", text: "Team van deployed" }],
    },
    {
      frame: 3,
      turn: 2,
      who: "ESCALATION",
      colorKey: "escalation",
      text: "Threat Level advances 2 → 3; East Berlin draws 3 agents",
      by: "Threat Deck",
      results: [{ tone: "bad", text: "Counter-Intelligence window opened" }],
    },
    {
      frame: 4,
      turn: 2,
      who: "DELACROIX",
      colorKey: "pink",
      text: "Infiltrates PEARL Compound Records Room (Novosibirsk)",
      by: "Soviet Passport",
      results: [{ tone: "info", text: "Debrief 182 unlocked: Subject Alpha COdA" }],
    },
    {
      frame: 5,
      turn: 3,
      who: "LINDQVIST",
      colorKey: "white",
      text: "Completes Loading Dock sacrifice (D105)",
      by: "PEARL Infiltration",
      results: [{ tone: "bad", text: "Chronic Infection pressed onto passport case" }],
    },
    {
      frame: 6,
      turn: 3,
      who: "SABIK",
      colorKey: "sabik",
      text: "Leaves folded dead-drop note on bare desk (11-01 → Ops 76)",
      by: "Great Schism",
      results: [{ tone: "info", text: "Synced table consensus vote triggered" }],
    },
  ];

  const REPLAY_MARKERS: readonly ReplayMarker[] = [
    { frame: 0, kind: "turn", label: "Turn 1 · Opening Actions" },
    { frame: 3, kind: "turn", label: "Turn 2 · Escalation & PEARL" },
    { frame: 3, kind: "escalation", label: "Escalation Card Drawn" },
    { frame: 5, kind: "turn", label: "Turn 3 · Sacrifice & Schism" },
    { frame: 6, kind: "story", label: "Sabik Dead-Drop (11-01)" },
  ];

  const TURN_STARTS = [0, 3, 5] as const;

  function stepColor(key: StepColorKey): string {
    if (key === "escalation") return palette.stamp;
    if (key === "sabik") return palette.classified;
    if (key === "white") return "var(--seat-white-rim)";
    return palette.seat[key].color;
  }

  function formatClock(frameIdx: number): string {
    const totalSeconds = frameIdx * 4;
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function jumpTurn(direction: -1 | 1) {
    if (direction < 0) {
      const prev = [...TURN_STARTS].reverse().find((idx) => idx < replayFrame);
      replayFrame = prev ?? 0;
    } else {
      const next = TURN_STARTS.find((idx) => idx > replayFrame);
      replayFrame = next ?? REPLAY_STEPS.length - 1;
    }
    soundscape.playFoley("radio-click");
  }

  const REPLAY_SHORTCUTS: readonly [string, string][] = [
    ["Space", "Play or pause recording"],
    ["← / →", "Step one frame back or forward"],
    ["Shift + ← / →", "Jump to previous or next turn"],
    ["Home / End", "Jump to start or final frame"],
    ["S", "Cycle playback speed (1× / 2× / 4×)"],
    ["?", "Toggle this shortcut list"],
  ];

  // Top-Layer hover tooltip for ReplayTransport buttons (derived live so Play/Pause updates in place!)
  const CONTROL_TIPS: Record<string, { label: string; key: string }> = {
    Start: { label: "Jump to Start of Recording", key: "Home" },
    "Previous turn": { label: "Previous Turn Boundary", key: "Shift + ←" },
    "Step back": { label: "Step Back One Frame", key: "←" },
    Play: { label: "Play Recording", key: "Space" },
    Pause: { label: "Pause Recording", key: "Space" },
    "Step forward": { label: "Step Forward One Frame", key: "→" },
    "Next turn": { label: "Next Turn Boundary", key: "Shift + →" },
    End: { label: "Jump to Final Frame", key: "End" },
    speed: { label: "Cycle Replay Speed (Auto-Hush > 1×)", key: "S" },
    "Keyboard shortcuts": { label: "Toggle Keyboard Shortcuts", key: "?" },
  };

  let hoveredControl = $state<{ anchor: HTMLElement; kind: string } | null>(null);
  const activeTip = $derived.by(() => {
    if (!hoveredControl) return null;
    if (hoveredControl.kind === "Keyboard shortcuts" && keysOpen) return null;
    const key = hoveredControl.kind === "play" ? (replayPlaying ? "Pause" : "Play") : hoveredControl.kind;
    const meta = CONTROL_TIPS[key];
    return meta ? { anchor: hoveredControl.anchor, label: meta.label, key: meta.key } : null;
  });

  function showControlTip(event: Event) {
    const btn = (event.target as HTMLElement | null)?.closest("button") as HTMLButtonElement | null;
    if (!btn) return;
    const testid = btn.getAttribute("data-testid");
    if (testid === "play") {
      hoveredControl = { anchor: btn, kind: "play" };
      return;
    }
    if (testid === "speed") {
      hoveredControl = { anchor: btn, kind: "speed" };
      return;
    }
    const aria = btn.getAttribute("aria-label") ?? "";
    if (CONTROL_TIPS[aria]) {
      hoveredControl = { anchor: btn, kind: aria };
    }
  }

  function hideControlTip() {
    hoveredControl = null;
  }

  function cycleSpeed() {
    replaySpeedIdx = (replaySpeedIdx + 1) % REPLAY_SPEEDS.length;
    if (replayPlaying) {
      toggleReplay();
      toggleReplay();
    }
  }

  function handleReplayKeydown(event: KeyboardEvent) {
    if (tab !== "replay") return;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || (event.target as HTMLElement | null)?.isContentEditable) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === " ") {
      event.preventDefault();
      toggleReplay();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (event.shiftKey) jumpTurn(-1);
      else replayFrame = Math.max(0, replayFrame - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (event.shiftKey) jumpTurn(1);
      else replayFrame = Math.min(REPLAY_STEPS.length - 1, replayFrame + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      replayFrame = 0;
    } else if (event.key === "End") {
      event.preventDefault();
      replayFrame = REPLAY_STEPS.length - 1;
    } else if (event.key === "s" || event.key === "S") {
      event.preventDefault();
      cycleSpeed();
    } else if (event.key === "?") {
      event.preventDefault();
      keysOpen = !keysOpen;
    }
  }

  const ARCHIVE_SCANS = [
    {
      code: "00-01f",
      title: "Legacy Deck Part 1 Cover",
      path: "media/split/ff910e2efc70-24.webp",
      caption: "Printed Z-Man Games Legacy Deck Part 1 cover card (00-01f), Prologue opening draw.",
    },
    {
      code: "01-05b",
      title: "January Psych Evaluation Grid",
      path: "media/split/6bdabf12abfb-15.webp",
      caption: "Printed January Psychological Evaluation form (01-05b) with Agree / Disagree bubble boxes.",
    },
    {
      code: "05-01f",
      title: "May STOP Divider (Morris)",
      path: "media/split/8ef8489d5a98-23.webp",
      caption: "Printed May STOP gate card (05-01f) triggering Dr. Helen Morris's takeover directive.",
    },
    {
      code: "OPS 76",
      title: "Operations 76 (An Offer)",
      path: "media/split/a09b11f8464a-14.webp",
      caption: "Printed Operations Deck card 76 (An Offer) for November's Great Schism decision.",
    },
    {
      code: "D123",
      title: "Debrief Book N4245.4 · Entry 123",
      path: "media/original/1899e986649ab2fd7288283a9a4a74b9a14ae7ee.jpg",
      caption: "Printed 3-hole punched Debrief Book No. N4245.4 spread containing Entry 123 (Coop's 1961 Memo).",
    },
    {
      code: "DOSSIER I",
      title: "Dossier Folio I · Doors 11–20 & A–G",
      path: "media/original/2d4526704af722465822514c85c37c78ec74ff1f.jpg",
      caption: "Printed manila Dossier Folio I showing perforated 3-column door pockets 11–20 and A, C, F, G.",
    },
  ] as const;

  let activeScanIdx = $state(0);
  let scanOpen = $state(false);
  let feedbackCount = $state<number | null>(null);

  const scenarioReport = $derived.by(() => {
    const session = createMilestoneScenario(selectedMilestone, { seed, playerCount });
    const world = session.state.world;
    const viewerId = world.table.seats[0]?.player ?? "p1";
    const view = viewFor(world, viewerId);
    const locations = world.game ? Object.values(world.game.locations) : [];
    return {
      month: world.campaign.month,
      funding: world.campaign.funding,
      phase: view.phase,
      decisions: view.stack.length,
      citiesWithAgents: locations.filter((c) => c.agents > 0).length,
      citiesWithCubes: locations.filter((c) => c.diseaseCubes > 0).length,
      satellites: world.game ? world.game.satellites.length : 0,
      activeObjectives: world.game ? world.game.objectives.length : 0,
      openedBoxes: world.campaign.openedBoxes.length,
      restrictions: world.campaign.restrictions.length,
    };
  });

  function toggleReplay() {
    replayPlaying = !replayPlaying;
    if (replayTimer) {
      clearInterval(replayTimer);
      replayTimer = null;
    }
    if (replayPlaying) {
      soundscape.updateMix({ replayHush: REPLAY_SPEEDS[replaySpeedIdx]! > 1 });
      replayTimer = setInterval(() => {
        if (replayFrame >= REPLAY_STEPS.length - 1) {
          replayFrame = 0;
        } else {
          replayFrame = replayFrame + 1;
        }
      }, Math.round(950 / REPLAY_SPEEDS[replaySpeedIdx]!));
    } else {
      soundscape.updateMix({ replayHush: false });
    }
  }

  async function runFeedbackProbe() {
    const engine = (
      window as unknown as {
        __feedbackEngine?: { capture?: () => Promise<{ nodes?: unknown[]; elements?: unknown[] }> | { nodes?: unknown[]; elements?: unknown[] } };
      }
    ).__feedbackEngine;
    const cap = await engine?.capture?.();
    feedbackCount = cap?.nodes?.length ?? cap?.elements?.length ?? 0;
    soundscape.playFoley("radio-click");
  }

  onDestroy(() => {
    if (replayTimer) clearInterval(replayTimer);
    soundscape.updateMix({ replayHush: false });
    hideControlTip();
  });

  const activeMeta = $derived(MILESTONES.find((m) => m.id === selectedMilestone) ?? MILESTONES[0]!);
  const currentReplay = $derived(REPLAY_STEPS[replayFrame] ?? REPLAY_STEPS[0]!);
  const currentScan = $derived(ARCHIVE_SCANS[activeScanIdx] ?? ARCHIVE_SCANS[0]!);
  const replayMapUrl = $derived(mapBase ? paintMap(palette, mapBase, 1).toDataURL("image/jpeg", 0.88) : null);
</script>

<svelte:window onkeydown={handleReplayKeydown} />

<TransportHoverTip anchor={activeTip?.anchor ?? null} label={activeTip?.label ?? ""} shortcut={activeTip?.key} />

<DeskSurface {palette}>
  <div
    class="workbench-desk"
    {@attach feedback("ScenarioWorkbench", () => ({
      tab,
      selectedMilestone,
      playerCount,
      seed,
      replayFrame,
      feedbackCount,
    }))}
  >
    {#if tab === "scenarios"}
      <div class="scenario-layout">
        <PaperSheet {palette} stock="manila" tilt={-0.3} seed={16}>
          <section class="panel-pad" aria-label="16 Campaign Milestones Launcher">
            <header class="panel-head">
              <span class="micro-label">DETERMINISTIC SCENARIOS · @REPO/GAME MILESTONES (16)</span>
              <div class="mini-row">
                {#each ([2, 3, 4] as const) as count (count)}
                  <button type="button" class="mini-btn" aria-pressed={playerCount === count} onclick={() => (playerCount = count)}>
                    {count}P
                  </button>
                {/each}
                <button type="button" class="mini-btn" onclick={() => (seed = seed === 1962 ? 1963 : 1962)}>
                  Seed {seed}
                </button>
              </div>
            </header>

            <div class="milestone-grid">
              {#each MILESTONES as ms (ms.id)}
                <button
                  type="button"
                  class="ms-chip"
                  aria-pressed={selectedMilestone === ms.id}
                  onclick={() => {
                    selectedMilestone = ms.id;
                    soundscape.playFoley("paper-slide");
                  }}
                >
                  <span>M{String(ms.month).padStart(2, "0")}</span>
                  <strong>{ms.label}</strong>
                </button>
              {/each}
            </div>
          </section>
        </PaperSheet>

        <PaperSheet {palette} stock="manila-deep" tilt={0.35} seed={selectedMilestone.length * 17}>
          <section class="panel-pad" aria-label="Live PlayerView State Inspector">
            <header class="panel-head">
              <div>
                <span class="micro-label">LIVE ENGINE SNAPSHOT · VIEWFOR(WORLD, "P1")</span>
                <h3>{activeMeta.label}</h3>
              </div>
              <span class="phase-pill">{scenarioReport.phase.toUpperCase()}</span>
            </header>

            <p class="ms-summary">{activeMeta.summary}</p>

            <div class="kv-grid">
              <div class="kv"><span>MONTH</span><strong>{scenarioReport.month}</strong></div>
              <div class="kv"><span>FUNDING</span><strong>{scenarioReport.funding}</strong></div>
              <div class="kv"><span>OBJECTIVES</span><strong>{scenarioReport.activeObjectives}</strong></div>
              <div class="kv"><span>OPENED BOXES</span><strong>{scenarioReport.openedBoxes}</strong></div>
              <div class="kv"><span>AGENT CITIES</span><strong>{scenarioReport.citiesWithAgents}</strong></div>
              <div class="kv"><span>MEDUSA CITIES</span><strong>{scenarioReport.citiesWithCubes}</strong></div>
              <div class="kv"><span>SATELLITES</span><strong>{scenarioReport.satellites}</strong></div>
              <div class="kv"><span>PENDING DECISIONS</span><strong>{scenarioReport.decisions}</strong></div>
            </div>

            <footer class="diag-foot">
              <button type="button" class="mini-btn" onclick={runFeedbackProbe}>
                Run Feedback Capture Audit
              </button>
              <span class="micro-label">
                {feedbackCount === null ? "Feedback Engine ready (Alt+Meta+Click)" : `Captured ${feedbackCount} tagged DOM targets`}
              </span>
            </footer>
          </section>
        </PaperSheet>
      </div>
    {:else if tab === "replay"}
      <!-- Framed Tabletop Replay Stage separating ReplayCaption cleanly above ReplayTransport -->
      <section class="replay-stage" aria-label="Dual-mode Replay Viewer">
        {#if replayMapUrl}
          <img class="replay-map" src={replayMapUrl} alt="Recorded 1962 world map backdrop" draggable="false" />
        {/if}
        <div class="replay-veil" aria-hidden="true"></div>

        <header class="replay-header">
          <span class="replay-kicker">RECORDED CAMPAIGN TIMELINE · AUTO AUDIO HUSH ABOVE 1×</span>
          <span class="replay-turn-badge">TURN {currentReplay.turn} · {currentReplay.who}</span>
        </header>

        <ReplayCaption step={keysOpen ? null : currentReplay} color={stepColor(currentReplay.colorKey)} />

        <div
          class="transport-host"
          role="presentation"
          onpointerover={showControlTip}
          onpointerout={hideControlTip}
          onfocusin={showControlTip}
          onfocusout={hideControlTip}
        >
          <ReplayTransport
            frame={replayFrame}
            total={REPLAY_STEPS.length - 1}
            turn={currentReplay.turn}
            clock={formatClock(replayFrame)}
            markers={REPLAY_MARKERS}
            markerColors={{ escalation: palette.stamp, story: palette.classified }}
            markerShapes={{ escalation: "star", story: "flag" }}
            markerDescriptions={{
              turn: "Turn boundary",
              escalation: "Threat deck Escalation card",
              story: "Campaign Legacy / Story beat",
            }}
            playing={replayPlaying}
            speed={REPLAY_SPEEDS[replaySpeedIdx]!}
            {keysOpen}
            shortcuts={REPLAY_SHORTCUTS}
            onseek={(f) => (replayFrame = Math.max(0, Math.min(REPLAY_STEPS.length - 1, f)))}
            onplay={toggleReplay}
            onspeed={cycleSpeed}
            onturn={jumpTurn}
            onkeys={() => (keysOpen = !keysOpen)}
          />
        </div>
      </section>
    {:else}
      <!-- Printed Original Component Scan Archive Browser -->
      <PaperSheet {palette} stock="manila-deep" tilt={0.22} seed={303}>
        <section class="panel-pad" aria-label="Printed Original Scan Archive Browser">
          <header class="panel-head">
            <div>
              <span class="micro-label">ARCHIVAL REFERENCE · PRINTED ORIGINALS</span>
              <h3>ORIGINAL COMPONENT SCAN INSPECTOR</h3>
            </div>
            <ScanPeek
              {palette}
              title={currentScan.title}
              code={currentScan.code}
              scanPath={currentScan.path}
              caption={currentScan.caption}
              bind:open={scanOpen}
            />
          </header>

          <div class="scan-browser">
            <div class="scan-list">
              {#each ARCHIVE_SCANS as item, idx (item.code)}
                <button
                  type="button"
                  class="ms-chip"
                  aria-pressed={activeScanIdx === idx}
                  onclick={() => (activeScanIdx = idx)}
                >
                  <span>{item.code}</span>
                  <strong>{item.title}</strong>
                </button>
              {/each}
            </div>

            <div class="scan-preview">
              <img
                src={`/api/scans/${currentScan.path.replace(/^media\//, "")}`}
                alt={currentScan.title}
              />
            </div>
          </div>
        </section>
      </PaperSheet>
    {/if}
  </div>
</DeskSurface>

<style>
  .workbench-desk {
    display: grid;
    gap: var(--space-3);
  }

  .scenario-layout {
    display: grid;
    grid-template-columns: 1.2fr 0.95fr;
    gap: var(--space-4);
    align-items: start;
  }

  .panel-pad {
    padding: var(--space-3) var(--space-3-5);
    display: grid;
    gap: var(--space-2);
    color: var(--ink-paper);
  }

  .panel-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: var(--space-1-5);
  }

  .micro-label {
    display: block;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  h3 {
    margin: var(--space-0-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    text-transform: uppercase;
  }

  .mini-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .mini-btn {
    padding: var(--space-1) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    cursor: pointer;
  }

  .mini-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .phase-pill {
    padding: var(--space-0-5) var(--space-2);
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .milestone-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1);
  }

  .ms-chip {
    padding: var(--space-1) var(--space-2);
    border: 1.2px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: flex;
    align-items: center;
    gap: var(--space-1-5);
    text-align: left;
    cursor: pointer;
  }

  .ms-chip[aria-pressed="true"] {
    border-color: var(--ink-paper);
    background: var(--signal-attention);
  }

  .ms-chip span {
    padding: var(--space-0-5) var(--space-1);
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .ms-chip strong {
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
  }

  .ms-summary {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.35;
  }

  .kv-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1-5);
  }

  .kv {
    padding: var(--space-1-5) var(--space-2);
    border: 1.2px solid var(--border-paper);
    background: var(--surface-map-margin);
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }

  .kv span {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .kv strong {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .diag-foot {
    padding-top: var(--space-1-5);
    border-top: 1px dashed var(--border-paper);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-1-5);
  }

  /* Framed Replay Stage with non-overlapping clearance above ReplayTransport */
  .replay-stage {
    position: relative;
    min-height: 24rem;
    border: 2px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    overflow: hidden;
    background: var(--surface-desk);
    --bge-transport-height: 3.55rem;
    --bge-caption-bottom: 9.2rem;
    --bge-caption-max-width: min(56rem, calc(100% - 2.4rem));
  }

  .replay-map {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.42;
    pointer-events: none;
  }

  .replay-veil {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--surface-desk) 42%, transparent);
    pointer-events: none;
  }

  .replay-header {
    position: relative;
    z-index: var(--z-hud);
    padding: var(--space-2-5) var(--space-4);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
  }

  .replay-kicker {
    padding: var(--space-0-5) var(--space-2);
    background: color-mix(in srgb, var(--surface-chrome) 90%, transparent);
    border: 1px solid var(--border-strong);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-primary);
  }

  .replay-turn-badge {
    padding: var(--space-0-5) var(--space-2);
    background: var(--surface-manila);
    border: 1.4px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.06em;
    color: var(--ink-paper);
  }

  .replay-stage :global(.bge-caption .line span) {
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
  }

  .replay-stage :global(.bge-caption .results .good) {
    color: var(--surface-passport-allied);
  }

  .transport-host {
    position: absolute;
    inset: auto 0 0 0;
    height: var(--bge-transport-height);
  }

  .scan-browser {
    display: grid;
    grid-template-columns: 0.9fr 1.2fr;
    gap: var(--space-3-5);
    align-items: start;
  }

  .scan-list {
    display: grid;
    gap: var(--space-1-5);
  }

  .scan-preview {
    padding: var(--space-2);
    background: var(--surface-desk);
    border: 1.5px solid var(--ink-paper);
    display: grid;
    place-items: center;
  }

  .scan-preview img {
    display: block;
    max-width: 100%;
    max-height: 20rem;
    object-fit: contain;
  }
</style>
