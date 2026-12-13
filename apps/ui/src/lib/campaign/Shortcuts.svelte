<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { HotkeysModal, Scrim, type HotkeySection } from "@stefan.inc/boardgame-engine/svelte";
  import { tableInspection } from "#lib/game/tableFocus.svelte.ts";

  let { chatOrigin, onclose }: { chatOrigin?: HTMLElement; onclose: () => void } = $props();
  const inspection = tableInspection(() => true, undefined, {
    prefer: () => {
      const opener = chatOrigin?.querySelector<HTMLElement>("[aria-keyshortcuts='/']:not([inert] *)");
      opener?.focus({ preventScroll: true });
      return document.activeElement === opener;
    },
  });

  const sections: HotkeySection[] = [
    {
      heading: "Turn & story",
      rows: [
        { keys: ["Space"], label: "Next line, begin turn, draw or end spent actions" },
        { keys: ["Z"], label: "Undo the last action" },
        { keys: ["Esc"], label: "Close the top sheet or step aside to the board" },
      ],
    },
    {
      heading: "Map & table talk",
      rows: [
        { keys: ["Arrows", "Letters"], label: "Aim at a city while the map has focus" },
        { keys: ["G"], label: "Ping the map" },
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
  ];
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
