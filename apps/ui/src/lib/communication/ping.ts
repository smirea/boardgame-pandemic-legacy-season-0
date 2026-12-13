import {
  DEFAULT_MODAL_SELECTOR,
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
