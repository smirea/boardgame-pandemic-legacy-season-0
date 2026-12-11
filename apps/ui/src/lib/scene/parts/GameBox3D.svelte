<script lang="ts">
  import { T, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { makeCanvas, paperGrain } from "#lib/board/paint.ts";
  import { tag3D } from "../feedback3d.ts";
  import type { Palette } from "../palette.ts";
  import { printed } from "../three.ts";

  type Props = {
    palette: Palette;
    alert?: boolean;
    openedCount?: number;
    onopen?: () => void;
    onhot?: (hot: boolean) => void;
  };
  let { palette, alert = false, openedCount = 0, onopen, onhot }: Props = $props();

  const { renderer, invalidate } = useThrelte();
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  let hovered = $state(false);

  const lidTex = (() => {
    const { canvas, context: paint } = makeCanvas(320, 220, 2);
    paint.fillStyle = palette.affiliation.neutral.cover;
    paint.fillRect(0, 0, 320, 220);
    paperGrain(paint, 320, 220, 77, 0.34);

    paint.strokeStyle = palette.foil;
    paint.lineWidth = 4;
    paint.strokeRect(14, 14, 292, 192);
    paint.lineWidth = 1.5;
    paint.strokeRect(22, 22, 276, 176);

    paint.fillStyle = palette.foil;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.font = `800 22px ${palette.font.display}`;
    paint.fillText("PANDEMIC LEGACY", 160, 74);

    paint.fillStyle = palette.stamp;
    paint.fillRect(82, 98, 156, 30);
    paint.fillStyle = palette.margin;
    paint.font = `800 20px ${palette.font.display}`;
    paint.fillText("SEASON 0 · 1962", 160, 114);

    paint.fillStyle = palette.manila;
    paint.font = `700 11px ${palette.font.typewriter}`;
    paint.fillText("SAFE DEPOSIT VAULT · N4245", 160, 162);
    return printed(canvas, anisotropy);
  })();

  onDestroy(() => lidTex.dispose());

  // Resting cleanly in the open left Pacific/walnut pocket below `< SYDNEY` and above the ashtray, 100% inside both 1440x900 and 1280x720.
  const BOX_POS: [number, number, number] = [-0.476, 0.019, 0.062];
</script>

<T.Group
  position={[BOX_POS[0], BOX_POS[1] + (hovered ? 0.006 : 0), BOX_POS[2]]}
  rotation.y={0.08}
  userData={tag3D("GameBox3D", "src/lib/scene/parts/GameBox3D.svelte:55", () => ({
    openedCount,
    alert,
  }))}
  onpointerenter={(event) => {
    event.stopPropagation();
    hovered = true;
    onhot?.(true);
    invalidate();
  }}
  onpointerleave={() => {
    hovered = false;
    onhot?.(false);
    invalidate();
  }}
  onclick={(event) => {
    event.stopPropagation();
    onopen?.();
  }}
>
  <!-- Box body -->
  <T.Mesh castShadow receiveShadow>
    <T.BoxGeometry args={[0.094, 0.034, 0.062]} />
    <T.MeshStandardMaterial
      color={palette.affiliation.neutral.cover}
      roughness={0.62}
      metalness={0.08}
      emissive={alert ? palette.classified : palette.foil}
      emissiveIntensity={hovered ? 0.24 : alert ? 0.16 : 0.02}
    />
  </T.Mesh>

  <!-- Printed embossed lid face -->
  <T.Mesh position.y={0.0176} rotation.x={-Math.PI / 2} receiveShadow>
    <T.PlaneGeometry args={[0.091, 0.059]} />
    <T.MeshStandardMaterial map={lidTex} roughness={0.55} />
  </T.Mesh>

  <!-- Brass vault clasp on front rim -->
  <T.Mesh position={[0, 0.0028, 0.032]} castShadow>
    <T.BoxGeometry args={[0.017, 0.008, 0.0032]} />
    <T.MeshStandardMaterial
      color={alert ? palette.attention : palette.foil}
      metalness={0.78}
      roughness={0.25}
      emissive={alert ? palette.attention : palette.foil}
      emissiveIntensity={alert ? 0.45 : 0.08}
    />
  </T.Mesh>
</T.Group>
