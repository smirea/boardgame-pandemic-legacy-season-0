<script lang="ts">
  import { ICON_SIZE_VARS, type IconSizeName } from "#lib/design/tokens.ts";
  import { TRACED_ICONS, type TracedIconId } from "./tracedIcons.generated.ts";

  export type TracedIconSize = IconSizeName | "inline" | "fill" | "badge";

  let {
    id,
    size = "inline",
    label,
  }: {
    id: TracedIconId;
    size?: TracedIconSize;
    label?: string;
  } = $props();

  const icon = $derived(TRACED_ICONS[id]);
  const resolvedSize = $derived(
    size === "inline" ? "1.1em" : size === "fill" ? "100%" : size === "badge" ? "78%" : ICON_SIZE_VARS[size],
  );
</script>

{#if icon}
  <svg
    class="traced-icon"
    viewBox={icon.viewBox}
    style:width={resolvedSize}
    style:height={resolvedSize}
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
