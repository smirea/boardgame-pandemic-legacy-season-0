<script lang="ts">
  import type { Affiliation, RegionId } from "@repo/game";
  import { AFFILIATION_TOKENS, REGION_TOKENS, cssVar } from "#lib/design/tokens.ts";

  export type SymbolKind =
    | Affiliation
    | "agent"
    | "team"
    | "safehouse"
    | "surveillance"
    | "target"
    | "cover"
    | "disease"
    | "incident"
    | "satellite"
    | "checkpoint"
    | "symptom"
    | "action-token"
    | "debrief"
    | "infiltration"
    | "box"
    | "control-center";

  type Props = {
    kind: SymbolKind;
    size?: number;
    region?: RegionId;
    class?: string;
  };

  let { kind, size = 18, region, class: className = "" }: Props = $props();

  const affiliationColor = $derived(
    kind === "allied" || kind === "neutral" || kind === "soviet"
      ? cssVar(AFFILIATION_TOKENS[kind].colorToken)
      : null,
  );
  const regionColor = $derived(region ? cssVar(REGION_TOKENS[region].colorToken) : null);
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  aria-hidden="true"
  class={`symbol-icon ${className}`}
>
  {#if kind === "allied"}
    <circle cx="12" cy="12" r="10.5" fill="var(--affiliation-medallion)" stroke={affiliationColor} stroke-width="1.2" />
    <path
      d="M12 3.2L14.1 9.9L20.8 12L14.1 14.1L12 20.8L9.9 14.1L3.2 12L9.9 9.9Z"
      fill={affiliationColor}
    />
    <circle cx="12" cy="12" r="1.8" fill="var(--affiliation-medallion)" />
  {:else if kind === "neutral"}
    <circle cx="12" cy="12" r="10.5" fill="var(--affiliation-medallion)" stroke={affiliationColor} stroke-width="1.2" />
    <circle cx="12" cy="12" r="6.8" stroke={affiliationColor} stroke-width="1.4" />
    <ellipse cx="12" cy="12" rx="3.4" ry="6.8" stroke={affiliationColor} stroke-width="1.2" />
    <line x1="5.2" y1="12" x2="18.8" y2="12" stroke={affiliationColor} stroke-width="1.2" />
    <line x1="6.4" y1="8.6" x2="17.6" y2="8.6" stroke={affiliationColor} stroke-width="1" />
    <line x1="6.4" y1="15.4" x2="17.6" y2="15.4" stroke={affiliationColor} stroke-width="1" />
  {:else if kind === "soviet"}
    <circle cx="12" cy="12" r="10.5" fill="var(--affiliation-medallion)" stroke={affiliationColor} stroke-width="1.2" />
    <path
      d="M12.5 5.4A6.1 6.1 0 1 1 6.7 14.8L8.4 13.7A4.2 4.2 0 1 0 12.6 7.3Z"
      fill={affiliationColor}
    />
    <path
      d="M7.6 9.8L10.3 7.1L12 8.8L10.8 10L16.8 16L15.4 17.4L9.4 11.4L8.2 12.6Z"
      fill={affiliationColor}
    />
    <rect x="5.4" y="15.8" width="3.5" height="1.8" transform="rotate(-45 5.4 15.8)" fill={affiliationColor} />
  {:else if kind === "agent"}
    <path d="M5 13.5C5 13.5 7 6.5 12 6.5C17 6.5 19 13.5 19 13.5" fill="var(--signal-espionage)" />
    <ellipse cx="12" cy="13.8" rx="9.5" ry="2.4" fill="var(--signal-espionage-deep)" />
    <path d="M7.5 12.2H16.5" stroke="var(--ink-primary)" stroke-width="1.4" />
  {:else if kind === "team"}
    <rect x="2.5" y="7" width="14" height="9" rx="1.5" fill={regionColor ?? "var(--ink-primary)"} stroke="var(--ink-paper)" stroke-width="1.2" />
    <path d="M16.5 9.5H20L21.5 12.2V16H16.5V9.5Z" fill={regionColor ?? "var(--ink-primary)"} stroke="var(--ink-paper)" stroke-width="1.2" />
    <rect x="17.6" y="10.8" width="2.4" height="2" fill="var(--surface-desk)" />
    <circle cx="7" cy="17.2" r="2.1" fill="var(--ink-paper)" stroke="var(--ink-primary)" stroke-width="1" />
    <circle cx="18" cy="17.2" r="2.1" fill="var(--ink-paper)" stroke="var(--ink-primary)" stroke-width="1" />
  {:else if kind === "safehouse"}
    <path d="M4 11L12 4.5L20 11V19.5H4V11Z" fill="var(--surface-manila)" stroke="var(--ink-paper)" stroke-width="1.5" />
    <rect x="9.5" y="13" width="5" height="6.5" fill="var(--ink-paper)" />
    <rect x="6.5" y="11" width="2.2" height="2.2" fill="var(--ink-paper)" />
    <rect x="15.3" y="11" width="2.2" height="2.2" fill="var(--ink-paper)" />
  {:else if kind === "surveillance"}
    <path d="M2.5 12C5.2 7.5 8.5 6 12 6C15.5 6 18.8 7.5 21.5 12C18.8 16.5 15.5 18 12 18C8.5 18 5.2 16.5 2.5 12Z" fill="var(--surface-manila)" stroke="var(--signal-espionage)" stroke-width="1.8" />
    <circle cx="12" cy="12" r="3.4" fill="var(--signal-espionage)" />
    <circle cx="12" cy="12" r="1.4" fill="var(--ink-paper)" />
  {:else if kind === "target"}
    <circle cx="12" cy="12" r="8.5" stroke="var(--signal-attention)" stroke-width="1.8" />
    <circle cx="12" cy="12" r="4.5" stroke="var(--signal-attention)" stroke-width="1.6" />
    <circle cx="12" cy="12" r="1.5" fill="var(--signal-attention)" />
    <line x1="12" y1="1.5" x2="12" y2="5.5" stroke="var(--signal-attention)" stroke-width="1.6" />
    <line x1="12" y1="18.5" x2="12" y2="22.5" stroke="var(--signal-attention)" stroke-width="1.6" />
    <line x1="1.5" y1="12" x2="5.5" y2="12" stroke="var(--signal-attention)" stroke-width="1.6" />
    <line x1="18.5" y1="12" x2="22.5" y2="12" stroke="var(--signal-attention)" stroke-width="1.6" />
  {:else if kind === "cover"}
    <rect x="4" y="4" width="16" height="16" rx="2.5" fill="var(--surface-cover-foil)" stroke="var(--ink-paper)" stroke-width="1.4" />
    <path d="M6.5 16.5L17.5 7.5M7 11L12.5 6.5M11.5 17.5L17 13" stroke="var(--ink-paper-muted)" stroke-width="1.2" opacity="0.55" />
  {:else if kind === "disease"}
    <rect x="4.5" y="4.5" width="15" height="15" rx="2" fill="var(--signal-medusa)" stroke="var(--ink-paper)" stroke-width="1.4" />
    <circle cx="12" cy="12" r="2.2" fill="var(--ink-paper)" />
    <circle cx="12" cy="8.2" r="1.6" stroke="var(--ink-paper)" stroke-width="1.3" />
    <circle cx="8.8" cy="13.8" r="1.6" stroke="var(--ink-paper)" stroke-width="1.3" />
    <circle cx="15.2" cy="13.8" r="1.6" stroke="var(--ink-paper)" stroke-width="1.3" />
  {:else if kind === "incident"}
    <path d="M12 3L21 19.5H3L12 3Z" fill="var(--signal-espionage)" stroke="var(--ink-primary)" stroke-width="1.2" />
    <line x1="12" y1="9" x2="12" y2="14" stroke="var(--ink-primary)" stroke-width="2" stroke-linecap="round" />
    <circle cx="12" cy="17" r="1.1" fill="var(--ink-primary)" />
  {:else if kind === "satellite"}
    <circle cx="12" cy="12" r="3" fill="var(--signal-espionage)" />
    <ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-28 12 12)" stroke="var(--ink-primary)" stroke-width="1.4" />
    <circle cx="18.6" cy="8.5" r="1.6" fill="var(--signal-attention)" />
  {:else if kind === "checkpoint"}
    <rect x="3" y="8" width="18" height="4.5" fill="var(--signal-warning)" stroke="var(--ink-paper)" stroke-width="1.2" />
    <path d="M6 8L9 12.5M11 8L14 12.5M16 8L19 12.5" stroke="var(--ink-paper)" stroke-width="1.4" />
    <line x1="5" y1="12.5" x2="5" y2="19.5" stroke="var(--ink-primary)" stroke-width="2" />
    <line x1="19" y1="12.5" x2="19" y2="19.5" stroke="var(--ink-primary)" stroke-width="2" />
  {:else if kind === "symptom"}
    <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" fill="var(--surface-manila)" stroke="var(--signal-medusa)" stroke-width="1.8" />
    <path d="M12 7V17M7 12H17" stroke="var(--signal-medusa)" stroke-width="2.6" stroke-linecap="round" />
  {:else if kind === "action-token"}
    <polygon points="12,3 14.8,8.8 21,9.6 16.4,14 17.6,20.2 12,17.2 6.4,20.2 7.6,14 3,9.6 9.2,8.8" fill="var(--signal-attention)" stroke="var(--ink-paper)" stroke-width="1.2" />
  {:else if kind === "debrief"}
    <rect x="4.5" y="3.5" width="15" height="17" rx="1.5" fill="var(--surface-manila)" stroke="var(--signal-classified)" stroke-width="1.6" />
    <line x1="8" y1="8" x2="16" y2="8" stroke="var(--ink-paper)" stroke-width="1.5" />
    <line x1="8" y1="11.5" x2="16" y2="11.5" stroke="var(--ink-paper-muted)" stroke-width="1.2" />
    <line x1="8" y1="15" x2="13.5" y2="15" stroke="var(--ink-paper-muted)" stroke-width="1.2" />
  {:else if kind === "infiltration"}
    <rect x="3.5" y="4.5" width="17" height="15" rx="1" fill="var(--surface-blueprint)" stroke="var(--ink-blueprint)" stroke-width="1.4" />
    <path d="M3.5 11H11V19.5M14.5 4.5V14H20.5" stroke="var(--ink-blueprint)" stroke-width="1.2" />
  {:else if kind === "box"}
    <rect x="3.5" y="7" width="17" height="12.5" rx="1.5" fill="var(--surface-manila-deep)" stroke="var(--ink-paper)" stroke-width="1.4" />
    <rect x="2.5" y="4.5" width="19" height="4" rx="1" fill="var(--surface-manila)" stroke="var(--ink-paper)" stroke-width="1.4" />
    <rect x="9.5" y="11" width="5" height="3" fill="var(--signal-classified)" />
  {:else if kind === "control-center"}
    <polygon points="12,3 20.5,8 20.5,16 12,21 3.5,16 3.5,8" fill="var(--affiliation-soviet)" stroke="var(--ink-paper)" stroke-width="1.4" />
    <circle cx="12" cy="12" r="3.2" fill="var(--ink-paper)" />
  {/if}
</svg>

<style>
  .symbol-icon {
    display: inline-block;
    vertical-align: middle;
    flex-shrink: 0;
  }
</style>
