<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { HotkeysModal, modalFocus, Scrim, type HotkeySection } from "@stefan.inc/boardgame-engine/svelte";
  import { tick } from "svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  let { onclose }: { onclose: () => void } = $props();
  const inspection = modalFocus(() => true);

  export function refocus() {
    void tick().then(() => inspection.element?.focus({ preventScroll: true }));
  }

  const guide = getGuide();
  const sections: HotkeySection[] = $derived([
    {
      heading: "Turn & story",
      rows: [
        { keys: ["Space"], label: "Advance the sequence, begin a turn, draw or end spent actions" },
        { keys: ["Z"], label: "Undo the last reversible play on your turn" },
        { keys: ["Esc"], label: "Close the top sheet or step aside to the board" },
        { keys: ["Right-click"], label: "Back up one step in an order" },
      ],
    },
    {
      heading: "Map & table talk",
      rows: [
        { keys: ["Click city"], label: "Travel to a marked city or see local actions" },
        { keys: ["Click piece"], label: guide?.campaign() && guide.disclosed("treat")
          ? "Neutralize a local agent, treat a cube or select a van"
          : "Neutralize a local agent or select a van" },
        { keys: ["Hover", "Hold"], label: "Inspect cards, portraits, orders and piles" },
        { keys: ["Tap city"], label: "Choose an order, or finish an order already aimed" },
        { keys: ["Tab"], label: "Ping the map or element at your pointer" },
        { keys: ["Wheel", "Pinch"], label: "Zoom the map" },
        { keys: ["Drag", "WASD", "Arrows"], label: "Pan the zoomed map" },
        { keys: ["R"], label: "Fit the map to the table" },
        { keys: ["F"], label: "Draw on the map" },
        { keys: ["E"], label: "Toggle the eraser when you have drawings. Click the active eraser to clear yours." },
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
  }
</style>
