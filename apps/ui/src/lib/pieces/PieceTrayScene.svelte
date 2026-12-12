<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { restWhenStill } from "@stefan.inc/boardgame-engine/threlte";
  import { T, useThrelte } from "@threlte/core";
  import { interactivity } from "@threlte/extras";
  import { onDestroy, untrack } from "svelte";
  import { PMREMGenerator } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { registerSceneFeedback } from "#lib/scene/feedback3d.ts";
  import type { DeskModels } from "#lib/scene/models.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import Miniature from "#lib/scene/parts/Miniature.svelte";
  import Pawn from "#lib/scene/parts/Pawn.svelte";
  import SharedStandBase from "#lib/scene/parts/SharedStandBase.svelte";
  import { createPieceKit } from "#lib/scene/parts/pieceKit.ts";
  import { captureOnRead, rad } from "#lib/scene/three.ts";
  import { miniatures, type TrayPiece } from "./inventory.ts";

  export type TrayProps = {
    palette: Palette;
    models: DeskModels;
    items: readonly TrayPiece[];
    columns: number;
    pilot: PassportColor;
    angle: number;
    highlighted: boolean;
  };

  let { palette, models, items, columns, pilot, angle, highlighted }: TrayProps = $props();
  const { renderer, scene, camera, size } = useThrelte();
  onDestroy(restWhenStill(renderer));
  onDestroy(captureOnRead(renderer, scene, camera));
  onDestroy(registerSceneFeedback({ renderer, scene, camera }));
  interactivity();
  const kit = untrack(() => createPieceKit(palette, models, renderer.capabilities.getMaxAnisotropy()));
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const reflection = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.24;
  onDestroy(() => {
    scene.environment = null;
    reflection.dispose();
  });

  const width = $derived($size.width / columns);
  const height = $derived($size.height / Math.ceil(items.length / columns));
  const diameter = $derived(Math.min(width * 0.78, height * 0.67));

  function framing(piece: TrayPiece) {
    switch (piece.kind) {
      case "miniature": {
        const spec = miniatures[piece.id];
        return { ...spec, pitch: spec.height < 0.006 ? 1.08 : 0.52 };
      }
      case "operative": return { span: 0.045, height: 0.027, pitch: 0.87 };
      case "vehicle": return { span: 0.061, height: 0.012, pitch: 0.58 };
      case "stand": return { span: 0.04, height: 0.002, pitch: 0.88 };
    }
  }
</script>

<T.OrthographicCamera makeDefault position.z={1500} near={0.1} far={4000} />
<T.HemisphereLight color={palette.window} groundColor={palette.room} intensity={1.1} />
<T.DirectionalLight position={[-350, 550, 820]} color={palette.window} intensity={2.3} />
<T.DirectionalLight position={[320, 430, -200]} color={palette.window} intensity={1.5} />
{#each items as piece, i (piece.label)}
  {@const spec = framing(piece)}
  {@const x = width * (i % columns + 0.5) - $size.width / 2}
  {@const y = $size.height / 2 - height * (Math.floor(i / columns) + 0.43)}
  <T.Group position={[x, y, 0]} rotation.x={spec.pitch} scale={diameter / spec.span}>
    <T.Group rotation.y={rad(angle)} position.y={-spec.height}>
      {#if piece.kind === "miniature"}
        <Miniature {kit} id={piece.id} {highlighted} />
      {:else if piece.kind === "stand"}
        <SharedStandBase {palette} seats={piece.seats} position={[0, 0, 0]} selected={highlighted} />
      {:else}
        {@const seat = piece.kind === "operative" ? piece.seat : pilot}
        <Pawn
          pose={piece.kind === "vehicle" ? { [piece.vehicle]: 1, vehRy: -25 } : {}}
          {seat} {palette} {models}
          affiliation={agentRoster[seat].affiliation}
          portrait={models.portraits[seat]}
          cutout={models.cutouts[seat]}
          disguise={agentRoster[seat].disguise}
          label={agentRoster[seat].surname}
          show3dCallout={false} selected={highlighted}
          onpick={() => {}} onhot={() => {}}
        />
      {/if}
    </T.Group>
  </T.Group>
{/each}
