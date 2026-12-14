<script lang="ts">
  import { Beacon as EngineBeacon } from "@stefan.inc/boardgame-engine/svelte";

  export type BeaconTone = "attention" | "danger" | "warn" | "muted" | "accent" | "info";

  type Props = {
    round?: boolean;
    turns?: number;
    gap?: string;
    width?: string;
    glow?: string;
    tone?: BeaconTone;
  };

  let { round = false, turns = 5, gap, width, glow, tone = "attention" }: Props = $props();
</script>

<EngineBeacon {round} {turns} {gap} {width} {glow} {tone} />
