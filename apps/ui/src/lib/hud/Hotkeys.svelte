<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { HotkeysModal } from "@stefan.inc/boardgame-engine/svelte";
  import type { HotkeySection } from "@stefan.inc/boardgame-engine/svelte";

  let { onclose }: { onclose: () => void } = $props();

  const sections: HotkeySection[] = [
    {
      heading: "Map & table",
      rows: [
        { keys: ["W A S D", "Arrows"], label: "Pan the map" },
        { keys: ["R"], label: "Fit the whole map in view" },
        { keys: ["Hold F", "Drag"], join: "+", label: "Draw on the map" },
        { keys: ["E"], label: "Toggle eraser when drawings are on the map" },
        { keys: ["Tab"], label: "Ping the map or element at your pointer" },
      ],
    },
    {
      heading: "Turn & operatives",
      rows: [
        { keys: ["Space"], label: "Advance turn (check surveillance, draw, end actions)" },
        { keys: ["Z"], label: "Undo last reversible action" },
        { keys: ["1 – 4"], label: "Switch operative seat view" },
        { keys: ["Esc", "Right-click"], label: "Cancel selection, exit eraser, or close panel" },
      ],
    },
    {
      heading: "Reference & audio",
      rows: [
        { keys: ["Hold O"], label: "Show printed original scans in-place" },
        { keys: ["M"], label: "Mute or unmute table audio" },
        { keys: ["?"], label: "Show or hide keyboard shortcuts" },
        { keys: ["⌥⌘ Click"], label: "Give feedback on any element" },
      ],
    },
  ];
</script>

<HotkeysModal {sections} {onclose} {@attach feedback("Keyboard shortcuts", () => undefined)} />
