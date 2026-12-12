<script lang="ts">
  import type { CharacterPose } from "./cast.ts";

  let { pose, name }: { pose: CharacterPose; name: string } = $props();
</script>

<img src={pose.src} alt={name} onerror={() => { throw new Error(`Missing portrait ${pose.src}`); }} />

<style>
  img { width: 100%; height: 100%; display: block; object-fit: contain; object-position: bottom center; }
</style>
