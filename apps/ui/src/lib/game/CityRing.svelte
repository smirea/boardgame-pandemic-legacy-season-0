<script lang="ts">
  import { isFreeAction, pack, type CityId, type OptionItem, type PlayerView } from "@repo/game";
  import { radialArcLayout } from "@stefan.inc/boardgame-engine";
  import { onMount } from "svelte";
  import { pxToRem, remToPx } from "#lib/design/tokens.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { immediate, orders, routeHint } from "./orders.ts";

  type Kind = keyof typeof orders;
  let { city, view, groups, anchor, left, frame, onpick, onclose }: {
    city: CityId;
    view: PlayerView;
    groups: Map<Kind, OptionItem[]>;
    anchor: { x: number; y: number };
    left: boolean;
    frame: { top: number; bottom: number; right: number };
    onpick: (kind: Kind, items: OptionItem[]) => void;
    onclose: () => void;
  } = $props();

  let menu: HTMLElement;
  const available = $derived(frame.bottom - frame.top);
  const stacked = $derived(available < groups.size * remToPx(3));
  const layout = $derived.by(() => {
    const gap = Math.min(remToPx(3.25), available / groups.size);
    const half = (groups.size - 1) * gap / 2;
    const arc = radialArcLayout(groups.size, { left, gap, reach: half + remToPx(3) });
    const y = Math.max(frame.top + half + gap / 2, Math.min(frame.bottom - half - gap / 2, anchor.y));
    const width = remToPx(13);
    const edge = remToPx(0.5);
    const slip = remToPx(16);
    const origin = left ? Math.min(anchor.x, frame.right - slip - arc[0]!.x) : Math.max(anchor.x, slip - arc[0]!.x);
    return arc.map(point => ({
      x: left
        ? Math.max(edge, origin + point.x - width)
        : Math.min(frame.right - width - edge, origin + point.x),
      y: y + point.y,
    }));
  });

  function outside(event: MouseEvent) {
    if (event.composedPath().includes(menu)) return;
    // A captured pan ends on the board container, while a map click lands on the canvas.
    if (event.target instanceof Element && event.target.matches(".board")) return;
    if (event.target instanceof HTMLCanvasElement) event.stopPropagation();
    onclose();
  }

  onMount(() => {
    const buttons = [...menu.querySelectorAll("button")];
    buttons[0]?.focus({ preventScroll: true });
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat) buttons.find(button => button === document.activeElement)?.click();
        return;
      }
      const back = event.key === "ArrowUp" || event.key === "ArrowLeft";
      if (!back && !["ArrowDown", "ArrowRight", "Escape"].includes(event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === "Escape") return onclose();
      const index = buttons.findIndex(button => button === document.activeElement);
      buttons[(index + (back ? -1 : 1) + buttons.length) % buttons.length]?.focus({ preventScroll: !stacked });
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
</script>

<svelte:window onclickcapture={outside} />

<nav bind:this={menu} aria-label={pack.cityById[city].name} data-ping-group={`city:${city}`} data-city-ring={city}
  class={{ stacked }} style:top={stacked ? pxToRem(frame.top) : undefined} style:height={stacked ? pxToRem(available) : undefined}
  style:left={stacked ? pxToRem(layout[0]!.x - remToPx(0.5)) : undefined}>
  {#each groups as [kind, items], index (kind)}
    {const command = $derived(items[0]!.command)}
    {const free = $derived(command.type === "ACTION" && isFreeAction(command.action))}
    {const now = $derived(immediate(view, items, true))}
    {const payment = $derived(items[0]!.payment)}
    {const totalCards = $derived(payment ? payment.count + (command.type === "ACTION" && command.action.a === "build-safehouse" && "card" in command.action && command.action.card ? 1 : 0) : 0)}
    {const cost = $derived(kind === "commercial-flight" ? routeHint(view, city, items)
      : kind === "unrecorded-flight" ? "Discard card" : totalCards ? `${totalCards} ${totalCards === 1 ? "card" : "cards"}` : now ? "Now" : "Choose")}
    <button type="button" data-ping={`action:${kind}`} style:left={stacked ? undefined : pxToRem(layout[index]!.x)} style:top={stacked ? undefined : pxToRem(layout[index]!.y)}
      onclick={() => onpick(kind, items)}>
      <Beacon shape="box" preset="radialAction" />
      <InlineSymbol id={kind === "assemble-team" ? `van-${pack.cityById[city].affiliation}` : orders[kind][1]} size="lg" />
      <span>{orders[kind][0]}<small>{free ? "Free" : "1 action"} · {cost}{now ? "" : " ›"}</small></span>
    </button>
  {/each}
</nav>

<style>
  nav { position: absolute; inset: 0; z-index: var(--z-hud); pointer-events: none; }
  .stacked {
    width: 14rem; padding: var(--space-2); display: grid; gap: var(--space-2);
    overflow-y: auto; /* lint-design:allow-scroll */
    overscroll-behavior: contain; pointer-events: auto;
  }
  .stacked button { position: relative; translate: none; height: auto; min-height: 2.875rem; }
  button {
    position: absolute; pointer-events: auto; translate: 0 -50%; cursor: pointer;
    display: flex; align-items: center; gap: var(--space-2); text-align: left;
    width: 13rem; height: 2.875rem; padding-inline: var(--space-3);
    background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-slip);
    font-size: var(--font-size-body); font-weight: 600; line-height: 1.12;
  }
  small { display: block; font-size: var(--font-size-label); font-weight: 400; }
  button:hover, button:focus-visible { background: var(--surface-saffron); }
</style>
