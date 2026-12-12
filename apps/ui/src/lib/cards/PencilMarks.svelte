<script lang="ts">
  let { count }: { count: number } = $props();
</script>

<svg viewBox="0 0 99 34" aria-hidden="true">
  {#each [3, 36, 69] as x, i (x)}
    <rect {x} y="7" width="23" height="23" />
    {#if i < count}
      <path transform={`translate(${x + 11} 18) rotate(${i * 4 - 4})`} d="M-9 -1 Q-5 3 -3 9 Q5 -5 14 -14" />
    {/if}
  {/each}
</svg>

<style>
  svg { display: block; width: min(100%, 8rem); fill: none; pointer-events: none; }
  rect { stroke: var(--ink-paper); stroke-width: 1.5; }
  path { stroke: var(--ink-pencil); stroke-width: 3; stroke-linecap: round; }
</style>
