<script lang="ts">
  import { pack, type Affiliation, type CityId, type RegionId } from "@repo/game";
  import { badgeShapes, badgeGlyph, badgeInterior, badgeInset } from "#lib/board/cityBadge.ts";
  import { ICON_SIZE_VARS, REGION_TOKENS } from "#lib/design/tokens.ts";
  import type { InlineSymbolSize } from "./InlineSymbol.svelte";
  import { SYMBOL_BY_ID } from "./symbols.ts";
  import { TRACED_ICONS } from "./tracedIcons.generated.ts";

  type Mark =
    | { city: CityId; region?: never; affiliation?: never; infection?: boolean; outline?: never }
    | { city?: never; region: RegionId; affiliation: Affiliation; infection?: never; outline?: never }
    | { city?: never; region: RegionId; affiliation?: never; infection?: never; outline?: boolean };

  let { size = "inline", labeled, ...source }: Mark & {
    size?: InlineSymbolSize;
    labeled?: boolean;
  } = $props();

  const id = $derived(source.city !== undefined ? pack.cityById[source.city].region : source.region);
  const mark = $derived(source.infection ? "medusa" : source.city !== undefined ? pack.cityById[source.city].affiliation : source.affiliation);
  const outline = $derived(Boolean(source.outline));
  const shape = $derived(badgeShapes[id]);
  const token = $derived(REGION_TOKENS[id]);
  const width = $derived(size === "inline" ? "1.22em" : size === "fill" ? "100%" : ICON_SIZE_VARS[size]);
</script>

<svg viewBox="-28 -28 56 56" style:width style:height={width} class={{ empty: outline }}
  role={labeled ? "img" : undefined} aria-hidden={labeled ? undefined : "true"}
  aria-label={labeled ? token.label + (mark ? " · " + SYMBOL_BY_ID[mark].label : "") : undefined}>
  <path d={shape.path} fill={outline ? "none" : `var(${token.colorToken})`}
    stroke={outline ? `var(${token.colorToken})` : mark ? "none" : badgeInterior} stroke-width={outline ? 4 : 2} />
  {#if mark}
    {const glyph = $derived(badgeGlyph(id, mark))}
    {const icon = $derived(TRACED_ICONS[mark])}
    <g transform={`scale(${badgeInset})`}>
      <path d={shape.path} fill={badgeInterior} />
      <svg x={-glyph.size / 2} y={shape.offset - glyph.size / 2} width={glyph.size} height={glyph.size} viewBox={icon.viewBox}>
        <path d={icon.d} transform={icon.transform} fill={glyph.color} />
      </svg>
    </g>
  {/if}
</svg>

<style>
  svg { display: inline-block; flex: none; vertical-align: -0.22em; overflow: visible; }
  .empty { stroke-dasharray: 7 4; opacity: 0.75; }
</style>
