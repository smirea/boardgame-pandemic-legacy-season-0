<script lang="ts">
  import { pack, type RegionId } from "@repo/game";
  import RegionPatternDefs from "./RegionPatternDefs.svelte";
  import { REGION_TOKENS } from "./tokens.ts";

  let {
    region,
    width,
    height,
    radius = 0,
    labeled = false,
    bordered = false,
  }: {
    region: RegionId;
    width: string | number;
    height: string | number;
    radius?: number;
    labeled?: boolean;
    bordered?: boolean;
  } = $props();

  const prefix = $props.id();
</script>

<svg
  class="region-swatch"
  class:bordered
  {width}
  {height}
  role={labeled ? "img" : undefined}
  aria-label={labeled ? pack.regionNames[region] : undefined}
  aria-hidden={labeled ? undefined : "true"}
>
  <defs><RegionPatternDefs {prefix} only={region} /></defs>
  <rect width="100%" height="100%" rx={radius || undefined} fill={`url(#${prefix}-${REGION_TOKENS[region].patternId})`} />
</svg>

<style>
  .region-swatch {
    display: inline-block;
    flex: none;
    vertical-align: -0.14em;
  }
  .bordered {
    border: 1px solid var(--ink-paper);
  }
</style>
