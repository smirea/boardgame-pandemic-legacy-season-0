<script lang="ts">
  let { card, count }: { card: "operations/81" | "legacy/03-07"; count: number } = $props();
  const points = $derived(card === "operations/81"
    ? [[99, 786], [201, 782], [305, 778]]
    : [[66, 799], [146, 799], [226, 799]]);
</script>

<svg viewBox="0 0 725 1022" aria-hidden="true">
  {#each points.slice(0, count) as [x, y], index (x)}
    <path transform={`translate(${x} ${y}) rotate(${index * 4 - 4})`} d="M-25 -4 Q-15 9 -8 25 Q12 -10 37 -36" />
  {/each}
</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    pointer-events: none;
    fill: none;
    stroke: var(--ink-pencil);
    stroke-width: 7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
