import {
  DEFAULT_MODAL_SELECTOR,
  topModal,
  type UiPingDomOptions,
} from "@stefan.inc/boardgame-engine/browser";

export const PING_MODAL_SELECTOR = `:is(${DEFAULT_MODAL_SELECTOR}, .campaign > .cover:not(.aside)):not([inert], [inert] *)`;

export const PING_ALWAYS_REACHABLE_SELECTOR =
  "[data-ping-always-reachable]:not([inert], [inert] *), .campaign:not(:has([data-table-modal]:popover-open)) > :is(.peek, .votes):not([inert])";

export const PING_DOM_OPTIONS: UiPingDomOptions = {
  boardSelector: ".desk canvas, .map-ink",
  ignoreBoardSelector: "[data-no-board-ping], .ring",
  modalSelector: PING_MODAL_SELECTOR,
  alwaysReachableSelector: PING_ALWAYS_REACHABLE_SELECTOR,
};

// While inspecting the board, the inert cover still has measurable targets. Scope
// painting to the live table without treating it as a modal for map hit testing.
export const PING_VIEW_OPTIONS: UiPingDomOptions = {
  ...PING_DOM_OPTIONS,
  modalSelector: `${PING_MODAL_SELECTOR}, .campaign > .scope > .base:not([inert])`,
};

function splitTokens(raw: string | undefined): string[] {
  return raw ? raw.split(/\s+/).filter(Boolean) : [];
}

/** Collects semantic UI ping targets for an element (such as keyboard focus), respecting active modals and inert trees. */
export function targetsForElement(
  element: Element | null,
  options: UiPingDomOptions = PING_DOM_OPTIONS,
): string[] {
  if (!(element instanceof Element) || element.closest("[inert]")) return [];
  const modal = topModal(options.modalSelector);
  const alwaysReachable = options.alwaysReachableSelector ?? PING_ALWAYS_REACHABLE_SELECTOR;
  if (modal && !modal.contains(element) && !element.closest(alwaysReachable)) return [];

  const maxTargets = options.maxTargets ?? 8;
  const targets: string[] = [];
  const seen = new Set<string>();
  const add = (value: string) => {
    if (value && !seen.has(value)) {
      seen.add(value);
      targets.push(value);
    }
  };

  for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
    if (!(node instanceof HTMLElement)) continue;
    const exact = node.dataset["ping"];
    if (exact) add(exact);
    for (const token of splitTokens(node.dataset["pingGroup"])) add(token);
    if (targets.length > 0) {
      for (const token of splitTokens(node.dataset["pingFallback"])) add(token);
    }
  }

  return targets.slice(0, maxTargets);
}
