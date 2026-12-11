<script lang="ts">
  import {
    registerTrailerCapture,
    waitAnimationFrame,
  } from "@stefan.inc/boardgame-engine/browser";
  import { tick, onMount } from "svelte";
  import { agentRoster, loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import CityCard from "#lib/cards/CityCard.svelte";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import type { DeckArtSet } from "#lib/cards/deckCards.ts";
  import { CAST_ROSTER } from "#lib/characters/cast.ts";
  import InfiltrationBlueprint from "#lib/infiltration/InfiltrationBlueprint.svelte";
  import PassportBooklet from "#lib/passports/PassportBooklet.svelte";
  import Desk from "#lib/scene/Desk.svelte";
  import { loadDeskModels, type DeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import { Table } from "#lib/scene/table.svelte.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { applyDeskFrame, evaluateTrailerFrame } from "./director.ts";
  import { TRAILER_DURATION_MS, TRAILER_FPS, TRAILER_TOTAL_FRAMES } from "./storyboard.ts";

  type Props = {
    timeMs: number;
    captureMode?: boolean;
    onseek?: (ms: number) => void;
    onreadychange?: (ready: boolean) => void;
  };
  let { timeMs, captureMode = false, onseek, onreadychange }: Props = $props();

  const table = new Table();
  let palette = $state<Palette | null>(null);
  let models = $state<DeskModels | null>(null);
  let mapBase = $state<HTMLImageElement | null>(null);
  let cardArt = $state<DeckArtSet>({});
  let assetsReady = $state(false);
  let deskHandle = $state<{ renderNow: () => void } | null>(null);

  const ready = $derived(assetsReady && deskHandle !== null);

  $effect(() => {
    onreadychange?.(ready);
  });

  onMount(async () => {
    const pal = readPalette();
    palette = pal;
    const [loadedBase, loadedModels, eventAirlift, escalationAlert, satelliteOrbit, symptomMemory] =
      await Promise.all([
        loadMapBase(),
        loadDeskModels(),
        loadImageAsset("/art/cards/event-airlift.webp"),
        loadImageAsset("/art/cards/escalation-alert.webp"),
        loadImageAsset("/art/cards/satellite-orbit.webp"),
        loadImageAsset("/art/cards/symptom-memory.webp"),
        loadPaintFonts(pal),
        // Pre-warm character portraits so Shot 04 & Shot 08 cut instantaneously with zero decode flash.
        loadImageAsset("/art/characters/coop.webp"),
        loadImageAsset("/art/characters/morris.webp"),
        loadImageAsset("/art/characters/sabik-hidden.webp"),
        loadImageAsset("/art/characters/sabik-unmasked.webp"),
      ]);
    mapBase = loadedBase;
    models = loadedModels;
    cardArt = { eventAirlift, escalationAlert, satelliteOrbit, symptomMemory };
    applyDeskFrame(table, timeMs);
    assetsReady = true;
  });

  const frame = $derived(evaluateTrailerFrame(timeMs));

  // Keep 3D Desk poses & agent disguise state strictly locked to `timeMs`.
  $effect(() => {
    applyDeskFrame(table, frame.timeMs);
    const nextDisguise = frame.activeStage === "passport" ? frame.passportView.disguise : "glasses";
    if (agentRoster.green.disguise !== nextDisguise) {
      agentRoster.green.disguise = nextDisguise;
    }
    if (deskHandle && captureMode) {
      deskHandle.renderNow();
    }
  });

  $effect(() =>
    registerTrailerCapture({
      durationMs: TRAILER_DURATION_MS,
      fps: TRAILER_FPS,
      totalFrames: TRAILER_TOTAL_FRAMES,
      isReady: () => ready,
      getShot: (ms) => evaluateTrailerFrame(ms).shot.id,
      seek: async (ms) => {
        onseek?.(ms);
        await tick();
        applyDeskFrame(table, ms);
        await tick();
        deskHandle?.renderNow();
        await waitAnimationFrame(1);
        deskHandle?.renderNow();
      },
    }),
  );

  const coop = CAST_ROSTER.find((c) => c.id === "coop")!;
  const morris = CAST_ROSTER.find((c) => c.id === "morris")!;
  const sabik = CAST_ROSTER.find((c) => c.id === "sabik")!;

  const activeHandler = $derived.by(() => {
    const key = frame.handlerView.active;
    if (key === "coop") {
      return {
        member: coop,
        portrait: coop.portraitUrl!,
        kicker: "PROLOGUE · CASE OFFICER · DESK 4",
        quote: "Keep your passports dry and watch Prague. Let's get you into the field.",
        stock: "manila" as const,
        coffeeRing: true,
        tone: "coop" as const,
      };
    }
    if (key === "morris") {
      return {
        member: morris,
        portrait: morris.portraitUrl!,
        kicker: "MAY UPDATE · CHANGE OF COMMAND",
        quote: "Cooper's informal arrangements end today. Be aware that I have high expectations.",
        stock: "security" as const,
        coffeeRing: false,
        tone: "morris" as const,
      };
    }
    if (key === "sabik-hidden") {
      return {
        member: sabik,
        portrait: sabik.portraitUrl!,
        kicker: "DEAD DROP · UNVERIFIED SOURCE",
        quote: "MEDUSA isn't a flu — it's an iron cage, and your buddy Coop signed the lock.",
        stock: "manila" as const,
        coffeeRing: false,
        tone: "sabik" as const,
      };
    }
    return {
      member: sabik,
      portrait: sabik.unmaskedPortraitUrl!,
      kicker: "NOVEMBER · OPS 76 · FACE TO FACE",
      quote: "Help me burn PEARL to ash — or step aside.",
      stock: "manila" as const,
      coffeeRing: false,
      tone: "unmasked" as const,
    };
  });

  const COLD_TELEGRAPH = "FIELD MANUAL N4245.3 · EYES ONLY";
  const TITLE_FOOTER = "1962 · FULL 12-MONTH CO-OP LEGACY ENGINE · PLAY NOW";
</script>

<div class="cinema-frame" class:capture={captureMode}>
  {#if palette && models && mapBase}
    <!-- LAYER 1: Real 3D Situation Room Desk (kept hot underneath every cut so WebGL never flashes) -->
    <div class="stage-layer desk-layer" class:dimmed={frame.titleLockup > 0.01}>
      <Desk
        {table}
        {palette}
        {models}
        {mapBase}
        ambient="on"
        boardPieces={frame.boardPieces}
        satellites={frame.satellites}
        explosions={frame.explosions}
        clockSec={frame.clockSec}
        cameraShake={frame.cameraShake}
        preserveDrawingBuffer={captureMode}
        onready={(h) => (deskHandle = h)}
      />
    </div>

    <!-- LAYER 2: Real PassportBooklet Spread (Shot 02b & Shot 09b) -->
    {#if frame.activeStage === "passport"}
      <div class="stage-layer overlay-surface">
        <div class="fit-canvas" style:transform={`scale(${frame.passportView.zoom})`}>
          <PassportBooklet
            {palette}
            seat="green"
            era="august"
            activeAffiliation={frame.passportView.affiliation}
            coverScratched={frame.passportView.coverScratched}
            chronicInfections={1}
          />
        </div>
      </div>
    {/if}

    <!-- LAYER 3: Real Character Handler Dossiers (Shot 04 & Shot 08a) -->
    {#if frame.activeStage === "handlers"}
      <div class="stage-layer overlay-surface" data-handler={activeHandler.tone}>
        <DeskSurface {palette}>
          <div class="handler-stage" data-handler={activeHandler.tone}>
            {#if activeHandler.tone === "unmasked"}
              <div class="unmasked-noir" style:transform={`scale(${frame.handlerView.slamScale})`}>
                <figure class="unmasked-portrait">
                  <img src={activeHandler.portrait} alt={activeHandler.member.name} />
                </figure>
                <div class="unmasked-copy">
                  <span class="unmasked-tag">{activeHandler.kicker}</span>
                  <h2>{activeHandler.member.name}</h2>
                  <blockquote>“{activeHandler.quote}”</blockquote>
                  <div class="unmasked-symbols">
                    <InlineSymbol id="medusa" size="xl" />
                    <span>SUBJECT ALPHA · COdA EXPOSURE CONFIRMED</span>
                  </div>
                </div>
              </div>
            {:else}
              <div class="dossier-slam" style:transform={`scale(${frame.handlerView.slamScale})`}>
                <PaperSheet
                  {palette}
                  stock={activeHandler.stock}
                  tilt={activeHandler.tone === "morris" ? 0 : activeHandler.tone === "sabik" ? -1.4 : -0.6}
                  coffeeRing={activeHandler.coffeeRing}
                  seed={activeHandler.tone.length * 37}
                >
                  <article class="handler-card" data-tone={activeHandler.tone}>
                    {#if activeHandler.tone === "morris"}
                      <div class="morris-bar" aria-hidden="true"></div>
                    {/if}
                    <figure class="handler-photo" data-tone={activeHandler.tone}>
                      <img src={activeHandler.portrait} alt={activeHandler.member.name} />
                      <figcaption>{activeHandler.member.callsign}</figcaption>
                    </figure>
                    <div class="handler-text">
                      <span class="handler-kicker">{activeHandler.kicker}</span>
                      <h2>{activeHandler.member.name}</h2>
                      <p class="handler-role">{activeHandler.member.callsign}</p>
                      <blockquote class="handler-quote">“{activeHandler.quote}”</blockquote>
                    </div>
                  </article>
                </PaperSheet>
              </div>
            {/if}
          </div>
        </DeskSurface>
      </div>
    {/if}

    <!-- LAYER 4: Real City & Deck Cards Escalation Slam (Shot 05) -->
    {#if frame.activeStage === "cards"}
      <div class="stage-layer overlay-surface">
        <DeskSurface {palette}>
          <div class="cards-cinema">
            <div class="city-fan">
              <div
                class="fan-card left"
                style:transform={`translate(${-16 - frame.cardsView.escalationSlam * 8}%, 4%) rotate(${-11 - frame.cardsView.escalationSlam * 4}deg)`}
              >
                <CityCard {palette} {mapBase} city="east-berlin" size="xl" />
              </div>
              <div
                class="fan-card center"
                style:transform={`translate(0%, ${-2 + frame.cardsView.escalationSlam * 4}%) rotate(1deg)`}
              >
                <CityCard {palette} {mapBase} city="moscow" size="xl" />
              </div>
              <div
                class="fan-card right"
                style:transform={`translate(${16 + frame.cardsView.escalationSlam * 8}%, 5%) rotate(${12 + frame.cardsView.escalationSlam * 4}deg)`}
              >
                <CityCard {palette} {mapBase} city="havana" size="xl" />
              </div>
            </div>

            {#if frame.cardsView.flanksIn > 0.01}
              <div
                class="flank-card left"
                style:opacity={frame.cardsView.flanksIn}
                style:transform={`translateX(${(1 - frame.cardsView.flanksIn) * -120}px) rotate(-7deg)`}
              >
                <DeckCard {palette} {mapBase} art={cardArt} kind="satellite" region="europe" size="xl" />
              </div>
              <div
                class="flank-card right"
                style:opacity={frame.cardsView.flanksIn}
                style:transform={`translateX(${(1 - frame.cardsView.flanksIn) * 120}px) rotate(7deg)`}
              >
                <DeckCard {palette} {mapBase} art={cardArt} kind="symptom" title="Memory Loss" size="xl" />
              </div>
            {/if}

            {#if frame.cardsView.escalationSlam > 0.01}
              <div
                class="escalation-slam"
                style:opacity={frame.cardsView.escalationSlam}
                style:transform={`scale(${1.62 - frame.cardsView.escalationSlam * 0.62}) rotate(${-5 + frame.cardsView.escalationSlam * 3.5}deg)`}
              >
                <DeckCard {palette} {mapBase} art={cardArt} kind="escalation" size="2xl" />
              </div>
            {/if}
          </div>
        </DeskSurface>
      </div>
    {/if}

    <!-- LAYER 5: Real 17-Room PEARL Compound Cyanotype Blueprint (Shot 07 & Shot 09c) -->
    {#if frame.activeStage === "pearl"}
      <div class="stage-layer overlay-surface">
        <div class="fit-canvas pearl-fit" style:transform={`scale(${frame.pearlView.zoom})`}>
          <InfiltrationBlueprint
            {palette}
            {mapBase}
            siteId="pearl"
            controlledOpenedDoors={frame.pearlView.openedDoors}
            door41Slammed={frame.pearlView.door41Slammed}
            portableComputer={true}
            controlledPawnRoom={frame.pearlView.pawnRoom}
            controlledRevealedTokens={frame.pearlView.revealedTokens}
            controlledTunnels={frame.pearlView.tunnels}
            controlledHandIndex={frame.pearlView.handIndex}
            showAsideTab={false}
          />
        </div>
      </div>
    {/if}

    <!-- LAYER 6: Cold Open Saul Bass Geometric Iris (Shot 01: 0 - 1.48s) -->
    {#if frame.irisOpen < 0.995}
      <div class="saul-iris" style:opacity={1 - Math.max(0, (frame.irisOpen - 0.65) / 0.35)}>
        <div class="iris-blade top" style:transform={`translateY(${-frame.irisOpen * 105}%)`}></div>
        <div class="iris-blade bottom" style:transform={`translateY(${frame.irisOpen * 105}%)`}></div>
        <div
          class="iris-emblem"
          style:transform={`scale(${1 + frame.irisOpen * 0.45})`}
          style:opacity={Math.max(0, 1 - frame.irisOpen * 1.8)}
        >
          <div class="iris-ring"></div>
          <span class="iris-year">1962</span>
          {#if frame.coldTypeChars > 0}
            <span class="iris-telegraph">{COLD_TELEGRAPH.slice(0, frame.coldTypeChars)}</span>
          {/if}
        </div>
      </div>
    {/if}

    <!-- LAYER 7: Kinetic 1962 Editorial Supercards -->
    {#if frame.superCard && frame.titleLockup <= 0.01}
      <div
        class="super-card"
        data-accent={frame.superCard.accent}
        data-align={frame.superCard.align}
        style:opacity={frame.superCard.opacity}
        style:transform={`translateY(${frame.superCard.slidePx}px)`}
      >
        <span class="super-rule" aria-hidden="true"></span>
        <div class="super-lines">
          <span class="super-kicker">{frame.superCard.kicker}</span>
          <strong class="super-headline">{frame.superCard.headline}</strong>
        </div>
      </div>
    {/if}

    <!-- LAYER 8: Grand Finale Saul Bass Venetian-Blinds Title Slam (Shot 10: 25.0s - 28.0s) -->
    {#if frame.titleLockup > 0.01}
      <div class="finale-lockup" style:opacity={frame.titleLockup}>
        <div class="finale-blinds" aria-hidden="true">
          {#each [0, 1, 2, 3, 4, 5] as slat (slat)}
            <span style:transform={`scaleX(${frame.titleLockup})`}></span>
          {/each}
        </div>
        <div
          class="finale-center"
          style:transform={`scale(${1.26 - frame.titleLockup * 0.26})`}
        >
          <span class="finale-eyebrow">DEPARTMENT OF SABOTAGE · N4245.3</span>
          <h1 class="finale-title">
            <span class="title-top">PANDEMIC LEGACY</span>
            <span class="title-sub">SEASON <span class="title-zero">0</span></span>
          </h1>
          <div class="finale-medallions">
            <InlineSymbol id="allied" size="3xl" />
            <InlineSymbol id="neutral" size="3xl" />
            <InlineSymbol id="soviet" size="3xl" />
          </div>
          <p class="finale-footer">{TITLE_FOOTER.slice(0, frame.titleTypeChars)}<span class="cursor">_</span></p>
        </div>
      </div>
    {/if}

    <!-- LAYER 9: Pyrotechnic Flash Impulse + Cinema Vignette + Fade-to-Black -->
    {#if frame.flashOpacity > 0.005}
      <div class="blast-flash" data-tone={frame.flashTone} style:opacity={frame.flashOpacity}></div>
    {/if}
    <div class="cinema-vignette" aria-hidden="true"></div>
    {#if frame.fadeToBlack > 0.005}
      <div class="fade-curtain" style:opacity={frame.fadeToBlack}></div>
    {/if}
  {:else}
    <div class="loading-slate">
      <span>LOADING 1962 SITUATION ROOM ASSETS…</span>
    </div>
  {/if}
</div>

<style>
  .cinema-frame {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: var(--surface-desk);
    container-type: size;
    user-select: none;
  }

  .cinema-frame.capture {
    width: 100vw;
    height: 100vh;
    aspect-ratio: auto;
  }

  .stage-layer {
    position: absolute;
    inset: 0;
  }

  .desk-layer {
    z-index: 0;
  }

  .desk-layer.dimmed {
    filter: brightness(0.45) contrast(1.12);
  }

  .overlay-surface {
    z-index: var(--z-hud);
    display: grid;
    place-items: center;
    background: var(--surface-desk-wood-grain);
    overflow: hidden;
  }

  .overlay-surface :global(.desk-surface) {
    width: 100%;
    height: 100%;
    border-radius: 0;
    padding: var(--space-5) var(--space-11);
    display: grid;
    place-items: center;
  }

  .fit-canvas {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    transform-origin: center;
  }

  .fit-canvas :global(.desk-surface) {
    width: 100%;
    height: 100%;
    border-radius: 0;
    display: grid;
    place-items: center;
    padding: var(--space-4) var(--space-10);
  }

  .pearl-fit :global(.blueprint-sheet) {
    width: min(94cqw, calc(66cqh * var(--sheet-aspect, 1.82)));
  }

  /* Shot 04 & Shot 08a: Handler Dossiers */
  .handler-stage {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
  }

  .dossier-slam {
    width: min(82cqw, 61.25rem);
    transform-origin: center;
  }

  .handler-card {
    position: relative;
    display: grid;
    grid-template-columns: 22cqw minmax(0, 1fr);
    gap: var(--space-10);
    padding: var(--space-8) var(--space-12);
    align-items: center;
    color: var(--ink-paper);
  }

  .morris-bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: var(--space-2);
    background: var(--signal-espionage-deep);
  }

  .handler-photo {
    margin: 0;
    padding: var(--space-2);
    background: var(--surface-map-margin);
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    transform: rotate(-1.5deg);
  }

  .handler-photo[data-tone="morris"] {
    border-color: var(--signal-espionage-deep);
    border-width: 3px;
    transform: rotate(0deg);
  }

  .handler-photo img {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 4;
    object-fit: cover;
  }

  .handler-photo figcaption {
    margin-top: var(--space-2);
    text-align: center;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .handler-text {
    display: grid;
    gap: var(--space-3);
  }

  .handler-kicker {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    letter-spacing: 0.14em;
    color: var(--signal-espionage-deep);
  }

  .handler-text h2 {
    margin: 0;
    font-family: var(--font-display);
    /* lint-design:allow-display-size */
    font-size: 3.75rem;
    font-weight: 800;
    line-height: 0.96;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .handler-role {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-sheet-title);
    color: var(--ink-paper-muted);
  }

  .handler-quote {
    margin: var(--space-2) 0 0;
    padding-left: var(--space-6);
    border-left: 4px solid var(--signal-espionage);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-display);
    font-weight: 700;
    line-height: 1.35;
    color: var(--ink-paper);
  }

  /* Shot 08a: Sabik Unmasked stark noir confrontation */
  .unmasked-noir {
    width: min(86cqw, 67.5rem);
    display: grid;
    grid-template-columns: 28cqw minmax(0, 1fr);
    gap: var(--space-14);
    align-items: center;
    padding: var(--space-8) var(--space-12);
    background: color-mix(in srgb, var(--surface-desk) 92%, transparent);
    border: 2px solid color-mix(in srgb, var(--signal-medusa) 48%, var(--border-strong));
    box-shadow: var(--shadow-document);
  }

  .unmasked-portrait {
    margin: 0;
    border: 2px solid var(--signal-medusa);
    box-shadow: var(--shadow-lifted);
  }

  .unmasked-portrait img {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 4;
    object-fit: cover;
    filter: contrast(1.14) saturate(0.92);
  }

  .unmasked-copy {
    display: grid;
    gap: var(--space-3-5);
    color: var(--ink-primary);
  }

  .unmasked-tag {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    letter-spacing: 0.16em;
    color: var(--signal-medusa);
  }

  .unmasked-copy h2 {
    margin: 0;
    font-family: var(--font-display);
    /* lint-design:allow-display-size */
    font-size: 4.5rem;
    font-weight: 800;
    line-height: 0.94;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .unmasked-copy blockquote {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-display);
    font-weight: 700;
    line-height: 1.32;
    color: var(--surface-manila);
  }

  .unmasked-symbols {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    letter-spacing: 0.12em;
    color: var(--signal-medusa);
  }

  /* Shot 05: Cards Escalation Tabletop Spread */
  .cards-cinema {
    position: relative;
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
  }

  .city-fan {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-7);
  }

  .fan-card {
    transform-origin: center bottom;
  }

  .flank-card {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: var(--z-pick);
  }

  .flank-card.left {
    left: 11cqw;
  }

  .flank-card.right {
    right: 11cqw;
  }

  .escalation-slam {
    position: absolute;
    z-index: var(--z-show);
    filter: drop-shadow(0 20px 36px var(--surface-desk));
  }

  /* Shot 01: Saul Bass Geometric Iris */
  .saul-iris {
    position: absolute;
    inset: 0;
    z-index: var(--z-cover);
    pointer-events: none;
    overflow: hidden;
  }

  .iris-blade {
    position: absolute;
    left: 0;
    right: 0;
    height: 52%;
    background: var(--signal-espionage-deep);
  }

  .iris-blade.top {
    top: 0;
    border-bottom: 4px solid var(--surface-desk);
  }

  .iris-blade.bottom {
    bottom: 0;
    border-top: 4px solid var(--surface-desk);
  }

  .iris-emblem {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: var(--space-4);
    color: var(--surface-manila);
  }

  .iris-ring {
    position: absolute;
    width: 34cqw;
    height: 34cqw;
    border-radius: 50%;
    border: 6px solid var(--surface-desk);
    box-shadow: 0 0 0 18px color-mix(in srgb, var(--surface-desk) 32%, transparent);
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  }

  .iris-year {
    position: relative;
    font-family: var(--font-display);
    /* lint-design:allow-display-size */
    font-size: 11rem;
    font-weight: 800;
    line-height: 0.86;
    letter-spacing: 0.08em;
    color: var(--surface-desk);
  }

  .iris-telegraph {
    position: relative;
    padding: var(--space-1-5) var(--space-6);
    background: var(--surface-desk);
    color: var(--surface-manila);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-overlay-title);
    font-weight: 700;
    letter-spacing: 0.16em;
  }

  /* Kinetic Supercards */
  .super-card {
    position: absolute;
    left: 3.4cqw;
    bottom: 4.8cqh;
    z-index: var(--z-bar);
    display: flex;
    align-items: stretch;
    gap: var(--space-5);
    padding: var(--space-3) var(--space-8) var(--space-3) var(--space-6);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    pointer-events: none;
  }

  .super-card[data-align="bottom-right"] {
    left: auto;
    right: 3.4cqw;
  }

  .super-rule {
    width: var(--space-1-5);
    background: var(--signal-attention);
  }

  .super-card[data-accent="espionage"] .super-rule {
    background: var(--signal-espionage);
  }

  .super-card[data-accent="medusa"] .super-rule {
    background: var(--signal-medusa);
  }

  .super-card[data-accent="blueprint"] .super-rule {
    background: var(--signal-blueprint);
  }

  .super-card[data-accent="classified"] .super-rule {
    background: var(--signal-classified);
  }

  .super-lines {
    display: grid;
    gap: var(--space-1);
  }

  .super-kicker {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.16em;
    color: var(--surface-manila-deep);
  }

  .super-headline {
    font-family: var(--font-display);
    font-size: var(--font-size-poster);
    font-weight: 800;
    line-height: 0.96;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-primary);
  }

  /* Shot 10: Saul Bass Grand Finale Title Lockup */
  .finale-lockup {
    position: absolute;
    inset: 0;
    z-index: var(--z-host);
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 64%, transparent);
    pointer-events: none;
  }

  .finale-blinds {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: repeat(6, 1fr);
    gap: var(--space-2);
    opacity: 0.16;
  }

  .finale-blinds span {
    background: var(--signal-espionage);
    transform-origin: left center;
  }

  .finale-center {
    position: relative;
    display: grid;
    justify-items: center;
    gap: var(--space-4);
    padding: var(--space-10) var(--space-24);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border-top: 6px solid var(--signal-espionage);
    border-bottom: 6px solid var(--signal-classified);
    box-shadow: var(--shadow-document);
  }

  .finale-eyebrow {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    letter-spacing: 0.24em;
    color: var(--signal-classified);
  }

  .finale-title {
    margin: 0;
    display: grid;
    justify-items: center;
    text-align: center;
    font-family: var(--font-display);
    text-transform: uppercase;
    color: var(--ink-primary);
  }

  .title-top {
    /* lint-design:allow-display-size */
    font-size: 6rem;
    font-weight: 800;
    line-height: 0.9;
    letter-spacing: 0.06em;
  }

  .title-sub {
    /* lint-design:allow-display-size */
    font-size: 3.75rem;
    font-weight: 800;
    line-height: 1.04;
    letter-spacing: 0.22em;
    color: var(--surface-manila);
  }

  .title-zero {
    color: var(--signal-espionage);
  }

  .finale-medallions {
    display: flex;
    align-items: center;
    gap: var(--space-10);
    padding: var(--space-2) var(--space-8);
    border-top: 1px solid var(--border-strong);
    border-bottom: 1px solid var(--border-strong);
  }

  .finale-footer {
    margin: 0;
    min-height: 1.8em;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-sheet-title);
    font-weight: 700;
    letter-spacing: 0.14em;
    color: var(--signal-attention);
  }

  .cursor {
    color: var(--signal-espionage);
  }

  /* Flash, Vignette, Fade Curtain */
  .blast-flash {
    position: absolute;
    inset: 0;
    z-index: var(--z-flight);
    background: var(--light-lamp);
    mix-blend-mode: screen;
    pointer-events: none;
  }

  .blast-flash[data-tone="medusa"] {
    background: var(--signal-medusa);
  }

  .blast-flash[data-tone="crimson"] {
    background: var(--signal-espionage);
  }

  .cinema-vignette {
    position: absolute;
    inset: 0;
    z-index: var(--z-tooltip);
    box-shadow: inset 0 0 90px color-mix(in srgb, var(--surface-desk) 72%, transparent);
    pointer-events: none;
  }

  .fade-curtain {
    position: absolute;
    inset: 0;
    z-index: var(--z-ping);
    background: var(--surface-desk);
    pointer-events: none;
  }

  .loading-slate {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-sheet-title);
    letter-spacing: 0.16em;
    color: var(--ink-muted);
  }
</style>
