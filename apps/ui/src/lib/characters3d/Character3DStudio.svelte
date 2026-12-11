<script lang="ts">
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { Canvas } from "@threlte/core";
  import { onMount } from "svelte";
  import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from "three";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import Character3DScene, { type CameraPreset, type LightMood } from "./Character3DScene.svelte";
  import { CHARACTER_3D_BUILDERS, getCharacter3DBuilder } from "./registry.ts";
  import {
    defaultWardrobeFor,
    formatDuration,
    type CharacterGender,
    type HairOptionId,
    type HatOptionId,
    type JewelryOptionId,
    type LiveRigStats,
    type WardrobeState,
  } from "./types.ts";

  type Props = {
    palette: Palette;
  };
  let { palette }: Props = $props();

  let activeId = $state<string>(
    CHARACTER_3D_BUILDERS.find((b) => b.status === "ready")?.id ?? CHARACTER_3D_BUILDERS[0]!.id,
  );
  let wardrobeByBuilder = $state<Record<string, WardrobeState>>(
    Object.fromEntries(CHARACTER_3D_BUILDERS.map((entry) => [entry.id, defaultWardrobeFor(entry)])),
  );
  let statsCache = $state<Record<string, LiveRigStats>>({});

  let cameraPreset = $state<CameraPreset>("full");
  let cameraTrigger = $state(0);
  let lightMood = $state<LightMood>("studio");
  let turntable = $state(false);
  let animate = $state(true);
  let showSkeleton = $state(false);
  let wireframe = $state(false);
  let attended = $state(false);

  let loading = $state(false);
  let loadError = $state<string | null>(null);
  let liveStats = $state<LiveRigStats | null>(null);

  const activeEntry = $derived(getCharacter3DBuilder(activeId));
  const activeWardrobe = $derived(
    wardrobeByBuilder[activeId] ?? defaultWardrobeFor(activeEntry),
  );
  const currentHairstyles = $derived(activeEntry.catalog.hairstyles[activeWardrobe.gender]);

  const createRenderer = (canvas: HTMLCanvasElement) =>
    new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });

  function updateWardrobe(patch: Partial<WardrobeState>) {
    const current = wardrobeByBuilder[activeId] ?? defaultWardrobeFor(activeEntry);
    wardrobeByBuilder = {
      ...wardrobeByBuilder,
      [activeId]: { ...current, ...patch },
    };
  }

  function setGender(gender: CharacterGender) {
    updateWardrobe({ gender });
  }

  function setHair(hair: HairOptionId) {
    updateWardrobe({ hair });
  }

  function setHat(hat: HatOptionId) {
    updateWardrobe({ hat });
  }

  function toggleJewelry(item: JewelryOptionId) {
    const has = activeWardrobe.jewelry.includes(item);
    const next = has
      ? activeWardrobe.jewelry.filter((j) => j !== item)
      : [...activeWardrobe.jewelry, item];
    updateWardrobe({ jewelry: next });
  }

  function toggleScarf() {
    updateWardrobe({ scarf: !activeWardrobe.scarf });
  }

  function setPose(pose: string) {
    updateWardrobe({ pose });
  }

  function setExtra(id: string, value: string | boolean) {
    updateWardrobe({
      extras: { ...activeWardrobe.extras, [id]: value },
    });
  }

  function selectCamera(preset: CameraPreset) {
    cameraPreset = preset;
    cameraTrigger++;
  }

  function selectBuilder(id: string) {
    activeId = id;
    if (!wardrobeByBuilder[id]) {
      const target = getCharacter3DBuilder(id);
      wardrobeByBuilder = { ...wardrobeByBuilder, [id]: defaultWardrobeFor(target) };
    }
  }

  function handleStats(next: LiveRigStats | null) {
    liveStats = next;
    if (next) {
      statsCache = { ...statsCache, [activeId]: next };
    }
  }

  function handleLoadState(state: { loading: boolean; error: string | null }) {
    loading = state.loading;
    loadError = state.error;
  }

  const CAMERA_OPTIONS: readonly { id: CameraPreset; label: string }[] = [
    { id: "full", label: "Full Body" },
    { id: "bust", label: "Head & Bust" },
    { id: "profile", label: "Profile" },
    { id: "back", label: "Rear" },
  ];

  onMount(() => {
    const sync = () => (attended = document.hasFocus() && !document.hidden && !prefersReducedMotion());
    sync();
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    document.addEventListener("visibilitychange", sync);

    const api = {
      listBuilders: () => CHARACTER_3D_BUILDERS.map((b) => ({ id: b.id, status: b.status, title: b.title })),
      selectBuilder,
      setGender,
      setHair,
      setHat,
      toggleJewelry,
      setScarf: (on: boolean) => updateWardrobe({ scarf: on }),
      setPose,
      setExtra,
      selectCamera,
      setShowSkeleton: (on: boolean) => (showSkeleton = on),
      setWireframe: (on: boolean) => (wireframe = on),
      getState: () => ({ activeId, wardrobe: activeWardrobe, stats: liveStats, loading, loadError }),
    };
    (window as unknown as Record<string, unknown>).__characters3d = api;

    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
      document.removeEventListener("visibilitychange", sync);
      delete (window as unknown as Record<string, unknown>).__characters3d;
    };
  });
