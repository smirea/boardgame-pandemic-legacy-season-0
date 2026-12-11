<script lang="ts">
  import { T, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import {TextureLoader, SRGBColorSpace} from "three";
  import lidArt from "#lib/game/art/riviera.webp";
  import { tag3D } from "../feedback3d.ts";
  import type { Palette } from "../palette.ts";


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

  const lidTex = new TextureLoader().load(lidArt, () => invalidate());
  lidTex.colorSpace=SRGBColorSpace;
  lidTex.anisotropy=anisotropy;
  lidTex.repeat.set(0.82,1);
  lidTex.offset.set(0.18,0);

  onDestroy(() => lidTex.dispose());

  // Resting cleanly in the open left Pacific/walnut pocket below `< SYDNEY` and above the ashtray, 100% inside both 1440x900 and 1280x720.
  const BOX_POS: [number, number, number] = [-0.466, 0.019, 0.065];
</script>

<T.Group
  position={[BOX_POS[0], BOX_POS[1] + (hovered ? 0.006 : 0), BOX_POS[2]]}
  rotation.y={0.145}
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
