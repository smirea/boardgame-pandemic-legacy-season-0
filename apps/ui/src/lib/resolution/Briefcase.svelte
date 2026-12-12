<script lang="ts">
  import type { Command, PlayerView } from "@repo/game";

  let { view, oncommand }: { view: PlayerView; oncommand: (cmd: Command) => void } = $props();
  const choices = $derived(view.options.filter((o) => o.command.type === "RESOLVE_DOOR_14"));
</script>

{#each choices as option (option.key)}
  <button type="button" onclick={() => oncommand(option.command)}>
    {option.command.type === "RESOLVE_DOOR_14" && option.command.choice === "open" ? "Open briefcase" : "Destroy briefcase"}
  </button>
{/each}

<style>
  button { font-weight: 600; padding: var(--space-3) var(--space-4); background: var(--surface-desk); color: var(--ink-primary); cursor: pointer; }
  button:hover, button:focus-visible { color: var(--surface-saffron); }
</style>
