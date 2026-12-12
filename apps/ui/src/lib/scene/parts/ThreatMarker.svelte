<script lang="ts">
  import { T } from "@threlte/core";
  import { SHEET_SCALE, THREAT_TRACK } from "../layout.ts";
  import type { Palette } from "../palette.ts";

  let { palette }: { palette: Palette } = $props();
  const radius = THREAT_TRACK.radius * SHEET_SCALE;
</script>

<T.Mesh position.y={0.0014} rotation.x={Math.PI / 2} castShadow>
  <T.TorusGeometry args={[radius * 1.06, 0.0026, 16, 36]} />
  <T.MeshStandardMaterial color={palette.ink} roughness={0.42} metalness={0.2} />
</T.Mesh>
<T.Mesh position.y={0.0034} rotation.x={Math.PI / 2} castShadow>
  <T.TorusGeometry args={[radius * 1.04, 0.0016, 16, 36]} />
  <T.MeshStandardMaterial color={palette.attention} roughness={0.32} metalness={0.35} />
</T.Mesh>
