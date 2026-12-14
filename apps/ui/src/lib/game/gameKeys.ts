import { createTabletopKeyHandler, DEFAULT_MODAL_SELECTOR, isModalOpen, isTyping, pressShortcut } from "@stefan.inc/boardgame-engine/browser";

export function gameKeys(
  scope: () => HTMLElement | undefined,
  options: { pan?: (key: string) => boolean | undefined; fitMap?: () => void; help?: () => void; notify?: (hint: string) => void } = {},
) {
  const modalSelector = `${DEFAULT_MODAL_SELECTOR}, [data-order-sheet], dialog:modal`;
  const keys = createTabletopKeyHandler({
    modalSelector,
    onFitMap() {
      if (document.activeElement instanceof HTMLInputElement) return;
      if (scope() && !isModalOpen(modalSelector)) options.fitMap?.();
    },
    onToggleHotkeys: options.help,
    onUndo() {
      if (document.activeElement instanceof HTMLInputElement) return false;
      const root = scope();
      return !!root && pressShortcut(root, "Z");
    },
    // The engine's onAdvance defers to focused buttons. Only the declared sequence step owns Space here.
    onKey(event) {
      if (event.target instanceof HTMLInputElement) return;
      if (scope() && options.pan?.(event.key.toLowerCase())) {
        event.preventDefault();
        return;
      }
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
    if (event.repeat) {
      if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLInputElement || isTyping(event) || isModalOpen(modalSelector)) return;
      if (scope() && options.pan?.(event.key.toLowerCase())) event.preventDefault();
      return;
    }
    keys.onkeydown(event);
  };
}
