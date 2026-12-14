<script lang="ts" module>
  import { topModal } from "@stefan.inc/boardgame-engine/browser";
  import { ImageAssetError } from "./identity.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  // Most canvases sit inside fitting, voting or inspection buttons. Give the
  // active surface one independent retry, outside those controls.
  const failed = new Map<HTMLCanvasElement, () => void>();
  let observer: MutationObserver | undefined;
  let notice: HTMLDivElement | undefined;
  let origin: HTMLElement | undefined;

  function activeScope() {
    return document.activeElement?.closest("dialog:modal") ?? topModal("dialog:modal") ?? document.body;
  }

  function visibleIn(scope: Element, element: HTMLElement) {
    const blocked = element instanceof HTMLCanvasElement ? "[inert]:not([data-replay-cover])" : "[inert]";
    return scope.contains(element) && !element.closest(blocked) && element.checkVisibility({ visibilityProperty: true });
  }

  function firstFailure(scope: Element) {
    for (const canvas of failed.keys()) if (visibleIn(scope, canvas)) return canvas;
  }

  export function retryDrawings() {
    const scope = activeScope();
    for (const [canvas, retry] of failed) {
      if (visibleIn(scope, canvas)) retry();
    }
  }

  // Reduced motion still gives visibility changes a one-millisecond transition.
  function afterTransition(event: TransitionEvent) {
    if (event.propertyName === "visibility") updateNotice();
  }

  function updateNotice() {
    if (!failed.size) {
      observer?.disconnect();
      observer = undefined;
      document.removeEventListener("transitionend", afterTransition, true);
    }
    const scope = activeScope();
    if (!firstFailure(scope)) {
      if (notice?.contains(document.activeElement) && origin && visibleIn(scope, origin)) {
        origin.focus({ preventScroll: true });
      }
      notice?.remove();
      notice = origin = undefined;
      return;
    }
    if (notice?.parentElement === scope) return;
    notice?.remove();
    origin = undefined;
    notice = document.createElement("div");
    notice.className = "portrait-recovery";
    const message = document.createElement("span");
    message.setAttribute("role", "alert");
    message.textContent = "Portrait or wardrobe art unavailable";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Retry artwork";
    button.onclick = retryDrawings;
    button.onfocus = event => {
      if (event.relatedTarget instanceof HTMLElement && event.relatedTarget !== document.body && visibleIn(scope, event.relatedTarget)) {
        origin = event.relatedTarget;
      } else if (!origin || !visibleIn(scope, origin)) {
        const canvas = firstFailure(scope);
        origin = canvas?.closest(".playback")?.querySelector<HTMLInputElement>('.bge-transport input[type="range"]')
          ?? canvas?.closest("button") ?? undefined;
      }
    };
    notice.append(message, button);
    scope.prepend(notice);
  }

  function markMissing(canvas: HTMLCanvasElement, palette: Palette) {
    const ctx = canvas.getContext("2d")!;
    ctx.reset();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    const radius = Math.min(canvas.width, canvas.height) * 0.16;
    ctx.strokeStyle = palette.stampInk.soviet;
    ctx.lineWidth = radius / 3;
    ctx.moveTo(-radius, -radius);
    ctx.lineTo(radius, radius);
    ctx.moveTo(-radius, radius);
    ctx.lineTo(radius, -radius);
    ctx.stroke();
  }

  export function loadDrawing<T>(canvas: HTMLCanvasElement, palette: Palette, load: () => Promise<T>, paint: (image: T) => void) {
    let mounted = true;
    let pending = false;
    let failure = $state.raw<ImageAssetError>();
    // A different fitting or a travel reveal can restore the same plate.
    $effect(() => {
      if (failure?.recovered) draw();
    });
    function clear() {
      if (!failed.delete(canvas)) return;
      canvas.removeAttribute("data-missing-art");
      updateNotice();
    }
    function draw() {
      if (pending) return;
      pending = true;
      void load().then(image => {
        if (!mounted) return;
        paint(image);
        clear();
      }, error => {
        if (!mounted) return;
        if (!(error instanceof ImageAssetError)) throw error;
        pending = false;
        failure = error;
        markMissing(canvas, palette);
        canvas.setAttribute("data-missing-art", "");
        failed.set(canvas, draw);
        if (!observer) {
          document.addEventListener("transitionend", afterTransition, true);
          observer = new MutationObserver(updateNotice);
          /* lint-perf:allow-body-observer */
          observer.observe(document.body, {
            subtree: true, childList: true,
            attributeFilter: ["inert", "open", "class", "hidden", "aria-hidden"],
          });
        }
        updateNotice();
      });
    }
    draw();
    return () => {
      mounted = false;
      clear();
    };
  }
</script>

