<script lang="ts">
  import { goto } from "$app/navigation";
  import { MILESTONES, pack } from "@repo/game";
  import type { MilestoneId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { ASSETS } from "#lib/assets/index.ts";
  import AgentPortrait from "#lib/cards/AgentPortrait.svelte";
  import ObjectiveCard from "#lib/cards/ObjectiveCard.svelte";
  import PlayerCard from "#lib/cards/PlayerCard.svelte";
  import ScanPeek from "#lib/cards/ScanPeek.svelte";
  import SymbolIcon from "#lib/cards/SymbolIcon.svelte";
  import type { SymbolKind } from "#lib/cards/SymbolIcon.svelte";
  import ThreatCard from "#lib/cards/ThreatCard.svelte";
  import type { AgentPortraitId, DisguiseId } from "#lib/contracts.ts";
  import { presentFeedback } from "#lib/feedback.ts";
  import HoverDossier from "#lib/hud/HoverDossier.svelte";
  import { getTableSession } from "#lib/session/session.svelte";

  const session = getTableSession();
  let playerCount = $state<2 | 3 | 4>(3);
  let seed = $state(42);
  let scanPeek = $state<{ refId: string; label: string } | null>(null);
  let previewDisguise = $state<DisguiseId | null>("glasses");

  const AGENT_IDS = Object.keys(ASSETS.agents) as AgentPortraitId[];
  const DISGUISE_LIST = Object.keys(ASSETS.disguises) as DisguiseId[];
  const CAST_ENTRIES = Object.entries(ASSETS.cast);
  const PROP_ENTRIES = Object.entries(ASSETS.props);
  const SCENE_ENTRIES = Object.entries(ASSETS.scenes);

  const ALL_SYMBOLS: readonly SymbolKind[] = [
    "allied",
    "neutral",
    "soviet",
    "agent",
    "team",
    "safehouse",
    "surveillance",
    "target",
    "cover",
    "disease",
    "incident",
    "satellite",
    "checkpoint",
    "symptom",
    "action-token",
    "debrief",
    "infiltration",
    "box",
    "control-center",
  ];

  const SAMPLE_CARDS = [
    { id: "sample-sf", kind: "city" as const, city: "san-francisco" as const },
    { id: "sample-lima", kind: "city" as const, city: "lima" as const },
    { id: "sample-paris", kind: "city" as const, city: "paris" as const },
    { id: "sample-cairo", kind: "city" as const, city: "cairo" as const },
    { id: "sample-moscow", kind: "city" as const, city: "moscow" as const },
    { id: "sample-tokyo", kind: "city" as const, city: "tokyo" as const },
    { id: "sample-ev", kind: "event" as const, event: "airlift" as const },
    { id: "sample-esc", kind: "escalation" as const },
    { id: "sample-sat", kind: "satellite" as const, region: "europe" as const },
    { id: "sample-sym", kind: "symptom" as const, name: "Mild Paralysis" },
  ];

  async function launchMilestone(id: MilestoneId) {
    session.loadMilestone(id, playerCount, seed);
    await goto("/");
  }
</script>

<svelte:head>
  <title>Debug Workbench — Pandemic Legacy: Season 0</title>
</svelte:head>

<main
  class="debug-page"
  {@attach feedback("Debug Workbench", () => ({
    activeSandbox: session.activeSandbox,
    playerCount,
    seed,
  }))}
>
  <header class="debug-head">
    <div>
      <p class="eyebrow">VISUAL OBSERVABILITY & DETERMINISTIC CHECKPOINTS</p>
      <h1>SEASON 0 /DEBUG WORKBENCH</h1>
    </div>
    <div class="head-controls">
      <label>
        Seats
        <select bind:value={playerCount}>
          <option value={2}>2 Players</option>
          <option value={3}>3 Players</option>
          <option value={4}>4 Players</option>
        </select>
      </label>
      <label>
        Seed
        <input type="number" bind:value={seed} min="1" max="99999" />
      </label>
      <button type="button" class="nav-link" onclick={() => void presentFeedback()}>Feedback</button>
      <a href="/debug/audio" class="nav-link">Audio Director</a>
      <a href="/debug/story" class="nav-link">Story &amp; Voices</a>
      <a href="/" class="primary-link">Return to Live Table</a>
    </div>
  </header>

  {#if session.activeSandbox}
    <div class="sandbox-bar" role="status">
      <span>
        ACTIVE SANDBOX: <strong>{session.activeSandbox}</strong> — running in isolated session storage; your persisted campaign save is untouched.
      </span>
      <button
        type="button"
        class="sandbox-exit"
        onclick={() => {
          session.exitSandbox();
          void goto("/");
        }}
      >
        Exit Sandbox &amp; Resume Campaign
      </button>
    </div>
  {/if}

  <section class="panel">
    <h2>16-Milestone Campaign Scenario Launcher</h2>
    <p class="hint">
      Jump directly into any rule-valid campaign state (Prologue through December CIA & Sabik branches). Scenarios run in an isolated session sandbox and never overwrite your saved campaign.
    </p>
    <div class="milestone-grid">
      {#each MILESTONES as m (m.id)}
        <button type="button" class="milestone-card" onclick={() => void launchMilestone(m.id)}>
          <span class="m-month">M{m.month}</span>
          <strong>{m.label}</strong>
          <small>{m.summary}</small>
        </button>
      {/each}
    </div>
  </section>

  <section class="panel">
    <h2>Production Component Gallery (Canonical Cards & Symbology)</h2>
    <div class="symbol-strip">
      {#each ALL_SYMBOLS as sym (sym)}
        <div class="sym-chip">
          <SymbolIcon kind={sym} size={24} />
          <span>{sym}</span>
        </div>
      {/each}
    </div>

    <div class="card-spread">
      {#each SAMPLE_CARDS as c (c.id)}
        <PlayerCard
          card={c}
          onpeek={(refId, label) => (scanPeek = { refId, label })}
        />
      {/each}
      <ThreatCard card={{ id: "t-paris", kind: "city", city: "paris" }} />
      <ThreatCard
        card={{ id: "t-cairo-inf", kind: "infection", infectionId: "inf-1", city: "cairo", startingIntensity: 2 }}
      />
    </div>

    <div class="obj-row">
      <ObjectiveCard
        objective={{
          id: "dbg-obj-1",
          cardCode: "ops-70",
          title: "Infiltrate Sabik's Safehouse",
          description: "Enter Sabik's Safehouse in Mexico City under a Neutral alias and reach the Basement.",
          kind: "infiltration",
          status: "active",
          targetRevealed: false,
          revealedTargetCity: null,
          trialCities: [],
          eliminatedCities: [],
          infiltrationSite: "sabik-safehouse",
          infiltrationRoom: "ss-basement",
        }}
        onpeek={(refId, label) => (scanPeek = { refId, label })}
      />
      <ObjectiveCard
        objective={{
          id: "dbg-obj-2",
          cardCode: "ops-60",
          title: "Acquire MEDUSA Sample",
          description: "Identify and acquire the unknown target city in Europe.",
          kind: "unknown-city",
          status: "completed",
          unknownRegion: "europe",
          targetRevealed: true,
          revealedTargetCity: "prague",
          trialCities: [],
          eliminatedCities: ["london", "madrid"],
        }}
      />
    </div>
  </section>

  <section class="panel">
    <div class="gallery-head">
      <div>
        <h2>1962 Digital Art Library (33 Grok Plates)</h2>
        <p class="hint">
          Style anchor, 4 cast portraits, 8 field operatives with live transparent disguise overlays, 4 physical props, and 8 narrative scene plates.
        </p>
      </div>
      <label class="disguise-picker">
        Try Disguise
        <select
          value={previewDisguise ?? ""}
          onchange={(e) => {
            const v = (e.currentTarget as HTMLSelectElement).value;
            previewDisguise = v ? (v as DisguiseId) : null;
          }}
        >
          <option value="">None (bare portrait)</option>
          {#each DISGUISE_LIST as did (did)}
            <option value={did}>{did.toUpperCase()}</option>
          {/each}
        </select>
      </label>
    </div>

    <div class="art-subhead">CAST PORTRAITS &amp; STYLE ANCHOR</div>
    <div class="art-row portrait-row">
      <figure class="art-tile anchor-tile">
        <img src={ASSETS.styleAnchor.src} alt={ASSETS.styleAnchor.label} />
        <figcaption>style-anchor</figcaption>
      </figure>
      {#each CAST_ENTRIES as [id, item] (id)}
        <figure class="art-tile">
          <img src={item.src} alt={item.label} />
          <figcaption>{id}</figcaption>
        </figure>
      {/each}
    </div>

    <div class="art-subhead">FIELD OPERATIVES (LIVE DISGUISE REGISTRATION)</div>
    <div class="art-row agent-row">
      {#each AGENT_IDS as aid (aid)}
        <figure class="art-tile">
          <AgentPortrait portraitId={aid} disguise={previewDisguise} alt={aid} />
          <figcaption>{aid}{previewDisguise ? ` + ${previewDisguise}` : ""}</figcaption>
        </figure>
      {/each}
    </div>

    <div class="art-subhead">TRANSPARENT DISGUISE OVERLAYS</div>
    <div class="art-row agent-row">
      {#each DISGUISE_LIST as did (did)}
        <figure class="art-tile checker-bg">
          <img src={ASSETS.disguises[did].src} alt={ASSETS.disguises[did].label} />
          <figcaption>{did}</figcaption>
        </figure>
      {/each}
    </div>

    <div class="art-subhead">TABLETOP RITUAL PROPS</div>
    <div class="art-row prop-row">
      {#each PROP_ENTRIES as [id, item] (id)}
        <figure class="art-tile wide">
          <img src={item.src} alt={item.label} />
          <figcaption>{id}</figcaption>
        </figure>
      {/each}
    </div>

    <div class="art-subhead">NARRATIVE SCENE PLATES (16:9)</div>
    <div class="art-row scene-row">
      {#each SCENE_ENTRIES as [id, item] (id)}
        <figure class="art-tile wide">
          <img src={item.src} alt={item.label} />
          <figcaption>{id}</figcaption>
        </figure>
      {/each}
    </div>
  </section>

  <section class="panel">
    <h2>Live Session Telemetry</h2>
    <div class="telemetry-grid">
      <div><span>Phase</span><strong>{session.phase}</strong></div>
      <div><span>Month</span><strong>{session.view.campaign.monthName} (M{session.view.campaign.month})</strong></div>
      <div><span>Branch</span><strong>{session.view.campaign.branch.toUpperCase()}</strong></div>
      <div><span>Opened Boxes</span><strong>{session.view.campaign.openedBoxes.join(", ") || "None"}</strong></div>
      <div><span>Cities</span><strong>{pack.cities.length}</strong></div>
      <div><span>Legal Options</span><strong>{session.options.length}</strong></div>
    </div>
  </section>

  <ScanPeek
    refId={scanPeek?.refId ?? null}
    label={scanPeek?.label}
    onclose={() => (scanPeek = null)}
  />
  <HoverDossier />
</main>

<style>
  .debug-page {
    min-height: 100dvh;
    padding: 1.5rem 2rem 3rem;
    background: var(--surface-desk);
    color: var(--ink-primary);
    display: grid;
    gap: 1.4rem;
    max-width: 82rem;
    margin: 0 auto;
  }

  .debug-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    border-bottom: 2px solid var(--border-strong);
    padding-bottom: 0.85rem;
  }

  .eyebrow {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.12em;
    color: var(--ink-muted);
  }

  h1 {
    margin: 0.15rem 0 0;
    font-family: var(--font-display);
    font-size: 2.2rem;
    line-height: 1;
  }

  h2 {
    margin: 0 0 0.5rem;
    font-family: var(--font-display);
    font-size: 1.35rem;
    text-transform: uppercase;
  }

  .head-controls {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .head-controls label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-muted);
  }

  .head-controls select,
  .head-controls input {
    padding: 0.35rem 0.55rem;
    background: var(--surface-chrome);
    color: var(--ink-primary);
    border: 1px solid var(--border-strong);
    font-family: var(--font-typewriter);
  }

  .nav-link {
    padding: 0.45rem 0.78rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    text-decoration: none;
  }

  .nav-link:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .sandbox-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.65rem 1rem;
    border: 1.5px solid var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 14%, var(--surface-chrome));
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
  }

  .sandbox-exit {
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    cursor: pointer;
    flex-shrink: 0;
  }

  .primary-link {
    padding: 0.48rem 0.9rem;
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-weight: 800;
    text-decoration: none;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .panel {
    padding: 1.15rem 1.35rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-strong);
    display: grid;
    gap: 0.85rem;
  }

  .hint {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    color: var(--ink-muted);
  }

  .milestone-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(14.5rem, 1fr));
    grid-auto-rows: 1fr;
    gap: 0.55rem;
  }

  .milestone-card {
    padding: 0.65rem 0.75rem;
    min-height: 5.4rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    text-align: left;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    gap: 0.2rem;
    cursor: pointer;
  }

  .milestone-card:hover {
    border-color: var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 12%, var(--surface-panel-solid));
  }

  .m-month {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    color: var(--signal-attention);
    font-weight: 700;
  }

  .milestone-card strong {
    font-family: var(--font-display);
    font-size: 1rem;
    letter-spacing: 0.03em;
  }

  .milestone-card small {
    font-size: 0.72rem;
    color: var(--ink-muted);
  }

  .symbol-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .sym-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.55rem;
    border: 1px solid var(--border-subtle);
    background: var(--surface-desk);
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
  }

  .card-spread {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .obj-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
  }

  .gallery-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .disguise-picker {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-muted);
  }

  .disguise-picker select {
    padding: 0.35rem 0.55rem;
    background: var(--surface-desk);
    color: var(--ink-primary);
    border: 1px solid var(--border-strong);
    font-family: var(--font-typewriter);
  }

  .art-subhead {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    letter-spacing: 0.1em;
    color: var(--signal-attention);
    border-top: 1px dashed var(--border-subtle);
    padding-top: 0.65rem;
  }

  .art-row {
    display: grid;
    gap: 0.6rem;
  }

  .portrait-row {
    grid-template-columns: 1.6fr repeat(4, 1fr);
  }

  .agent-row {
    grid-template-columns: repeat(8, 1fr);
  }

  .prop-row,
  .scene-row {
    grid-template-columns: repeat(4, 1fr);
  }

  .art-tile {
    margin: 0;
    background: var(--surface-desk);
    border: 1px solid var(--border-subtle);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .art-tile img {
    width: 100%;
    height: auto;
    display: block;
    object-fit: cover;
  }

  .art-tile.anchor-tile img {
    height: 100%;
  }

  .art-tile.checker-bg {
    background: repeating-conic-gradient(
      var(--surface-chrome) 0% 25%,
      var(--surface-desk) 0% 50%
    ) 50% / 14px 14px;
  }

  .art-tile figcaption {
    padding: 0.25rem 0.4rem;
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    color: var(--ink-muted);
    background: var(--surface-panel-solid);
    border-top: 1px solid var(--border-subtle);
    text-transform: uppercase;
  }

  .telemetry-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
    gap: 0.55rem;
  }

  .telemetry-grid div {
    padding: 0.55rem 0.7rem;
    background: var(--surface-desk);
    border: 1px solid var(--border-subtle);
  }

  .telemetry-grid span {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    color: var(--ink-muted);
    text-transform: uppercase;
  }

  .telemetry-grid strong {
    font-family: var(--font-display);
    font-size: 1.05rem;
  }
</style>
