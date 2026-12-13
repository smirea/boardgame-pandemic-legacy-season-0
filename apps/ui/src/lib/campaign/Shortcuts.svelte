<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { HotkeysModal, Scrim, type HotkeySection } from "@stefan.inc/boardgame-engine/svelte";
  import { tick } from "svelte";
  import { tableInspection } from "#lib/game/tableFocus.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  let { live, railSelector, onclose }: { live?: HTMLElement; railSelector?: string; onclose: () => void } = $props();
  const inspection = tableInspection(() => true, undefined, {
    prefer: () => {
      if (!railSelector) return false;
      const opener = live?.querySelector<HTMLElement>(`nav[aria-label='Table talk'] > button${railSelector}:enabled:not([inert] *)`);
      // A disconnect or a new cover may retire the tools while the map layer stays mounted.
      const next = opener ?? live?.querySelector<HTMLElement>('[data-deck-action]:enabled:not([inert] *), [data-vote-return]:not([inert] *)');
      next?.focus({ preventScroll: true });
      return true;
    },
  });

  export function refocus() {
    void tick().then(() => inspection.element?.focus({ preventScroll: true }));
  }

  const guide = getGuide();
  const sections: HotkeySection[] = $derived([
    {
      heading: "Turn & story",
      rows: [
        { keys: ["Space"], label: "Next line, begin turn, draw or end spent actions" },
        { keys: ["Z"], label: "Undo the last reversible play on your turn" },
        { keys: ["Esc"], label: "Close the top sheet or step aside to the board" },
        { keys: ["Right-click"], label: "Back up one step in an order or clear a pin" },
      ],
    },
    {
      heading: "Map & table talk",
      rows: [
        { keys: ["Click city"], label: "Travel to a marked city or see local actions" },
        { keys: ["Click piece"], label: guide?.campaign() && guide.disclosed("treat")
          ? "Neutralize a local agent, treat a cube or select a van"
          : "Neutralize a local agent or select a van" },
        { keys: ["Hover", "Focus"], label: "See City card orders or inspect a portrait" },
        { keys: ["Arrows", "Letters"], label: "Aim at a city while the map has focus" },
        { keys: ["G"], label: "Ping the map or element at your pointer" },
        { keys: ["D"], label: "Draw on the map" },
        { keys: ["E"], label: "Erase your own marks" },
        { keys: ["/"], label: "Open room chat in a shared room" },
      ],
    },
    {
      heading: "Reference",
      rows: [
        { keys: ["?"], label: "Show or hide this sheet" },
        { keys: ["⌥⌘ Click"], label: "Give feedback on what you point at" },
      ],
    },
  ]);
</script>

<Scrim bind:element={inspection.element} label="Keyboard shortcuts" kind="top" {onclose} clickaway rise>
  <div class="type">
    <HotkeysModal {sections} {onclose} {@attach feedback("Shortcuts")} />
  </div>
</Scrim>

<style>
  .type {
    display: contents;
    --bge-hotkeys-width: 40rem;
    --bge-hotkeys-max-height: 52rem;
    --bge-hotkeys-title-size: var(--font-size-overlay-title);
    --bge-hotkeys-heading-size: var(--font-size-label);
    --bge-hotkeys-key-size: var(--font-size-control);
    --bge-hotkeys-label-size: var(--font-size-body);
  }
</style>
