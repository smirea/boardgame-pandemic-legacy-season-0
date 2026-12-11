<script lang="ts">
  import "@fontsource/eb-garamond/latin-600.css";
  import "@fontsource/eb-garamond/latin-600-italic.css";
  import "@fontsource/mrs-saint-delafield/latin-400.css";
  import type { Affiliation, AgentAppearance, PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { fitLine, papers } from "./prints.ts";
  import seal from "./art/seal.webp";
  import crown from "./art/crown.webp";

  let {
    palette,
    seat,
    affiliation,
    appearance,
    name,
    editable = false,
    onname,
    burned = false,
    authorized = true,
  }: {
    palette: Palette;
    seat: PassportColor;
    affiliation: Affiliation;
    appearance: AgentAppearance;
    name: string;
    editable?: boolean;
    onname?: (name: string) => void;
    burned?: boolean;
    authorized?: boolean;
  } = $props();
  let editing = $state(false);
  const parts = $derived(name.trim().split(/\s+/));
</script>

<header {@attach feedback("PassportPhotograph", () => ({ seat, affiliation }))}>
  <div class="photo">
    <AgentPortrait {palette} {seat} {appearance} {affiliation} fill />
  </div>
  {#if authorized}<img class="seal" src={seal} alt="Authorized" />{/if}
  <div class="details">
    {#if affiliation === "allied"}<img class="crest" src={crown} alt="Allied" />
    {:else}<InlineSymbol id={affiliation} size="2xl" />{/if}
    <h2>{papers[affiliation].heading}<br />Passport</h2>
    <div class="alias">
      {#if editable}
        <input
          aria-label="Alias name"
          class:repeating={!editing}
          onblur={() => (editing = false)}
          value={name}
          maxlength="36"
          autocomplete="off"
          onfocus={(e) => {
            editing = true;
            e.currentTarget.select();
          }}
          oninput={(e) => onname?.(e.currentTarget.value)}
        />
      {/if}
      {#if !editable || !editing}
        <div class="name" class:editable>
          <strong {@attach fitLine}>{parts.at(-1)?.toUpperCase()}</strong>
          <em>{@render given(parts.slice(0, -1).join(" "))}</em>
        </div>
      {/if}
    </div>
    <span class="serial">{agentRoster[seat].aliases[affiliation].serial}</span>
  </div>
  <div class="signature"><span {@attach fitLine}>{name}</span></div>
  {#if burned}<b class="burned">Burned</b>{/if}
</header>
{#snippet given(value: string)}<span {@attach fitLine}>{value}</span>{/snippet}

<style>
  header {
    container: photograph / size;
    position: relative;
    min-height: 0;
    display: grid;
    grid-template-columns: 51% minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) 19%;
    gap: 0 var(--space-4);
    line-height: 1.02;
    text-align: center;
  }
  .photo {
    align-self: center;
    justify-self: center;
    max-height: 100%;
    width: 100%;
    aspect-ratio: 5/6;
    min-height: 0;
    max-width: 100%;
    rotate: -4deg;
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-1-5);
    box-shadow: var(--shadow-document);
  }
  .photo :global(canvas) {
    height: 100%;
    object-fit: cover;
    object-position: center top;
    filter: saturate(0.9) sepia(0.1);
  }
  .seal,
  .crest,
  .details,
  .signature {
    mix-blend-mode: multiply;
  }
  .seal {
    position: absolute;
    top: 56%;
    left: 32%;
    width: 22%;
    rotate: -14deg;
    pointer-events: none;
    animation: seal var(--duration-standard) var(--ease-mechanical);
  }
  @keyframes seal {
    from {
      scale: 1.6;
      opacity: 0;
    }
  }
  .details {
    position: relative;
    display: flex;
    min-width: 0;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    gap: var(--space-1);
  }
  .crest {
    width: 26%;
    max-height: 22%;
    object-fit: contain;
  }
  h2 {
    text-transform: uppercase;
    font-style: italic;
    letter-spacing: 0.06em;
    font-size: var(--font-size-card-title);
    color: var(--surface-passport-allied);
  }
  .name,
  em,
  .signature {
    display: grid;
    justify-items: center;
    grid-template-columns: minmax(0, 1fr);
    width: 100%;
  }
  .name,
  input {
    border-block: 1px solid var(--ink-stamp-neutral);
    padding-block: var(--space-1-5);
    font-size: var(--font-size-sheet-title);
  }
  input {
    text-align: center;
    width: 100%;
    min-width: 0;
    font-style: italic;
    background: var(--surface-sticker);
    color: inherit;
    cursor: text;
  }
  .alias {
    position: relative;
    width: 100%;
    min-height: 1.5em;
  }
  input.repeating {
    position: absolute;
    inset: 0;
    height: 100%;
    opacity: 0;
    z-index: 1;
  }
  input.repeating:hover + .editable {
    outline: 1px dashed var(--ink-stamp-soviet);
  }
  .name.editable::after {
    content: "✎";
    position: absolute;
    right: var(--space-1);
    bottom: 0;
    color: var(--ink-stamp-soviet);
    font-size: var(--font-size-label);
  }
  .name.editable {
    background: var(--surface-sticker);
    font-style: italic;
  }
  input:focus {
    outline: 2px solid var(--ink-stamp-soviet);
  }
  .serial {
    font-family: var(--font-typewriter);
    letter-spacing: 0.14em;
    font-size: var(--font-size-button);
  }
  .signature {
    grid-column: 1/-1;
    align-self: end;
    font-family: var(--font-signature);
    font-weight: 400;
    font-size: var(--font-size-display);
    color: var(--surface-passport-neutral);
    border-bottom: 1px solid var(--border-paper);
    rotate: -2deg;
    line-height: 0.92;
    text-shadow: 0.025rem 0.02rem currentColor;
  }
  .signature span,
  strong,
  em span {
    white-space: nowrap;
    width: max-content;
  }
  @container photograph (height < 14rem) {
    .name,
    input {
      font-size: var(--font-size-body);
      padding-block: var(--space-1);
    }
    .signature {
      font-size: var(--font-size-overlay-title);
    }
    .seal {
      width: 16%;
      top: 51%;
    }
    .crest {
      max-height: 16%;
    }
    h2,
    .serial {
      font-size: var(--font-size-label);
    }
  }
  .burned {
    position: absolute;
    inset: 40% auto auto 4%;
    color: var(--ink-stamp-soviet);
    border: 0.32rem double;
    padding: var(--space-1) var(--space-3);
    rotate: -14deg;
    font-family: var(--font-display);
    font-weight: 800;
    font-size: var(--font-size-hero);
    text-transform: uppercase;
    background: var(--surface-sticker);
    mix-blend-mode: multiply;
  }
</style>
