<script lang="ts">
  let { stepAside }: { stepAside: () => void } = $props();
</script>

<button type="button" class="quiet" onclick={stepAside} data-testid="decision-step-aside">
  Inspect board
</button>
