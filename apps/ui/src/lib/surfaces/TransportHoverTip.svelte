<script lang="ts">
  import { anchoredTopLayer } from "#lib/surfaces/portal.ts";

  let {
    anchor,
    label,
    shortcut,
  }: {
    anchor: HTMLElement | null;
    label: string;
    shortcut?: string;
  } = $props();
</script>

{#if anchor}
  <div
    class="transport-tip"
    role="tooltip"
    {@attach anchoredTopLayer(() => anchor, { align: "center", placement: "top", gap: "2-5" })}
  >
    <strong>{label}</strong>
    {#if shortcut}
      <kbd>{shortcut}</kbd>
    {/if}
  </div>
{/if}

<style>
  .transport-tip {
    position: fixed;
    margin: 0;
    padding: var(--space-1) var(--space-2);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
    pointer-events: none;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.04em;
    white-space: nowrap;
    z-index: var(--z-tooltip);
  }

  .transport-tip kbd {
    padding: var(--space-0-5) var(--space-1);
    border: 1px solid var(--border-paper);
    background: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }
</style>
