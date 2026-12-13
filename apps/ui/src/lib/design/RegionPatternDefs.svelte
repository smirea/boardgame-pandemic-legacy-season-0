<script lang="ts">
  import type { RegionId } from "@repo/game";
  import { REGION_TOKENS } from "./tokens.ts";

  type Props = {
    /** Pattern ids are global to the document, so two sets of defs on one page need different prefixes. */
    prefix?: string;
    only?: RegionId;
  };

  let { prefix = "", only }: Props = $props();
  const id = (region: keyof typeof REGION_TOKENS) =>
    prefix ? `${prefix}-${REGION_TOKENS[region].patternId}` : REGION_TOKENS[region].patternId;
  const show = (region: RegionId) => !only || only === region;
</script>

{#if show("north-america")}
  <pattern id={id("north-america")} width="16" height="16" patternUnits="userSpaceOnUse">
    <rect width="16" height="16" fill="var(--region-north-america)" />
    <path d="M-4 12 L12 -4 M0 20 L20 0" fill="none" stroke="var(--region-north-america-tint)" stroke-width="4.2" />
  </pattern>
{/if}

{#if show("south-america")}
  <pattern id={id("south-america")} width="18" height="12" patternUnits="userSpaceOnUse">
    <rect width="18" height="12" fill="var(--region-south-america)" />
    <path
      d="M-4 0 L0 -2.8 L9 -9.2 L18 -2.8 L22 0 M-4 12 L0 9.2 L9 2.8 L18 9.2 L22 12 M-4 24 L0 21.2 L9 14.8 L18 21.2 L22 24"
      fill="none"
      stroke="var(--region-south-america-tint)"
      stroke-width="2.8"
      stroke-linejoin="miter"
    />
  </pattern>
{/if}

{#if show("europe")}
  <pattern id={id("europe")} width="16" height="18" patternUnits="userSpaceOnUse">
    <rect width="16" height="18" fill="var(--region-europe)" />
    <polygon points="8,2 14.2,9 8,16 1.8,9" fill="var(--region-europe-tint)" />
  </pattern>
{/if}

{#if show("africa")}
  <pattern id={id("africa")} width="16" height="16" patternUnits="userSpaceOnUse">
    <rect width="16" height="16" fill="var(--region-africa)" />
    <path
      d="M4 0.8 V7.2 M0.8 4 H7.2 M12 8.8 V15.2 M8.8 12 H15.2"
      fill="none"
      stroke="var(--region-africa-tint)"
      stroke-width="2.4"
      stroke-linecap="square"
    />
  </pattern>
{/if}

{#if show("asia")}
  <pattern id={id("asia")} width="18" height="12" patternUnits="userSpaceOnUse">
    <rect width="18" height="12" fill="var(--region-asia)" />
    <path
      d="M0.2 12 A8.8 8.8 0 0 1 17.8 12 M-8.8 6 A8.8 8.8 0 0 1 8.8 6 M9.2 6 A8.8 8.8 0 0 1 26.8 6"
      fill="none"
      stroke="var(--region-asia-tint)"
      stroke-width="2.6"
    />
  </pattern>
{/if}

{#if show("pacific-rim")}
  <pattern id={id("pacific-rim")} width="22" height="12" patternUnits="userSpaceOnUse">
    <rect width="22" height="12" fill="var(--region-pacific-rim)" />
    <path d="M0 6 Q5.5 1.5 11 6 T22 6" fill="none" stroke="var(--region-pacific-rim-tint)" stroke-width="2.9" />
  </pattern>
{/if}
