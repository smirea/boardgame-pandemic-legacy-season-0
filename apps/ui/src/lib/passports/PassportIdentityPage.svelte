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
    paintSignatureCanvas,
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
    serial: string;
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
    serial,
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
  const sigSeed = $derived(seat.length * 17 + affiliation.length * 11 + surname.length * 5);

  function drawSignature(node: HTMLCanvasElement) {
    const w = 152;
    const h = 34;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    node.width = w * dpr;
    node.height = h * dpr;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintSignatureCanvas(ctx, palette, sigSeed, w, h);
  }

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
      {@attach feedback("PassportHeader", () => ({ affiliation, seat, serial }))}
    >
      <span class="seat-wedge" style:--seat-col={`var(--seat-${seat})`} aria-hidden="true"></span>
      <div class="band-left">
        <InlineSymbol id={affiliation} size="1.3rem" />
        <strong>{AFFILIATION_TOKENS[affiliation].label.toUpperCase()} PASSPORT</strong>
      </div>
      <span class="band-serial">{serial}</span>
    </header>
  {/if}

  <div class="identity-body">
    <!-- Top Row: Oversized Watermark-Free Portrait + Screenprinted Pawn & Medallion + Bearer Signature / Seal -->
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
            width={220}
            height={272}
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
          <InspectSlip
            {palette}
            compact
            stamp={`${seat.toUpperCase()} SEAT`}
            headline={`${seat[0]!.toUpperCase()}${seat.slice(1)} Operative`}
          >
            <p class="slip-copy">Matches the {seat} operative standee.</p>
            {#snippet trigger()}
              <span class="seat-pawn" style:--seat-col={`var(--seat-${seat})`}>
                <TracedIcon id="pawn" size="3.15rem" />
              </span>
            {/snippet}
          </InspectSlip>

          <InspectSlip
            {palette}
            compact
            stamp="AFFILIATION"
            headline={`${AFFILIATION_TOKENS[affiliation].label} Clearance`}
          >
            <p class="slip-copy">Matches {AFFILIATION_TOKENS[affiliation].label} cities and symbols.</p>
            {#snippet trigger()}
              <span class="aff-seal">
                <InlineSymbol id={affiliation} size="3.15rem" />
              </span>
            {/snippet}
          </InspectSlip>
        </div>

        <!-- Handwritten Bearer Signature (also the clickable rubber-stamp target in Forge mode) -->
        {#if mode === "forge"}
          <button
            type="button"
            class="signature-zone interactive"
            class:awaiting-seal={!isSealed}
            bind:this={sealTargetEl}
            aria-label={isSealed ? "Lift authorization seal" : "Press authorization seal onto signature"}
            onclick={onSealClick}
            {@attach feedback("ForgeAuthorizationStamp", () => ({ sealed: isSealed, stampDate }))}
          >
            <canvas class="signature-canvas" {@attach drawSignature} aria-hidden="true"></canvas>
            <span class="signature-rule" aria-hidden="true"></span>
            <span class="signature-caption">SIGNATURE OF BEARER</span>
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
        {:else}
          <div class="signature-zone">
            <canvas class="signature-canvas" {@attach drawSignature} aria-hidden="true"></canvas>
            <span class="signature-rule" aria-hidden="true"></span>
            <span class="signature-caption">SIGNATURE OF BEARER</span>
          </div>
        {/if}
      </div>
    </div>

    <!-- Unified Name Field (Initials + Surname on ink baseline) -->
    <div
      class="name-field"
      {@attach feedback(mode === "forge" ? "ForgeSurname" : "PassportName", () => ({ name: fullName }))}
    >
      <div class="name-line">
        {#if mode === "forge"}
          <span class="typed-initials">{initials}</span>
          <input
            type="text"
            class="surname-input"
            autocomplete="off"
            spellcheck="false"
            value={surname}
            oninput={(e) => onSurnameChange?.((e.currentTarget as HTMLInputElement).value)}
            aria-label="Passport surname"
          />
        {:else}
          <span class="typed-value">{fullName}</span>
        {/if}
      </div>
      <span class="well-caption">NAME</span>
    </div>

    <!-- Printed Dashed Occupation Well with Glued Paper-Grained Die-Cut Sticker -->
    <div
      class="printed-well occ-well"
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
            <InlineSymbol id={occupationRoleIcon(shownOccupation.id)} size="1.05rem" />
            <strong>{shownOccupation.name}</strong>
          </span>
          <span class="sticker-aff-mark" aria-hidden="true">
            <InlineSymbol id={affiliation} size="0.95rem" />
          </span>
        </div>
        <p class="sticker-rules"><RulesCopy text={shownOccupation.text} /></p>
      </div>
      <span class="well-caption">COVER OCCUPATION</span>
    </div>

    <!-- Printed Dashed Specialization Well (always printed like real scan; glued sticker in Apr/Aug) -->
    <div
      class="printed-well spec-well"
      class:empty={!specialization}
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
      <span class="well-caption">SPECIALIZATION</span>
    </div>

    <!-- Booklet Mode: 10-Pip Brushed Metallic Silver Foil Cover Track (Zero Burn Spoiler!) -->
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
            {@const tip = coverPipSummary(outcome, scratched)}
            <InspectSlip
              {palette}
              compact
              stamp={`PIP ${idx + 1} / ${coverTrack.length}`}
              headline={!scratched && isBurned ? "Alias Burned" : tip.title}
              tone={(scratched && outcome === "burned") || (!scratched && isBurned) ? "refusal" : "normal"}
              placement="top"
            >
              <p class="slip-copy">
                {scratched || isNext
                  ? tip.body
                  : isBurned
                    ? "Alias already burned; remaining cover sealed."
                    : `Scratch pip ${effectiveScratched + 1} first.`}
              </p>
              {#snippet trigger()}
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
              {/snippet}
            </InspectSlip>
          {/each}
        </div>
        <div class="cover-foot">
          <strong>COVER</strong>
          <span>{effectiveScratched} / {coverTrack.length}</span>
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
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.42rem 0.85rem 0.42rem 1.85rem;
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

  .band-left {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-family: var(--font-display);
    font-size: 1.02rem;
    font-weight: 800;
    letter-spacing: 0.1em;
  }

  .band-serial {
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--surface-map-margin);
  }

  /* ── Identity Interior ─────────────────────────────────────────────── */

  .identity-body {
    position: relative;
    padding: 0.56rem 0.9rem 0.52rem;
    display: flex;
    flex-direction: column;
    gap: 0.34rem;
    min-height: 0;
  }

  .identity-page[data-mode="booklet"] .identity-body {
    padding: 0.48rem 1.32rem 0.44rem 0.92rem;
    gap: 0.28rem;
  }

  .identity-top {
    display: grid;
    grid-template-columns: minmax(10.8rem, 12rem) minmax(0, 1fr);
    gap: 0.76rem;
    align-items: center;
  }

  .photo-mount {
    position: relative;
    padding: 0.3rem;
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
    top: -1px;
    left: -1px;
    clip-path: polygon(0 0, 100% 0, 0 100%);
  }

  .corner.tr {
    top: -1px;
    right: -1px;
    clip-path: polygon(0 0, 100% 0, 100% 100%);
  }

  .corner.bl {
    bottom: -1px;
    left: -1px;
    clip-path: polygon(0 0, 0 100%, 100% 100%);
  }

  .corner.br {
    bottom: -1px;
    right: -1px;
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
  }

  .marks-column {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.72rem;
  }

  .printed-marks {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.85rem;
  }

  .seat-pawn {
    display: inline-grid;
    place-items: center;
    color: var(--seat-col);
    cursor: help;
    filter:
      drop-shadow(0 0 0.7px var(--ink-paper))
      drop-shadow(0 1px 1.2px color-mix(in srgb, var(--ink-paper) 55%, transparent));
  }

  .aff-seal {
    display: inline-grid;
    place-items: center;
    cursor: help;
  }

  /* Signature of Bearer & Forge Rubber-Stamp Landing Zone */
  .signature-zone {
    position: relative;
    width: 100%;
    max-width: 11.4rem;
    padding: 0.28rem 0.35rem 0.22rem;
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    display: grid;
    justify-items: center;
    gap: 0.1rem;
  }

  .signature-zone.interactive {
    cursor: pointer;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
  }

  /* Reserve --signal-attention strictly for "act next": unsealed passport awaiting stamp */
  .signature-zone.awaiting-seal {
    border: 1.5px dashed color-mix(in srgb, var(--signal-attention) 85%, var(--ink-paper) 15%);
    background: color-mix(in srgb, var(--signal-attention) 8%, transparent);
  }

  .signature-zone.interactive:hover {
    border-color: var(--signal-attention);
  }

  .signature-canvas {
    display: block;
    width: 9.4rem;
    height: auto;
    margin-top: 0.45rem;
    opacity: 0.86;
  }

  .signature-rule {
    display: block;
    width: 100%;
    height: 1.2px;
    background: color-mix(in srgb, var(--ink-paper) 55%, transparent);
  }

  .signature-caption {
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--ink-paper-muted);
    margin-top: 0.06rem;
  }

  /* Position oval date/affiliation seal cleanly over the signature wave so SIGNATURE OF BEARER reads unobstructed */
  .rubber-seal-canvas {
    position: absolute;
    left: 52%;
    top: 22%;
    width: 8.2rem;
    height: auto;
    mix-blend-mode: multiply;
    pointer-events: none;
  }

  /* ── Unified Name Baseline ─────────────────────────────────────────── */

  .name-field {
    display: grid;
    gap: 0.12rem;
  }

  .name-line {
    display: flex;
    align-items: baseline;
    gap: 0.42rem;
    border-bottom: 1.8px solid var(--ink-paper);
    padding-bottom: 0.08rem;
  }

  .typed-initials,
  .typed-value,
  .surname-input {
    font-family: var(--font-typewriter);
    font-size: 1.26rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .typed-initials {
    flex-shrink: 0;
    color: var(--ink-paper-muted);
  }

  .surname-input {
    width: 100%;
    min-width: 0;
    padding: 0;
    border: 0;
    background: transparent;
    outline: none;
  }

  .name-line:focus-within {
    border-bottom-color: var(--signal-espionage-deep);
  }

  /* ── Printed Dashed Wells + Glued Paper-Grained Die-Cut Stickers ───── */

  .printed-well {
    position: relative;
    padding: 0.22rem 0.26rem 0.16rem;
    border: 1.4px dashed color-mix(in srgb, var(--ink-paper-muted) 72%, transparent);
    border-radius: 7px;
    display: grid;
    gap: 0.26rem;
  }

  .spec-well.empty {
    min-height: 3.1rem;
    align-content: end;
    padding: 0.28rem 0.44rem 0.2rem;
  }

  .well-caption {
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.11em;
    color: var(--ink-paper-muted);
    line-height: 1.05;
  }

  /* Real glued die-cut 1962 sticker: textured ivory stock, rounded corners, minimal glue shadow, gentle tilt clearing caption */
  .glued-sticker {
    padding: 0.28rem 0.48rem 0.28rem;
    border-radius: 5px;
    background-size: cover;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    outline: 1px solid color-mix(in srgb, var(--ink-paper) 14%, transparent);
    outline-offset: -3px;
    box-shadow: 0 1px 1.5px color-mix(in srgb, var(--ink-paper) 26%, transparent);
    display: grid;
    gap: 0.08rem;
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
    gap: 0.45rem;
  }

  .sticker-title {
    display: inline-flex;
    align-items: center;
    gap: 0.34rem;
  }

  .sticker-head strong {
    font-family: var(--font-display);
    font-size: 0.98rem;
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
    font-size: 0.82rem;
    line-height: 1.26;
    color: var(--ink-paper);
  }

  /* ── 10-Pip Brushed Metallic Silver Foil Cover Track ───────────────── */

  .cover-track-block {
    margin-top: auto;
    padding-top: 0.12rem;
    display: grid;
    gap: 0.14rem;
  }

  .cover-pips {
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: 0.16rem;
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

  .cover-foot {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-family: var(--font-display);
    font-size: 0.82rem;
    letter-spacing: 0.08em;
  }

  .cover-foot span {
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  /* Distressed Canvas ALIAS BURNED Stamp slammed diagonally across portrait edge & surname */
  .burned-stamp-canvas {
    position: absolute;
    left: 4.8rem;
    top: 25%;
    width: 21.5rem;
    height: auto;
    pointer-events: none;
    z-index: 1;
    filter: drop-shadow(0 0 1px color-mix(in srgb, var(--surface-sticker) 38%, transparent));
  }

  .slip-copy {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.32;
  }

  /* ── 1280×720 Laptop Compact Scale (Keep Portrait Big, Rules >= 13px, Labels >= 11.5px!) ── */

  @media (max-height: 780px), (max-width: 1340px) {
    .identity-body {
      padding: 0.36rem 0.68rem 0.32rem;
      gap: 0.2rem;
    }

    .identity-page[data-mode="booklet"] .identity-body {
      padding: 0.32rem 1.05rem 0.3rem 0.68rem;
      gap: 0.18rem;
    }

    .identity-top {
      grid-template-columns: minmax(8.8rem, 9.7rem) minmax(0, 1fr);
      gap: 0.56rem;
    }

    .photo-mount {
      padding: 0.22rem;
    }

    .marks-column {
      gap: 0.32rem;
    }

    .signature-zone {
      padding: 0.16rem 0.24rem 0.12rem;
    }

    .signature-canvas {
      width: 7.4rem;
      margin-top: 0.35rem;
    }

    .rubber-seal-canvas {
      top: 25%;
      width: 6.4rem;
    }

    .typed-initials,
    .typed-value,
    .surname-input {
      font-size: 1.08rem;
    }

    .printed-well {
      padding: 0.16rem 0.2rem 0.1rem;
      gap: 0.22rem;
    }

    .spec-well.empty {
      min-height: 2.15rem;
      padding: 0.2rem 0.34rem 0.14rem;
    }

    .glued-sticker {
      padding: 0.2rem 0.4rem 0.2rem;
      gap: 0.04rem;
    }

    .sticker-head strong {
      font-size: 0.9rem;
    }

    .sticker-rules {
      font-size: 0.8125rem;
      line-height: 1.16;
    }

    .cover-track-block {
      padding-top: 0.06rem;
      gap: 0.08rem;
    }

    .burned-stamp-canvas {
      width: 17.5rem;
      left: 3.4rem;
      top: 22%;
    }
  }
</style>
