<script lang="ts">
  import { REGION_TOKENS } from "./tokens.ts";

  type Props = {
    /** Pattern ids are global to the document, so two sets of defs on one page need different prefixes. */
    prefix?: string;
  };

  let { prefix = "" }: Props = $props();
  const id = (region: keyof typeof REGION_TOKENS) =>
    prefix ? `${prefix}-${REGION_TOKENS[region].patternId}` : REGION_TOKENS[region].patternId;
</script>

<pattern id={id("north-america")} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
  <rect width="14" height="14" fill="var(--region-north-america-tint)" />
  <rect width="7" height="14" fill="var(--region-north-america)" />
</pattern>

<pattern id={id("south-america")} width="16" height="11" patternUnits="userSpaceOnUse">
  <rect width="16" height="11" fill="var(--region-south-america)" />
  <path
    d="M-4 0.5 L0 -2.5 L8 -8.5 L16 -2.5 L20 0.5 M-4 11.5 L0 8.5 L8 2.5 L16 8.5 L20 11.5 M-4 22.5 L0 19.5 L8 13.5 L16 19.5 L20 22.5"
    fill="none"
    stroke="var(--region-south-america-tint)"
    stroke-width="2.5"
    stroke-linejoin="miter"
  />
</pattern>

<pattern id={id("europe")} width="14" height="18" patternUnits="userSpaceOnUse">
  <rect width="14" height="18" fill="var(--region-europe)" />
  <polygon points="7,1 13,9 7,17 1,9" fill="var(--region-europe-tint)" />
</pattern>

<pattern id={id("africa")} width="14" height="14" patternUnits="userSpaceOnUse">
  <rect width="14" height="14" fill="var(--region-africa)" />
  <path
    d="M3.5 0.9 V6.1 M0.9 3.5 H6.1 M10.5 7.9 V13.1 M7.9 10.5 H13.1"
    fill="none"
    stroke="var(--region-africa-tint)"
    stroke-width="1.9"
    stroke-linecap="square"
  />
</pattern>

<pattern id={id("asia")} width="16" height="11" patternUnits="userSpaceOnUse">
  <rect width="16" height="11" fill="var(--region-asia)" />
  <path
    d="M0 11 A8 8 0 0 1 16 11 M-8 5.5 A8 8 0 0 1 8 5.5 M8 5.5 A8 8 0 0 1 24 5.5"
    fill="none"
    stroke="var(--region-asia-tint)"
    stroke-width="2.4"
  />
</pattern>

<pattern id={id("pacific-rim")} width="20" height="10" patternUnits="userSpaceOnUse">
  <rect width="20" height="10" fill="var(--region-pacific-rim)" />
  <path d="M0 5 Q5 1 10 5 T20 5" fill="none" stroke="var(--region-pacific-rim-tint)" stroke-width="2.6" />
</pattern>
