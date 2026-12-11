<script lang="ts">
  import { pack, type Affiliation, type CityId, type PassportColor } from "@repo/game";
  import type { SeatCorner } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { HandFan as EngineHandFan } from "@stefan.inc/boardgame-engine/svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { AgentIdentity } from "#lib/agents/identity.svelte.ts";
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
    actionsLeft = 4,
    turnSteps = [],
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
    actionsLeft?: number;
    turnSteps?: readonly TurnStepEntry[];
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
  const cityName = $derived(pack.cityById[city].name);
  const stats = $derived(seatDossierStats(seat, identity.affiliation, era));
  const groups = $derived(groupHandForCorner(cards));
  const symptomCount = $derived(cards.filter((c) => c.symptom).length);
  const unlockedAffiliations = $derived<readonly Affiliation[]>(
    seatPassportAffiliations(identity.affiliation, unlockedCount),
  );

  let anchorEl = $state<HTMLElement | null>(null);
  let hovered = $state(false);
  let openTimer: ReturnType<typeof setTimeout> | null = null;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;

  function onEnter() {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (hovered) return;
    if (openTimer) clearTimeout(openTimer);
    openTimer = setTimeout(() => {
      openTimer = null;
      hovered = true;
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
    }, 140);
  }
</script>

<div
  bind:this={anchorEl}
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
    {@render miniHand()}
    {#if active}{@render turnTrack()}{/if}
  {:else}
    {#if active}{@render turnTrack()}{/if}
    {@render miniHand()}
    {@render seatCard()}
  {/if}

  {#if hovered}
    <!-- Interactive Season 2-style expanded dossier & fanned real cards in the Top Layer -->
    <div
      class="dossier-peek"
      class:right={isRight}
      class:top={isTop}
      onpointerenter={onEnter}
      onpointerleave={onLeave}
      {@attach anchoredTopLayer(() => anchorEl, {
        align: isRight ? "right" : "left",
        placement: isTop ? "bottom" : "top",
        gap: 6,
      })}
      {@attach feedback("OperativeDossierPeek", () => ({
        seat,
        surname: identity.surname,
        cards: cards.length,
      }))}
    >
      <PaperSheet {palette} stock="security" elevated tilt={isRight ? 0.35 : -0.35} seed={seat.length * 17}>
        <div class="dossier-spread" style:--seat-col={seatAccent}>
          <div class="dossier-body">
            <div class="dossier-portrait">
              <AgentPortrait {palette} {seat} width={72} height={88} transparent />
            </div>

            <div class="dossier-meta">
              <div class="dossier-head">
                <strong class="dossier-name">{identity.surname}</strong>
                <span class="dossier-passports">
                  {#each unlockedAffiliations as aff (aff)}
                    <span class="aff-pill" class:current={aff === identity.affiliation}>
                      <InlineSymbol id={aff} size="0.95rem" />
                    </span>
                  {/each}
                </span>
              </div>

              <div class="dossier-sub">
                <span>{identity.trade}</span>
                <span class="dot" aria-hidden="true">·</span>
                <span class="dossier-city">{cityName}</span>
              </div>

              {#if stats.specialization}
                <div class="dossier-spec">{stats.specialization}</div>
              {/if}

              <div class="dossier-cover" aria-label={`${stats.coverRemaining} cover pips intact`}>
                {#each Array.from({ length: stats.burnAt }, (_, idx) => idx) as idx (idx)}
                  <span
                    class="foil-pip"
                    class:scratched={idx < stats.scratchedCover}
                    class:burn={idx === stats.burnAt - 1}
                  ></span>
                {/each}
              </div>

              {#if stats.assets.length > 0 || stats.liabilities.length > 0}
                <div class="dossier-tags">
                  {#each stats.assets as asset (asset)}
                    <span class="d-tag asset">{asset}</span>
                  {/each}
                  {#each stats.liabilities as liability (liability)}
                    <span class="d-tag liability">{liability}</span>
                  {/each}
                </div>
              {/if}

              <div class="dossier-actions">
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
                <button
                  type="button"
                  class="dossier-btn"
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

          {#if cards.length > 0}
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
  {/if}
</div>

{#snippet turnTrack()}
  <div class="turn-rail" class:right={isRight} {@attach feedback("ActiveTurnPips", () => ({ seat, actionsLeft, steps: turnSteps.length }))}>
    <div class="pips" role="img" aria-label={`${actionsLeft} of 4 actions left`}>
      {#each [0, 1, 2, 3] as idx (idx)}
        <i class:on={idx < actionsLeft} aria-hidden="true"></i>
      {/each}
    </div>
    {#if turnSteps.length > 0}
      <ol class="turn-steps">
        {#each turnSteps.slice(-2) as step (step.id)}
          <li>
            <InlineSymbol id={step.symbol} size="0.76rem" />
            <b>{step.label}</b>
          </li>
        {/each}
      </ol>
    {/if}
  </div>
{/snippet}

{#snippet seatCard()}
  <div class="seat-wrap">
    <div class="slip" class:active class:selected>
      <button
        type="button"
        class="slip-hit"
        aria-pressed={selected}
        aria-label={`Inspect ${identity.surname}'s hand (${cards.length} cards)`}
        onclick={onselect}
        ondblclick={onopenpassport}
      ></button>

      <div class="bust" aria-hidden="true">
        <AgentPortrait {palette} {seat} width={78} height={96} transparent />
      </div>

      <svg class="cut" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-2 97 L56 85" vector-effect="non-scaling-stroke" />
      </svg>

      {#if active}
        <span class="turn-stamp" data-ambient-animation>CURRENT TURN</span>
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
          <InlineSymbol id={identity.affiliation} size="0.98rem" />
          <strong class="surname">{identity.surname}</strong>
        </div>

        <div class="loc-row">
          <span class="city-chip">{cityName}</span>
          <span class="mini-cover" aria-hidden="true">
            {#each Array.from({ length: Math.min(6, stats.burnAt) }, (_, idx) => idx) as idx (idx)}
              <i class:gone={idx < Math.round((stats.scratchedCover / stats.burnAt) * 6)}></i>
            {/each}
          </span>
        </div>

        {#if symptomCount > 0}
          <span class="trait-chip hazard">
            <InlineSymbol id="medusa" size="0.8rem" />
            <span>{symptomCount > 1 ? `${symptomCount} Symptoms` : "Symptomatic"}</span>
          </span>
        {/if}
      </div>
    </div>
  </div>
{/snippet}

{#snippet miniHand()}
  {#if showHand && groups.length > 0}
    <div
      class="mini-hand"
      class:right={isRight}
      style:--n={groups.length}
      role="group"
      aria-label={`${identity.surname}'s cards`}
      {@attach feedback("CornerMiniHand", () => ({ seat, groups: groups.length, cards: cards.length }))}
    >
      {#each groups as group (group.key)}
        {@const patId = `mini-pat-${seat}-${group.key.replace(/[^a-z0-9]/gi, "-")}`}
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
            {#if group.pattern}
              <svg class="mini-pattern" viewBox="0 0 36 52" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  {#if group.pattern === "stripes"}
                    <pattern id={patId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                      <line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" stroke-width="2.2" />
                    </pattern>
                  {:else if group.pattern === "chevrons"}
                    <pattern id={patId} width="10" height="8" patternUnits="userSpaceOnUse">
                      <path d="M0 6 L5 2 L10 6" fill="none" stroke="currentColor" stroke-width="1.6" />
                    </pattern>
                  {:else if group.pattern === "diamonds"}
                    <pattern id={patId} width="10" height="10" patternUnits="userSpaceOnUse">
                      <path d="M5 1 L9 5 L5 9 L1 5 Z" fill="none" stroke="currentColor" stroke-width="1.4" />
                    </pattern>
                  {:else if group.pattern === "crosses"}
                    <pattern id={patId} width="10" height="10" patternUnits="userSpaceOnUse">
                      <path d="M5 2 V8 M2 5 H8" stroke="currentColor" stroke-width="1.5" />
                    </pattern>
                  {:else if group.pattern === "scallops"}
                    <pattern id={patId} width="12" height="8" patternUnits="userSpaceOnUse">
                      <path d="M0 8 A6 6 0 0 1 12 8" fill="none" stroke="currentColor" stroke-width="1.5" />
                    </pattern>
                  {:else}
                    <pattern id={patId} width="12" height="8" patternUnits="userSpaceOnUse">
                      <path d="M0 4 Q3 1 6 4 T12 4" fill="none" stroke="currentColor" stroke-width="1.5" />
                    </pattern>
                  {/if}
                </defs>
                <rect width="36" height="52" fill={`url(#${patId})`} />
              </svg>
            {/if}

            {#if group.symbol}
              <InlineSymbol id={group.symbol} size="0.95rem" />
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
    gap: 0.28rem;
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

  /* Boxless Season 2-adapted operative silhouette standing directly over the dark walnut desk */
  .slip {
    position: relative;
    width: 100%;
    height: 4.9rem;
    border-radius: 4px;
    transition: height var(--duration-standard) var(--ease-mechanical);
  }

  .slip.active {
    height: 5.55rem;
    margin-bottom: 0.55rem;
  }

  @container hud (width < 1040px) {
    .slip {
      height: 4.35rem;
    }
    .slip.active {
      height: 4.95rem;
      margin-bottom: 0.5rem;
    }
  }

  .slip.selected::after {
    content: "";
    position: absolute;
    inset: -3px;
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
    top: -0.25rem;
    bottom: 0;
    left: -0.2rem;
    width: 3.7rem;
    clip-path: polygon(-200% -100%, 300% -100%, 300% 72%, -200% 108%);
    pointer-events: none;
    z-index: 1;
    display: flex;
    align-items: flex-end;
  }

  @container hud (width < 1040px) {
    .bust {
      width: 3.25rem;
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

  .turn-stamp {
    position: absolute;
    left: 0.2rem;
    top: 93%;
    z-index: 1;
    transform-origin: 0 0;
    transform: rotate(-7.5deg);
    font-family: var(--font-display);
    font-size: 0.84rem;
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

  .info {
    position: absolute;
    top: 0.1rem;
    left: 3.45rem;
    right: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.16rem;
    z-index: 1;
    pointer-events: none;
  }

  .right .info {
    left: 0;
    right: 3.45rem;
    align-items: flex-end;
  }

  @container hud (width < 1040px) {
    .info {
      left: 3.05rem;
    }
    .right .info {
      left: 0;
      right: 3.05rem;
    }
  }

  .name-row {
    display: inline-flex;
    align-items: center;
    gap: 0.22rem;
  }

  .right .name-row {
    flex-direction: row-reverse;
  }

  .surname {
    font-family: var(--font-display);
    font-size: 0.98rem;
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
    gap: 0.24rem;
  }

  .right .loc-row {
    flex-direction: row-reverse;
  }

  .city-chip {
    padding: 0.06rem 0.3rem;
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border: 1px solid var(--border-subtle);
    border-radius: 2px;
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    line-height: 1.15;
    color: var(--ink-primary);
    white-space: nowrap;
  }

  .mini-cover {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }

  .mini-cover i {
    display: block;
    width: 0.3rem;
    height: 0.3rem;
    border-radius: 1px;
    background: var(--surface-cover-foil);
    border: 1px solid var(--ink-paper);
  }

  .mini-cover i.gone {
    background: var(--signal-espionage-deep);
    opacity: 0.85;
  }

  .trait-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.06rem 0.32rem;
    border: 1px solid var(--border-subtle);
    border-radius: 2px;
    background: color-mix(in srgb, var(--surface-chrome) 88%, transparent);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    font-size: 0.7rem;
    font-weight: 700;
    line-height: 1.15;
    white-space: nowrap;
  }

  .trait-chip.hazard {
    background: color-mix(in srgb, var(--signal-espionage-deep) 88%, var(--surface-desk));
    border-color: var(--signal-espionage);
    color: var(--surface-map-margin);
  }

  /* Active turn pips & steps stacked inside the corner column so they never overlap 3D passports or cities */
  .turn-rail {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.2rem;
    pointer-events: none;
  }

  .turn-rail.right {
    align-items: flex-end;
  }

  .pips {
    display: inline-flex;
    align-items: center;
    gap: 0.24rem;
    padding: 0.14rem 0.34rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface-desk) 82%, transparent);
    border: 1px solid var(--border-subtle);
  }

  .pips i {
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
    border: 1.4px dashed var(--border-strong);
    background: color-mix(in srgb, var(--surface-desk) 65%, transparent);
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      transform var(--duration-fast) var(--ease-mechanical);
  }

  .pips i.on {
    border-style: solid;
    border-color: var(--ink-paper);
    background: var(--signal-attention);
    box-shadow: 0 1px 3px var(--ink-paper);
  }

  .pips i:not(.on) {
    transform: scale(0.84);
    opacity: 0.7;
  }

  .turn-steps {
    display: flex;
    flex-direction: column;
    gap: 0.16rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .turn-steps li {
    display: inline-flex;
    align-items: center;
    gap: 0.24rem;
    padding: 0.12rem 0.38rem;
    background: color-mix(in srgb, var(--surface-manila) 94%, transparent);
    border-left: 3px solid var(--seat-col);
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
    font-family: var(--font-ui);
    font-size: 0.72rem;
    white-space: nowrap;
  }

  .turn-steps b {
    font-weight: 700;
  }

  /* Compact Season 2-style mini-cards stacked by region (+ mandatory geometric pattern) */
  .mini-hand {
    --card-w: 1.95rem;
    display: flex;
    width: 100%;
    padding-top: 0.14rem;
    pointer-events: auto;
  }

  .mini-hand.right {
    justify-content: flex-end;
  }

  .mini-stack {
    position: relative;
    flex: none;
    width: var(--card-w);
    height: 2.75rem;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .mini-stack + .mini-stack {
    margin-left: min(0.28rem, calc((100% - var(--n) * var(--card-w)) / max(1, var(--n) - 1)));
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
    border: 1px solid color-mix(in srgb, var(--ink-paper) 75%, transparent);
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
    gap: 0.08rem;
    background: var(--card-col);
    color: var(--card-tint);
    overflow: hidden;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .mini-stack.symptom .mini-card {
    border-color: var(--signal-medusa);
  }

  .mini-pattern {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0.34;
    pointer-events: none;
  }

  .mini-count {
    position: relative;
    z-index: 1;
    font-family: var(--font-display);
    font-size: 1.12rem;
    font-weight: 800;
    line-height: 1;
    color: var(--surface-map-margin);
    text-shadow: 0 1px 3px var(--ink-paper);
  }

  /* Interactive Top Layer Hover Spread: unified PaperSheet holding operative stats + fanned real cards */
  .dossier-peek {
    position: fixed;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    pointer-events: auto;
    z-index: var(--z-tooltip);
    animation: peek-in var(--duration-fast) var(--ease-mechanical);
  }

  .dossier-spread {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.58rem 0.78rem 0.68rem;
    border-left: 4px solid var(--seat-col);
    color: var(--ink-paper);
    min-width: 19rem;
    max-width: 24rem;
  }

  .dossier-body {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.65rem;
  }

  .dossier-portrait {
    width: 4.2rem;
    height: 5.15rem;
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
    gap: 0.24rem;
  }

  .dossier-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
  }

  .dossier-name {
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1;
    color: var(--ink-paper);
  }

  .dossier-passports {
    display: inline-flex;
    align-items: center;
    gap: 0.18rem;
  }

  .aff-pill {
    display: inline-flex;
    opacity: 0.45;
  }

  .aff-pill.current {
    opacity: 1;
  }

  .dossier-sub {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.24rem;
    font-family: var(--font-ui);
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--ink-paper-muted);
  }

  .dossier-city {
    font-family: var(--font-typewriter);
    font-weight: 700;
    color: var(--ink-paper);
  }

  .dot {
    opacity: 0.5;
  }

  .dossier-spec {
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--surface-blueprint-deep);
  }

  .dossier-cover {
    display: inline-flex;
    align-items: center;
    gap: 0.16rem;
  }

  .foil-pip {
    width: 0.68rem;
    height: 0.68rem;
    border-radius: 50%;
    background: var(--surface-cover-foil);
    border: 1.3px solid var(--ink-paper);
  }

  .foil-pip.scratched {
    background: transparent;
    border-style: dashed;
    border-color: var(--ink-paper-muted);
  }

  .foil-pip.burn {
    border-color: var(--signal-espionage-deep);
  }

  .dossier-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.24rem;
  }

  .d-tag {
    padding: 0.08rem 0.36rem;
    border-radius: 2px;
    font-family: var(--font-ui);
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.2;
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
    gap: 0.32rem;
    padding-top: 0.12rem;
  }

  .dossier-btn {
    padding: 0.14rem 0.44rem;
    background: var(--surface-map-margin);
    border: 1.2px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .dossier-btn:hover {
    background: var(--signal-attention);
  }

  .peek-fan {
    padding-top: 0.28rem;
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
