<script lang="ts">
  import StoryArt from "#lib/story/StoryArt.svelte";
  import type { CharacterPose } from "./cast.ts";

  let { pose, name, ready = $bindable(false) }: { pose: CharacterPose; name: string; ready?: boolean } = $props();
</script>

{#key pose.src}
  <StoryArt kind="portrait" bind:ready load={() => pose.src}>
    {#snippet children(src)}
      <img {src} alt={name} />
    {/snippet}
  </StoryArt>
{/key}

<style>
  img { width: 100%; height: 100%; display: block; object-fit: contain; object-position: bottom center; }
</style>
