<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { DEFAULT_MODAL_SELECTOR, isModalOpen, isTyping } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { on } from "svelte/events";
  import { CITY_POS, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import { pxToRem, remToPx } from "#lib/design/tokens.ts";
  import { cityContext, cityFacts, type PublicCities } from "#lib/board/cityInfo.ts";
  import type { HoverCardFact } from "#lib/cards/tally.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { arrowCity, typedCity } from "./cityAim.ts";
  import type { BoardSatellite } from "./parts/BoardPieces.svelte";
  import type { Table } from "./table.svelte.ts";

  let { table, cities, satellites, legalCities, cityOnly, cityHint, cityTelemetry, oncity }: {
    table: Table;
    cities?: PublicCities;
    satellites?: readonly BoardSatellite[];
    legalCities?: ReadonlySet<CityId>;
    cityOnly: boolean;
    cityHint?: (city: CityId) => string | undefined;
    cityTelemetry?: (city: CityId) => readonly HoverCardFact[];
    oncity: (city: CityId) => void;
  } = $props();

  const help = $props.id();
  let control = $state<HTMLButtonElement>();
  let placeEl = $state<HTMLDivElement>();
  let placeSize = $state({ width: 0, height: 0 });
  let aimed = $state<CityId>();
  let previous: HTMLElement | undefined;
  let selected: CityId | undefined;
  let interrupted: CityId | undefined;
  let prefix = "";
  let lastKey = 0;
  const surface = $derived(table.surface);
  const city = $derived(aimed ?? table.hovered ?? table.at[table.inHand]);
  const target = $derived(pack.cityById[city]);
  const marked = $derived(legalCities?.has(city));
  const unavailable = $derived(cityOnly && !marked);
  const label = $derived([target.name, cityContext(city), cityHint?.(city) ?? (marked ? "Marked" : unavailable ? "Unavailable" : "")].filter(Boolean).join(" · "));
  const facts = $derived(cities ? cityFacts(cities[city], satellites?.some(s => s.region === target.region)) : []);
  const cardFacts = $derived(cityTelemetry ? cityTelemetry(city) : []);
  const position = $derived(surface?.toScreen(CITY_POS[city]));
  const diameter = $derived.by(() => {
    if (!surface || !position) return 0;
    const { x, y } = CITY_POS[city];
    return (surface.toScreen({ x: x + 26, y }).x - position.x) * 2;
  });
  const place = $derived.by(() => {
    if (!aimed && !table.hovered) return null;
    const base = surface?.toScreen({ x: SHEET_W / 2, y: SHEET_H - 65 });
    if (!base || !surface) return null;
    const desk = control?.closest(".desk");
    const bottom = desk?.closest(".table")?.querySelector<HTMLElement>(".bottom");
    const deskRect = desk?.getBoundingClientRect();
    const bottomRect = bottom?.getBoundingClientRect();
    // Keep the city readout strictly above the player hand on wide viewports where the southern ocean tucks under it.
    const maxBottom = deskRect && bottomRect ? bottomRect.top - deskRect.top - remToPx(0.375) : Infinity;
    const y = Math.min(base.y + remToPx(1.25), maxBottom);
    let x = base.x;
    if (position) {
      const boxW = placeSize.width || remToPx(20);
      const boxH = placeSize.height || remToPx(3.5);
      const cityBottom = position.y + diameter / 2 + remToPx(1.75);
      const overlapsCity = Math.abs(position.x - x) < boxW / 2 + diameter / 2 + remToPx(0.5) && cityBottom > y - boxH;
      if (overlapsCity) {
        const ocean = surface.toScreen({ x: 455, y: SHEET_H - 65 });
        x = ocean.x;
      }
    }
    if (deskRect) {
      const halfW = (placeSize.width || remToPx(20)) / 2;
      const rightRail = desk?.closest(".table")?.querySelector<HTMLElement>(".right")?.getBoundingClientRect();
      const maxX = (rightRail ? rightRail.left - deskRect.left : deskRect.width) - halfW - remToPx(0.5);
      x = Math.max(halfW + remToPx(0.5), Math.min(maxX, x));
    }
    return { x, y };
  });

  $effect(() => {
    const el = placeEl;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      placeSize = { width: rect.width, height: rect.height };
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  });

  $effect(() => {
    const button = control;
    if (!aimed || !button?.parentElement) return;
    // A pawn can cover the keyboard target without changing the hovered city.
    return on(button.parentElement, "pointermove", event => {
      if (event.movementX || event.movementY) button.blur();
    }, { capture: true });
  });

  function blur(event: FocusEvent) {
    interrupted = event.relatedTarget instanceof Element && event.relatedTarget.hasAttribute("data-feedback-engine")
      ? aimed : undefined;
    aimed = undefined;
  }

  function focus(event: FocusEvent & { currentTarget: HTMLButtonElement }) {
    const resume = interrupted;
    interrupted = undefined;
    if (!event.currentTarget.matches(":focus-visible")) return event.currentTarget.blur();
    const source = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : undefined;
    if (resume && (!source || source.hasAttribute("data-feedback-engine"))) {
      aimed = resume;
    } else if (selected && !cityOnly && (!source || source.closest("[inert]"))) {
      aimed = selected;
    } else {
      previous = source;
      aimed = unavailable ? legalCities?.values().next().value ?? city : city;
    }
    selected = undefined;
    table.hover(null);
    prefix = "";
  }

  function blocked() {
    return document.hidden || isModalOpen(`:is(${DEFAULT_MODAL_SELECTOR}):not([inert], [inert] *)`);
  }

  function activate() {
    if (!aimed || unavailable || blocked()) return;
    if (!cityOnly) selected = aimed;
    oncity(aimed);
    // A newly opened order focuses its first control after the DOM update.
    requestAnimationFrame(() => {
      if (document.activeElement === control) selected = undefined;
    });
  }

  function keydown(event: KeyboardEvent & { currentTarget: HTMLButtonElement }) {
    if (!aimed || !surface || event.defaultPrevented || event.isComposing || event.metaKey ||
        event.ctrlKey || event.altKey || isTyping(event) || blocked()) return;
    if (event.key === "Escape") {
      if (cityOnly) return;
      event.preventDefault();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
      if (document.activeElement === event.currentTarget) event.currentTarget.blur();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat) activate();
      return;
    }
    const next = arrowCity(city, event.key, surface);
    if (next) {
      aimed = next;
      prefix = "";
    } else {
      const match = typedCity(city, event.timeStamp - lastKey < 900 ? prefix : "", event.key);
      if (!match) {
        if (/^\p{L}$/u.test(event.key) && event.key.toLowerCase() !== "z") {
          prefix = "";
          event.preventDefault();
        }
        return;
      }
      aimed = match.id;
      prefix = match.prefix;
      lastKey = event.timeStamp;
    }
    table.hover(null);
    event.preventDefault();
  }
