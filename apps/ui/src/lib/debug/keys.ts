import { DEBUG_ENDPOINTS } from "./catalog.ts";

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function stepItem<T>(items: readonly T[], current: T, delta: -1 | 1): T {
  const index = items.indexOf(current);
  if (index === -1) return items[0]!;
  return items[(index + delta + items.length) % items.length]!;
}

const WORKBENCH_ROUTES: readonly string[] = ["/debug", ...DEBUG_ENDPOINTS.map((endpoint) => endpoint.href)];

export function adjacentWorkbenchRoute(pathname: string, delta: -1 | 1): string {
  const normalized = pathname.replace(/\/$/, "") || "/";
  return stepItem(WORKBENCH_ROUTES, normalized, delta);
}
