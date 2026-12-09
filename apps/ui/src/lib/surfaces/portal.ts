import type { Attachment } from "svelte/attachments";

export type TopLayerAlign = "left" | "right" | "center";
export type TopLayerPlacement = "bottom" | "top";

const VIEWPORT_MARGIN = 12;
const ANCHOR_GAP = 8;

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
    gap?: number;
  } = {},
): Attachment<HTMLElement> {
  return (node) => {
    node.setAttribute("popover", "manual");
    node.setAttribute("data-top-layer", "anchored");
    openPopover(node);

    const align = options.align ?? "left";
    const preferred = options.placement ?? "bottom";
    const gap = options.gap ?? ANCHOR_GAP;

    const place = () => {
      const anchor = getAnchor();
      if (!anchor) return;
      const a = anchor.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      let left =
        align === "right"
          ? a.right - box.width
          : align === "center"
            ? a.left + a.width / 2 - box.width / 2
            : a.left;
      left = Math.max(VIEWPORT_MARGIN, Math.min(vw - box.width - VIEWPORT_MARGIN, left));

      let top = preferred === "top" ? a.top - box.height - gap : a.bottom + gap;
      if (preferred === "bottom" && top + box.height > vh - VIEWPORT_MARGIN && a.top - box.height - gap >= VIEWPORT_MARGIN) {
        top = a.top - box.height - gap;
      } else if (preferred === "top" && top < VIEWPORT_MARGIN && a.bottom + gap + box.height <= vh - VIEWPORT_MARGIN) {
        top = a.bottom + gap;
      }
      top = Math.max(VIEWPORT_MARGIN, Math.min(vh - box.height - VIEWPORT_MARGIN, top));

      node.style.left = `${Math.round(left)}px`;
      node.style.top = `${Math.round(top)}px`;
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

/** Coordinates a single active hover/pinned inspection slip so two slips never overlap on screen. */
let activeSlipDismiss: (() => void) | null = null;

export function claimActiveSlip(dismiss: () => void) {
  if (activeSlipDismiss && activeSlipDismiss !== dismiss) {
    activeSlipDismiss();
  }
  activeSlipDismiss = dismiss;
}

export function releaseActiveSlip(dismiss: () => void) {
  if (activeSlipDismiss === dismiss) activeSlipDismiss = null;
}

/**
 * Promotes a centered floating proof/dialog overlay (e.g. `ScanPeek`) into the browser's Top Layer
 * so rotated tabletop surfaces can never clip or occlude it.
 */
export function centeredTopLayer(): Attachment<HTMLElement> {
  return (node) => {
    node.setAttribute("popover", "manual");
    node.setAttribute("data-top-layer", "centered");
    openPopover(node);
    return () => closePopover(node);
  };
}
