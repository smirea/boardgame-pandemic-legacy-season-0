import type { Attachment } from "svelte/attachments";
import { pxToRem, spacePx, type SpaceName } from "#lib/design/tokens.ts";

export type TopLayerAlign = "left" | "right" | "center";
export type TopLayerPlacement = "bottom" | "top" | "left" | "beside";

const VIEWPORT_MARGIN: SpaceName = "3";
const ANCHOR_GAP: SpaceName = "2";

function openPopover(node: HTMLElement) {
  if ("showPopover" in node && typeof node.showPopover === "function") {
    try {
      if (!node.matches(":popover-open")) node.showPopover();
    } catch {
      // Fallback: fixed positioning at --z-tooltip still applies if popover is unsupported.
    }
  }
}

function closePopover(node: HTMLElement) {
  if ("hidePopover" in node && typeof node.hidePopover === "function") {
    try {
      if (node.matches(":popover-open")) node.hidePopover();
    } catch {
      // Ignore already-closed state.
    }
  }
}

/**
 * Promotes a floating popover/tooltip into the browser's native Top Layer (`popover="manual"`)
 * and anchors it to `getAnchor()` in viewport coordinates with automatic edge flipping and clamping.
 *
 * Immune to CSS stacking contexts created by rotated `PaperSheet` transforms or `overflow: clip`.
 */
export function anchoredTopLayer(
  getAnchor: () => HTMLElement | null | undefined,
  options: {
    align?: TopLayerAlign;
    placement?: TopLayerPlacement;
    gap?: SpaceName;
  } = {},
): Attachment<HTMLElement> {
  return (node) => {
    node.setAttribute("popover", "manual");
    node.setAttribute("data-top-layer", "anchored");
    openPopover(node);

    const align = options.align ?? "left";
    const preferred = options.placement ?? "bottom";
    const gapToken = options.gap ?? ANCHOR_GAP;

    const place = () => {
      const anchor = getAnchor();
      if (!anchor) return;
      const gap = spacePx(gapToken);
      const viewportMargin = spacePx(VIEWPORT_MARGIN);
      const a = anchor.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const onLeft = a.left > vw - a.right;
      if (preferred === "beside") {
        node.style.setProperty("--anchor-edge", onLeft ? "100%" : "0%");
        node.style.setProperty("--anchor-bottom", pxToRem(a.bottom));
        node.style.setProperty("--anchor-room", pxToRem(Math.max(a.left, vw - a.right) - gap - viewportMargin));
      }
      const box = node.getBoundingClientRect();
      let left =
        align === "right"
          ? a.right - box.width
          : align === "center"
            ? a.left + a.width / 2 - box.width / 2
            : a.left;
      let top = preferred === "top" ? a.top - box.height - gap : a.bottom + gap;
      if (preferred === "beside") {
        left = onLeft ? a.left - box.width - gap : a.right + gap;
        top = Math.min(a.bottom - box.height, a.top + (a.height - box.height) / 2);
      } else if (preferred === "left" && a.left - box.width - gap >= viewportMargin) {
        left = a.left - box.width - gap;
        top = a.top + (a.height - box.height) / 2;
      } else if (preferred !== "top" && top + box.height > vh - viewportMargin && a.top - box.height - gap >= viewportMargin) {
        top = a.top - box.height - gap;
      } else if (preferred === "top" && top < viewportMargin && a.bottom + gap + box.height <= vh - viewportMargin) {
        top = a.bottom + gap;
      }
      left = Math.max(viewportMargin, Math.min(vw - box.width - viewportMargin, left));
      top = Math.max(viewportMargin, Math.min(vh - box.height - viewportMargin, top));

      node.style.left = pxToRem(Math.round(left));
      node.style.top = pxToRem(Math.round(top));
    };

    const raf = requestAnimationFrame(place);
    place();
    const ro = new ResizeObserver(place);
    ro.observe(node);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      closePopover(node);
    };
  };
}

let activeSlip: {
  dismiss: () => void;
  popover?: HTMLElement;
  observer?: MutationObserver;
} | null = null;

export function hasActiveSlip() {
  return activeSlip !== null;
}

function escapeInspection(event: KeyboardEvent) {
  if (!activeSlip || event.key !== "Escape" || event.defaultPrevented) return;
  const { popover, dismiss } = activeSlip;
  if (popover && (popover.closest("[inert]") || !popover.checkVisibility({ visibilityProperty: true }))) {
    dismiss();
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (!event.repeat) dismiss();
}

export function claimActiveSlip(dismiss: () => void, popover?: HTMLElement) {
  if (popover?.closest("[inert]")) {
    dismiss();
    return;
  }
  if (activeSlip) {
    activeSlip.observer?.disconnect();
    if (activeSlip.dismiss !== dismiss) activeSlip.dismiss();
  }
  activeSlip = { dismiss, popover };
  if (popover) {
    // A manual popover stays in the top layer when a cover makes its table inert.
    const observer = new MutationObserver(() => {
      if (popover.closest("[inert]")) dismiss();
    });
    for (let parent = popover.parentElement; parent; parent = parent.parentElement) {
      observer.observe(parent, { attributeFilter: ["inert"] });
    }
    activeSlip.observer = observer;
  }
  window.addEventListener("keydown", escapeInspection, true);
}

export function releaseActiveSlip(dismiss: () => void) {
  if (activeSlip?.dismiss !== dismiss) return;
  activeSlip.observer?.disconnect();
  activeSlip = null;
  window.removeEventListener("keydown", escapeInspection, true);
}

export function centeredTopLayer(): Attachment<HTMLElement> {
  return (node) => {
    node.setAttribute("popover", "manual");
    node.setAttribute("data-top-layer", "centered");
    openPopover(node);
    return () => closePopover(node);
  };
}
