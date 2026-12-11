<script lang="ts">
  import { pack, type Affiliation, type CityId, type PassportColor } from "@repo/game";
  import type { SeatCorner } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { HandFan as EngineHandFan } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { AgentIdentity } from "#lib/agents/identity.svelte.ts";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import { getCoverTrack, paintCoverPipCanvas, type CoverPip } from "#lib/passports/passportData.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { seatPassportAffiliations } from "#lib/scene/table.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { anchoredTopLayer } from "#lib/surfaces/portal.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import {
    groupHandForCorner,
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
    selected = false,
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
    selected?: boolean;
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
    tempAlias?: string | null;
    onselect: () => void;
    onopenpassport: () => void;
  } = $props();

  const isTop = $derived(place === "tl" || place === "tr");
  const isRight = $derived(place === "tr" || place === "br");
  const isBottomRight = $derived(place === "br");
  const isBlackSeat = $derived(seat === "black");
  const seatAccent = $derived(
    seat === "black"
      ? "var(--seat-black-rim)"
      : seat === "white"
        ? "var(--seat-white)"
        : `var(--seat-${seat})`,
  );
  const cityName = $derived(infiltrationLabel ?? pack.cityById[city].name);
  const stats = $derived(liveStats ?? seatDossierStats(seat, identity.affiliation, era));
  const coverTrack = $derived<readonly CoverPip[]>(
    liveCoverTrack ?? getCoverTrack(seat, identity.affiliation),
  );
  const groups = $derived(groupHandForCorner(cards));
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
    }, 110);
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
  class:right={isRight}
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
  {#if isTop}
    {@render seatCard()}
    {@render miniHand("vertical")}
  {:else if isBottomRight}
    <!-- Stack BR's mini-hand vertically along the far-right outer walnut edge above the bust when another seat is docked -->
    {@render miniHand("vertical-br")}
    {@render seatCard()}
  {:else}
    {@render miniHand("horizontal")}
    {@render seatCard()}
  {/if}

  {#if hovered && !suppressPeek}
    <div
      class="dossier-peek"
      class:right={isRight}
      class:top={isTop}
      onpointerenter={onEnter}
      onpointerleave={onLeave}
      {@attach anchoredTopLayer(() => anchorEl, {
        align: isRight ? "right" : "left",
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
              <AgentPortrait {palette} {seat} size="md" fill transparent />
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
                <span>{tempAlias ? `Temp: ${tempAlias}` : identity.trade}</span>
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
                  Open Passport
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
        <AgentPortrait {palette} {seat} size="md" fill transparent />
      </div>

      <svg class="cut" class:black-seat={isBlackSeat} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {#if isBlackSeat}
          <path class="cut-rim" d="M-2 97 L56 85" vector-effect="non-scaling-stroke" />
          <path class="cut-core" d="M-2 97 L56 85" vector-effect="non-scaling-stroke" />
        {:else}
          <path d="M-2 97 L56 85" vector-effect="non-scaling-stroke" />
        {/if}
      </svg>

      {#if active}
        <span
          class="inline-pips"
          role="img"
          aria-label={`${actionsLeft} of 4 actions left`}
          {@attach feedback("ActiveTurnPips", () => ({ seat, actionsLeft, steps: turnSteps.length }))}
        >
          {#each [0, 1, 2, 3] as idx (idx)}
            <i class:on={idx < actionsLeft} aria-hidden="true"></i>
          {/each}
        </span>
        <span class="turn-stamp">CURRENT TURN</span>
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
          <span class="cover-badge" class:low={stats.coverRemaining <= 3} aria-label={`${stats.coverRemaining} cover remaining`}>
            <InlineSymbol id="cover" size="sm" />
            <b>{stats.coverRemaining}</b>
          </span>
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

{#snippet miniHand(layout: "horizontal" | "vertical" | "vertical-br")}
  {#if showHand && groups.length > 0}
    <div
      class="mini-hand"
      class:right={isRight}
      class:vertical={layout === "vertical" || layout === "vertical-br"}
      class:vertical-br={layout === "vertical-br"}
      class:two-col={layout === "vertical-br" && groups.length >= 4}
      style:--n={groups.length}
      role="group"
      aria-label={`${identity.surname}'s cards`}
      {@attach feedback("CornerMiniHand", () => ({ seat, groups: groups.length, cards: cards.length }))}
    >
      {#each groups as group (group.key)}
        <div
          class="mini-stack"
          class:symptom={group.kind === "symptom"}
          style:--card-col={`var(${group.colorToken})`}
          style:--card-tint={`var(${group.tintToken})`}
        >
          {#each Array.from({ length: Math.min(2, group.count - 1) }, (_, d) => d + 1) as depth (depth)}
            <i class="mini-sheet" style:--depth={depth} aria-hidden="true"></i>
          {/each}

          <button
            type="button"
            class="mini-card"
            aria-label={group.label}
            onclick={onselect}
          >
            {#if group.region}
              <svg class="mini-pattern" viewBox="0 0 36 52" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="36" height="52" fill={`url(#hud-mini-${REGION_TOKENS[group.region].patternId})`} />
              </svg>
            {/if}

            {#if group.symbol}
              <InlineSymbol id={group.symbol} size="base" />
            {/if}
            {#if group.count > 1}
              <b class="mini-count">{group.count}</b>
            {/if}
          </button>
        </div>
      {/each}
    </div>
  {/if}
{/snippet}

<style>
  .corner {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    width: 10rem;
    pointer-events: none;
  }

  @container hud (width < 1040px) {
    .corner {
      width: 9.1rem;
    }
  }

  .corner.right {
    align-items: flex-end;
  }

  .seat-wrap {
    position: relative;
    width: 100%;
    pointer-events: auto;
  }

  .slip {
    position: relative;
    width: 100%;
    height: 4.9rem;
    border-radius: 4px;
    transition: height var(--duration-standard) var(--ease-mechanical);
  }

  .slip.active {
    height: 5.35rem;
    margin-bottom: var(--space-2);
  }

  @container hud (width < 1040px) {
    .slip {
      height: 4.15rem;
    }
    .slip.active {
      height: 4.35rem;
      margin-bottom: var(--space-1);
    }
  }

  .slip.selected::after {
    content: "";
    position: absolute;
    inset: calc(-1 * var(--space-0-5));
    border: 1.5px solid var(--signal-attention);
    border-radius: 5px;
    pointer-events: none;
  }

  .slip-hit {
    position: absolute;
    inset: 0;
    z-index: 0;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .slip-hit:focus-visible {
    outline: 2px solid var(--signal-attention);
    outline-offset: 2px;
  }

  .bust {
    position: absolute;
    top: -0.22rem;
    bottom: 0;
    left: -0.2rem;
    width: 3.6rem;
    clip-path: polygon(-200% -100%, 300% -100%, 300% 72%, -200% 108%);
    pointer-events: none;
    z-index: 1;
    display: flex;
    align-items: flex-end;
  }

  @container hud (width < 1040px) {
    .bust {
      width: 3.2rem;
    }
  }

  .right .bust {
    left: auto;
    right: -0.2rem;
    transform: scaleX(-1);
  }

  .bust :global(.agent-portrait) {
    width: 100%;
    height: auto;
    filter: drop-shadow(0 5px 8px color-mix(in srgb, var(--ink-paper) 85%, transparent));
    transition: filter var(--duration-standard) var(--ease-mechanical);
  }

  .slip.active .bust :global(.agent-portrait) {
    filter:
      drop-shadow(0 0 1.5px var(--seat-col))
      drop-shadow(0 0 4px color-mix(in srgb, var(--seat-col) 70%, transparent))
      drop-shadow(0 5px 10px color-mix(in srgb, var(--ink-paper) 90%, transparent));
  }

  .cut {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
    z-index: 1;
  }

  .right .cut {
    transform: scaleX(-1);
  }

  .cut path {
    fill: none;
    stroke: var(--seat-col);
    stroke-width: 3.6;
    stroke-linecap: round;
  }

  .cut.black-seat .cut-rim {
    stroke: var(--seat-black-rim);
    stroke-width: 5.8;
  }

  .cut.black-seat .cut-core {
    stroke: var(--seat-black);
    stroke-width: 3.2;
  }

  .turn-stamp {
    position: absolute;
    left: 0.2rem;
    top: 93%;
    z-index: 1;
    transform-origin: 0 0;
    transform: rotate(-7.5deg);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.08em;
    line-height: 1;
    color: var(--signal-attention);
    text-shadow:
      0 1px 0 var(--ink-paper),
      0 0 8px var(--ink-paper);
    pointer-events: none;
    white-space: nowrap;
  }

  .right .turn-stamp {
    left: auto;
    right: 0.2rem;
    transform-origin: 100% 0;
    transform: rotate(7.5deg);
  }

  @container hud (width < 1040px) {
    .turn-stamp {
      font-size: var(--font-size-label);
      letter-spacing: 0.06em;
    }
  }

  .info {
    position: absolute;
    top: 0.1rem;
    left: 3.4rem;
    right: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-0-5);
    z-index: 1;
    pointer-events: none;
  }

  .right .info {
    left: 0;
    right: 3.4rem;
    align-items: flex-end;
  }

  @container hud (width < 1040px) {
    .info {
      left: 3rem;
    }
    .right .info {
      left: 0;
      right: 3rem;
    }
  }

  .name-row {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  .right .name-row {
    flex-direction: row-reverse;
  }

  .surname {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1;
    color: var(--ink-primary);
    text-shadow:
      0 1px 2px var(--ink-paper),
      0 0 8px var(--ink-paper);
    white-space: nowrap;
  }

  .slip.active .surname {
    color: var(--signal-attention);
  }

  .loc-row {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  .right .loc-row {
    flex-direction: row-reverse;
  }

  .city-chip {
    padding: var(--space-0-5) var(--space-1);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border: 1px solid var(--border-subtle);
    border-radius: 2px;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    line-height: 1.15;
    color: var(--ink-primary);
    white-space: nowrap;
  }

  .cover-badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-0-5);
    padding: var(--space-0-5) var(--space-1);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border: 1px solid var(--border-subtle);
    border-radius: 2px;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
    color: var(--ink-primary);
  }

  .cover-badge.low {
    border-color: var(--signal-espionage);
    color: var(--signal-espionage);
  }

  .trait-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-0-5) var(--space-1-5);
    border: 1px solid var(--border-subtle);
    border-radius: 2px;
    background: color-mix(in srgb, var(--surface-chrome) 88%, transparent);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-weight: 700;
    line-height: 1.15;
    white-space: nowrap;
  }

  .trait-chip.hazard {
    background: color-mix(in srgb, var(--signal-espionage-deep) 88%, var(--surface-desk));
    border-color: var(--signal-espionage);
    color: var(--surface-map-margin);
  }

  /* Unified inline action pips on the side of the slip opposite CURRENT TURN, keeping Month Track & passports 100% clear */
  .inline-pips {
    position: absolute;
    right: 0.1rem;
    top: 95%;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    pointer-events: none;
  }

  .right .inline-pips {
    right: auto;
    left: 0;
  }

  .inline-pips i {
    width: 0.52rem;
    height: 0.52rem;
    border-radius: 50%;
    border: 1.4px solid var(--border-strong);
    background: color-mix(in srgb, var(--surface-desk) 70%, transparent);
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      transform var(--duration-fast) var(--ease-mechanical);
  }

  .inline-pips i.on {
    border-color: var(--ink-paper);
    background: var(--signal-attention);
    box-shadow: 0 1px 3px var(--ink-paper);
  }

  .inline-pips i:not(.on) {
    transform: scale(0.84);
    opacity: 0.65;
  }

  /* Compact Season 2-style mini-cards painted with the canonical RegionPatternDefs */
  .mini-hand {
    --card-w: 1.95rem;
    display: flex;
    width: 100%;
    padding-top: var(--space-0-5);
    pointer-events: none;
  }

  .mini-hand.right {
    justify-content: flex-end;
  }

  /* Top corners stack vertically along the far outer walnut edge so Month Track and Threat Track stay 100% unobstructed */
  .mini-hand.vertical {
    flex-direction: column;
    width: auto;
    align-items: flex-start;
    padding-top: var(--space-1);
  }

  .mini-hand.vertical.right {
    align-items: flex-end;
  }

  .mini-hand.vertical-br {
    padding-top: 0;
    padding-bottom: var(--space-0-5);
  }

  /* With 4+ groups in BR, pair into a compact 2-column outer-margin grid so every stack's count badge stays 100% readable */
  .mini-hand.vertical-br.two-col {
    display: grid;
    grid-template-columns: repeat(2, 1.38rem);
    gap: var(--space-0-5);
    justify-items: end;
    align-items: end;
  }

  .mini-stack {
    position: relative;
    flex: none;
    width: var(--card-w);
    height: 2.75rem;
    pointer-events: auto;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .mini-hand.vertical .mini-stack {
    width: 1.88rem;
    height: 2.48rem;
  }

  .mini-hand.vertical-br .mini-stack {
    width: 1.56rem;
    height: 2.06rem;
  }

  .mini-hand.vertical-br.two-col .mini-stack {
    width: 1.38rem;
    height: 1.88rem;
  }

  .mini-stack + .mini-stack {
    /* lint-design:allow-layout-math */
    margin-left: min(var(--space-1), calc((100% - var(--n) * var(--card-w)) / max(1, var(--n) - 1)));
  }

  .mini-hand.vertical .mini-stack + .mini-stack {
    margin-left: 0;
    margin-top: calc(-1 * var(--space-2));
  }

  .mini-hand.vertical-br .mini-stack + .mini-stack {
    margin-left: 0;
    /* lint-design:allow-layout-math */
    margin-top: min(calc(-1 * var(--space-2-5)), calc((4.65rem - var(--n) * 2.06rem) / max(1, var(--n) - 1)));
  }

  .mini-hand.vertical-br.two-col .mini-stack + .mini-stack {
    margin-left: 0;
    margin-top: 0;
  }

  .mini-hand.vertical .mini-stack:hover {
    transform: translateX(4px);
    z-index: 1;
  }

  .mini-hand.vertical.right .mini-stack:hover {
    transform: translateX(-4px);
    z-index: 1;
  }

  .mini-stack:hover,
  .mini-stack:has(:focus-visible) {
    z-index: 1;
    transform: translateY(-0.28rem);
  }

  .tl .mini-stack:hover,
  .tr .mini-stack:hover,
  .tl .mini-stack:has(:focus-visible),
  .tr .mini-stack:has(:focus-visible) {
    transform: translateY(0.28rem);
  }

  .mini-sheet,
  .mini-card {
    position: absolute;
    inset: 0;
    border-radius: 3px;
    border: 1.2px solid color-mix(in srgb, var(--ink-paper) 82%, transparent);
  }

  .mini-sheet {
    background: color-mix(in srgb, var(--card-col) 76%, var(--ink-paper));
    transform: translate(calc(var(--depth) * 1.5px), calc(var(--depth) * -3px));
    box-shadow: var(--shadow-slip);
    pointer-events: none;
  }

  .tl .mini-sheet,
  .tr .mini-sheet {
    transform: translate(calc(var(--depth) * 1.5px), calc(var(--depth) * 3px));
  }

  .mini-card {
    z-index: 1;
    width: 100%;
    height: 100%;
    padding: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-0-5);
    background: var(--card-col);
    color: var(--card-tint);
    overflow: hidden;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .mini-hand.vertical:not(.two-col) .mini-card {
    justify-content: flex-start;
    padding-top: var(--space-1);
  }

  .mini-stack.symptom .mini-card {
    border-color: var(--signal-medusa);
  }

  .mini-pattern {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .mini-count {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
    min-width: 1.22rem;
    height: 1.22rem;
    padding: 0 var(--space-0-5);
    border-radius: 50%;
    background: color-mix(in srgb, var(--ink-paper) 82%, transparent);
    border: 1px solid var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    line-height: 1;
    color: var(--surface-map-margin);
  }

  /* Interactive Top Layer Hover Spread: keep outer anchor node untransformed so anchoredTopLayer measures true final height */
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
