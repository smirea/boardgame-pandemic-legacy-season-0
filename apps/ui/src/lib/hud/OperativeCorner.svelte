<script lang="ts">
  import { pack, type OccupationId, type Affiliation, type CityId, type PassportColor } from "@repo/game";
  import type { SeatCorner } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { HandFan as EngineHandFan } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { AgentIdentity } from "#lib/agents/identity.svelte.ts";

  import { getCoverTrack, paintCoverPipCanvas, type CoverPip } from "#lib/passports/passportData.ts";
  import { occupationPrint } from "#lib/passports/prints.ts";
  import { paintPassportCover } from "#lib/scene/art.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { seatPassportAffiliations } from "#lib/scene/table.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { anchoredTopLayer } from "#lib/surfaces/portal.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import {

    seatDossierStats,
    type HudEra,
    type PaintedHandCard,
    type SeatDossierStats,
    type TurnStepEntry,
  } from "./hudData.ts";

  let {
    palette,
    seat,
    identity,
    place,
    city,
    era,
    cards,
    unlockedCount,
    active = false,
    selected = false, featured=false,
    showHand = true,
    suppressPeek = false,
    actionsLeft = 4,
    turnSteps = [],
    playerName,
    liveStats,
    liveCoverTrack,
    liveAffiliations,
    actionTokens = 0,
    chronicInfections = 0,
    infiltrationLabel = null,
    burned = false,
    tempAlias = null,
    onselect,
    onopenpassport,
  }: {
    palette: Palette;
    seat: PassportColor;
    identity: AgentIdentity;
    place: SeatCorner;
    city: CityId;
    era: HudEra;
    cards: readonly PaintedHandCard[];
    unlockedCount: 1 | 2 | 3;
    active?: boolean;
    selected?: boolean; featured?: boolean;
    showHand?: boolean;
    suppressPeek?: boolean;
    actionsLeft?: number;
    turnSteps?: readonly TurnStepEntry[];
    playerName?: string;
    liveStats?: SeatDossierStats;
    liveCoverTrack?: readonly CoverPip[];
    liveAffiliations?: readonly Affiliation[];
    actionTokens?: number;
    chronicInfections?: number;
    infiltrationLabel?: string | null;
    burned?: boolean;
    tempAlias?: OccupationId | null;
    onselect: () => void;
    onopenpassport: () => void;
  } = $props();

  const isTop = $derived(place === "tl" || place === "tr");
  const isRight = $derived(place === "tr" || place === "br");


  const seatAccent = $derived(
    seat === "black"
      ? "var(--seat-black-rim)"
      : seat === "white"
        ? "var(--seat-white)"
        : `var(--seat-${seat})`,
  );
  const cityName = $derived(infiltrationLabel ?? pack.cityById[city].name);
  const booklet = $derived(featured && !showHand && !tempAlias ? paintPassportCover(palette,seat,identity,{burned:!!burned}).toDataURL("image/webp",0.8) : null);
  const stats = $derived(liveStats ?? seatDossierStats(seat, identity.affiliation, era));
  const coverTrack = $derived<readonly CoverPip[]>(
    liveCoverTrack ?? getCoverTrack(seat, identity.affiliation),
  );

  const symptomCount = $derived(cards.filter((c) => c.symptom).length);
  const unlockedAffiliations = $derived<readonly Affiliation[]>(
    liveAffiliations ?? seatPassportAffiliations(identity.affiliation, unlockedCount),
  );

  /** Paint each dossier cover pip using the canonical passport scratch-off canvas painter (one source of truth). */
  function drawCanonicalCoverPip(pip: CoverPip, scratched: boolean, index: number) {
    return (canvas: HTMLCanvasElement) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssSize = 18;
      canvas.width = cssSize * dpr;
      canvas.height = cssSize * dpr;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintCoverPipCanvas(ctx, palette, pip, scratched ? 1 : 0, index + seat.length * 13, cssSize);
    };
  }

  let anchorEl = $state<HTMLElement | null>(null);
  let hovered = $state(false);
  let openTimer: ReturnType<typeof setTimeout> | null = null;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;

  function dismissPeek() {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    hovered = false;
  }

  $effect(() => {
    if (suppressPeek) dismissPeek();
  });

  onDestroy(dismissPeek);

  function onEnter() {
    if (suppressPeek) return;
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (hovered) return;
    if (openTimer) clearTimeout(openTimer);
    openTimer = setTimeout(() => {
      openTimer = null;
      if (!suppressPeek) hovered = true;
    }, 350);
  }

  function onLeave() {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      closeTimer = null;
      hovered = false;
    }, 220);
  }
