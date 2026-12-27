<script lang="ts">
  import { ICON_SIZE_VARS, type IconSizeName } from "#lib/design/tokens.ts";
  import { TRACED_ICONS, type TracedIconId } from "./tracedIcons.generated.ts";

  export type TracedIconSize = IconSizeName | "inline" | "fill" | "badge";

  let {
    id,
    size = "inline",
    label,
    outline = false,
  }: {
    id: TracedIconId;
    size?: TracedIconSize;
    label?: string;
    outline?: boolean;
  } = $props();

  const icon = $derived.by(() => {
    const entry = TRACED_ICONS[id];
    if (!entry?.d.trim() || !entry.viewBox) throw new Error(`Missing traced icon ${id}`);
    return entry;
  });
  const resolvedSize = $derived(
    size === "inline" ? "1.1em" : size === "fill" ? "100%" : size === "badge" ? "78%" : ICON_SIZE_VARS[size],
  );
</script>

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
    <path d={icon.d} class={{ outline }} />
  </g>
</svg>

<style>
  .outline { fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .traced-icon {
    display: inline-block;
    vertical-align: -0.18em;
    flex: none;
  }
</style>
