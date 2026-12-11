<script lang="ts">
  import type { ReadingEntry, ReadingKind } from "@repo/game";
  import { onMount } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import { READING_DISPOSITIONS } from "#lib/story/dispositions.ts";
  import LiveReadingOverlay from "#lib/story/LiveReadingOverlay.svelte";
  import { STORY_BEAT_MANIFEST } from "#lib/story/storyData.ts";

  type StoryGroup = "debrief" | "operations" | "box" | "door";
  const STORY_REFS = Object.keys(READING_DISPOSITIONS)
    .filter((ref) => READING_DISPOSITIONS[ref] === "story" && !ref.startsWith("legacy/"))
    .sort();

  const GROUPS: readonly { id: StoryGroup; label: string }[] = [
    { id: "debrief", label: "Debriefs" },
    { id: "operations", label: "Operations" },
    { id: "box", label: "Safe Deposit Boxes" },
    { id: "door", label: "Dossier Doors" },
  ];

  let palette = $state<Palette>();
  let group = $state<StoryGroup>("debrief");
  let selectedRef = $state("debrief/123");
  let steppedAside = $state(false);

  const visibleRefs = $derived(STORY_REFS.filter((ref) => ref.startsWith(`${group}/`)));

  function selectGroup(next: StoryGroup) {
    group = next;
    const first = STORY_REFS.find((r) => r.startsWith(`${next}/`));
    if (first) selectedRef = first;
    steppedAside = false;
  }

  const activeReadings = $derived.by<readonly ReadingEntry[]>(() => {
    const meta = STORY_BEAT_MANIFEST[selectedRef];
    if (!meta) throw new Error(`Missing story manifest entry "${selectedRef}"`);
    const selectionId = STORY_REFS.indexOf(selectedRef) + 1;
    if (selectionId <= 0) throw new Error(`Story ref "${selectedRef}" is not in STORY_REFS`);
    const kind = selectedRef.split("/")[0] as ReadingKind;
    return [
      {
        id: selectionId,
        kind,
        ref: selectedRef,
        title: meta.locationLabel ?? selectedRef,
        text: "",
        month: 8,
        gameIndex: 0,
      },
    ];
  });

  onMount(async () => {
    const read = readPalette();
    await loadPaintFonts(read);
    palette = read;
  });
</script>

<svelte:head>
  <title>Story Scenes, Debrief Book & Moral Forks — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <div class="bench-bar">
    <BenchHeader slug="story" compact />
    <div class="ctrl-group" role="group" aria-label="Story archive family">
      {#each GROUPS as g (g.id)}
        <button
          type="button"
          class="ctrl"
          aria-pressed={group === g.id}
          onclick={() => selectGroup(g.id)}
        >
          {g.label}
        </button>
      {/each}
    </div>
    <div class="ref-strip" role="group" aria-label="Story entries">
      {#each visibleRefs as ref (ref)}
        <button
          type="button"
          class="ctrl"
          aria-pressed={selectedRef === ref}
          onclick={() => {
            selectedRef = ref;
            steppedAside = false;
          }}
        >
          {ref.replace(/^[a-z]+\//, "")}
        </button>
      {/each}
    </div>
  </div>

  {#if palette}
    <LiveReadingOverlay
      {palette}
      readings={activeReadings}
      bind:steppedAside
      onack={() => {
        const idx = visibleRefs.indexOf(selectedRef);
        selectedRef = visibleRefs[(idx + 1) % visibleRefs.length]!;
      }}
    />
  {/if}
</main>

<style>
  .bench {
    min-height: 100vh;
    background: var(--surface-desk);
  }

  .bench-bar {
    position: fixed;
    left: var(--space-4);
    right: var(--space-4);
    bottom: var(--space-3);
    z-index: var(--z-modal);
    display: grid;
    gap: var(--space-1-5);
    padding: var(--space-2) var(--space-3);
    background: var(--surface-panel);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-lifted);
  }

  .ctrl-group,
  .ref-strip {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .ref-strip {
    max-height: 5.5rem;
    overflow-y: auto;
  }

  .ctrl {
    padding: var(--space-0-5) var(--space-1-5);
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    cursor: pointer;
  }

  .ctrl[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--ink-paper);
  }
</style>
