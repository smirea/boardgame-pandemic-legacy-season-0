<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { T } from "@threlte/core";
  import { ExtrudeGeometry, Shape } from "three";
  import type { Palette } from "../palette.ts";

  type Props = {
    position: [number, number, number];
    seats: readonly PassportColor[];
    palette: Palette;
    scale?: number;
    selected?: boolean;
  };
  let { position, seats, palette, scale = 1, selected = false }: Props = $props();

  const radius = $derived(seats.length >= 4 ? 0.0218 : seats.length === 3 ? 0.0178 : 0.0144);
  const plinthHeight = 0.0046;
  const feltHeight = 0.001;

  // Build beveled solid pie-wedge geometries spanning the entire camera-facing front half [-PI, 0] left-to-right
  // and mirrored symmetrically on [0, PI], so every co-located player's color reads boldly from the seat camera.
  const wedges = $derived.by(() => {
    const count = Math.max(1, seats.length);
    const frontStep = Math.PI / count;
    const gap = count > 1 ? 0.045 : 0;
    const built: { key: string; color: string; geo: ExtrudeGeometry }[] = [];

    const makeWedge = (a0: number, a1: number) => {
      const shape = new Shape();
      shape.moveTo(0, 0);
      shape.absarc(0, 0, radius - 0.0005, a0, a1, false);
      shape.closePath();
      return new ExtrudeGeometry(shape, {
        depth: plinthHeight,
        bevelEnabled: true,
        bevelThickness: 0.00045,
        bevelSize: 0.00035,
        bevelSegments: 2,
        curveSegments: 16,
      });
    };

    seats.forEach((seat, idx) => {
      const color = palette.seat[seat].color;
      // Camera-facing front wedge (left-to-right across [-PI, 0], matching fanned cutouts)
      const fa0 = -Math.PI + idx * frontStep + gap / 2;
      const fa1 = -Math.PI + (idx + 1) * frontStep - gap / 2;
      built.push({ key: `${seat}-front`, color, geo: makeWedge(fa0, fa1) });

      // Symmetric rear wedge mirrored across the X axis ([0, PI]) so the stand stays balanced from all angles
      const mirrorIdx = count - 1 - idx;
      const ba0 = mirrorIdx * frontStep + gap / 2;
      const ba1 = (mirrorIdx + 1) * frontStep - gap / 2;
      built.push({ key: `${seat}-back`, color, geo: makeWedge(ba0, ba1) });
    });
    return built;
  });

  $effect(() => {
    const current = wedges;
    return () => {
      for (const w of current) w.geo.dispose();
    };
  });
</script>

<T.Group {position} {scale}>
  <!-- Grounded dark felt pad beneath the unified shared stand -->
  <T.Mesh position.y={feltHeight / 2} castShadow receiveShadow>
    <T.CylinderGeometry args={[radius + 0.0012, radius + 0.0016, feltHeight, 36]} />
    <T.MeshStandardMaterial color={palette.medallion} roughness={1} />
  </T.Mesh>

  <!-- Charcoal recessed divider core visible as crisp hairlines between colored wedges -->
  <T.Mesh position.y={feltHeight + plinthHeight / 2 - 0.0002} receiveShadow>
    <T.CylinderGeometry args={[radius - 0.0003, radius + 0.0002, plinthHeight - 0.0002, 36]} />
    <T.MeshStandardMaterial color={palette.ink} roughness={0.62} />
  </T.Mesh>

  <!-- Solid enameled pie wedges (front & symmetric rear) for every operative sharing this city -->
  {#each wedges as wedge (wedge.key)}
    <T.Mesh position.y={feltHeight + 0.0002} rotation.x={-Math.PI / 2} castShadow receiveShadow>
      <T is={wedge.geo} dispose={false} />
      <T.MeshStandardMaterial color={wedge.color} roughness={0.34} metalness={0.1} />
    </T.Mesh>
  {/each}

  <!-- Slim turned brass collar framing the multicolored shared stand -->
  <T.Mesh position.y={feltHeight + plinthHeight + 0.0002} rotation.x={Math.PI / 2}>
    <T.TorusGeometry args={[radius - 0.0002, 0.00055, 8, 36]} />
    <T.MeshStandardMaterial color={palette.foil} roughness={0.28} metalness={0.74} />
  </T.Mesh>

  {#if selected}
    <T.Mesh position.y={0.0008} rotation.x={-Math.PI / 2}>
      <T.RingGeometry args={[radius + 0.0022, radius + 0.0042, 40]} />
      <T.MeshBasicMaterial color={palette.attention} transparent opacity={0.92} depthWrite={false} />
    </T.Mesh>
  {/if}
</T.Group>
