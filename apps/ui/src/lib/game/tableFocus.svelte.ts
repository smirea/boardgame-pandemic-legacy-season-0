import { tick } from "svelte";

type RestoreOptions = {
  returnButton?: () => HTMLElement | undefined;
  prefer?: () => boolean | undefined;
  fallback?: () => void;
};

export function restoreTrigger(origin: Element | null | undefined, options: RestoreOptions = {}) {
  const focus = document.activeElement;
  if (focus !== document.body && !focus?.closest("[inert]") && focus !== options.returnButton?.()) return;
  if (options.prefer?.()) return;
  if (origin instanceof HTMLElement && origin.isConnected && !origin.closest("[inert]")) {
    origin.focus({ preventScroll: true });
  }
  const restored = document.activeElement;
  if (restored === document.body || restored?.closest("[inert]") || restored === options.returnButton?.()) options.fallback?.();
}

export function rememberVote(root: () => HTMLElement | undefined, ballot: () => unknown, preventScroll = true) {
  $effect.pre(() => {
    ballot();
    const panel = root();
    const origin = document.activeElement;
    if (!panel || !origin || !panel.contains(origin) || !origin.closest(".votes, [data-vote], [data-withdraw]")) return;
    void tick().then(() => {
      const focus = document.activeElement;
      if (!panel.isConnected || (focus !== document.body && !(focus === origin && origin.matches(":disabled")))) return;
      const available = (selector: string) =>
        panel.querySelector<HTMLElement>(`${selector}:not([inert], [hidden], [inert] *, [hidden] *)`);
      const next = available("[data-withdraw]:enabled") ??
        available(":is([data-vote]:checked, button[data-vote][data-briefing-step]):enabled") ??
        available("button[data-vote]:enabled") ??
        available("[data-vote-return]");
      next?.focus({ preventScroll });
    });
  });
}

export function rememberTrigger(open: () => boolean, options?: RestoreOptions) {
  const active = $derived(open());
  const trigger = { current: null as Element | null };
  $effect.pre(() => {
    if (!active) return;
    trigger.current ??= document.activeElement;
    const campaign = trigger.current?.closest("[data-choreography]");
    return () => {
      const origin = trigger.current;
      trigger.current = null;
      void tick().then(() => {
        if (!campaign || campaign.isConnected) restoreTrigger(origin, options);
      });
    };
  });
  return trigger;
}

export function tableInspection(open: () => boolean | string | undefined, aiming: () => boolean = () => false, options?: RestoreOptions) {
  const trigger = rememberTrigger(() => !!open(), options);
  const visible = $derived(!aiming() && open());
  const dialog = $state({
    element: null as HTMLElement | null,
    get trigger() { return trigger.current; },
    set trigger(next: Element | null) { trigger.current = next; },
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
