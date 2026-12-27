<script lang="ts">
  import { useCovers } from "@stefan.inc/boardgame-engine/svelte";
  import AudioMixer from "./AudioMixer.svelte";
  import { soundscape } from "./soundscape.svelte.ts";

  let { rail = false, paused = false, open = $bindable(), onopen }: {
    rail?: boolean;
    paused?: boolean;
    open?: HTMLElement;
    onopen?: () => void;
  } = $props();
  const mixer = $props.id();
  const covers = useCovers();
  let button: HTMLButtonElement;

  export function focus() {
    button.focus({ preventScroll: true });
  }

  $effect(() => {
    const current = open;
    if (!current) return;
    if (paused) current.hidePopover();
    else return covers?.add(() => {
      current.hidePopover();
      focus();
    });
  });
</script>

<button bind:this={button} type="button" class={{ rail }} data-story-sound={!rail || undefined}
  aria-label={rail ? soundscape.muted ? "Sound (muted)" : "Sound" : undefined}
  data-ping={rail ? "hud:sound" : "story:sound"} popovertarget={mixer}>
  {#if rail}
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 9h4l5-4v14l-5-4H3z" />
      <path d={soundscape.muted ? "M16 9l6 6m0-6-6 6" : "M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"} />
    </svg>
  {:else}
    {soundscape.muted ? "Muted" : "Sound"}
  {/if}
</button>
<div data-table-modal tabindex="-1" popover="auto" id={mixer} onbeforetoggle={event => {
  open = event.newState === "open" ? event.currentTarget : undefined;
  if (open) onopen?.();
}}>
  <AudioMixer />
</div>

<style>
  button { cursor: pointer; background: var(--surface-chrome); }
  button:not(.rail) { padding: var(--space-2) var(--space-3); }
  .rail { display: grid; place-items: center; width: var(--tool-width); height: var(--touch-target, 2.5rem); }
  .rail { border-left: 1px solid var(--border-strong); }
  button:hover { color: var(--signal-attention); }
  svg { width: 1.25rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  /* The mixer drops from the button that opened it, or rises where there is no room below. */
  [popover] { inset: auto; margin: var(--space-2) 0; position-area: block-end span-inline-end; position-try-fallbacks: flip-block; width: 26rem; box-shadow: var(--shadow-document); pointer-events: auto; }
</style>
