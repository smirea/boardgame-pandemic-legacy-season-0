<script lang="ts">
  import type { Snippet } from "svelte";
  import type { PassportColor } from "@repo/game";
  import type { Palette } from "#lib/scene/palette.ts";
  import AgentPortrait from "./AgentPortrait.svelte";

  let {
    palette,
    seat,
    label,
    size = "md",
    onLight = false,
    dimmed = false,
    shadow = false,
    response = false,
    badge,
  }: {
    palette: Palette;
    seat: PassportColor;
    label: string;
    size?: "xs" | "sm" | "md";
    onLight?: boolean;
    dimmed?: boolean;
    shadow?: boolean;
    response?: boolean;
    badge?: Snippet;
  } = $props();

  const ring = $derived(
    seat === "black"
      ? onLight
        ? "var(--seat-black)"
        : "var(--seat-black-rim)"
      : palette.seat[seat].color,
  );
</script>

<span
  class={[['seat-avatar ', size].join(''), { dimmed, shadow }]}
  style:--ring={ring}
  data-response={response ? "" : undefined}
  aria-hidden={badge ? undefined : "true"}
>
  <span class="frame" aria-hidden="true">
    {#if size === "xs"}
      <AgentPortrait {palette} {seat} {label} headOnly transparent />
    {:else}
      <AgentPortrait {palette} {seat} {label} fill />
    {/if}
  </span>
  {#if badge}
    {@render badge()}
  {/if}
</span>

<style>
  .seat-avatar {
    position: relative;
    flex: none;
    display: inline-block;
    width: 2.75rem;
    height: 2.75rem;
  }
  .seat-avatar.sm {
    width: 2rem;
    height: 2rem;
  }
  .seat-avatar.xs {
    width: 1.5rem;
    height: 1.5rem;
  }

  .frame {
    display: flex;
    justify-content: center;
    align-items: flex-start;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 50%;
    background: var(--surface-photo-backdrop-edge);
    border: 2px solid var(--ring);
    box-shadow: 0 0 0 1px var(--surface-desk);
    transition:
      opacity var(--duration-fast) var(--ease-mechanical),
      filter var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }
  .sm .frame {
    box-shadow: none;
  }
  .shadow .frame {
    box-shadow: 0 0 0 1px var(--surface-desk), var(--shadow-slip);
  }
  .xs .frame {
    align-items: center;
    background: var(--surface-sticker);
    border: none;
    border-bottom: 0.2rem solid var(--ring);
    box-shadow: none;
  }
  .dimmed .frame {
    opacity: 0.62;
    filter: saturate(0.7);
  }

  .frame :global(canvas) {
    flex: none;
    transform: translateY(-0.28rem) scale(1.18);
    transform-origin: top center;
  }
  .sm .frame :global(canvas) {
    transform: translateY(-0.2rem) scale(1.18);
  }
  .xs .frame :global(canvas) {
    transform: none;
  }
</style>
