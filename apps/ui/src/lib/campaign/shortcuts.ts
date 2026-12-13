import { isModalOpen, isTyping } from "@stefan.inc/boardgame-engine/browser";
import type { HotkeySection } from "@stefan.inc/boardgame-engine/svelte";

export const SHORTCUTS: readonly HotkeySection[] = [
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

const DECLARED: Record<string, string> = { " ": "Space", z: "Z" };
const OWNS_SPACE = 'button, a[href], input, select, summary, [role="application"]';

function reserved(event: KeyboardEvent) {
  return event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.ctrlKey ||
    event.altKey || isTyping(event);
}

export function opensShortcuts(event: KeyboardEvent) {
  return event.key === "?" && !reserved(event);
}

// The control on screen stays the only path to its command. A key presses whichever one declares it.
export function pressDeclared(event: KeyboardEvent, table: ParentNode) {
  const name = DECLARED[event.key.toLowerCase()];
  if (!name || reserved(event) || isModalOpen()) return false;
  // A spent order keeps focus and Enter still explains it. Space moves on.
  const focused = event.target instanceof Element ? event.target.closest(OWNS_SPACE) : null;
  if (name === "Space" && focused && focused.ariaDisabled !== "true") return false;
  const control = table.querySelector<HTMLElement>(
    `[aria-keyshortcuts~="${name}"]:not(:disabled, [aria-disabled="true"], [inert] *, [hidden] *)`,
  );
  if (!control) return false;
  event.preventDefault();
  control.click();
  return true;
}
