<script lang="ts">
  import "@fontsource/eb-garamond/latin-600.css";
  import "@fontsource/eb-garamond/latin-600-italic.css";
  import "@fontsource/mrs-saint-delafield/latin-400.css";
  import type { Affiliation, AgentAppearance, PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { resolveAppearanceLayers } from "#lib/agents/builderCatalog.ts";
  import { preloadAppearanceAssets, paintLayeredAppearance } from "#lib/agents/identity.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { fitLine, papers } from "./prints.ts";
  import diplomatic from "./art/diplomatic.webp";
  import compass from "./art/compass.webp";
  import seal from "./art/seal.webp";
  import crown from "./art/crown.webp";

  let {
    palette,
    seat,
    affiliation,
    appearance,
    name,
    specimen,
    entries,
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
    specimen?: { serial: string; born: string };
    entries?: number;
    editable?: boolean;
    onname?: (name: string) => void;
    burned?: boolean;
    authorized?: boolean;
  } = $props();
  let editing = $state(false);
  const parts = $derived(name.trim().split(/\s+/));
  const pinSide = $derived.by(() => {
    if (appearance.accessory === "none") return null;
    const [collar, , , , pin] = resolveAppearanceLayers(appearance).fit;
    return pin < collar ? "left" : "right";
  });
  function photograph(look: AgentAppearance) {
    return (canvas: HTMLCanvasElement) => {
      let mounted = true;
      void preloadAppearanceAssets(look).then(() => {
        if (!mounted) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Cannot print passport photograph");
        paintLayeredAppearance(ctx, palette, look, canvas.width, canvas.height, { background: "studio" });
      });
      return () => { mounted = false; };
    };
  }
</script>

<header data-lapel={pinSide} {@attach feedback("PassportPhotograph", () => ({ seat, affiliation }))}>
  <div class="photo"><div class="crop" class:hatted={appearance.hat !== "none"}>
    <canvas width="800" height="960" aria-label={name} {@attach photograph(appearance)}></canvas>
  </div></div>
  {#if authorized}<img class="seal" src={affiliation === "allied" ? diplomatic : seal} alt="Authorized" />{/if}
  <div class="details">
    {#if affiliation === "allied"}<img class="crest" src={crown} alt="Allied" />
    {:else}<InlineSymbol id={affiliation} size="3xl" />{/if}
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
          <strong {@attach fitLine}>{parts.at(-1)?.toUpperCase() || "Enter alias"}</strong>
          <em>{@render given(parts.slice(0, -1).join(" "))}</em>
        </div>
      {/if}
    </div>
    <span class="serial">{specimen ? specimen.serial : seat + " · " + affiliation}</span>
    {#if specimen}
      <em class="record">{specimen.born.replace(", ", " · ")}</em>
    {:else if entries !== undefined}
      <em class="record">{entries} {entries === 1 ? "city" : "cities"} visited</em>
    {/if}
    <img class="compass" src={compass} alt="" />
  </div>
  <div class="signature" class:draft={!authorized}><span {@attach fitLine}>{name}</span></div>
  {#if burned}<b class="burned">Burned</b>{/if}
</header>
{#snippet given(value: string)}<span {@attach fitLine}>{value}</span>{/snippet}

<style>
  header {
    container: photograph / size;
    position: relative;
    min-height: 0;
    display: grid;
    grid-template-columns: 58% minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) 17%;
    gap: 0 var(--space-4);
    line-height: 1;
    text-align: center;
    color: var(--surface-coffee);
  }
  .photo {
    height: 96%;
    width: 96%;
    align-self: center;
    justify-self: center;
    rotate: -4deg;
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-2-5);
    box-shadow: 0.1rem 0.18rem 0.15rem var(--surface-cigar), 0.18rem 0.24rem 0.75rem var(--surface-ashtray);
    border-radius: 0.16rem 0.31rem 0.2rem 0.43rem;
  }
  .crop {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
  }
  .photo canvas {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 52% 22%;
    filter: saturate(1.06) sepia(0.16) contrast(1.08);
    transform-origin: 56% 16%;
    scale: 1.42;
    mix-blend-mode: multiply;
  }
  .hatted canvas {
    scale: 1.08;
    object-position: center top;
  }
  [data-lapel] canvas {
    scale: 1;
    object-position: 20% center;
  }
  [data-lapel="right"] canvas { object-position: 90% center; }
  [data-lapel="right"] .seal { left: -3%; }
  .seal,
  .details,
  .signature {
    mix-blend-mode: multiply;
  }
  .seal {
    position: absolute;
    bottom: 15%;
    left: 41%;
    width: min(28%, 29cqh);
    rotate: -12deg;
    pointer-events: none;
    animation: seal var(--duration-standard) var(--ease-mechanical);
    opacity: 0.86;
    filter: brightness(1.1);
  }
  @keyframes seal {
    from { scale: 1.6; opacity: 0; }
  }
  .details {
    position: relative;
    display: flex;
    min-width: 0;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    rotate: 2deg;
    gap: var(--space-1);
  }
  .crest {
    width: 28%;
    max-height: 12%;
    object-fit: contain;
  }
  .compass {
    width: 40%;
    max-height: 21%;
    object-fit: contain;
  }
  h2 {
    text-transform: uppercase;
    font-style: italic;
    letter-spacing: 0.11em;
    font-size: var(--font-size-overlay-title);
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
    border-top: 0.22rem double var(--ink-stamp-neutral);
    border-bottom: 1px solid var(--ink-stamp-neutral);
    padding-block: var(--space-3);
    font-size: var(--font-size-hero);
    line-height: 1.2;
  }
  input {
    text-align: center;
    width: 100%;
    min-width: 0;
    font-size: var(--font-size-overlay-title);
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
  input.repeating:hover + .editable { outline: 1px dashed var(--ink-stamp-soviet); }
  .name.editable::after {
    content: "✎";
    position: absolute;
    right: 0;
    bottom: 0;
    color: var(--ink-stamp-soviet);
    font-size: var(--font-size-card-title);
  }
  input:focus { outline: 2px solid var(--ink-stamp-soviet); }
  .serial,
  .record {
    font-size: var(--font-size-overlay-title);
  }
  .serial {
    width: 92%;
    letter-spacing: 0.08em;
    text-transform: capitalize;
    padding-bottom: var(--space-2);
    border-bottom: 1px solid var(--ink-stamp-neutral);
  }
  .signature {
    grid-column: 1/-1;
    align-items: center;
    font-family: var(--font-signature);
    font-weight: 400;
    font-size: var(--font-size-poster);
    color: var(--surface-passport-neutral);
    rotate: -2deg;
    line-height: 0.92;
    text-shadow: 0.025rem 0.02rem currentColor;
  }
  .signature span {
    transform: skew(-8deg) scale(1.22, 1.12);
  }
  .signature { width: 80%; justify-self: center; }
  .signature.draft {
    opacity: 0.58;
    border-bottom: 1px solid var(--border-paper);
  }
  .signature span, strong, em span { white-space: nowrap; width: max-content; }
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
  @container photograph (height < 30rem) {
    .name, input { font-size: var(--font-size-display); padding-block: var(--space-1-5); }
    .signature { font-size: var(--font-size-hero); }
    h2, .serial, .record { font-size: var(--font-size-card-title); }
    .photo { padding: var(--space-2); width: min(96%, 76cqh); }
    .compass { max-height: 17%; }
  }
  @container photograph (height < 22rem) {
    .name, input { font-size: var(--font-size-overlay-title); }
    .compass { display: none; }
    .seal { left: 37%; }
    .photo { padding: var(--space-1-5); }
    .signature span { transform: skew(-7deg); }
  }
  @container photograph (height < 16rem) or (width < 24rem) {
    .name, input { font-size: var(--font-size-body); padding-block: var(--space-1); }
    .signature { font-size: var(--font-size-overlay-title); }
    .seal { width: 19%; }
    .record, .compass { display: none; }
    h2, .serial { font-size: var(--font-size-label); }
    .serial { padding-bottom: 0; }
  }
</style>