</script>

<div
  class="corner {place}"
  class:active
  class:selected
  class:featured
  style:--seat-col={seatAccent}
  role="group"
  aria-label={`${identity.surname} corner`}
  onpointerenter={onEnter}
  onpointerleave={onLeave}
  onfocusin={onEnter}
  onfocusout={onLeave}
  {@attach feedback("OperativeCorner", () => ({
    seat,
    surname: identity.surname,
    place,
    city,
    active,
    selected,
    cards: cards.length,
    coverRemaining: stats.coverRemaining,
    unlockedCount,
  }))}
>
  {@render seatCard()}
  {#if featured && !showHand && tempAlias}
    <button class="mini-booklet temporary" aria-label={`Open ${identity.surname}’s field ID`} onclick={() => {dismissPeek();onopenpassport();}}>
      <img src={occupationPrint(tempAlias)} alt=""/>
      <span>Field ID</span>
    </button>
  {:else if booklet}
    <button class="mini-booklet" aria-label={`Open ${identity.surname}’s passport`} onclick={() => {dismissPeek();onopenpassport();}}>
      <img src={booklet} alt=""/>
    </button>
  {/if}
  {#if showHand && cards.length}
    <button class="mini-hand" aria-label={`Inspect ${identity.surname}’s ${cards.length} cards`} onclick={onselect} style:--count={Math.min(3,cards.length)}>
      {#each cards.slice(0,3) as card,i (card.id)}
        <img src={card.src} alt={card.label} style:--i={i}/>
      {/each}
      <b>{cards.length}</b>
    </button>
  {/if}
  {#if hovered && !suppressPeek}
    <div
      class="dossier-peek"
      class:right={isRight}
      class:top={isTop}
      onpointerenter={onEnter}
      onpointerleave={onLeave}
      {@attach anchoredTopLayer(() => anchorEl, {
        align: "left",
        placement: isTop ? "bottom" : "top",
        gap: "1-5",
      })}
      {@attach feedback("OperativeDossierPeek", () => ({
        seat,
        surname: identity.surname,
        cards: cards.length,
      }))}
    >
      <div class="dossier-peek-motion">
        <PaperSheet {palette} stock="security" elevated tilt={isRight ? 0.35 : -0.35} seed={seat.length * 17}>
        <div class="dossier-spread" style:--seat-col={seatAccent}>
          <div class="dossier-body">
            <div class="dossier-portrait">
              <AgentPortrait {palette} {seat} size="lg" fill transparent />
            </div>

            <div class="dossier-meta">
              <div class="dossier-head">
                <strong class="dossier-name">{playerName ? `${playerName} · ${identity.surname}` : identity.surname}</strong>
                <span class="dossier-passports">
                  {#each unlockedAffiliations as aff (aff)}
                    <span class="aff-pill" class:current={aff === identity.affiliation}>
                      <InlineSymbol id={aff} size="base" />
                    </span>
                  {/each}
                </span>
              </div>

              <div class="dossier-sub">
                <span>{tempAlias ? pack.occupationById[tempAlias].name : identity.trade}</span>
                <span class="dot" aria-hidden="true">·</span>
                <span class="dossier-city">{cityName}</span>
                {#if actionTokens > 0}
                  <span class="dot" aria-hidden="true">·</span>
                  <span class="token-badge">+{actionTokens} ACT</span>
                {/if}
                {#if chronicInfections > 0}
                  <span class="dot" aria-hidden="true">·</span>
                  <span class="chronic-badge">CHRONIC ×{chronicInfections}</span>
                {/if}
                {#if burned}
                  <span class="dot" aria-hidden="true">·</span>
                  <span class="chronic-badge">BURNED</span>
                {/if}
              </div>

              {#if stats.specialization}
                <div class="dossier-spec">{stats.specialization}</div>
              {/if}

              {#if tempAlias}
                <div class="dossier-spec">Lose cover · Discard a card if possible</div>
              {:else if coverTrack.length}
              <div class="dossier-cover" aria-label={`${stats.coverRemaining} of ${coverTrack.length} cover pips intact`}>
                {#each coverTrack as pip, idx (idx)}
                  {@const scratched = idx < stats.scratchedCover}
                  <canvas
                    class="cover-pip-canvas"
                    aria-hidden="true"
                    {@attach drawCanonicalCoverPip(pip, scratched, idx)}
                  ></canvas>
                {/each}
              </div>

              {/if}
              {#if stats.assets.length > 0 || stats.liabilities.length > 0}
                <div class="dossier-tags">
                  {#each stats.assets as asset, idx (`${asset}-${idx}`)}
                    <span class="d-tag asset">{asset}</span>
                  {/each}
                  {#each stats.liabilities as liability, idx (`${liability}-${idx}`)}
                    <span class="d-tag liability">{liability}</span>
                  {/each}
                </div>
              {/if}

              <div class="dossier-actions">
                {#if showHand}
                  <button
                    type="button"
                    class="dossier-btn"
                    onclick={() => {
                      hovered = false;
                      onselect();
                    }}
                  >
                    Inspect Hand
                  </button>
                {/if}
                <button
                  type="button"
                  class="dossier-btn"
                  data-testid={`open-passport-${seat}`}
                  onclick={() => {
                    hovered = false;
                    onopenpassport();
                  }}
                >
                  {tempAlias && era === "prologue" ? "Open field ID" : "Open passport"}
                </button>
              </div>
            </div>
          </div>

          {#if showHand && cards.length > 0}
            <div class="peek-fan">
              <EngineHandFan
                label={`${identity.surname} cards`}
                items={cards}
                keyOf={(card) => card.id}
                size="0.54rem"
                maxAngle={3.4}
                maxSpread={14}
              >
                {#snippet card(entry)}
                  <img class="peek-card-img" src={entry.src} alt={entry.label} />
                {/snippet}
              </EngineHandFan>
            </div>
          {/if}
        </div>
      </PaperSheet>
      </div>
    </div>
  {/if}
</div>

{#snippet seatCard()}
  <div bind:this={anchorEl} class="seat-wrap">
    <div class="slip" class:active class:selected>
      <button
        type="button"
        class="slip-hit"
        aria-pressed={selected}
        aria-label={`Inspect ${identity.surname}'s hand (${cards.length} cards)`}
        onclick={onselect}
        ondblclick={() => {
          dismissPeek();
          onopenpassport();
        }}
      ></button>

      <div class="bust" aria-hidden="true">
        <AgentPortrait {palette} {seat} size="lg" fill transparent />
      </div>

      {#if active}
        <span
          class="inline-pips"
          role="img"
          aria-label={`${actionsLeft} ${actionsLeft === 1 ? "action" : "actions"} left`}
          {@attach feedback("ActiveTurnPips", () => ({ seat, actionsLeft, steps: turnSteps.length }))}
        >
          {#if actionsLeft > 4}
            <strong>{actionsLeft} actions</strong>
          {:else}
            {#each [0, 1, 2, 3] as idx (idx)}
              <i class:on={idx < actionsLeft} aria-hidden="true"></i>
            {/each}
          {/if}
        </span>

      {/if}

      <div
        class="info"
        {@attach feedback("OperativeStats", () => ({
          seat,
          city: cityName,
          coverRemaining: stats.coverRemaining,
          symptoms: symptomCount,
        }))}
      >
        <div class="name-row">
          <InlineSymbol id={identity.affiliation} size="base" />
          <strong class="surname">{identity.surname}</strong>
        </div>

        <div class="loc-row">
          <span class="city-chip">{cityName}</span>
          {#if coverTrack.length}
          <span class="cover-badge" class:low={stats.coverRemaining <= 3} aria-label={`${stats.coverRemaining} cover remaining`}>
            <InlineSymbol id="cover" size="sm" />
            <b>{stats.coverRemaining}</b>
          </span>
          {/if}
        </div>

        {#if symptomCount > 0}
          <span class="trait-chip hazard">
            <InlineSymbol id="medusa" size="xs" />
            <span>{symptomCount > 1 ? `${symptomCount} Symptoms` : "Symptomatic"}</span>
          </span>
        {/if}
      </div>
    </div>
  </div>
{/snippet}

<style>
  .corner {
    position: relative;
    width: 8.85vw;
    height: 16.8vh;
    pointer-events: auto;
    --photo: var(--surface-lagoon);
    filter: drop-shadow(0.2rem 0.36rem 0.24rem color-mix(in srgb, var(--surface-desk) 55%, transparent));
  }
  .corner.active { --photo: var(--surface-saffron); }
  .corner.featured { width: 15.5vw; height: 20.1vh; }
  .seat-wrap, .slip, .slip-hit { position:absolute; inset:0; }
  .slip { transition: transform var(--duration-standard) var(--ease-mechanical); }
  .corner:hover .slip, .corner.selected .slip { transform: rotate(-2deg) translateY(-0.2rem); }
  .slip::before {
    content: "";
    position:absolute;
    inset: 3% 8% 10% -22%;
    background: var(--photo) url("../game/art/grain.svg");
    border-bottom: 0.5rem solid var(--seat-col);
    clip-path:polygon(0 0,100% 6%,78% 100%,0 100%);
    transform:rotate(-3deg);
  }
  .slip-hit { padding:0; border:0; background:transparent; z-index:1; cursor:pointer; }
  .bust { position:absolute; inset: -12% 15% 8% -8%; overflow:hidden; }
  .featured .bust { inset:-17% 0 3% -3%; }
  .bust :global(.agent-portrait) {
    position:absolute;
    left:46%; top:0;
    height: 116%;
    width: auto !important;
    transform:translateX(-50%);
    filter: contrast(1.13) saturate(1.22);
  }
  .info {
    position:absolute;
    bottom:0;
    left:0;
    width: max-content;
    max-width: 9.25vw;
    padding: var(--space-1) var(--space-1-5);
    color:var(--ink-paper);
    background: var(--surface-manila) url("../game/art/grain.svg");
    border-left: 0.45rem solid var(--seat-col);
    transform:skew(-10deg) rotate(-1deg);
    box-shadow: var(--shadow-slip);
    line-height:1;
  }
  .selected .info { background-color: var(--signal-attention); }
  .featured .info { max-width:21vw; }
  .name-row,.loc-row,.cover-badge,.trait-chip {
    display:flex; align-items:center; gap:var(--space-1);
    font-family: var(--font-display);
    font-weight:800; text-transform:uppercase; white-space: nowrap;
  }
  .surname {min-width:0;white-space:normal;overflow-wrap:anywhere;}
  .name-row { font-size:var(--font-size-card-title); }
  .featured .name-row { font-size:var(--font-size-overlay-title); }
  .loc-row { margin-top:var(--space-0-5); font-size:var(--font-size-label); }
  .city-chip { white-space: normal; }
  .cover-badge { gap: 0; }
  .cover-badge.low, .trait-chip { color:var(--signal-danger-deep); }
  .trait-chip { font-size:var(--font-size-label); }
  .inline-pips {
    position:absolute;
    bottom:0;
    left: 72%;
    display:flex;
    gap:var(--space-0-5);
    padding:var(--space-1-5) var(--space-2);
    background: var(--surface-desk);
    transform:rotate(3deg);
    z-index:1;
    pointer-events:none;
  }
  .inline-pips i {
    width:1rem; height:1rem;
    border-radius:50%;
    border:1px solid var(--surface-manila-deep);
    box-shadow: inset -0.12rem -0.2rem 0.22rem var(--surface-desk),inset 0.1rem 0.12rem 0.12rem var(--surface-map-margin);
  }
  .inline-pips .on { background:var(--signal-positive); }
  .inline-pips strong {
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    line-height: 1;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .mini-booklet {
    position:absolute;
    right:0;
    bottom:27%;
    width:5.5vw;
    padding:0;
    cursor:pointer;
    z-index:1;
    transform:rotate(12deg);
    transition:transform var(--duration-standard) var(--ease-mechanical);
  }
  .mini-booklet img {
    display:block;
    width:100%;
    border-radius:0.2rem;
    box-shadow:0 0.15rem var(--surface-manila),0 0.28rem var(--surface-desk),var(--shadow-lifted);
  }
  .temporary {
    padding: var(--space-1);
    background: var(--surface-manila) url("../game/art/grain.svg");
    box-shadow: var(--shadow-document);
    font-size: var(--font-size-button);
    font-family: var(--font-display);
    font-weight: 800;
    font-style: italic;
    color: var(--ink-paper);
    text-transform: uppercase;
  }
  .temporary img {
    aspect-ratio: 1;
    object-fit: cover;
    box-shadow: none;
    margin-bottom: var(--space-1);
  }
  .mini-booklet:hover,.mini-booklet:focus-visible{transform:rotate(-4deg) translateY(-0.5rem) scale(1.13);}
  .mini-hand {
    position:absolute; left:60%; bottom:38%;
    display:flex;
    align-items:center;
    padding:0; border:0; background:transparent;
    cursor:pointer; transform:rotate(7deg);
    z-index:1;
  }
  .mini-hand img {
    width:2rem;
    border-radius:0.15rem; border:1px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
    transform:rotate(calc((var(--i) - (var(--count) - 1)/2) * 24deg / var(--count)));
    transform-origin:center bottom;
  }
  .mini-hand img + img { margin-left: calc(-1 * var(--space-7)); }
  .mini-hand b {
    position:absolute; right:-0.45rem; bottom:-0.45rem;
    background:var(--surface-desk); color:var(--ink-primary);
    border-radius:50%; width:1.4rem; line-height:1.4rem;

    font-family:var(--font-display); font-size:var(--font-size-button); font-weight:800;
  }
  .dossier-peek {
    position: fixed;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    pointer-events: auto;
    z-index: var(--z-tooltip);
  }

  .dossier-peek-motion {
    animation: peek-in var(--duration-fast) var(--ease-mechanical);
  }

  .dossier-spread {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2-5) var(--space-3-5) var(--space-3);
    border-left: 4px solid var(--seat-col);
    color: var(--ink-paper);
    min-width: 20rem;
    max-width: 25rem;
  }

  .dossier-body {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2-5);
  }

  .dossier-portrait {
    width: 4.3rem;
    height: 5.25rem;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  .dossier-portrait :global(.agent-portrait) {
    width: 100%;
    height: auto;
    filter: drop-shadow(0 4px 6px color-mix(in srgb, var(--ink-paper) 35%, transparent));
  }

  .dossier-meta {
    display: grid;
    gap: var(--space-1);
  }

  .dossier-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .dossier-name {
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1;
    color: var(--ink-paper);
  }

  .dossier-passports {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  /* Full-color affiliation medallions (never washed out); active affiliation gets a crisp gold ring */
  .aff-pill {
    display: inline-flex;
    padding: var(--space-0-5);
    border-radius: 50%;
    border: 1.5px solid transparent;
  }

  .aff-pill.current {
    border-color: var(--ink-paper);
    box-shadow: 0 0 0 1.5px var(--signal-attention);
  }

  .dossier-sub {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-weight: 600;
    line-height: 1.28;
    color: var(--ink-paper-muted);
  }

  .dossier-city {
    font-family: var(--font-typewriter);
    font-weight: 700;
    color: var(--ink-paper);
  }

  .token-badge {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--surface-blueprint-deep);
  }

  .chronic-badge {
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    color: var(--signal-espionage-deep);
  }

  .dot {
    opacity: 0.5;
  }

  .dossier-spec {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--surface-blueprint-deep);
  }

  .dossier-cover {
    display: inline-flex;
    align-items: center;
    gap: var(--space-0-5);
  }

  .cover-pip-canvas {
    width: 1.12rem;
    height: 1.12rem;
    display: block;
  }

  .dossier-tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .d-tag {
    padding: var(--space-0-5) var(--space-1-5);
    border-radius: 2px;
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-weight: 700;
    line-height: 1.22;
  }

  .d-tag.asset {
    background: var(--surface-sticker);
    color: var(--ink-paper);
  }

  .d-tag.liability {
    background: var(--surface-liability);
    color: var(--ink-liability);
  }

  .dossier-actions {
    display: flex;
    gap: var(--space-1-5);
    padding-top: var(--space-0-5);
  }

  .dossier-btn {
    padding: var(--space-0-5) var(--space-2);
    background: var(--surface-map-margin);
    border: 1.2px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .dossier-btn:hover {
    background: var(--signal-attention);
  }

  .peek-fan {
    padding-top: var(--space-1);
    border-top: 1px solid var(--border-paper);
  }

  .peek-card-img {
    display: block;
    width: 4.95rem;
    aspect-ratio: 250 / 350;
    border-radius: 3px;
    border: 1px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }

  @keyframes peek-in {
    from {
      opacity: 0;
      transform: translateY(4px) scale(0.97);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
</style>
