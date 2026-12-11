<script lang="ts">
  import type { Affiliation, OccupationId, PassportColor, SpecializationId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { AgentAppearance } from "#lib/agents/builderCatalog.ts";
  import { AFFILIATION_TOKENS } from "#lib/design/tokens.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import TracedIcon from "#lib/symbols/TracedIcon.svelte";
  import {
    coverPipSummary,
    occupationRoleIcon,
    paintCoverPipCanvas,
    paintRubberStamp,
    type CoverPip,
  } from "./passportData.ts";

  type Props = {
    palette: Palette;
    mode: "forge" | "booklet";
    seat: PassportColor;
    affiliation: Affiliation;
    initials: string;
    surname: string;
    onSurnameChange?: (value: string) => void;
    appearance?: AgentAppearance;
    previewingAppearance?: boolean;
    occupation: { id: OccupationId; name: string; text: string };
    previewOccupation?: { id: OccupationId; name: string; text: string } | null;
    specialization?: { id: SpecializationId; name: string; text: string } | null;
    stampDate?: string;
    stampImpact?: number;
    isSealed?: boolean;
    onSealClick?: () => void;
    showHeader?: boolean;
    photoMountEl?: HTMLElement | null;
    sealTargetEl?: HTMLElement | null;
    occWellEl?: HTMLElement | null;
    coverTrack?: readonly CoverPip[];
    effectiveScratched?: number;
    isBurned?: boolean;
    burnStamp?: number;
    wipingPip?: number | null;
    scratchAnim?: number;
    rubProgress?: Record<number, number>;
    onPipPointerDown?: (idx: number, e: PointerEvent) => void;
    onPipPointerMove?: (idx: number, e: PointerEvent) => void;
    onPipPointerUp?: (idx: number) => void;
    onPipKeyDown?: (idx: number, e: KeyboardEvent) => void;
  };

  let {
    palette,
    mode,
    seat,
    affiliation,
    initials,
    surname,
    onSurnameChange,
    appearance,
    previewingAppearance = false,
    occupation,
    previewOccupation = null,
    specialization = null,
    stampDate = "JAN 1962",
    stampImpact = 0,
    isSealed = false,
    onSealClick,
    showHeader = false,
    photoMountEl = $bindable(null),
    sealTargetEl = $bindable(null),
    occWellEl = $bindable(null),
    coverTrack = [],
    effectiveScratched = 0,
    isBurned = false,
    burnStamp = 0,
    wipingPip = null,
    scratchAnim = 1,
    rubProgress = {},
    onPipPointerDown,
    onPipPointerMove,
    onPipPointerUp,
    onPipKeyDown,
  }: Props = $props();

  const stickerBg = $derived(stickerPaperTextureUrl(palette, 31));
  const shownOccupation = $derived(previewOccupation ?? occupation);
  const fullName = $derived(`${initials} ${surname}`.trim());

  function drawForgeSeal(node: HTMLCanvasElement) {
    const w = 154;
    const h = 84;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    node.width = w * dpr;
    node.height = h * dpr;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintRubberStamp(ctx, palette, {
      width: w,
      height: h,
      color: palette.stampInk[affiliation],
      shape: "oval",
      title: stampDate,
      subtitle: AFFILIATION_TOKENS[affiliation].label.toUpperCase(),
      seed: seat.length * 23 + affiliation.length * 7,
    });
  }

  function drawBurnedStamp(node: HTMLCanvasElement) {
    const w = 348;
    const h = 104;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    node.width = w * dpr;
    node.height = h * dpr;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintRubberStamp(ctx, palette, {
      width: w,
      height: h,
      color: palette.stamp,
      shape: "box",
      title: "ALIAS BURNED",
      seed: seat.length * 37 + affiliation.length * 19,
    });
  }

  function drawPipCanvas(idx: number) {
    return (node: HTMLCanvasElement) => {
      const pip = coverTrack[idx];
      if (!pip) return;
      const isScratched = idx < effectiveScratched;
      const amount = isScratched
        ? 1
        : idx === wipingPip
          ? scratchAnim
          : idx === effectiveScratched
            ? (rubProgress[idx] ?? 0)
            : 0;
      const size = 60;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      node.width = size * dpr;
      node.height = size * dpr;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintCoverPipCanvas(ctx, palette, pip, amount, idx + 1 + seat.length * 7, size);
    };
  }
</script>

<section
  class="identity-page"
  data-mode={mode}
  aria-label="Passport identity page"
  {@attach feedback(mode === "forge" ? "ForgeIdentityPage" : "IdentityPage", () => ({
    seat,
    affiliation,
    name: fullName,
    occupation: occupation.id,
    coverScratched: mode === "booklet" ? effectiveScratched : undefined,
    sealed: mode === "forge" ? isSealed : undefined,
  }))}
>
  {#if showHeader}
    <header
      class="identity-band"
      data-affiliation={affiliation}
      {@attach feedback("PassportHeader", () => ({ affiliation, seat }))}
    >
      <span class="seat-wedge" style:--seat-col={`var(--seat-${seat})`} aria-hidden="true"></span>
    </header>
  {/if}

  <div class="identity-body">
    <div class="identity-top">
      <div
        class="photo-mount"
        class:burned={isBurned}
        data-previewing={previewingAppearance}
        bind:this={photoMountEl}
        {@attach feedback(mode === "forge" ? "ForgePhotoWell" : "PassportPhoto", () => ({
          seat,
          affiliation,
          previewing: previewingAppearance,
          burned: isBurned,
        }))}
      >
        <span class="corner tl" aria-hidden="true"></span>
        <span class="corner tr" aria-hidden="true"></span>
        <span class="corner bl" aria-hidden="true"></span>
        <span class="corner br" aria-hidden="true"></span>
        <div class="photo-clip">
          <AgentPortrait
            {palette}
            {seat}
            {affiliation}
            {appearance}
            size="xl"
            fill
          />
        </div>
      </div>

      <div class="marks-column">
        <div
          class="printed-marks"
          {@attach feedback(mode === "forge" ? "ForgePrintedMarks" : "PrintedMarks", () => ({
            seat,
            affiliation,
          }))}
        >
          <span class="seat-pawn" style:--seat-col={`var(--seat-${seat})`}>
            <TracedIcon id="pawn" size="fill" label={`${seat} operative`} />
          </span>
          <span class="aff-seal">
            <InlineSymbol id={affiliation} size="fill" labeled />
          </span>
        </div>

        <div
          class="name-field"
          {@attach feedback(mode === "forge" ? "ForgeSurname" : "PassportName", () => ({ name: fullName }))}
        >
          <div class="name-line" class:forge-name={mode === "forge"}>
            {#if mode === "forge"}
              <span class="typed-initials">{initials}</span>
              <span class="surname-sizer" data-value={surname || "SURNAME"}>
                <input
                  type="text"
                  size={1}
                  class="surname-input"
                  autocomplete="off"
                  spellcheck="false"
                  value={surname}
                  oninput={(e) => onSurnameChange?.((e.currentTarget as HTMLInputElement).value)}
                  aria-label="Passport surname"
                />
              </span>
            {:else}
              <span class="typed-value">{fullName}</span>
            {/if}
          </div>
        </div>

        {#if mode === "forge"}
          <button
            type="button"
            class="seal-zone"
            class:awaiting-seal={!isSealed}
            bind:this={sealTargetEl}
            aria-label={isSealed ? "Lift authorization seal" : "Press authorization seal"}
            onclick={onSealClick}
            {@attach feedback("ForgeAuthorizationStamp", () => ({ sealed: isSealed, stampDate }))}
          >
            {#if stampImpact > 0.02}
              <canvas
                class="rubber-seal-canvas"
                style:opacity={Math.min(1, 0.55 + stampImpact * 0.45)}
                style:transform={`translate(-50%, -50%) rotate(-9deg) scale(${1.26 - stampImpact * 0.26})`}
                {@attach drawForgeSeal}
                aria-label={`${stampDate} ${affiliation} authorization seal`}
              ></canvas>
            {/if}
          </button>
        {/if}
      </div>
    </div>

    <div
      class="sticker-slot occ-slot"
      bind:this={occWellEl}
      {@attach feedback(mode === "forge" ? "ForgeOccupationSticker" : "OccupationSticker", () => ({
        id: occupation.id,
        name: occupation.name,
        previewing: Boolean(previewOccupation),
      }))}
    >
      <div
        class="glued-sticker"
        class:previewing={Boolean(previewOccupation)}
        style:background-image={`url(${stickerBg})`}
      >
        <div class="sticker-head">
          <span class="sticker-title">
            <InlineSymbol id={occupationRoleIcon(shownOccupation.id)} size="base" />
            <strong>{shownOccupation.name}</strong>
          </span>
          <span class="sticker-aff-mark" aria-hidden="true">
            <InlineSymbol id={affiliation} size="base" />
          </span>
        </div>
        <p class="sticker-rules"><RulesCopy text={shownOccupation.text} /></p>
      </div>
    </div>

    <div
      class="sticker-slot spec-slot"
      class:empty={!specialization}
      aria-label={!specialization ? "Empty specialization slot" : undefined}
      {@attach feedback(mode === "forge" ? "ForgeSpecializationSticker" : "SpecializationSticker", () => ({
        id: specialization?.id ?? null,
        name: specialization?.name ?? null,
      }))}
    >
      {#if specialization}
        <div class="glued-sticker spec-glued" style:background-image={`url(${stickerBg})`}>
          <div class="sticker-head">
            <strong>{specialization.name}</strong>
          </div>
          <p class="sticker-rules"><RulesCopy text={specialization.text} /></p>
        </div>
      {/if}
    </div>

    {#if mode === "booklet" && coverTrack.length > 0}
      <div
        class="cover-track-block"
        {@attach feedback("CoverTrack", () => ({
          scratched: effectiveScratched,
          total: coverTrack.length,
          isBurned,
        }))}
      >
        <div class="cover-pips" role="group" aria-label="Scratch-off cover track">
          {#each coverTrack as outcome, idx (idx)}
            {@const scratched = idx < effectiveScratched}
            {@const isNext = !isBurned && idx === effectiveScratched}
            {@const showTip = scratched && outcome !== "empty"}
            {#if showTip}
              {@const tip = coverPipSummary(outcome, true)}
              <InspectSlip
                {palette}
                compact
                headline={tip.title}
                tone={outcome === "burned" ? "refusal" : "normal"}
                placement="top"
              >
                <p class="slip-copy">{tip.body}</p>
                {#snippet trigger()}
                  <button
                    type="button"
                    class="pip-btn"
                    data-next={false}
                    data-scratched={true}
                    data-locked={false}
                    aria-label={`Cover pip ${idx + 1}: ${outcome}`}
                    aria-pressed={true}
                    {@attach feedback("CoverPip", () => ({
                      index: idx + 1,
                      scratched: true,
                      isNext: false,
                    }))}
                  >
                    <canvas {@attach drawPipCanvas(idx)}></canvas>
                  </button>
                {/snippet}
              </InspectSlip>
            {:else}
              <button
                type="button"
                class="pip-btn"
                data-next={isNext}
                data-scratched={scratched}
                data-locked={!scratched && !isNext}
                aria-label={`Cover pip ${idx + 1}: ${scratched ? outcome : isNext ? "next unscratched" : isBurned ? "sealed after burn" : "locked unscratched"}`}
                aria-pressed={scratched}
                onpointerdown={(e) => onPipPointerDown?.(idx, e)}
                onpointermove={(e) => onPipPointerMove?.(idx, e)}
                onpointerup={() => onPipPointerUp?.(idx)}
                onpointercancel={() => onPipPointerUp?.(idx)}
                onkeydown={(e) => onPipKeyDown?.(idx, e)}
                {@attach feedback("CoverPip", () => ({
                  index: idx + 1,
                  scratched,
                  isNext,
                }))}
              >
                <canvas {@attach drawPipCanvas(idx)}></canvas>
              </button>
            {/if}
          {/each}
        </div>
      </div>
    {/if}

    <!-- Distressed Canvas Rubber-Ink ALIAS BURNED Stamp slammed diagonally across lower portrait & surname -->
    {#if mode === "booklet" && burnStamp > 0.02}
      <canvas
        class="burned-stamp-canvas"
        style:opacity={Math.min(1, 0.55 + burnStamp * 0.45)}
        style:transform={`rotate(-14deg) scale(${1.38 - burnStamp * 0.38})`}
        {@attach drawBurnedStamp}
        {@attach feedback("BurnedStamp", () => ({ isBurned }))}
        aria-label="Alias Burned"
      ></canvas>
    {/if}
  </div>
</section>

<style>
  .identity-page {
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-height: 100%;
    color: var(--ink-paper);
  }

  .identity-page[data-mode="booklet"] {
    grid-template-rows: minmax(0, 1fr);
  }

  /* ── Full-bleed Diplomatic Header Band (Forge standalone mode) ─────── */

  .identity-band {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-height: 2.2rem;
    padding: var(--space-1-5) var(--space-3-5) var(--space-1-5) var(--space-7);
    background: var(--surface-passport-allied);
    color: var(--ink-passport-foil);
    border-bottom: 2px solid var(--ink-passport-foil);
  }

  .identity-band[data-affiliation="neutral"] {
    background: var(--surface-passport-neutral);
  }

  .identity-band[data-affiliation="soviet"] {
    background: var(--surface-passport-soviet);
  }

  .seat-wedge {
    position: absolute;
    left: 0;
    top: 0;
    width: 1.75rem;
    height: 1.75rem;
    background: var(--seat-col);
    clip-path: polygon(0 0, 100% 0, 0 100%);
  }

  /* ── Identity Interior ─────────────────────────────────────────────── */

  .identity-body {
    position: relative;
    padding: var(--space-2-5) var(--space-3-5) var(--space-2-5);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-height: 0;
  }

  .identity-page[data-mode="booklet"] .identity-body {
    padding: var(--space-2-5) var(--space-5) var(--space-2) var(--space-3-5);
    gap: var(--space-2);
  }

  .identity-top {
    display: grid;
    grid-template-columns: minmax(10.8rem, 12rem) minmax(0, 1fr);
    gap: var(--space-3);
    align-items: center;
  }

  .identity-page[data-mode="forge"] .identity-top {
    grid-template-columns: minmax(9.8rem, 11rem) minmax(0, 1fr);
    gap: var(--space-2-5);
  }

  .photo-mount {
    position: relative;
    padding: var(--space-1);
    background: var(--surface-sticker);
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 55%, transparent);
    box-shadow: var(--shadow-lifted);
    transform: rotate(-1.1deg);
    transition: box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .photo-mount[data-previewing="true"] {
    box-shadow:
      0 0 0 2px var(--ink-passport-foil),
      var(--shadow-lifted);
  }

  .photo-clip {
    position: relative;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 42%, transparent);
  }

  .photo-mount.burned .photo-clip {
    filter: saturate(0.56) contrast(1.06);
  }

  .photo-mount.burned .photo-clip::after {
    content: "";
    position: absolute;
    inset: 0;
    box-shadow: inset 0 0 24px color-mix(in srgb, var(--ink-paper) 68%, transparent);
    pointer-events: none;
  }

  /* 4 dark archival photo album corners (never touching the portrait face) */
  .corner {
    position: absolute;
    width: 0.82rem;
    height: 0.82rem;
    background: var(--ink-paper);
    pointer-events: none;
    z-index: 1;
  }

  .corner.tl {
    top: 0;
    left: 0;
    clip-path: polygon(0 0, 100% 0, 0 100%);
  }

  .corner.tr {
    top: 0;
    right: 0;
    clip-path: polygon(0 0, 100% 0, 100% 100%);
  }

  .corner.bl {
    bottom: 0;
    left: 0;
    clip-path: polygon(0 0, 0 100%, 100% 100%);
  }

  .corner.br {
    bottom: 0;
    right: 0;
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
  }

  .marks-column {
    --mark-size: var(--icon-size-6xl);
    display: grid;
    justify-items: center;
    align-content: center;
    gap: var(--space-3-5);
    min-width: 0;
  }

  .identity-page[data-mode="forge"] .marks-column {
    --mark-size: var(--icon-size-5xl);
    gap: var(--space-2);
  }

  .printed-marks {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
  }

  .seat-pawn {
    display: inline-grid;
    place-items: center;
    width: var(--mark-size);
    height: var(--mark-size);
    color: var(--seat-col);
    filter:
      drop-shadow(0 0 0.8px var(--ink-paper))
      drop-shadow(0 1.5px 2px color-mix(in srgb, var(--ink-paper) 55%, transparent));
  }

  .aff-seal {
    display: inline-grid;
    place-items: center;
    width: var(--mark-size);
    height: var(--mark-size);
  }

  /* Forge Rubber-Stamp Landing Target (dashed empty slot when unsealed, bare ink seal once pressed) */
  .seal-zone {
    position: relative;
    width: 8.8rem;
    height: 3.35rem;
    padding: 0;
    border: 1.5px dashed transparent;
    border-radius: 6px;
    background: transparent;
    cursor: pointer;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
  }

  .seal-zone.awaiting-seal {
    border-color: color-mix(in srgb, var(--signal-attention) 85%, var(--ink-paper) 15%);
    background: color-mix(in srgb, var(--signal-attention) 8%, transparent);
  }

  .seal-zone:hover {
    border-color: var(--signal-attention);
  }

  .rubber-seal-canvas {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 8.2rem;
    height: auto;
    mix-blend-mode: multiply;
    pointer-events: none;
  }

  /* ── Centered Operative Name (Right of Portrait) ───────────────────── */

  .name-field {
    width: 100%;
    min-width: 0;
    display: grid;
    justify-items: center;
  }

  .name-line {
    display: inline-flex;
    align-items: baseline;
    justify-content: center;
    flex-wrap: nowrap;
    gap: var(--space-1-5);
    max-width: 100%;
    padding: 0 var(--space-1) var(--space-0-5);
    border-bottom: 1.8px solid var(--ink-paper);
    text-align: center;
  }

  .typed-initials,
  .typed-value,
  .surname-input,
  .surname-sizer::after {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--ink-paper);
    line-height: 1.15;
  }

  .identity-page[data-mode="forge"] .typed-initials,
  .identity-page[data-mode="forge"] .surname-input,
  .identity-page[data-mode="forge"] .surname-sizer::after {
    font-size: var(--font-size-card-title);
    letter-spacing: 0.03em;
  }

  .typed-initials {
    flex-shrink: 0;
    color: var(--ink-paper-muted);
  }

  .surname-sizer {
    display: inline-grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: baseline;
    flex: 0 1 auto;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
  }

  .surname-sizer::after {
    content: attr(data-value);
    grid-area: 1 / 1;
    min-width: 3ch;
    visibility: hidden;
    white-space: pre;
    pointer-events: none;
  }

  .surname-input {
    grid-area: 1 / 1;
    width: 0;
    min-width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: center;
    outline: none;
  }

  .name-line:focus-within {
    border-bottom-color: var(--signal-espionage-deep);
  }

  /* ── Glued Paper-Grained Die-Cut Stickers (Dashed Outline Strictly for Empty Slots) ── */

  .sticker-slot {
    position: relative;
    display: grid;
  }

  .spec-slot.empty {
    min-height: 3.6rem;
    border: 1.4px dashed color-mix(in srgb, var(--ink-paper-muted) 65%, transparent);
    border-radius: 7px;
  }

  .glued-sticker {
    padding: var(--space-1-5) var(--space-2-5) var(--space-2);
    border-radius: 5px;
    background-size: cover;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    outline: 1px solid color-mix(in srgb, var(--ink-paper) 14%, transparent);
    outline-offset: -3px;
    box-shadow: 0 1.5px 2.5px color-mix(in srgb, var(--ink-paper) 26%, transparent);
    display: grid;
    gap: var(--space-0-5);
    transform: rotate(-0.45deg);
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }

  .glued-sticker.previewing {
    opacity: 0.84;
    outline-color: var(--ink-passport-foil);
  }

  .glued-sticker.spec-glued {
    transform: rotate(0.42deg);
  }

  .sticker-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
  }

  .sticker-title {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
  }

  .sticker-head strong {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .sticker-aff-mark {
    opacity: 0.78;
    display: inline-grid;
    place-items: center;
  }

  .sticker-rules {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    line-height: 1.3;
    color: var(--ink-paper);
  }

  /* ── 10-Pip Brushed Metallic Silver Foil Cover Track ───────────────── */

  .cover-track-block {
    margin-top: auto;
    padding-top: var(--space-1);
    display: grid;
  }

  .cover-pips {
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: var(--space-0-5);
  }

  .cover-pips :global(.inspect-anchor) {
    width: 100%;
  }

  .pip-btn {
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    border-radius: 50%;
    touch-action: none;
    cursor: default;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .pip-btn[data-next="true"] {
    cursor: crosshair;
    box-shadow: 0 0 0 2px var(--signal-attention);
  }

  .pip-btn[data-next="true"]:hover {
    transform: scale(1.1);
  }

  .pip-btn[data-locked="true"] {
    cursor: not-allowed;
    opacity: 0.92;
  }

  .pip-btn canvas {
    display: block;
    width: 100%;
    height: auto;
  }

  /* Distressed Canvas ALIAS BURNED Stamp slammed diagonally across portrait edge & surname */
  .burned-stamp-canvas {
    position: absolute;
    left: 4.8rem;
    top: 26%;
    width: 21.5rem;
    height: auto;
    pointer-events: none;
    z-index: 1;
    filter: drop-shadow(0 0 1px color-mix(in srgb, var(--surface-sticker) 38%, transparent));
  }

  .slip-copy {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.32;
  }

  /* ── 1280×720 Laptop Compact Scale (Keep Portrait Big, Rules >= 13px, Labels >= 11.5px!) ── */

  @media (max-height: 780px), (max-width: 1340px) {
    .identity-band {
      min-height: 2rem;
      padding: var(--space-1) var(--space-3) var(--space-1) var(--space-7);
    }

    .identity-body {
      padding: var(--space-2) var(--space-2-5) var(--space-2);
      gap: var(--space-1-5);
    }

    .identity-page[data-mode="booklet"] .identity-body {
      padding: var(--space-1-5) var(--space-4) var(--space-1-5) var(--space-2-5);
      gap: var(--space-1-5);
    }

    .identity-top {
      grid-template-columns: minmax(8.8rem, 9.8rem) minmax(0, 1fr);
      gap: var(--space-2);
    }

    .identity-page[data-mode="forge"] .identity-top {
      grid-template-columns: minmax(8rem, 8.9rem) minmax(0, 1fr);
      gap: var(--space-2);
    }

    .photo-mount {
      padding: var(--space-1);
    }

    .marks-column {
      --mark-size: var(--icon-size-5xl);
      gap: var(--space-2);
    }

    .identity-page[data-mode="forge"] .marks-column {
      --mark-size: var(--icon-size-4xl);
      gap: var(--space-1-5);
    }

    .printed-marks {
      gap: var(--space-2-5);
    }

    .seal-zone {
      width: 6.9rem;
      height: 2.65rem;
    }

    .rubber-seal-canvas {
      width: 6.4rem;
    }

    .typed-initials,
    .typed-value,
    .surname-input,
    .surname-sizer::after {
      font-size: var(--font-size-card-title);
    }

    .identity-page[data-mode="forge"] .typed-initials,
    .identity-page[data-mode="forge"] .surname-input,
    .identity-page[data-mode="forge"] .surname-sizer::after {
      font-size: var(--font-size-body);
      letter-spacing: 0.02em;
    }

    .spec-slot.empty {
      min-height: 2.6rem;
    }

    .glued-sticker {
      padding: var(--space-1) var(--space-2) var(--space-1-5);
      gap: var(--space-0-5);
    }

    .sticker-head strong {
      font-size: var(--font-size-label);
    }

    .sticker-rules {
      font-size: var(--font-size-body);
      line-height: 1.2;
    }

    .cover-track-block {
      padding-top: var(--space-0-5);
    }

    .burned-stamp-canvas {
      width: 17.5rem;
      left: 3.4rem;
      top: 24%;
    }
  }
</style>