<script lang="ts">
  import { people, type Affiliation, type PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, untrack } from "svelte";
  import type { AgentAppearance } from "#lib/agents/builderCatalog.ts";
  import {
    agentRoster,
    areAppearanceAssetsLoaded,
    paintLayeredAppearance,
    posterFrame,
    preloadAppearanceAssets,
  } from "#lib/agents/identity.svelte.ts";
  import {
    PORTRAIT_ASPECT_RATIO,
    PORTRAIT_WIDTH_REM,
    PORTRAIT_WIDTH_VARS,
    rootFontSizePx,
    type PortraitSize,
  } from "#lib/design/tokens.ts";

  type Props = {
    palette: Palette;
    seat: PassportColor;
    affiliation?: Affiliation;
    appearance?: AgentAppearance;
    label?: string;
    size?: PortraitSize;
    poster?: boolean;
    thumbnail?: boolean;
    headOnly?: boolean;
    fill?: boolean;
    photoRatio?: number;
    transparent?: boolean;
    class?: string;
  };

  let {
    palette,
    seat,
    affiliation,
    appearance,
    label,
    size = "xl",
    fill = false,
    photoRatio,
    poster = false,
    thumbnail = false,
    headOnly = false,
    transparent = false,
    class: className = "",
  }: Props = $props();

  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let rootPx = $state(rootFontSizePx());

  const identity = $derived(agentRoster[seat]);
  const activeAffiliation = $derived(affiliation ?? identity.affiliation);
  const activeAppearance = $derived(
    appearance ?? (affiliation ? identity.aliases[affiliation].appearance : identity.appearance),
  );

  $effect(() => {
    const canvas = canvasEl;
    if (!canvas) return;
    const look = { ...activeAppearance };
    const dpr = headOnly || thumbnail ? 0.5 : Math.min(3, Math.max(poster ? 2 : 1, window.devicePixelRatio));
    const photoWidth = headOnly ? 232 : fill ? 268 : Math.max(24, Math.round(PORTRAIT_WIDTH_REM[size] * rootPx));
    const crop = headOnly ? "face" : undefined;
    const background = headOnly || poster || transparent ? "transparent" : "studio";
    const colors = palette;
    const full = poster;
    const ratio = photoRatio;

    function paint() {
      if (!canvas) return;
      const frame = full ? posterFrame(look) : undefined;
      const width = frame?.width ?? photoWidth;
      const height = frame?.height ?? (headOnly ? 235 : Math.round(width / (ratio ?? PORTRAIT_ASPECT_RATIO)));
      if (frame) {
        canvas.style.setProperty("--poster-ratio", String(height / width));
        canvas.style.setProperty("--poster-center", (50 + frame.offset / width * 100) + "%");
        canvas.style.setProperty("--poster-detail", String(width / 430));
      }
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Cannot paint operative portrait");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintLayeredAppearance(ctx, colors, look, width, height, { poster: frame, background, crop, passport: !!ratio });
    }

    if (untrack(() => areAppearanceAssetsLoaded(look))) return paint();
    return loadDrawing(canvas, colors, () => preloadAppearanceAssets(look), paint);
  });

  onMount(() => {
    if (poster || headOnly || fill) return;
    rootPx = rootFontSizePx();
    const onResize = () => {
      const next = rootFontSizePx();
      if (Math.abs(next - rootPx) >= 0.5) rootPx = next;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });
</script>

<canvas
  bind:this={canvasEl}
  class={`agent-portrait ${className}`}
  style:width={fill || headOnly ? "100%" : PORTRAIT_WIDTH_VARS[size]}
  style:height={poster ? "100%" : undefined}
  class:poster
  style:object-fit={poster ? "contain" : undefined}
  style:aspect-ratio={headOnly ? "232 / 235" : poster ? "430 / 658" : "5 / 6"}
  aria-label={label ?? people[activeAppearance.baseId].name}
  {@attach feedback("AgentPortrait", () => ({
    seat,
    size,
    affiliation: activeAffiliation,
    base: activeAppearance.baseId,
    ...activeAppearance,
  }))}
></canvas>

<style>
  :global(canvas[data-missing-art]) {
    background: var(--surface-manila);
    object-fit: contain !important;
  }
  :global(.portrait-recovery) {
    position: fixed;
    bottom: var(--space-3);
    left: var(--space-3);
    z-index: var(--z-tooltip);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    color: var(--ink-paper);
    background: var(--surface-manila);
    box-shadow: var(--shadow-document);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
  }
  :global(body:has(.playback) > .portrait-recovery) { bottom: calc(var(--space-14) + var(--space-3)); }
  :global(.portrait-recovery button) {
    background: var(--surface-desk);
    color: var(--ink-primary);
    padding: var(--space-1) var(--space-2);
    cursor: pointer;
  }
  :global(.portrait-recovery button:hover) { color: var(--signal-attention); }
  .poster {
    --poster-ratio: calc(658 / 430);
    --poster-center: 50%;
    --poster-detail: 1;
    object-position: center bottom;
  }
  /* The failure mark belongs to the frame, even when the wearer is magnified. */
  canvas.agent-portrait.poster:global([data-missing-art]) {
    inset: 0;
    width: 100% !important;
    height: 100% !important;
    object-position: center;
    translate: none !important;
    transform: none;
  }
  .agent-portrait {
    display: block;
    height: auto;
  }
</style>
