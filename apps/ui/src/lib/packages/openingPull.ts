type Grip = {
  pointer: number;
  button: HTMLButtonElement;
  object: HTMLElement;
  x: number;
  y: number;
  moved: boolean;
  tap: boolean;
};

export function openingPull(onready: (object?: HTMLElement) => void) {
  let grip: Grip | undefined;
  let tap: HTMLButtonElement | undefined;

  function start(event: PointerEvent) {
    if (grip || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
    const tray = event.target.closest<HTMLElement>("[data-lift]");
    const direct = event.target.closest<HTMLButtonElement>("button[data-pull]:enabled");
    const button = direct ?? tray?.querySelector<HTMLButtonElement>("button[data-pull]:enabled");
    if (!button) return;
    if (!direct) event.preventDefault();
    button.focus({ preventScroll: true });
    button.setPointerCapture(event.pointerId);
    grip = {
      pointer: event.pointerId, button, object: tray ?? button,
      x: event.clientX, y: event.clientY, moved: false, tap: !!direct,
    };
  }

  function move(event: PointerEvent) {
    if (event.pointerId !== grip?.pointer) return;
    const dx = event.clientX - grip.x;
    const up = grip.y - event.clientY;
    const distance = Math.hypot(dx, up);
    if (distance >= 5) grip.moved = true;
    if (!grip.moved) return;
    const kind = grip.button.dataset.pull;
    const progress = kind === "lift" ? up / 56 : kind === "tab" ? (dx + up) / 64 : distance / 40;
    grip.object.style.setProperty("--pull", String(Math.min(1, Math.max(0, progress))));
    grip.object.dataset.pulling = "";
    onready(progress >= 1 ? grip.object : undefined);
    return progress >= 1;
  }

  function cancel() {
    tap = undefined;
    if (!grip) return;
    const { button, pointer, object } = grip;
    grip = undefined;
    object.style.removeProperty("--pull");
    delete object.dataset.pulling;
    onready();
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
  }

  function release(event: PointerEvent) {
    if (event.pointerId !== grip?.pointer) return;
    const { button } = grip;
    const commit = move(event);
    const clicked = !grip.moved && grip.tap;
    cancel();
    if (button.closest("[inert]")) return;
    if (clicked) tap = button;
    else if (commit) button.click();
  }

  function interrupt(event: PointerEvent) {
    if (event.pointerId === grip?.pointer) cancel();
  }

  function escape(event: KeyboardEvent) {
    if (!grip || event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    cancel();
  }

  function click(event: MouseEvent) {
    const target = event.target instanceof Element && event.target.closest("button[data-pull]");
    if (!target) return;
    // A double-click on the handle can land on the tab underneath it.
    const blocked = event.detail && (target !== tap || event.detail > 1);
    tap = undefined;
    if (blocked || grip) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return { start, move, release, cancel, interrupt, escape, click };
}
