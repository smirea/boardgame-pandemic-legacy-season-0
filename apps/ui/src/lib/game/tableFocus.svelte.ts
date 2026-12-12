import { tick } from "svelte";

export function rememberTrigger(open: () => boolean, returnButton?: () => HTMLElement | undefined) {
  const active = $derived(open());
  $effect.pre(() => {
    if (!active) return;
    const origin = document.activeElement;
    return () => {
      void tick().then(() => {
        const focus = document.activeElement;
        if (origin instanceof HTMLElement && origin.isConnected && !origin.closest("[inert]") &&
            (focus === document.body || focus?.closest("[inert]") || focus === returnButton?.())) {
          origin.focus({ preventScroll: true });
        }
      });
    };
  });
}

export function tableInspection(open: () => boolean | string | undefined, aiming: () => boolean = () => false) {
  rememberTrigger(() => !!open());
  const visible = $derived(!aiming() && open());
  const dialog = $state<{ element: HTMLElement | null }>({ element: null });
  $effect(() => {
    const surface = dialog.element;
    if (!visible || !surface) return;
    surface.inert = false;
    (surface.querySelector<HTMLElement>("[data-table-focus]:enabled") ?? surface).focus({ preventScroll: true });
    return () => { surface.inert = true; };
  });
  return dialog;
}
