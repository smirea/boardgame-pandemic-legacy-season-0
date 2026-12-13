<script lang="ts">
  import { untrack } from "svelte";
  import { readPalette } from "#lib/scene/palette.ts";
  import FieldSymbol from "./FieldSymbol.svelte";
  import { anchoredTopLayer, claimActiveSlip, releaseActiveSlip } from "#lib/surfaces/portal.ts";
  import { getReading } from "./reading.svelte.ts";
  import type { Mention } from "./dialogue.ts";
  import { getGuide } from "./guide.svelte.ts";
  import RuleCard from "./RuleCard.svelte";
  import { notes, type FieldNote, type Topic } from "./topics.ts";

  let { topic, text, symbol, mention }: {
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
    if (topic) reading?.leave(id);
  }
  function blur(event: FocusEvent) {
    if (topic && reading && !reading.hasSelection && event.relatedTarget instanceof Element &&
      document.getElementById(reading.description)?.contains(event.relatedTarget)) {
      reading.select(topic, id);
    } else dismiss();
  }
  function activate() {
    if (!topic) return;
    if (reading) reading.select(topic, id);
    else if (pinned) dismiss();
    else pinned = open = true;
  }

  function claim(node: HTMLElement) {
    untrack(() => claimActiveSlip(dismiss, node));
    return () => releaseActiveSlip(dismiss);
  }
</script>

{#if topic && guide?.allows(topic)}
<button type="button" class="term" class:active bind:this={trigger} id={reading ? id : undefined}
  aria-describedby={active ? reading?.description ?? id : undefined}
  onpointermove={point}
  onpointerleave={() => { if (!pinned && !trigger?.matches(":focus-visible")) dismiss(); }}
  onfocus={e => { if (e.currentTarget.matches(":focus-visible")) show(); }}
  onblur={blur} onclick={activate}
><FieldSymbol symbol={symbol ?? notes[topic].symbol} {text} />&#8239;{text}</button>{#if open && !reading}
  <div class="tip" role="tooltip" {id}
    {@attach anchoredTopLayer(() => trigger, { placement: "top", align: "center" })}
    {@attach claim}
  >
    <RuleCard {topic} palette={readPalette()} />
  </div>
{/if}
{:else if symbol}<FieldSymbol {symbol} {text} /> {text}{:else}{text}{/if}

<style>
  .term { display: inline; background: transparent; color: inherit; font: inherit; letter-spacing: inherit;
    text-align: inherit; text-transform: inherit; cursor: help; line-height: inherit; font-weight: 600; text-decoration: underline;
    text-decoration-style: dotted; text-decoration-thickness: 0.08em; text-underline-offset: 0.16em; }
  .term.active { background: var(--surface-saffron); color: var(--ink-paper); text-decoration: none; }
  .tip { position: fixed; width: 29rem; border: 0; padding: 0; margin: 0; z-index: var(--z-tooltip);
    pointer-events: none; background: transparent; overflow: visible; }
</style>
