<script lang="ts">
  import type { ReadingEntry } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CloseButton, useCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { cubicOut } from "svelte/easing";
  import { fade, fly } from "svelte/transition";
  import type { SpeakerId, StoryLine, StoryScene } from "../contracts.ts";
  import { scanForRef } from "../scans.generated.ts";
  import { monthLabel, sceneForReading } from "./beats.ts";
  import { CAST } from "./cast.ts";
  import StoryStage from "./StoryStage.svelte";
  import { voicePlayer } from "./voice.svelte.ts";
  import type { DuckingListener } from "./voice.svelte.ts";

  type Props = {
    /** Unlocked campaign readings from `view.campaign.readings` — guarantees zero future spoilers. */
    readings: readonly ReadingEntry[];
    /** Optional scene to open immediately upon mounting the archive. */
    initialScene?: StoryScene | null;
    /** Optional hook to open original printed scans in the host viewer. */
    onPeekScan?: (ref: string) => void;
    /** Forwarded to StoryStage when replaying a scene. */
    onDuckingChange?: DuckingListener;
    onCueChange?: (cue: {
      speaker: SpeakerId;
      musicCue?: StoryLine["musicCue"];
      dramaticSilence: boolean;
    }) => void;
    onclose: () => void;
  };

  let {
    readings,
    initialScene = null,
    onPeekScan,
    onDuckingChange,
    onCueChange,
    onclose,
  }: Props = $props();

  type MonthBucket = {
    month: number;
    label: string;
    scenes: StoryScene[];
    records: ReadingEntry[];
  };

  const buckets = $derived.by((): MonthBucket[] => {
    const byMonth = new Map<number, { scenes: Map<string, StoryScene>; records: ReadingEntry[] }>();

    for (const reading of readings) {
      const matched = sceneForReading(reading.ref);
      const bucketMonth = reading.month;
      let group = byMonth.get(bucketMonth);
      if (!group) {
        group = { scenes: new Map(), records: [] };
        byMonth.set(bucketMonth, group);
      }
      group.records.push(reading);
      if (matched && !group.scenes.has(matched.id)) {
        group.scenes.set(matched.id, matched);
      }
    }

    return [...byMonth.entries()]
      .toSorted(([a], [b]) => a - b)
      .map(([month, group]) => ({
        month,
        label: monthLabel(month),
        scenes: [...group.scenes.values()],
        records: group.records,
      }));
  });

  const totalUnlockedScenes = $derived(
    buckets.reduce((sum, bucket) => sum + bucket.scenes.length, 0),
  );

  let selectedMonth = $state<number | null>(null);
  let activeTab = $state<"scenes" | "records">("scenes");
  let pickedScene = $state<StoryScene | null>(null);
  let peekingBoard = $state(false);
  let expandedRecordId = $state<number | null>(null);

  const activeScene = $derived(pickedScene ?? initialScene);

  const currentBucket = $derived.by((): MonthBucket | null => {
    if (buckets.length === 0) return null;
    if (selectedMonth !== null) {
      const exact = buckets.find((bucket) => bucket.month === selectedMonth);
      if (exact) return exact;
    }
    return buckets[buckets.length - 1] ?? null;
  });

  const covers = useCovers();
  $effect(() => {
    if (!covers) return;
    if (pickedScene) {
      return covers.add(() => {
        pickedScene = null;
      });
    }
    if (peekingBoard) {
      return covers.add(() => {
        peekingBoard = false;
      });
    }
    return covers.add(onclose);
  });

  function sceneHasVoice(scene: StoryScene): boolean {
    return scene.lines.some((line) => voicePlayer.hasAudio(line.id));
  }
</script>

