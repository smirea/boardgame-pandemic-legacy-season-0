<script lang="ts">
  import StoryArt from "#lib/story/StoryArt.svelte";
  import type { CharacterPose } from "./cast.ts";

  let { pose, name }: { pose: CharacterPose; name: string } = $props();
</script>

{#key pose.src}
  <StoryArt kind="portrait" load={() => pose.src}>
    {#snippet children(src)}
      <img {src} alt={name} />
    {/snippet}
  </StoryArt>
{/key}

<style>
  img { width: 100%; height: 100%; display: block; object-fit: contain; object-position: bottom center; }
</style>
