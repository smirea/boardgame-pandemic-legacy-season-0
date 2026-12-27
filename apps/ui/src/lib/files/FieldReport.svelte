<script lang="ts">
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { operation } from "./documents.ts";

  let { palette, number, stamp }: {
    palette: Palette;
    number: number;
    stamp?: "File" | "Destroy" | "Select";
  } = $props();
  const item = $derived(operation(number));
</script>

<PaperSheet {palette} stock={number % 2 === 0 ? "margin" : "security"} seed={number} crease elevated>
  <span class="copy">
    <span class="caption">Operations {number}</span>
    <strong>Field report</strong>
    <span class="copytext">{item.text.slice(item.text.indexOf("\n") + 1)}</span>
    {#if stamp === "Select"}
      <span class="pick">Select {number}</span>
    {:else if stamp}
      {#key stamp}<span data-response class={['stamp', { discard: stamp === "Destroy" }]}>{stamp}</span>{/key}
    {/if}
  </span>
</PaperSheet>

<style>
  .copy {
    display: flex; flex-direction: column; align-items: stretch; height: 100%; min-height: 32rem;
    padding: var(--space-6); text-align: left; font-size: var(--font-size-body); font-family: var(--font-typewriter);
  }
  .caption { font-size: var(--font-size-label); color: var(--ink-paper-muted); text-transform: uppercase; letter-spacing: 0.12em; }
  strong {
    font-family: var(--font-display); text-transform: uppercase; font-size: var(--font-size-display); font-weight: 700; line-height: 1.15;
    border-bottom: 0.2rem double; padding-bottom: var(--space-2); margin-bottom: var(--space-3);
  }
  .copytext { white-space: pre-line; line-height: 1.25; margin-bottom: var(--space-3); }
  .stamp, .pick { margin-top: auto; align-self: end; font-weight: 700; padding: var(--space-1) var(--space-4); }
  .pick { background: var(--surface-saffron); color: var(--ink-paper); }
  .stamp { text-transform: uppercase; color: var(--ink-stamp-neutral); transform: rotate(-5deg); border: 0.2rem double; letter-spacing: 0.12em; }
  .discard { color: var(--ink-stamp-soviet); transform: rotate(4deg); }
</style>
