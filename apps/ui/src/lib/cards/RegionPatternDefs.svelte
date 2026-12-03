<script lang="ts">
  import { REGION_TOKENS } from "#lib/design/tokens.ts";

  type Props = {
    prefix?: string;
  };

  let { prefix = "" }: Props = $props();
  const id = (region: keyof typeof REGION_TOKENS) =>
    prefix ? `${prefix}-${REGION_TOKENS[region].patternId}` : REGION_TOKENS[region].patternId;
</script>

<!-- North America: diagonal stripes -->
<pattern id={id("north-america")} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
  <rect width="12" height="12" fill="var(--region-north-america-tint)" />
  <rect width="6" height="12" fill="var(--region-north-america)" />
</pattern>

<!-- South America: scalloped arcs -->
<pattern id={id("south-america")} width="16" height="12" patternUnits="userSpaceOnUse">
  <rect width="16" height="12" fill="var(--region-south-america)" />
  <path
    d="M0 12 A8 8 0 0 1 16 12 M-8 6 A8 8 0 0 1 8 6 M8 6 A8 8 0 0 1 24 6"
    fill="none"
    stroke="var(--region-south-america-tint)"
    stroke-width="2.1"
  />
</pattern>

<!-- Europe: mid-century vertical diamonds -->
<pattern id={id("europe")} width="14" height="18" patternUnits="userSpaceOnUse">
  <rect width="14" height="18" fill="var(--region-europe)" />
  <polygon points="7,1 13,9 7,17 1,9" fill="var(--region-europe-tint)" />
</pattern>

<!-- Africa: geometric polka dots -->
<pattern id={id("africa")} width="12" height="12" patternUnits="userSpaceOnUse">
  <rect width="12" height="12" fill="var(--region-africa)" />
  <circle cx="3" cy="3" r="2.1" fill="var(--region-africa-tint)" />
  <circle cx="9" cy="9" r="2.1" fill="var(--region-africa-tint)" />
</pattern>

<!-- Asia: Moroccan / mid-century ogee lattice -->
<pattern id={id("asia")} width="16" height="18" patternUnits="userSpaceOnUse">
  <rect width="16" height="18" fill="var(--region-asia)" />
  <path
    d="M8 0 C11 5 16 6 16 9 C16 12 11 13 8 18 C5 13 0 12 0 9 C0 6 5 5 8 0 Z"
    fill="var(--region-asia-tint)"
    opacity="0.72"
  />
</pattern>

<!-- Pacific Rim: undulating horizontal waves -->
<pattern id={id("pacific-rim")} width="20" height="10" patternUnits="userSpaceOnUse">
  <rect width="20" height="10" fill="var(--region-pacific-rim)" />
  <path
    d="M0 5 Q5 1 10 5 T20 5"
    fill="none"
    stroke="var(--region-pacific-rim-tint)"
    stroke-width="2.4"
  />
</pattern>
