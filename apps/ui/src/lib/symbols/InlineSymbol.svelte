<script lang="ts">
  import { pack } from "@repo/game";
  import { printFace } from "#lib/board/paint.ts";
  import { getEditions } from "#lib/cards/editions.ts";
  import { paintCardBack } from "#lib/cards/cityCard.ts";
  import { paintDeckBack } from "#lib/cards/deckCards.ts";
  import RegionSwatch from "#lib/design/RegionSwatch.svelte";
  import { ICON_SIZE_VARS, type IconSizeName } from "#lib/design/tokens.ts";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import { ALL_SYMBOL_BY_ID, type AnySymbolId, type FieldSymbolId, type SymbolId } from "./symbols.ts";
  import TracedIcon from "./TracedIcon.svelte";

  export type InlineSymbolSize = IconSizeName | "inline" | "fill";

  let {
    id,
    size = "inline",
    labeled = false,
    outline = false,
    text = "",
    palette,
    copies = 1,
  }: {
    id: FieldSymbolId;
    size?: InlineSymbolSize;
    labeled?: boolean;
    outline?: boolean;
    text?: string;
    palette?: Palette;
    copies?: number;
  } = $props();

  const editions = getEditions();
  const isCard = $derived(id === "player-card" || id === "threat-card");
  const region = $derived(
    id === "map"
      ? pack.regions.find((r) => text.toLowerCase().startsWith(pack.regionNames[r].toLowerCase()))
      : undefined,
  );
  const resolvedSize = $derived(
    size === "inline" ? "1.22em" : size === "fill" ? "100%" : ICON_SIZE_VARS[size],
  );

  const spec = $derived.by(() => {
    if (isCard || id === "map") return undefined;
    const entry = ALL_SYMBOL_BY_ID[id as AnySymbolId];
    if (!entry?.tracedIcon) throw new Error(`Missing inline symbol ${id}`);
    return entry;
  });

  type BadgeStyle = {
    disc: string;
    fg: string;
    ring: string;
    shape: "circle" | "square" | "bare";
  };

  const STYLE_BY_ID: Record<SymbolId, BadgeStyle> = {
    allied: { disc: "var(--affiliation-medallion)", fg: "var(--affiliation-allied)", ring: "var(--surface-map-margin)", shape: "circle" },
    neutral: { disc: "var(--affiliation-medallion)", fg: "var(--affiliation-neutral)", ring: "var(--surface-map-margin)", shape: "circle" },
    soviet: { disc: "var(--affiliation-medallion)", fg: "var(--affiliation-soviet)", ring: "var(--surface-map-margin)", shape: "circle" },
    agent: { disc: "var(--ink-paper)", fg: "var(--surface-manila)", ring: "var(--signal-espionage)", shape: "circle" },
    "van-allied": { disc: "var(--affiliation-medallion)", fg: "var(--affiliation-allied)", ring: "var(--affiliation-allied)", shape: "square" },
    "van-neutral": { disc: "var(--affiliation-medallion)", fg: "var(--affiliation-neutral)", ring: "var(--affiliation-neutral)", shape: "square" },
    "van-soviet": { disc: "var(--affiliation-medallion)", fg: "var(--affiliation-soviet)", ring: "var(--affiliation-soviet)", shape: "square" },
    safehouse: { disc: "var(--surface-map-margin)", fg: "var(--ink-paper)", ring: "var(--ink-paper)", shape: "square" },
    surveillance: { disc: "var(--surface-map-margin)", fg: "var(--signal-espionage-deep)", ring: "var(--ink-paper)", shape: "circle" },
    target: { disc: "transparent", fg: "var(--signal-espionage)", ring: "transparent", shape: "bare" },
    cover: { disc: "var(--surface-cover-foil)", fg: "var(--ink-paper)", ring: "var(--ink-paper)", shape: "square" },
    medusa: { disc: "var(--signal-medusa)", fg: "var(--ink-paper)", ring: "var(--ink-paper)", shape: "square" },
    incident: { disc: "transparent", fg: "var(--signal-espionage)", ring: "transparent", shape: "bare" },
    outbreak: { disc: "var(--ink-paper)", fg: "var(--signal-medusa)", ring: "var(--signal-medusa)", shape: "circle" },
    pursuit: { disc: "var(--signal-classified)", fg: "var(--ink-paper)", ring: "var(--ink-paper)", shape: "circle" },
    satellite: { disc: "var(--surface-blueprint-deep)", fg: "var(--ink-blueprint)", ring: "var(--signal-attention)", shape: "circle" },
    action: { disc: "var(--signal-attention)", fg: "var(--ink-paper)", ring: "var(--ink-paper)", shape: "circle" },
    debrief: { disc: "var(--signal-classified)", fg: "var(--ink-paper)", ring: "var(--ink-paper)", shape: "square" },
  };

  const styleSpec = $derived<BadgeStyle>(
    spec && id in STYLE_BY_ID
      ? STYLE_BY_ID[id as SymbolId]
      : {
          disc: "var(--ink-paper)",
          fg: `var(${spec?.tokenHint ?? "--ink-primary"})`,
          ring: "var(--surface-manila-deep)",
          shape: "circle",
        },
  );
