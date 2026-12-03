<script lang="ts">
  import { agentPortrait, disguiseArt } from "#lib/assets/index.ts";
  import type { AgentPortraitId, DisguiseId } from "#lib/contracts.ts";

  type Props = {
    portraitId: AgentPortraitId;
    disguise?: DisguiseId | null;
    alt?: string;
    burned?: boolean;
  };

  let { portraitId, disguise = null, alt = "Field Operative", burned = false }: Props = $props();

  const portrait = $derived(agentPortrait(portraitId));
  const overlay = $derived(disguise ? disguiseArt(disguise) : null);

  // Calibrated per-accessory registration against the shared 3:4 passport eye/crown/chin line.
  const DISGUISE_TRANSFORM: Record<DisguiseId, string> = {
    fedora: "translateY(-19%) scale(0.86)",
    beret: "translateY(-13%) scale(0.86)",
    ushanka: "translateY(-10%) scale(0.92)",
    glasses: "translateY(-7%) scale(0.76)",
    sunglasses: "translateY(8%) scale(0.74)",
    mustache: "translateY(-1%) scale(0.56)",
    scarf: "translateY(38%) scale(0.76)",
    headscarf: "translateY(2%) scale(1.06)",
  };

  const overlayTransform = $derived(disguise ? DISGUISE_TRANSFORM[disguise] : "");
</script>

<div class="agent-portrait" class:burned>
  <img class="base-img" src={portrait.src} alt={alt} />
  {#if overlay}
    <img
      class="disguise-img"
      src={overlay.src}
      alt=""
      aria-hidden="true"
      style:transform={overlayTransform}
    />
  {/if}
</div>

<style>
  .agent-portrait {
    position: relative;
    width: 100%;
    height: 100%;
    aspect-ratio: 3 / 4;
    overflow: hidden;
    background: var(--surface-desk);
  }

  .agent-portrait.burned .base-img,
  .agent-portrait.burned .disguise-img {
    filter: grayscale(0.85) contrast(1.08) brightness(0.82);
  }

  .base-img,
  .disguise-img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    user-select: none;
    pointer-events: none;
  }

  .disguise-img {
    transform-origin: 50% 50%;
  }
</style>
