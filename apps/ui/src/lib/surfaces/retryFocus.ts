export function ownsRetryFocus(element: HTMLElement | undefined) {
  return !!element && document.activeElement === element && !element.closest("[inert], dialog:not([open])");
}

export function retryFocus() {
  let owner: HTMLElement | undefined;

  function clear() {
    owner?.removeEventListener("blur", clear);
    owner = undefined;
  }

  return {
    clear,
    // The loading branch removes Retry. Keep focus on a stable part of this surface.
    start(button: HTMLButtonElement, destination: HTMLElement) {
      if (document.activeElement !== button) return;
      destination.focus({ preventScroll: true });
      if (document.activeElement !== destination) return;
      owner = destination;
      destination.addEventListener("blur", clear, { once: true });
    },
    restore(button: HTMLButtonElement) {
      if (ownsRetryFocus(owner)) {
        button.focus({ preventScroll: true });
      }
      clear();
    },
  };
}