</script>

{#if isCard}
  {@const stock = palette ?? readPalette()}
  {@const back = id === "player-card" ? paintCardBack(stock, 1, editions().player) : paintDeckBack(stock, "Threat", 1, editions().threat)}
  <span class="cards" class:outline aria-hidden="true">
    {#each Array(copies) as _, i (i)}
      <canvas class:landscape={id === "threat-card"} {@attach printFace(back)}></canvas>
    {/each}
  </span>
{:else if region}
  <span class="region" class:outline>
    <RegionSwatch {region} width="1.4em" height="0.9em" radius={2} />
  </span>
{:else if id === "map"}
  <svg class="globe" class:outline width="1.15em" height="1.15em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <ellipse cx="12" cy="12" rx="4" ry="10" />
    <path d="M2 12h20M4 6q8 4 16 0M4 18q8-4 16 0" />
  </svg>
{:else if spec}
  <span
    class="sym"
    class:outline
    data-shape={styleSpec.shape}
    role={labeled ? "img" : undefined}
    aria-label={labeled ? spec.label : undefined}
    aria-hidden={labeled ? undefined : "true"}
    style:width={resolvedSize}
    style:height={resolvedSize}
    style:--sym-disc={styleSpec.disc}
    style:--sym-fg={styleSpec.fg}
    style:--sym-ring={styleSpec.ring}
  >
    <TracedIcon {outline} id={spec.tracedIcon} size={styleSpec.shape === "bare" ? "fill" : "badge"} />
  </span>
{/if}

<style>
  .cards {
    display: inline-flex;
    vertical-align: -0.18em;
  }
  canvas {
    width: 0.85em;
    height: 1.19em;
    border-radius: 0.08em;
  }
  canvas.landscape { width: 1.19em; height: 0.85em; }
  .region { display: inline-flex; }
  .region.outline, .cards.outline canvas { opacity: 0.3; outline: thin solid currentColor; }
  canvas + canvas {
    margin-left: calc(-1 * var(--space-2));
    box-shadow: -1px 0 var(--surface-manila);
  }
  .globe {
    display: inline-block;
    vertical-align: -0.14em;
    flex: none;
  }
  .globe.outline { opacity: 0.6; stroke-dasharray: 3 2; }
  .sym {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    vertical-align: -0.22em;
    flex: none;
    color: var(--sym-fg);
    background: var(--sym-disc);
    border: 1.25px solid var(--sym-ring);
    box-sizing: border-box;
  }

  .sym.outline {
    color: inherit;
    background: transparent;
    border: 1.25px dashed color-mix(in srgb, currentColor 72%, transparent);
    opacity: 0.52;
  }

  .sym[data-shape="circle"] {
    border-radius: 50%;
  }

  .sym[data-shape="square"] {
    border-radius: 3px;
  }

  .sym[data-shape="bare"], .sym[data-shape="bare"].outline {
    border: 0;
    background: transparent;
  }
</style>