{#if activeScene}
  <StoryStage
    scene={activeScene}
    {onPeekScan}
    {onDuckingChange}
    {onCueChange}
    finishLabel={pickedScene ? "Back to Dossier" : "Close"}
    ondone={() => {
      if (pickedScene) pickedScene = null;
      else onclose();
    }}
    onclose={() => {
      if (pickedScene) pickedScene = null;
      else onclose();
    }}
  />
{:else}
  <section
    class="archive-overlay"
    class:peeking={peekingBoard}
    aria-label="Unlocked Intelligence Archive"
    aria-modal={peekingBoard ? undefined : "true"}
    data-testid="story-archive"
    {@attach feedback("Story Archive", () => ({
      unlockedScenes: totalUnlockedScenes,
      readingsCount: readings.length,
    }))}
  >
    {#if peekingBoard}
      <div class="peek-pill" in:fly={{ y: 12, duration: 180, easing: cubicOut }}>
        <span>INTELLIGENCE ARCHIVE</span>
        <button type="button" class="pill-btn" onclick={() => (peekingBoard = false)}>
          Return to Archive
        </button>
      </div>
    {:else}
      <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
      <div class="archive-scrim" transition:fade={{ duration: 180 }} onclick={onclose}></div>

      <div class="archive-folder" in:fly={{ y: 16, duration: 240, easing: cubicOut }}>
        <header class="archive-head">
          <div class="head-left">
            <span class="kicker">DEBRIEF BOOK N4245.4 // UNLOCKED DOSSIER</span>
            <h2>Campaign Story Archive</h2>
          </div>

          <div class="head-meta">
            <span class="count-pill">
              {totalUnlockedScenes} {totalUnlockedScenes === 1 ? "Scene" : "Scenes"} · {readings.length}
              {readings.length === 1 ? "Record" : "Records"}
            </span>
            <button
              type="button"
              class="util-btn"
              onclick={() => (peekingBoard = true)}
              data-testid="archive-peek-board"
            >
              Peek Board
            </button>
            <CloseButton label="Close story archive" onclick={onclose} />
          </div>
        </header>

        {#if buckets.length === 0}
          <div class="empty-state">
            <p class="empty-title">NO DEBRIEFINGS LOGGED YET</p>
            <p class="empty-sub">
              Unlocked monthly briefings, Debrief Book transcripts, and field intercepts appear here
              automatically once discovered in play.
            </p>
          </div>
        {:else}
          <div class="archive-toolbar">
            <nav class="month-tabs" aria-label="Unlocked months">
              {#each buckets as bucket (bucket.month)}
                <button
                  type="button"
                  class="month-tab"
                  class:active={currentBucket?.month === bucket.month}
                  onclick={() => {
                    selectedMonth = bucket.month;
                    expandedRecordId = null;
                  }}
                >
                  <span>{bucket.label}</span>
                  <span class="tab-count">{bucket.scenes.length || bucket.records.length}</span>
                </button>
              {/each}
            </nav>

            <div class="mode-switch" role="tablist" aria-label="Archive view mode">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "scenes"}
                class="mode-btn"
                class:active={activeTab === "scenes"}
                onclick={() => (activeTab = "scenes")}
              >
                Voiced Scenes ({currentBucket?.scenes.length ?? 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "records"}
                class="mode-btn"
                class:active={activeTab === "records"}
                onclick={() => (activeTab = "records")}
              >
                Printed Records ({currentBucket?.records.length ?? 0})
              </button>
            </div>
          </div>

          {#if currentBucket}
            <div class="archive-spread">
              {#if activeTab === "scenes"}
                {#if currentBucket.scenes.length === 0}
                  <p class="bucket-empty">
                    No voiced dialogue scenes unlocked in {currentBucket.label}. Switch to Printed
                    Records to read unlocked cards from this month.
                  </p>
                {:else}
                  <div class="scene-grid">
                    {#each currentBucket.scenes as scene (scene.id)}
                      {@const lead = CAST[scene.lines[0]!.speaker]}
                      <button
                        type="button"
                        class="scene-card kind-{scene.stationery}"
                        style:--card-accent={`var(${lead.paperAccentToken})`}
                        onclick={() => (pickedScene = scene)}
                        data-scene-id={scene.id}
                      >
                        <div class="card-top">
                          <span class="card-ref">{scene.triggerRef.toUpperCase()}</span>
                          {#if sceneHasVoice(scene)}
                            <span class="voice-badge">VOICED</span>
                          {/if}
                        </div>
                        <strong class="card-title">{scene.title}</strong>
                        {#if scene.subtitle}
                          <span class="card-sub">{scene.subtitle}</span>
                        {/if}
                        <p class="card-quote">“{scene.lines[0]!.text}”</p>
                        <footer class="card-foot">
                          <span class="card-speaker">{lead.shortName}</span>
                          <span class="card-lines">
                            {scene.lines.length} {scene.lines.length === 1 ? "line" : "lines"}
                          </span>
                          <span class="replay-cue">Replay ›</span>
                        </footer>
                      </button>
                    {/each}
                  </div>
                {/if}
              {:else}
                <div class="record-grid">
                  {#each currentBucket.records as record (record.id)}
                    {@const linkedScene = sceneForReading(record.ref)}
                    {@const hasScan = Boolean(scanForRef(record.ref))}
                    {@const expanded = expandedRecordId === record.id}
                    <article class="record-card">
                      <div class="record-head">
                        <span class="record-ref">{record.ref.toUpperCase()}</span>
                        <div class="record-actions">
                          {#if linkedScene}
                            <button
                              type="button"
                              class="mini-btn"
                              onclick={() => (pickedScene = linkedScene)}
                            >
                              Play Scene
                            </button>
                          {/if}
                          {#if hasScan && onPeekScan}
                            <button
                              type="button"
                              class="mini-btn"
                              onclick={() => onPeekScan(record.ref)}
                            >
                              Scan
                            </button>
                          {/if}
                        </div>
                      </div>
                      <strong class="record-title">{record.title}</strong>
                      <p class="record-body" class:expanded>
                        {record.text}
                      </p>
                      {#if record.text.length > 220}
                        <button
                          type="button"
                          class="expand-btn"
                          onclick={() => (expandedRecordId = expanded ? null : record.id)}
                        >
                          {expanded ? "Show Less" : "Read Full Record"}
                        </button>
                      {/if}
                    </article>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}
        {/if}
      </div>
    {/if}
  </section>
{/if}

<style>
  .archive-overlay {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: grid;
    place-items: center;
    padding: 1.5rem;
    font-family: var(--font-ui);
  }

  .archive-overlay.peeking {
    pointer-events: none;
    place-items: end start;
    padding: 1.25rem;
  }

  .archive-scrim {
    position: fixed;
    inset: 0;
    background: color-mix(in srgb, var(--surface-desk) 84%, transparent);
    backdrop-filter: blur(4px);
  }

  .archive-folder {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    width: min(68rem, calc(100vw - 2.5rem));
    max-height: calc(100vh - 2.5rem);
    padding: 1.35rem 1.6rem;
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    border: 1px solid var(--border-strong);
    border-top: 4px solid var(--signal-classified);
    box-shadow: var(--shadow-document);
  }

  .archive-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.85rem;
    padding-bottom: 0.85rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .head-left {
    display: flex;
    flex-direction: column;
    gap: 0.16rem;
  }

  .kicker {
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: var(--signal-classified);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.65rem, 2.8vw, 2.15rem);
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--ink-primary);
    line-height: 1;
  }

  .head-meta {
    display: flex;
    align-items: center;
    gap: 0.65rem;
  }

  .count-pill {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .util-btn {
    padding: 0.34rem 0.72rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
  }

  .util-btn:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .archive-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .month-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.38rem;
  }

  .month-tab {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.34rem 0.68rem;
    border: 1px solid var(--border-subtle);
    background: var(--surface-chrome);
    color: var(--ink-muted);
    font-size: 0.76rem;
    font-weight: 600;
    cursor: pointer;
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical),
      color var(--duration-fast) var(--ease-mechanical);
  }

  .month-tab:hover {
    color: var(--ink-primary);
    border-color: var(--border-strong);
  }

  .month-tab.active {
    background: var(--surface-manila);
    border-color: var(--surface-manila);
    color: var(--ink-paper);
  }

  .tab-count {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-variant-numeric: tabular-nums;
    opacity: 0.8;
  }

  .mode-switch {
    display: inline-flex;
    border: 1px solid var(--border-subtle);
    background: var(--surface-desk);
  }

  .mode-btn {
    padding: 0.34rem 0.7rem;
    border: 0;
    background: transparent;
    color: var(--ink-muted);
    font-size: 0.74rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .mode-btn.active {
    background: var(--surface-reference-card);
    color: var(--ink-primary);
  }

  .archive-spread {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding-right: 0.25rem;
  }

  .scene-grid,
  .record-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(18.5rem, 1fr));
    gap: 0.85rem;
  }

  .scene-card {
    display: flex;
    flex-direction: column;
    gap: 0.32rem;
    padding: 0.9rem 1rem;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1px solid var(--border-paper);
    border-top: 3px solid var(--card-accent);
    box-shadow: var(--shadow-slip);
    text-align: left;
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .scene-card:hover {
    transform: translateY(-2px);
  }

  .scene-card.kind-morris-update {
    background: var(--surface-security-paper);
    border-top-color: var(--signal-espionage-deep);
  }

  .scene-card.kind-sabik-note {
    background: var(--surface-manila-deep);
    border-style: dashed;
    border-top-style: solid;
  }

  .card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .card-ref,
  .record-ref {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--ink-paper-muted);
  }

  .voice-badge {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    padding: 0.08rem 0.36rem;
    border: 1px solid var(--card-accent);
    color: var(--card-accent);
  }

  .card-title {
    font-family: var(--font-display);
    font-size: 1.22rem;
    font-weight: 800;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--ink-paper);
    line-height: 1.05;
  }

  .card-sub {
    font-size: 0.74rem;
    color: var(--ink-paper-muted);
  }

  .card-quote {
    margin: 0.25rem 0 0.45rem;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    line-height: 1.44;
    color: var(--ink-paper);
  }

  .card-foot {
    margin-top: auto;
    padding-top: 0.45rem;
    border-top: 1px solid var(--border-paper);
    display: flex;
    align-items: center;
    gap: 0.55rem;
    font-size: 0.72rem;
  }

  .card-speaker {
    font-weight: 700;
    color: var(--card-accent);
  }

  .card-lines {
    color: var(--ink-paper-muted);
  }

  .replay-cue {
    margin-left: auto;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .record-card {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.85rem 0.95rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .record-card .record-ref {
    color: var(--ink-muted);
  }

  .record-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .record-actions {
    display: flex;
    gap: 0.35rem;
  }

  .mini-btn {
    padding: 0.16rem 0.48rem;
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--ink-primary);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .mini-btn:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .record-title {
    font-family: var(--font-display);
    font-size: 1.08rem;
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--ink-primary);
  }

  .record-body {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    line-height: 1.48;
    color: var(--ink-muted);
    white-space: pre-line;
    max-height: 6.2rem;
    overflow: hidden;
  }

  .record-body.expanded {
    max-height: none;
  }

  .expand-btn {
    align-self: flex-start;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--signal-attention);
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .empty-state,
  .bucket-empty {
    padding: 2rem 1rem;
    text-align: center;
    color: var(--ink-muted);
  }

  .empty-title {
    margin: 0 0 0.4rem;
    font-family: var(--font-display);
    font-size: 1.3rem;
    letter-spacing: 0.08em;
    color: var(--ink-primary);
  }

  .empty-sub {
    margin: 0 auto;
    max-width: 34rem;
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
    line-height: 1.5;
  }

  .peek-pill {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding: 0.6rem 0.9rem;
    background: var(--surface-panel);
    border: 1px solid var(--signal-attention);
    box-shadow: var(--shadow-lifted);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    letter-spacing: 0.1em;
    color: var(--ink-primary);
  }

  .pill-btn {
    padding: 0.36rem 0.75rem;
    border: 1px solid var(--signal-attention);
    background: var(--signal-attention);
    color: var(--surface-desk);
    font-family: var(--font-ui);
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }
</style>
