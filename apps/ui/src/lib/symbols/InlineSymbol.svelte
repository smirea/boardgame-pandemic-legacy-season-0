<script lang="ts">
  import { ICON_SIZE_VARS, type IconSizeName } from "#lib/design/tokens.ts";
  import { ALL_SYMBOL_BY_ID, type SymbolId, type AnySymbolId } from "./symbols.ts";
  import TracedIcon from "./TracedIcon.svelte";

  export type InlineSymbolSize = IconSizeName | "inline" | "fill";

  let {
    id,
    size = "inline",
    labeled = false,
  }: {
    id: AnySymbolId;
    size?: InlineSymbolSize;
    labeled?: boolean;
  } = $props();

  const resolvedSize = $derived(
    size === "inline" ? "1.22em" : size === "fill" ? "100%" : ICON_SIZE_VARS[size],
  );

  const spec = $derived.by(() => {
    const entry = ALL_SYMBOL_BY_ID[id];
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
    allied: {
      disc: "var(--affiliation-medallion)",
      fg: "var(--affiliation-allied)",
      ring: "var(--surface-map-margin)",
      shape: "circle",
    },
    neutral: {
      disc: "var(--affiliation-medallion)",
      fg: "var(--affiliation-neutral)",
      ring: "var(--surface-map-margin)",
      shape: "circle",
    },
    soviet: {
      disc: "var(--affiliation-medallion)",
      fg: "var(--affiliation-soviet)",
      ring: "var(--surface-map-margin)",
      shape: "circle",
    },
    agent: {
      disc: "var(--ink-paper)",
      fg: "var(--surface-manila)",
      ring: "var(--signal-espionage)",
      shape: "circle",
    },
    "van-allied": {
      disc: "var(--affiliation-medallion)",
      fg: "var(--affiliation-allied)",
      ring: "var(--affiliation-allied)",
      shape: "square",
    },
    "van-neutral": {
      disc: "var(--affiliation-medallion)",
      fg: "var(--affiliation-neutral)",
      ring: "var(--affiliation-neutral)",
      shape: "square",
    },
    "van-soviet": {
      disc: "var(--affiliation-medallion)",
      fg: "var(--affiliation-soviet)",
      ring: "var(--affiliation-soviet)",
      shape: "square",
    },
    safehouse: {
      disc: "var(--surface-map-margin)",
      fg: "var(--ink-paper)",
      ring: "var(--ink-paper)",
      shape: "square",
    },
    surveillance: {
      disc: "var(--surface-map-margin)",
      fg: "var(--signal-espionage-deep)",
      ring: "var(--ink-paper)",
      shape: "circle",
    },
    target: {
      disc: "transparent",
      fg: "var(--signal-espionage)",
      ring: "transparent",
      shape: "bare",
    },
    cover: {
      disc: "var(--surface-cover-foil)",
      fg: "var(--ink-paper)",
      ring: "var(--ink-paper)",
      shape: "square",
    },
    medusa: {
      disc: "var(--signal-medusa)",
      fg: "var(--ink-paper)",
      ring: "var(--ink-paper)",
      shape: "square",
    },
    incident: {
      disc: "transparent",
      fg: "var(--signal-espionage)",
      ring: "transparent",
      shape: "bare",
    },
    outbreak: {
      disc: "var(--ink-paper)",
      fg: "var(--signal-medusa)",
      ring: "var(--signal-medusa)",
      shape: "circle",
    },
    pursuit: {
      disc: "var(--signal-classified)",
      fg: "var(--ink-paper)",
      ring: "var(--ink-paper)",
      shape: "circle",
    },
    satellite: {
      disc: "var(--surface-blueprint-deep)",
      fg: "var(--ink-blueprint)",
      ring: "var(--signal-attention)",
      shape: "circle",
    },
    action: {
      disc: "var(--signal-attention)",
      fg: "var(--ink-paper)",
      ring: "var(--ink-paper)",
      shape: "circle",
    },
    debrief: {
      disc: "var(--signal-classified)",
      fg: "var(--ink-paper)",
      ring: "var(--ink-paper)",
      shape: "square",
    },
  };

  const styleSpec = $derived<BadgeStyle>(id in STYLE_BY_ID ? STYLE_BY_ID[id as SymbolId] : {
    disc: "var(--ink-paper)",
    fg: `var(${spec.tokenHint})`,
    ring: "var(--surface-manila-deep)",
    shape: "circle",
  });
</script>

<span
  class="sym"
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
  <TracedIcon id={spec.tracedIcon} size={styleSpec.shape === "bare" ? "fill" : "badge"} />
</span>

<style>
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

  .sym[data-shape="circle"] {
    border-radius: 50%;
  }

  .sym[data-shape="square"] {
    border-radius: 3px;
  }

  .sym[data-shape="bare"] {
    border: 0;
    background: transparent;
  }
</style>
