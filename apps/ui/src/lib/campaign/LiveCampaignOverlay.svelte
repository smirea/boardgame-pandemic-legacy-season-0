<script lang="ts">
  import type { Affiliation, AssetId, PassportColor, PlayerView } from "@repo/game";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { paperTextureUrl, stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import TabletopOverlay from "#lib/surfaces/TabletopOverlay.svelte";
  import CoverChoice from "./CoverChoice.svelte";
  import OperationsEvents from "./OperationsEvents.svelte";
  import AfterAction from "./AfterAction.svelte";
  import Upkeep from "./Upkeep.svelte";
  import "./campaign.css";

  export type UpkeepCityTargetRequest =
    | { kind: "asset"; asset: AssetId; passport: PassportColor; affiliation: Affiliation; sovietOnly: boolean }
    | { kind: "permanent-safehouse" }
    | { kind: "counter-surveillance" };

  let {
    view,
    session,
    palette,
    mapBase,
    steppedAside = $bindable(false),
    hideAsideReturn = false,
    onpickcity,
  }: {
    view: PlayerView;
    session: SessionView;
    palette: Palette;
    mapBase: HTMLImageElement;
    steppedAside?: boolean;
    hideAsideReturn?: boolean;
    onpickcity?: (req: UpkeepCityTargetRequest) => void;
  } = $props();

  const game = $derived(view.game);
  const phase = $derived(game?.pendingTop?.t === "pick-temp-alias" ? "temporary" : view.phase);
  const spread = $derived.by(() => {
    switch (phase) {
      case "setup.events": return { origin: "deck", label: "Funded Operations Events" } as const;
      case "setup.aliases": return { origin: "passport", label: "Starting Cover Identity" } as const;
      case "temporary": return { origin: "passport", label: "Temporary Alias" } as const;
      case "over": return { origin: "center", label: "After-Action Evaluation" } as const;
      case "upkeep": return { origin: "folders", label: "Between-Months Requisition" } as const;
    }
  });

  $effect(() => {
    if (spread) steppedAside = false;
  });

  function inspect() {
    soundscape.playFoley("paper-slide");
    steppedAside = true;
  }
</script>

{#if spread && game}
  {@const desk = { view, game, session, palette, mapBase, inspect }}
  {#key phase}
    <TabletopOverlay
      origin={spread.origin}
      label={spread.label}
      returnLabel="Return to Desk Spread"
      {hideAsideReturn}
      bind:steppedAside
    >
      <div
        class="campaign-table"
        inert={steppedAside}
        style:--paper={`url("${stickerPaperTextureUrl(palette, 37)}")`}
        style:--stock={`url("${paperTextureUrl(palette, "manila", { seed: 103 })}")`}
      >
        {#if phase === "setup.events"}
          {#key [game.discretionaryCheckedThisGame, ...game.pickedEvents].join(",")}
            <OperationsEvents {...desk} />
          {/key}
        {:else if phase === "setup.aliases" || phase === "temporary"}
          {#key view.viewerSeat}
            <CoverChoice {...desk} />
          {/key}
        {:else if phase === "over"}
          <AfterAction {...desk} />
        {:else if phase === "upkeep" && game.upkeep}
          <Upkeep {...desk} upkeep={game.upkeep} {onpickcity} />
        {/if}
      </div>
    </TabletopOverlay>
  {/key}
{/if}
