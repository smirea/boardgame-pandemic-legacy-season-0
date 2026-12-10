<script lang="ts">
  import { TRACED_ICONS, type TracedIconId } from "./tracedIcons.generated.ts";

  let {
    id,
    size = "1.1em",
    label,
  }: {
    id: TracedIconId;
    size?: string;
    label?: string;
  } = $props();

  const icon = $derived(TRACED_ICONS[id]);
</script>

{#if icon}
  <svg
    class="traced-icon"
    viewBox={icon.viewBox}
    style:width={size}
    style:height={size}
    role={label ? "img" : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : "true"}
  >
    <g transform={icon.transform} fill="currentColor" stroke="none">
      <path d={icon.d} />
    </g>
  </svg>
{/if}

<style>
  .traced-icon {
    display: inline-block;
    vertical-align: -0.18em;
    flex: none;
  }
</style>
