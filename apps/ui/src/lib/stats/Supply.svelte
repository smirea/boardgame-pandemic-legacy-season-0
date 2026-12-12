<script lang="ts">
  import type { PlayerView } from "@repo/game";
  import type { Palette } from "#lib/scene/palette.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  let {
    game,
    campaign,
    palette,
  }: { game: NonNullable<PlayerView["game"]>; campaign: PlayerView["campaign"]; palette: Palette } = $props();
</script>

<div class="supply" data-receive="reserve">
  <InspectSlip {palette} stamp="Supply" headline="Pieces in reserve" compact>
    <div class="slip-grid">
      <p class="slip-line">
        Agents <strong>{game.supplies.agents}</strong> · Safehouses <strong>{game.supplies.safehouses}</strong>
      </p>
      {#if campaign.openedBoxes.includes("0001")}<p class="slip-line">
          Disease cubes <strong>{game.supplies.diseaseCubes}</strong>
        </p>{/if}
      {#if campaign.openedBoxes.includes("0007")}<p class="slip-line">
          Action tokens <strong>{game.supplies.actionTokens}</strong>
        </p>{/if}
      {#if campaign.openedBoxes.includes("0004")}<p class="slip-line">
          Pursuit <strong>{game.supplies.pursuitTokens}</strong> · Checkpoints
          <strong>{game.supplies.checkpointTokens}</strong>
        </p>{/if}
      {#if campaign.openedBoxes.includes("0008")}<p class="slip-line">
          Satellites <strong>{game.supplies.satellites}</strong>
        </p>{/if}
    </div>
    {#snippet trigger()}<span class="stock">
        <i class="agent"></i>{game.supplies.agents} <i class="cube"></i>{game.supplies.diseaseCubes}
      </span>{/snippet}
  </InspectSlip>
</div>

<style>
  .supply {
    position: fixed;
    right: 0.75vw;
    top: 7.6vh;
    z-index: var(--z-hud);
    transform: rotate(-3deg);
  }
  .stock {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    line-height: 1;
    padding: var(--space-1-5) var(--space-2-5);
    background: var(--surface-manila) url("../game/art/grain.svg");
    color: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
  }
  i {
    display: block;
    width: 0.92rem;
    height: 1rem;
    background: var(--ink-paper);
  }
  .agent {
    clip-path: polygon(
      30% 0,
      70% 0,
      80% 25%,
      100% 25%,
      100% 36%,
      76% 36%,
      70% 50%,
      100% 70%,
      100% 100%,
      0 100%,
      0 70%,
      30% 50%,
      24% 36%,
      0 36%,
      0 25%,
      20% 25%
    );
  }
  .cube {
    background: var(--signal-medusa);
    border: 1px solid var(--ink-stamp-neutral);
    box-shadow: inset -0.17rem -0.18rem var(--ink-stamp-neutral);
    transform: rotate(9deg);
  }
  .slip-line {
    margin: var(--space-1);
    font-size: var(--font-size-body);
  }
</style>
