<script lang="ts">
  import type { CityId } from "@repo/game";
  import { untrack } from "svelte";
  import { readPalette } from "#lib/scene/palette.ts";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { anchoredTopLayer, claimTopLayer, releaseTopLayer } from "@stefan.inc/boardgame-engine/browser";
  import { getReading } from "./reading.svelte.ts";
  import type { Mention } from "./dialogue.ts";
  import { getGuide } from "./guide.svelte.ts";
  import RuleCard from "./RuleCard.svelte";
  import { notes, type FieldNote, type Topic } from "./topics.ts";

  let { topic, text, symbol, mention, beside, city }: {
    beside?: HTMLElement; city?: CityId;
    mention?: Mention; topic?: Topic; text: string; symbol?: FieldNote["symbol"];
  } = $props();
  const guide = getGuide();
  const context = getReading();
  const reading = $derived(topic && context?.topics.includes(topic) ? context : undefined);
  const id = $props.id();
  let trigger = $state<HTMLButtonElement>();
  let open = $state(false);
  let pinned = $state(false);
  const active = $derived(reading ? reading.highlighted(topic, id, mention) : open);
  $effect.pre(() => {
    const source = reading;
    const term = topic;
    void text;
    open = pinned = false;
    return () => { if (term) untrack(() => source?.leave(id)); };
  });

  // New lines and moving paper can pass under a stationary pointer during an entrance.
  function point(event: PointerEvent) {
    if (event.pointerType !== "touch") show();
  }
  function show() {
    if (!topic) return;
    if (reading) reading.preview(topic, id);
    else open = true;
  }
  function dismiss() {
    pinned = open = false;
    trigger?.blur();
    if (topic) reading?.leave(id);
  }
  function activate() {
    if (!topic) return;
    if (reading) {
      reading.select(topic, id);
      trigger?.blur();
    } else if (pinned) dismiss();
    else pinned = open = true;
  }

  function claim(node: HTMLElement) {
    untrack(() => claimTopLayer(dismiss, node));
    return () => releaseTopLayer(dismiss);
  }
</script>

{#snippet term(icon?: FieldNote["symbol"])}
  {#if topic === "map" && city}<CityBadge {city} labeled />&nbsp;{:else if icon}<InlineSymbol id={icon} {text} />&nbsp;{/if}{text}
{/snippet}

{#if topic && guide?.allows(topic)}
<button type="button" class="term" class:active bind:this={trigger} id={reading ? id : undefined}
  aria-describedby={active ? reading?.description ?? id : undefined}
  onpointermove={point}
  onpointerleave={() => { if (!pinned) dismiss(); }}
  onblur={dismiss} onclick={activate}
>{@render term(symbol ?? notes[topic].symbol)}</button>{#if open && !reading}
  <div class="tip" role="tooltip" {id}
    {@attach anchoredTopLayer(() => beside ?? trigger, { placement: beside ? "left" : "top", align: "center" })}
    {@attach claim}
  >
    <RuleCard {topic} {city} palette={readPalette()} />
  </div>
{/if}
{:else}{@render term(symbol)}{/if}

<style>
  .term { display: inline; background: transparent; color: inherit; font: inherit; letter-spacing: inherit;
    text-align: inherit; text-transform: inherit; cursor: help; line-height: inherit; font-weight: 600; text-decoration: underline;
    text-decoration-style: dotted; text-decoration-thickness: 0.08em; text-underline-offset: 0.16em; }
  .term.active { background: var(--surface-saffron); color: var(--ink-paper); text-decoration: none; }
  .tip { position: fixed; width: var(--rule-tip-width, 29rem); border: 0; padding: 0; margin: 0; z-index: var(--z-tooltip);
    pointer-events: none; background: transparent; overflow: visible; }
</style>
