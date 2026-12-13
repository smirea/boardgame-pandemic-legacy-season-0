import { tick } from "svelte";

type RestoreOptions = {
  returnButton?: () => HTMLElement | undefined;
  fallback?: () => void;
};

export function restoreTrigger(origin: Element | null | undefined, options: RestoreOptions = {}) {
  const focus = document.activeElement;
  if (focus !== document.body && !focus?.closest("[inert]") && focus !== options.returnButton?.()) return;
  if (origin instanceof HTMLElement && origin.isConnected && !origin.closest("[inert]")) {
    origin.focus({ preventScroll: true });
  }
  if (document.activeElement === document.body) options.fallback?.();
}

export function rememberTrigger(open: () => boolean, options?: RestoreOptions) {
  const active = $derived(open());
  const trigger = { current: null as Element | null };
  $effect.pre(() => {
    if (!active) return;
    trigger.current ??= document.activeElement;
    return () => {
      const origin = trigger.current;
      trigger.current = null;
      void tick().then(() => restoreTrigger(origin, options));
    };
  });
  return trigger;
}

export function tableInspection(open: () => boolean | string | undefined, aiming: () => boolean = () => false) {
  const trigger = rememberTrigger(() => !!open());
  const visible = $derived(!aiming() && open());
  const dialog = $state({
    element: null as HTMLElement | null,
    get trigger() { return trigger.current; },
    takeTrigger() {
      const origin = trigger.current;
      trigger.current = null;
      return origin;
    },
  });
  $effect(() => {
    const surface = dialog.element;
    if (!visible || !surface) return;
    surface.inert = false;
    (surface.querySelector<HTMLElement>("[data-table-focus]:enabled") ?? surface).focus({ preventScroll: true });
    return () => { surface.inert = true; };
  });
  return dialog;
}