</script>

<DeskSurface {palette}>
  <div
    class="arena"
    {@attach feedback("Character3DStudio", () => ({
      activeId,
      gender: activeWardrobe.gender,
      hair: activeWardrobe.hair,
      hat: activeWardrobe.hat,
      jewelry: activeWardrobe.jewelry,
      scarf: activeWardrobe.scarf,
      pose: activeWardrobe.pose,
      triangles: liveStats?.triangles ?? 0,
    }))}
  >
    <!-- Builder / Model Switcher Rail -->
    <section
      class="builder-rail"
      aria-label="3D character builder candidates"
      {@attach feedback("BuilderSwitcher", () => ({ activeId, count: CHARACTER_3D_BUILDERS.length }))}
    >
      {#each CHARACTER_3D_BUILDERS as item (item.id)}
        {@const selected = item.id === activeId}
        {@const cached = statsCache[item.id]}
        <button
          type="button"
          class="builder-tab"
          class:selected
          data-category={item.meta.category}
          data-status={item.status}
          aria-pressed={selected}
          onclick={() => selectBuilder(item.id)}
        >
          <span class="tab-top">
            <span class="tab-badge" data-category={item.meta.category}>
              {item.meta.category === "open-source" ? "OSS" : "AI"}
            </span>
            <span class="tab-time">{formatDuration(item.meta.buildDurationSec)}</span>
          </span>
          <span class="tab-name">{item.shortName}</span>
          <span class="tab-sub">
            {#if item.status === "stub"}
              pending build
            {:else if cached}
              {cached.triangles.toLocaleString()} tris · {cached.rigJointCount} joints
            {:else}
              ready to inspect
            {/if}
          </span>
        </button>
      {/each}
    </section>

    <!-- Main Workbench Grid: 3D Stage (left) + Active Builder Controls (right) -->
    <div class="workbench-grid">
      <section
        class="stage-panel"
        aria-label="Interactive 3D character inspection stage"
        {@attach feedback("Character3DStage", () => ({ activeId, cameraPreset, showSkeleton, wireframe }))}
      >
        <div class="stage-viewport">
          <Canvas toneMapping={NeutralToneMapping} shadows={PCFShadowMap} {createRenderer}>
            <div hidden>
              <Character3DScene
                {palette}
                entry={activeEntry}
                wardrobe={activeWardrobe}
                {cameraPreset}
                {cameraTrigger}
                {lightMood}
                {turntable}
                {animate}
                {showSkeleton}
                {wireframe}
                ambient={attended}
                onstats={handleStats}
                onloadstate={handleLoadState}
              />
            </div>
          </Canvas>

          {#if loading}
            <div class="stage-status">LOADING 3D RIG…</div>
          {:else if loadError}
            <div class="stage-status error">LOAD ERROR: {loadError}</div>
          {/if}

          {#if liveStats}
            <div class="hud-readout" aria-label="Live geometry counters">
              <span>{liveStats.triangles.toLocaleString()} tris</span>
              <span>{liveStats.meshCount}/{liveStats.totalMeshCount} meshes</span>
              <span>{liveStats.rigJointCount} joints</span>
              <span>{liveStats.heightM.toFixed(2)} m</span>
            </div>
          {/if}
        </div>

        <div class="stage-toolbar" {@attach feedback("StageToolbar", () => ({ cameraPreset, lightMood, showSkeleton, wireframe }))}>
          <div class="tool-group" role="group" aria-label="Camera presets">
            {#each CAMERA_OPTIONS as cam (cam.id)}
              <button
                type="button"
                class="tool-btn"
                aria-pressed={cameraPreset === cam.id}
                onclick={() => selectCamera(cam.id)}
              >
                {cam.label}
              </button>
            {/each}
          </div>

          <div class="tool-group" role="group" aria-label="Viewport inspection toggles">
            <button
              type="button"
              class="tool-btn"
              aria-pressed={turntable}
              onclick={() => (turntable = !turntable)}
            >
              Turntable
            </button>
            <button
              type="button"
              class="tool-btn"
              aria-pressed={animate}
              onclick={() => (animate = !animate)}
            >
              Animate
            </button>
            <button
              type="button"
              class="tool-btn"
              aria-pressed={showSkeleton}
              onclick={() => (showSkeleton = !showSkeleton)}
            >
              Rig Bones
            </button>
            <button
              type="button"
              class="tool-btn"
              aria-pressed={wireframe}
              onclick={() => (wireframe = !wireframe)}
            >
              Wireframe
            </button>
            <button
              type="button"
              class="tool-btn"
              aria-pressed={lightMood === "noir"}
              onclick={() => (lightMood = lightMood === "studio" ? "noir" : "studio")}
            >
              {lightMood === "noir" ? "Noir Lamp" : "Studio Light"}
            </button>
          </div>
        </div>
      </section>

      <!-- Per-Builder Wardrobe & Rig Controls -->
      <aside
        class="builder-panel"
        aria-label="Character wardrobe and rig controls"
        {@attach feedback("WardrobeBuilderDeck", () => ({
          activeId,
          gender: activeWardrobe.gender,
          hair: activeWardrobe.hair,
          hat: activeWardrobe.hat,
          jewelry: activeWardrobe.jewelry,
          scarf: activeWardrobe.scarf,
          pose: activeWardrobe.pose,
        }))}
      >
        <header class="panel-head">
          <div class="panel-title-line">
            <h2>{activeEntry.title}</h2>
            <span class="status-pill" data-status={activeEntry.status}>
              {activeEntry.status === "ready" ? "LIVE" : "STUB"}
            </span>
          </div>
          <p class="provider-line">{activeEntry.meta.providerDetail}</p>
        </header>

        <div class="control-section">
          <span class="section-label">Base Body</span>
          <div class="chip-grid two-col" role="group" aria-label="Base character gender">
            <button
              type="button"
              class="wardrobe-chip"
              aria-pressed={activeWardrobe.gender === "male"}
              onclick={() => setGender("male")}
            >
              {activeEntry.catalog.genders.male.label}
            </button>
            <button
              type="button"
              class="wardrobe-chip"
              aria-pressed={activeWardrobe.gender === "female"}
              onclick={() => setGender("female")}
            >
              {activeEntry.catalog.genders.female.label}
            </button>
          </div>
        </div>

        <div class="control-section">
          <span class="section-label">Hairstyle ({activeWardrobe.gender})</span>
          <div class="chip-grid" role="group" aria-label="Hairstyle selection">
            <button
              type="button"
              class="wardrobe-chip"
              aria-pressed={activeWardrobe.hair === "none"}
              onclick={() => setHair("none")}
            >
              None
            </button>
            {#each currentHairstyles as style (style.id)}
              <button
                type="button"
                class="wardrobe-chip"
                aria-pressed={activeWardrobe.hair === style.id}
                onclick={() => setHair(style.id)}
              >
                {style.label}
              </button>
            {/each}
          </div>
        </div>

        <div class="control-section">
          <span class="section-label">Headwear (2 Hats)</span>
          <div class="chip-grid" role="group" aria-label="Hat selection">
            <button
              type="button"
              class="wardrobe-chip"
              aria-pressed={activeWardrobe.hat === "none"}
              onclick={() => setHat("none")}
            >
              None
            </button>
            {#each activeEntry.catalog.hats as hat (hat.id)}
              <button
                type="button"
                class="wardrobe-chip"
                aria-pressed={activeWardrobe.hat === hat.id}
                onclick={() => setHat(hat.id)}
              >
                {hat.label}
              </button>
            {/each}
          </div>
        </div>

        <div class="control-section">
          <span class="section-label">Jewelry &amp; Scarf</span>
          <div class="chip-grid" role="group" aria-label="Jewelry and scarf toggles">
            {#each activeEntry.catalog.jewelry as jewel (jewel.id)}
              <button
                type="button"
                class="wardrobe-chip"
                aria-pressed={activeWardrobe.jewelry.includes(jewel.id)}
                onclick={() => toggleJewelry(jewel.id)}
              >
                {jewel.label}
              </button>
            {/each}
            <button
              type="button"
              class="wardrobe-chip"
              aria-pressed={activeWardrobe.scarf}
              onclick={toggleScarf}
            >
              {activeEntry.catalog.scarf.label}
            </button>
          </div>
        </div>

        <div class="control-section">
          <span class="section-label">Rigged Pose / Animation</span>
          <div class="chip-grid" role="group" aria-label="Character rig pose">
            {#each activeEntry.catalog.poses as pose (pose.id)}
              <button
                type="button"
                class="wardrobe-chip"
                aria-pressed={activeWardrobe.pose === pose.id}
                onclick={() => setPose(pose.id)}
              >
                {pose.label}
              </button>
            {/each}
          </div>
        </div>

        {#if activeEntry.catalog.extraControls && activeEntry.catalog.extraControls.length > 0}
          <div class="control-section extras-block">
            <span class="section-label">Builder Extras</span>
            {#each activeEntry.catalog.extraControls as ctrl (ctrl.id)}
              {#if ctrl.kind === "toggle"}
                <div class="extra-row">
                  <button
                    type="button"
                    class="wardrobe-chip"
                    aria-pressed={Boolean(activeWardrobe.extras[ctrl.id])}
                    onclick={() => setExtra(ctrl.id, !activeWardrobe.extras[ctrl.id])}
                  >
                    {ctrl.label}: {activeWardrobe.extras[ctrl.id] ? "On" : "Off"}
                  </button>
                </div>
              {:else}
                <div class="extra-choice">
                  <span class="extra-name">{ctrl.label}</span>
                  <div class="chip-grid" role="group" aria-label={ctrl.label}>
                    {#each ctrl.options as opt (opt.id)}
                      <button
                        type="button"
                        class="wardrobe-chip"
                        aria-pressed={activeWardrobe.extras[ctrl.id] === opt.id}
                        onclick={() => setExtra(ctrl.id, opt.id)}
                      >
                        {opt.label}
                      </button>
                    {/each}
                  </div>
                </div>
              {/if}
            {/each}
          </div>
        {/if}
      </aside>
    </div>

    <!-- Dossier Telemetry & Side-by-Side Comparison Sheets -->
    <div class="dossier-grid">
      <PaperSheet {palette} stock="manila" tilt={-0.25} coffeeRing={true} seed={17}>
        <div
          class="sheet-body"
          {@attach feedback("ActiveBuilderTelemetry", () => ({
            activeId,
            buildDurationSec: activeEntry.meta.buildDurationSec,
            triangles: liveStats?.triangles ?? 0,
            bones: liveStats?.boneCount ?? 0,
          }))}
        >
          <header class="sheet-head">
            <span class="kicker">SPECIMEN DOSSIER · {activeEntry.id.toUpperCase()}</span>
            <h3>{activeEntry.title}</h3>
          </header>

          <dl class="stat-grid">
            <div class="stat-cell">
              <dt>Build Time</dt>
              <dd>{formatDuration(activeEntry.meta.buildDurationSec)}</dd>
            </div>
            <div class="stat-cell">
              <dt>Triangles (Vis / Total)</dt>
              <dd>
                {#if liveStats}
                  {liveStats.triangles.toLocaleString()} / {liveStats.totalTriangles.toLocaleString()}
                {:else}
                  —
                {/if}
              </dd>
            </div>
            <div class="stat-cell">
              <dt>Vertices / Meshes</dt>
              <dd>
                {#if liveStats}
                  {liveStats.vertices.toLocaleString()} · {liveStats.meshCount}/{liveStats.totalMeshCount}
                {:else}
                  —
                {/if}
              </dd>
            </div>
            <div class="stat-cell">
              <dt>Rig Bones / Skinned</dt>
              <dd>
                {#if liveStats}
                  {liveStats.boneCount} bones ({liveStats.rigJointCount} joints) · {liveStats.skinnedMeshCount} skinned
                {:else}
                  —
                {/if}
              </dd>
            </div>
            <div class="stat-cell">
              <dt>Materials / Textures</dt>
              <dd>
                {#if liveStats}
                  {liveStats.materialCount} mats · {liveStats.textureCount} tex
                {:else}
                  —
                {/if}
              </dd>
            </div>
            <div class="stat-cell">
              <dt>Dimensions (W × H × D)</dt>
              <dd>
                {#if liveStats}
                  {liveStats.widthM.toFixed(2)} × {liveStats.heightM.toFixed(2)} × {liveStats.depthM.toFixed(2)} m (y0 {liveStats.minYM.toFixed(2)})
                {:else}
                  —
                {/if}
              </dd>
            </div>
            <div class="stat-cell">
              <dt>Load / Swap Time</dt>
              <dd>
                {#if liveStats}
                  {liveStats.loadTimeMs.toFixed(1)} ms / {liveStats.applyTimeMs.toFixed(1)} ms
                {:else}
                  —
                {/if}
              </dd>
            </div>
            <div class="stat-cell">
              <dt>Asset Footprint</dt>
              <dd>{activeEntry.meta.assetSummary}</dd>
            </div>
          </dl>

          <div class="detail-rows">
            <p><strong>Approach:</strong> {activeEntry.meta.approach}</p>
            <p><strong>Rigging:</strong> {activeEntry.meta.riggingSummary}</p>
            {#if activeEntry.meta.license}
              <p>
                <strong>License:</strong> {activeEntry.meta.license}
                {#if activeEntry.meta.sourceUrl}
                  · <a href={activeEntry.meta.sourceUrl} target="_blank" rel="noreferrer">{activeEntry.meta.sourceUrl}</a>
                {/if}
              </p>
            {/if}
            {#if liveStats && liveStats.socketNames.length > 0}
              <p><strong>Detected Sockets:</strong> {liveStats.socketNames.join(", ")}</p>
            {/if}
          </div>

          {#if activeEntry.meta.notes.length > 0}
            <ul class="notes-list">
              {#each activeEntry.meta.notes as note (note)}
                <li>{note}</li>
              {/each}
            </ul>
          {/if}
        </div>
      </PaperSheet>

      <PaperSheet {palette} stock="security" tilt={0.25} seed={53}>
        <div
          class="sheet-body"
          {@attach feedback("BuilderComparisonMatrix", () => ({
            builders: CHARACTER_3D_BUILDERS.length,
            activeId,
          }))}
        >
          <header class="sheet-head">
            <span class="kicker">FEASIBILITY MATRIX · AI MODELS VS OPEN-SOURCE KITS</span>
            <h3>Builder Comparison</h3>
          </header>

          <div class="compare-list">
            {#each CHARACTER_3D_BUILDERS as item (item.id)}
              {@const cached = statsCache[item.id]}
              <button
                type="button"
                class="compare-row"
                class:active={item.id === activeId}
                onclick={() => selectBuilder(item.id)}
              >
                <div class="cmp-head">
                  <span class="cmp-title">{item.shortName}</span>
                  <span class="cmp-tag" data-category={item.meta.category}>
                    {item.meta.category === "open-source" ? "OSS" : "AI"} · {formatDuration(item.meta.buildDurationSec)}
                  </span>
                </div>
                <div class="cmp-meta">
                  <span>{item.meta.approach}</span>
                  <span>{item.meta.assetSummary}</span>
                </div>
                <div class="cmp-stats">
                  {#if cached}
                    <span>{cached.triangles.toLocaleString()} tris</span>
                    <span>{cached.boneCount} bones / {cached.rigJointCount} joints</span>
                    <span>{cached.skinnedMeshCount} skinned</span>
                    <span>{cached.loadTimeMs.toFixed(0)} ms load</span>
                  {:else}
                    <span>{item.status === "ready" ? "Click to inspect live geometry" : "Pending build"}</span>
                  {/if}
                </div>
              </button>
            {/each}
          </div>
        </div>
      </PaperSheet>
    </div>
  </div>
</DeskSurface>

<style>
  .arena {
    display: grid;
    gap: var(--space-4);
  }

  .builder-rail {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-1-5);
  }

  .builder-tab {
    display: grid;
    gap: var(--space-0-5);
    text-align: left;
    padding: var(--space-2) var(--space-2-5);
    background: var(--surface-chrome);
    border: 1.5px solid var(--border-strong);
    border-left: 3px solid var(--border-strong);
    color: var(--ink-primary);
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .builder-tab:hover {
    border-color: var(--signal-attention);
    background: color-mix(in srgb, var(--surface-manila) 7%, var(--surface-chrome));
  }

  .builder-tab.selected {
    border-color: var(--signal-attention);
    border-left-color: var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 16%, var(--surface-chrome));
  }

  .tab-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
  }

  .tab-badge {
    padding: 0 var(--space-1);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--signal-classified);
    border: 1px solid color-mix(in srgb, var(--signal-classified) 50%, transparent);
  }

  .tab-badge[data-category="open-source"] {
    color: var(--signal-positive);
    border-color: color-mix(in srgb, var(--signal-positive) 50%, transparent);
  }

  .tab-time {
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .tab-name {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .tab-sub {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    color: var(--ink-muted);
  }

  .workbench-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) minmax(20rem, 1fr);
    gap: var(--space-4);
    align-items: start;
  }

  .stage-panel {
    display: grid;
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    background: var(--surface-desk);
    overflow: hidden;
  }

  .stage-viewport {
    position: relative;
    width: 100%;
    height: clamp(24rem, 56vh, 34rem);
    background: var(--surface-desk);
  }

  .stage-status {
    position: absolute;
    top: var(--space-3);
    left: var(--space-3);
    padding: var(--space-1) var(--space-2-5);
    background: color-mix(in srgb, var(--surface-desk) 90%, transparent);
    border: 1px solid var(--signal-attention);
    color: var(--signal-attention);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    letter-spacing: 0.06em;
  }

  .stage-status.error {
    border-color: var(--signal-espionage);
    color: var(--signal-espionage);
  }

  .hud-readout {
    position: absolute;
    bottom: var(--space-2-5);
    left: var(--space-2-5);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    background: color-mix(in srgb, var(--surface-desk) 84%, transparent);
    border: 1px solid var(--border-strong);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-primary);
    font-variant-numeric: tabular-nums;
    pointer-events: none;
  }

  .stage-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    background: var(--surface-chrome);
    border-top: 1px solid var(--border-strong);
  }

  .tool-group {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .tool-btn {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .tool-btn:hover {
    border-color: var(--signal-attention);
  }

  .tool-btn[aria-pressed="true"] {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-weight: 700;
  }

  .builder-panel {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-3-5) var(--space-4);
    background: color-mix(in srgb, var(--surface-chrome) 92%, transparent);
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-document);
  }

  .panel-head {
    display: grid;
    gap: var(--space-1);
    padding-bottom: var(--space-2);
    border-bottom: 1px solid var(--border-subtle);
  }

  .panel-title-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .status-pill {
    padding: 0 var(--space-1-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--signal-warning);
    border: 1px solid var(--signal-warning);
  }

  .status-pill[data-status="ready"] {
    color: var(--signal-positive);
    border-color: var(--signal-positive);
  }

  .provider-line {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  .control-section {
    display: grid;
    gap: var(--space-1-5);
  }

  .section-label {
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .chip-grid {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
  }

  .chip-grid.two-col {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .wardrobe-chip {
    padding: var(--space-1) var(--space-2-5);
    border: 1.5px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    font-size: var(--font-size-control);
    font-weight: 600;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .wardrobe-chip:hover {
    border-color: var(--signal-attention);
  }

  .wardrobe-chip[aria-pressed="true"] {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .extras-block {
    padding-top: var(--space-2);
    border-top: 1px dashed var(--border-strong);
  }

  .extra-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
  }

  .extra-choice {
    display: grid;
    gap: var(--space-1);
  }

  .extra-name {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  .dossier-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-5);
    align-items: start;
  }

  .sheet-body {
    padding: var(--space-5);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-3);
  }

  .sheet-head {
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: var(--space-2);
  }

  .kicker {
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
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .stat-grid {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2) var(--space-3);
  }

  .stat-cell {
    display: grid;
    gap: var(--space-0-5);
    padding-bottom: var(--space-1-5);
    border-bottom: 1px dashed var(--border-paper);
  }

  .stat-cell dt {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    text-transform: uppercase;
    color: var(--ink-paper-muted);
  }

  .stat-cell dd {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    color: var(--ink-paper);
    font-variant-numeric: tabular-nums;
  }

  .detail-rows {
    display: grid;
    gap: var(--space-1);
    font-size: var(--font-size-body);
    line-height: 1.4;
  }

  .detail-rows p {
    margin: 0;
  }

  .detail-rows a {
    color: var(--signal-blueprint);
  }

  .notes-list {
    margin: 0;
    padding-left: var(--space-4);
    display: grid;
    gap: var(--space-1);
    font-size: var(--font-size-body);
    line-height: 1.4;
    color: var(--ink-paper-muted);
  }

  .compare-list {
    display: grid;
    gap: var(--space-2);
  }

  .compare-row {
    display: grid;
    gap: var(--space-1);
    text-align: left;
    padding: var(--space-2) var(--space-2-5);
    background: color-mix(in srgb, var(--surface-map-margin) 75%, transparent);
    border: 1px solid var(--border-paper);
    border-left: 3px solid var(--ink-paper-muted);
    color: var(--ink-paper);
    cursor: pointer;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
  }

  .compare-row:hover {
    border-left-color: var(--signal-espionage);
  }

  .compare-row.active {
    border-color: var(--ink-paper);
    border-left-color: var(--signal-espionage);
    background: var(--surface-map-margin);
  }

  .cmp-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .cmp-title {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .cmp-tag {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--signal-classified-deep);
  }

  .cmp-tag[data-category="open-source"] {
    color: var(--signal-blueprint);
  }

  .cmp-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-1) var(--space-2);
    font-size: var(--font-size-label);
    color: var(--ink-paper-muted);
  }

  .cmp-stats {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    color: var(--ink-paper);
    font-variant-numeric: tabular-nums;
  }
</style>
