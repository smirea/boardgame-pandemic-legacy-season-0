import { createTabletopKeyHandler, DEFAULT_MODAL_SELECTOR, pressShortcut } from "@stefan.inc/boardgame-engine/browser";

export function gameKeys(
  scope: () => HTMLElement | undefined,
  options: { help?: () => void; notify?: (hint: string) => void } = {},
) {
  const keys = createTabletopKeyHandler({
    modalSelector: `${DEFAULT_MODAL_SELECTOR}, [data-order-sheet], dialog:modal`,
    onToggleHotkeys: options.help,
    onUndo() {
      const root = scope();
      return !!root && pressShortcut(root, "Z");
    },
    // The engine's onAdvance defers to focused buttons. Only the declared sequence step owns Space here.
    onKey(event) {
      if (event.key !== " ") return;
      const root = scope();
      if (!root) return;
      event.preventDefault();
      if (pressShortcut(root, "Space")) return;
      const hint = root.querySelector<HTMLElement>("[data-idle-hint]:not([inert] *)")?.dataset.idleHint;
      if (hint) options.notify?.(hint);
    },
  });
  return (event: KeyboardEvent) => {
    if (!event.repeat) keys.onkeydown(event);
  };
}
