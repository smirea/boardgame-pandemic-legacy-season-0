<script lang="ts">
  import type { Palette } from "#lib/scene/palette.ts";
  import NotePanel from "./NotePanel.svelte";
  import { provideReading } from "./reading.svelte.ts";
  import RuleLinks from "./RuleLinks.svelte";
  import type { Topic } from "./topics.ts";

  let { id, palette, topics, paused }: {
    id: string;
    palette: Palette;
    topics: readonly Topic[];
    paused: boolean;
  } = $props();
  provideReading(() => ({ id, topics, paused }));
</script>

<div class="annotations">
  <NotePanel {palette} />
  <div class="strip"><RuleLinks {topics} /></div>
</div>

<style>
  .annotations { display: grid; grid-template-rows: minmax(0, 1fr) auto; align-items: end;
    height: min(100%, 26rem); align-self: center; gap: var(--space-3); }
  .strip { grid-row: 2; padding: var(--space-3); background: var(--surface-desk); color: var(--ink-primary); }
</style>
