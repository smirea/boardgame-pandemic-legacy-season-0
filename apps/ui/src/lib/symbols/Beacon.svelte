<script lang="ts">
  import { Beacon, type BeaconProps } from "@stefan.inc/boardgame-engine/svelte";
  import { beaconPresets, type BeaconPreset } from "./beacon.ts";

  /** The engine's Beacon with this game's situations by name. */
  let { preset, ...rest }: Omit<BeaconProps, "preset"> & { preset?: BeaconPreset } = $props();
</script>

<Beacon preset={preset && beaconPresets[preset]} {...rest} />