</script>

{#if position}
  <button bind:this={control} type="button" class="aim" aria-label={[`Map · ${label}`, ...facts.map(f => f.text), ...cardFacts.map(f => f.text)].join(" · ")} aria-disabled={unavailable}
    aria-describedby={aimed ? help : undefined}
    style:width={pxToRem(diameter)} style:left={pxToRem(position.x)} style:top={pxToRem(position.y)}
    onfocus={focus} onblur={blur} onkeydown={keydown} onclick={activate}></button>
  {#if place}
    <div bind:this={placeEl} class="place" {@attach feedback("CityAim", () => ({ city, marked }))} style:left={pxToRem(place.x)} style:top={pxToRem(place.y)}>
      <InlineSymbol id={target.affiliation} size="lg" />
      <div>
        <div aria-live={aimed ? "polite" : "off"} aria-atomic="true">
          {label}
          {#if facts.length}
            <div class="facts">
              {#each facts as fact (fact.icon)}
                <span><InlineSymbol id={fact.icon} />{fact.text}</span>
              {/each}
            </div>
          {/if}
          {#if cardFacts.length}
            <div class="facts cards">
              {#each cardFacts as fact (fact.key)}
                <span class:warn={fact.warn}>{#if fact.icon}<InlineSymbol id={fact.icon} />{/if}{fact.text}</span>
              {/each}
            </div>
          {/if}
        </div>
        {#if aimed}<small id={help}>Arrows or type a city · Enter or Space to select · Esc to return</small>{/if}
      </div>
    </div>
  {/if}
{/if}

<style>
  .aim, .place {
    position: absolute;
    pointer-events: none;
  }
  .aim {
    transform: translate(-50%, -50%);
    aspect-ratio: 1;
    border-radius: 50%;
  }
  .aim:not(:focus-visible) { opacity: 0; }
  .aim:focus-visible {
    outline: 2px solid transparent;
    box-shadow: 0 0 0 3px var(--surface-map-margin), 0 0 0 5px var(--ink-paper), inset 0 0 0 2px var(--ink-paper);
    clip-path: inset(18% -6px);
  }
  .place {
    z-index: var(--z-bar);
    transform: translate(-50%, -100%);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-radius: 4px;
    color: var(--surface-map-margin);
    background: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    font-size: var(--font-size-body);
    font-weight: 600;
    line-height: 1.2;
  }
  .facts { display: flex; gap: var(--space-1) var(--space-3); flex-wrap: wrap; max-width: 38rem; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; margin-block: var(--space-1); }
  .facts span { display: flex; gap: var(--space-1); align-items: center; white-space: nowrap; }
  .cards { margin-top: 0; padding-top: var(--space-0-5); border-top: 1px solid color-mix(in srgb, var(--surface-map-margin) 25%, transparent); font-weight: 500; }
  .cards .warn { color: var(--signal-attention); font-weight: 700; }
  small {
    display: block;
    font-size: var(--font-size-label);
    font-weight: 400;
  }
</style>
