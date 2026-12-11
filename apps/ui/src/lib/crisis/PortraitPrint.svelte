<script lang="ts">
  import type { Affiliation, PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Snippet } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { Palette } from "#lib/scene/palette.ts";

  let { seat, affiliation, palette, children }: {
    seat: PassportColor;
    affiliation?: Affiliation;
    palette: Palette;
    children?: Snippet;
  } = $props();
</script>

<figure {@attach feedback("CrisisPortrait", () => ({ seat, affiliation }))}>
  <div class="exposure">
    <div class="sun"></div>
    <div class="blinds"></div>
    <AgentPortrait {palette} {seat} {affiliation} transparent fill />
  </div>
  {#if children}<figcaption>{@render children()}</figcaption>{/if}
</figure>

<style>
  figure {
    padding: var(--space-2);
    background: var(--surface-map-margin) url("../game/art/grain.svg");
    box-shadow: var(--shadow-lifted);
    rotate: -4deg;
    position: relative;
  }
  .exposure {
    position: relative;
    isolation: isolate;
    background: var(--surface-lagoon) url("../game/art/grain.svg");
    overflow: hidden;
    aspect-ratio: 5/6;
  }
  .sun, .blinds {
    position: absolute;
    z-index: -1;
  }
  .sun {
    inset: 9% auto auto -12%;
    width: 94%;
    aspect-ratio: 1;
    background: var(--surface-saffron) url("../game/art/grain.svg");
    border-radius: 50%;
  }
  .blinds {
    inset: 3% -50% auto -50%;
    rotate: -25deg;
    height: 7%;
    background: var(--ink-paper);
    color: var(--ink-paper);
    opacity: 0.32;
    box-shadow: 0 1.9rem, 0 3.8rem, 0 5.7rem, 0 7.6rem;
  }
  figcaption { text-align: center; padding-top: var(--space-2); }
</style>
