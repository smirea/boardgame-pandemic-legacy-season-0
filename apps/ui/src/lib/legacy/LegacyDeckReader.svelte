<script lang="ts">
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paintMap } from "#lib/board/mapTexture.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import ScanPeek from "#lib/symbols/ScanPeek.svelte";
  import { deckIdsForBranch, resolveLegacyCard } from "./legacyData.ts";

  let {
    palette,
    mapBase,
    cardId = $bindable("legacy/00-01"),
  }: {
    palette: Palette;
    mapBase?: HTMLImageElement | null;
    cardId?: string;
  } = $props();

  const card = $derived(resolveLegacyCard(cardId));
  const branchDeck = $derived(deckIdsForBranch(card.branch));
  const deckPos = $derived(Math.max(0, branchDeck.indexOf(card.id)));
  const boardMapUrl = $derived(mapBase ? paintMap(palette, mapBase, 1).toDataURL("image/jpeg", 0.88) : null);

  const deckHeaderTitle = $derived(
    card.branch === "sealed-0005"
      ? "SEALED 0005"
      : card.marker === "STOP"
        ? "STOP"
        : card.marker === "PAUSE"
          ? "PAUSE"
          : card.branch === "part-2"
            ? "LEGACY · PART II"
            : "LEGACY · PART I",
  );

  let showBack = $state(true);
  let boardGlance = $state(false);
  let agreeAnswers = $state<Record<string, "agree" | "disagree">>({});
  let likertAnswers = $state<Record<string, number>>({});
  let tallyAnswers = $state<("agree" | "disagree")[]>(["agree", "agree", "disagree", "disagree"]);
  let tallyOps61Bonus = $state(false);
  let reportChoice = $state<Record<string, string>>({});
  let filedCards = $state<Record<string, boolean>>({});
  let scanOpen = $state(false);

  const stage = new Stage();
  stage.add("deck", { flip: 1, flipAngle: 0, tuck: 0, glance: 0 });
  const detachRaf = attachStageRaf(stage);
  let flipSwapTimer: ReturnType<typeof setTimeout> | null = null;
  onDestroy(() => {
    detachRaf();
    if (flipSwapTimer) clearTimeout(flipSwapTimer);
  });

  const pose = $derived(stage.poses.deck ?? { flip: 1, flipAngle: 0, tuck: 0, glance: 0 });

  const hasBack = $derived(card.back.trim().length > 0);
  const hasFront = $derived(card.front.trim().length > 0);

  let lastCardId = "";
  $effect(() => {
    const id = card.id;
    showBack = card.back.trim().length > 0;
    boardGlance = false;
    if (!lastCardId) {
      lastCardId = id;
      return;
    }
    if (lastCardId === id) return;
    lastCardId = id;
    if (stage.poses.deck) stage.poses.deck.flip = 0;
    stage.play({
      name: `Flip Legacy card ${card.code}`,
      steps: [{ move: "deck", to: { flip: 1, tuck: 0, glance: 0 }, ms: 260, ease: "glide" }],
    });
  });

  function stepDeck(delta: -1 | 1) {
    const nextIdx = (deckPos + delta + branchDeck.length) % branchDeck.length;
    const nextId = branchDeck[nextIdx];
    if (!nextId) return;
    cardId = nextId;
    soundscape.playFoley("paper-slide");
  }

  function flipFace() {
    if (!hasBack || !hasFront) return;
    if (flipSwapTimer) {
      clearTimeout(flipSwapTimer);
      flipSwapTimer = null;
    }
    const nextBack = !showBack;
    soundscape.playFoley("paper-slide");
    if (typeof window !== "undefined" && prefersReducedMotion()) {
      showBack = nextBack;
      if (stage.poses.deck) stage.poses.deck.flipAngle = 0;
      return;
    }
    stage.play({
      name: `Turn Legacy card ${card.code} ${nextBack ? "back" : "front"}`,
      steps: [
        { move: "deck", to: { flipAngle: 90 }, ms: 115, ease: "snap" },
        { move: "deck", to: { flipAngle: 0 }, ms: 135, ease: "settle" },
      ],
    });
    // Swap rendered face right at the 90deg edge-on midpoint so the card never teleports mirrored backward.
    flipSwapTimer = setTimeout(() => {
      flipSwapTimer = null;
      showBack = nextBack;
    }, 115);
  }

  function toggleGlance() {
    boardGlance = !boardGlance;
    soundscape.playFoley("paper-slide");
    stage.play({
      name: boardGlance ? "Slide Legacy briefing aside to inspect World Map" : "Bring Legacy briefing back to center",
      steps: [{ move: "deck", to: { glance: boardGlance ? 1 : 0 }, ms: 280, ease: "glide" }],
    });
  }

  function fileCard() {
    filedCards = { ...filedCards, [card.id]: true };
    soundscape.playFoley("folder-tuck");
    stage.play({
      name: `Tuck Legacy card ${card.code} into folder`,
      steps: [
        { move: "deck", to: { tuck: 1 }, ms: 180, ease: "snap" },
        { move: "deck", to: { tuck: 0 }, ms: 240, ease: "settle" },
      ],
    });
  }

  const activeSpeaker = $derived(showBack && hasBack ? card.backSpeaker : card.frontSpeaker);
  const isBox0005Front = $derived(!showBack && card.branch === "sealed-0005");
  const isFrontGate = $derived(
    !showBack && card.branch !== "sealed-0005" && (card.marker === "STOP" || card.marker === "PAUSE"),
  );
  const isSabikBareNote = $derived(activeSpeaker === "sabik" && card.id === "legacy/11-01" && showBack && hasBack);

  // Filter out lines already rendered interactively in Psych Evaluation or Report grids (zero duplicated copy!)
  const activeTextParagraphs = $derived.by(() => {
    const raw = showBack && hasBack ? card.back : card.front;
    const lines = raw
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (card.psychForm && showBack) {
      if (card.psychForm.kind === "tally-03-06") {
        return lines.filter(
          (l) =>
            !/^(0–2|3–4|5–6):/.test(l) &&
            !/^TEST RESULTS$/i.test(l) &&
            !/^If you receive a Restriction/i.test(l) &&
            !/^Keep this card in your Personnel/i.test(l),
        );
      }
      return lines.filter(
        (l) =>
          !/^\d+\.\s/.test(l) &&
          !/^Strongly Disagree/i.test(l) &&
          !/^Decide as a group/i.test(l) &&
          !/^After answering/i.test(l),
      );
    }
    if (card.reportOptions && showBack) {
      const optSet = new Set(card.reportOptions.map((o) => o.toLowerCase()));
      return lines.filter((l) => !optSet.has(l.toLowerCase()) && !/^Check (one|1) box/i.test(l)).slice(0, 3);
    }
    if (isBox0005Front) {
      return lines.filter((l) => l.toUpperCase() !== "RIGHT NOW").slice(0, 5);
    }
    if (isFrontGate) {
      return lines.filter((l) => l.toUpperCase() !== card.marker).slice(0, 4);
    }
    return lines.slice(0, 5);
  });

  const tallyScore = $derived.by(() => {
    if (card.psychForm?.kind !== "tally-03-06") return 0;
    const base = card.psychForm.rows.reduce(
      (sum, row, idx) => sum + (tallyAnswers[idx] === "agree" ? row.agreeScore : row.disagreeScore),
      0,
    );
    return base + (tallyOps61Bonus ? 2 : 0);
  });

  const tallyOutcome = $derived.by(() => {
    if (card.psychForm?.kind !== "tally-03-06") return null;
    return card.psychForm.outcomes.find((o) => tallyScore >= o.min && tallyScore <= o.max) ?? card.psychForm.outcomes[0]!;
  });

  const agreeComplete = $derived(
    card.psychForm?.kind === "agree-disagree"
      ? card.psychForm.questions.every((_, idx) => Boolean(agreeAnswers[`${card.id}:${idx}`]))
      : false,
  );
  const likertComplete = $derived(
    card.psychForm?.kind === "likert-5"
      ? card.psychForm.questions.every((_, idx) => Boolean(likertAnswers[`${card.id}:${idx}`]))
      : false,
  );
  const isFiled = $derived(Boolean(filedCards[card.id]));
</script>

<DeskSurface {palette}>
  <div
    class="legacy-desk"
    {@attach feedback("LegacyDeckReader", () => ({
      cardId: card.id,
      branch: card.branch,
      speaker: activeSpeaker,
      showBack,
      boardGlance,
      filed: isFiled,
    }))}
  >
    <!-- Real Folded 1962 World Map resting on the walnut desk beneath the Legacy cards (revealed cleanly on Step Aside!) -->
    {#if boardMapUrl}
      <div
        class="under-map"
        style:opacity={0.18 + pose.glance * 0.82}
        style:transform={`scale(${0.98 + pose.glance * 0.02})`}
      >
        <img src={boardMapUrl} alt="Folded 1962 World Map underneath active Legacy briefing" />
      </div>
    {/if}

    {#if boardGlance}
      <button type="button" class="return-briefing" onclick={toggleGlance}>
        Return {card.monthName} Briefing to Desk Center
      </button>
    {/if}

    <!-- LEFT: Physical Layered Legacy Deck Stack backed by bold 1962 Grok card art (zero card ordering codes) -->
    <div
      class="stack-column"
      style:transform={`translateX(${pose.glance * -140}%)`}
      style:opacity={1 - pose.glance * 0.92}
      style:pointer-events={boardGlance ? "none" : "auto"}
    >
      <div class="deck-stack">
        <div class="stack-depth-2" aria-hidden="true"></div>
        <div class="stack-depth-1" aria-hidden="true"></div>
        <button
          type="button"
          class="deck-face-btn"
          class:turned={!showBack}
          data-marker={card.marker}
          data-branch={card.branch}
          style:transform={`perspective(900px) rotateY(${pose.flipAngle}deg)`}
          onclick={flipFace}
          aria-label={`Turn ${card.monthName} Legacy card between illustrated face and gate seal`}
        >
          {#if !showBack && hasBack}
            <div class="deck-card-turned">
              <img class="deck-card-art" src={card.artUrl} alt={`Legacy Deck ${card.monthLabel} gate face`} />
              <div class="deck-card-plate">
                <span class="plate-kicker">{card.monthName} · 1962</span>
                <strong class="plate-title">{isBox0005Front ? "RIGHT NOW" : deckHeaderTitle}</strong>
                <span class="plate-face">{isBox0005Front ? "BOX 0005 · CLICK TO TURN" : "CLICK TO TURN"}</span>
              </div>
            </div>
          {:else}
            <img class="deck-card-art" src={card.artUrl} alt={`Legacy Deck ${card.monthLabel} illustrated card`} />
            <div class="deck-card-plate">
              <span class="plate-kicker">{card.monthName} · 1962</span>
              <strong class="plate-title">{deckHeaderTitle}</strong>
              <span class="plate-face">{hasBack ? "OPEN · CLICK TO TURN" : "SEALED GATE"}</span>
            </div>
          {/if}
        </button>
      </div>

      <div class="deck-edge-strip">
        <button type="button" class="edge-tab" onclick={() => stepDeck(-1)} aria-label="Previous Legacy card">← Prev</button>
        <span class="deck-era">{card.monthName}</span>
        <button type="button" class="edge-tab" onclick={() => stepDeck(1)} aria-label="Next Legacy card">Next →</button>
      </div>
      <button type="button" class="map-peek-slip" onclick={toggleGlance}>
        Slide Aside — Glance at Map
      </button>
    </div>

    <!-- RIGHT: Speaker-Authentic Physical Stationery matching CastBoard.svelte -->
    <div
      class="reading-column"
      style:transform={`translate(${pose.glance * 115}%, ${pose.tuck * 24}px) scale(${0.95 + pose.flip * 0.05})`}
      style:opacity={1 - pose.glance * 0.92}
      style:pointer-events={boardGlance ? "none" : "auto"}
    >
      <PaperSheet
        {palette}
        stock={activeSpeaker === "morris" ? "manila-deep" : "manila"}
        coffeeRing={activeSpeaker === "coop"}
        crease={activeSpeaker === "sabik"}
        tilt={activeSpeaker === "sabik" ? -1.4 : activeSpeaker === "morris" ? 0 : 0.45}
        seed={deckPos * 19 + 7}
      >
        <article class="briefing-card" data-speaker={activeSpeaker}>
          {#if isSabikBareNote}
            <!-- Bare creased dead-drop slip: NO CIA briefing header! Upright printed slip for Operations card directive. -->
            <div class="sabik-bare-wrap">
              {#each activeTextParagraphs as para, idx (idx)}
                {#if /^Read the following Operations card/i.test(para)}
                  <p class="sabik-ops-strip"><RulesCopy text={para} /></p>
                {:else}
                  <p class="sabik-hand">{para}</p>
                {/if}
              {/each}
            </div>
          {:else if isBox0005Front}
            <!-- Box 0005 sealed-11-01 front face: Sabik's immediate RIGHT NOW card (NOT a STOP gate!) -->
            <header class="card-head">
              <div class="head-meta">
                <span class="speaker-line">SEALED BOX 0005 · COVERT DIRECTIVE</span>
                <div class="code-row">
                  <strong>BOX 0005 · RIGHT NOW</strong>
                  <span class="gate-pill" data-marker="continue">TURN CARD</span>
                </div>
              </div>
            </header>

            {#if activeTextParagraphs.length > 0}
              <div class="prose-body">
                {#each activeTextParagraphs as para, idx (idx)}
                  <p><RulesCopy text={para} /></p>
                {/each}
              </div>
            {/if}
          {:else if isFrontGate}
            <!-- Front STOP / PAUSE gate face hides future speaker identity & portrait to prevent spoilers! -->
            <header class="card-head">
              <div class="head-meta">
                <span class="speaker-line">LEGACY DECK · {card.monthName.toUpperCase()} DIVIDER</span>
                <div class="code-row">
                  <strong>{card.monthName} · 1962</strong>
                  <span class="gate-pill" data-marker={card.marker}>{card.marker}</span>
                </div>
              </div>
            </header>

            {#if activeTextParagraphs.length > 0}
              <div class="prose-body">
                {#each activeTextParagraphs as para, idx (idx)}
                  <p><RulesCopy text={para} /></p>
                {/each}
              </div>
            {/if}
          {:else}
            <header class="card-head">
              <div class="head-meta">
                <span class="speaker-line">
                  {activeSpeaker === "morris"
                    ? "DR. HELEN MORRIS · OPERATIONS COMMAND"
                    : activeSpeaker === "sabik"
                      ? "SEALED BOX 0005 · COVERT CHANNEL"
                      : 'JOHN COOPER ("COOP") · LANGLEY DESK 4'}
                </span>
                <div class="code-row">
                  <strong>{card.monthLabel}</strong>
                  <span class="gate-pill" data-marker={card.branch === "sealed-0005" ? "continue" : card.marker}>
                    {card.branch === "sealed-0005"
                      ? "SEALED 0005"
                      : card.marker === "continue"
                        ? activeSpeaker === "morris"
                          ? "UPDATE"
                          : "BRIEFING"
                        : `${card.marker} GATE`}
                  </span>
                  {#if isFiled}
                    <span class="filed-stamp">FILED</span>
                  {/if}
                </div>
              </div>

              {#if activeSpeaker === "coop"}
                <img class="speaker-bust" src="/art/characters/coop-cutout.webp" alt="John Cooper" />
              {:else if activeSpeaker === "morris"}
                <img class="speaker-bust" src="/art/characters/morris-cutout.webp" alt="Dr. Helen Morris" />
              {/if}
            </header>

            {#if activeSpeaker === "morris"}
              <div class="crimson-rule" aria-hidden="true"></div>
            {/if}

            {#if activeTextParagraphs.length > 0}
              <div class="prose-body" class:sabik-note={activeSpeaker === "sabik"}>
                {#each activeTextParagraphs as para, idx (idx)}
                  {@const isDialogue = para.startsWith('"') || para.startsWith("“") || para.endsWith('"') || para.endsWith("”")}
                  <p>
                    {#if isDialogue}
                      {para}
                    {:else}
                      <RulesCopy text={para} />
                    {/if}
                  </p>
                {/each}
              </div>
            {/if}
          {/if}

          <!-- Canonical Interactive Psych Evaluations: 01-05 (Agree/Disagree), 03-06 (Score Tally), 07-05 (1–5 Likert) -->
          {#if card.psychForm && showBack}
            {#if card.psychForm.kind === "agree-disagree"}
              <div class="psych-grid" role="group" aria-label={`Psychological Evaluation ${card.code}`}>
                <div class="psych-head">
                  <span>DECIDE AS A GROUP · FILL ONE BUBBLE PER QUESTION</span>
                  <span>AGREE</span>
                  <span>DISAGREE</span>
                </div>
                {#each card.psychForm.questions as q, idx (idx)}
                  {@const chosen = agreeAnswers[`${card.id}:${idx}`]}
                  <div class="psych-row">
                    <span class="psych-q">{q}</span>
                    <button
                      type="button"
                      class="bubble"
                      aria-label={`Agree to question ${idx + 1}`}
                      aria-pressed={chosen === "agree"}
                      onclick={() => {
                        agreeAnswers = { ...agreeAnswers, [`${card.id}:${idx}`]: "agree" };
                        soundscape.playFoley("typewriter");
                      }}
                    ><i></i></button>
                    <button
                      type="button"
                      class="bubble"
                      aria-label={`Disagree to question ${idx + 1}`}
                      aria-pressed={chosen === "disagree"}
                      onclick={() => {
                        agreeAnswers = { ...agreeAnswers, [`${card.id}:${idx}`]: "disagree" };
                        soundscape.playFoley("typewriter");
                      }}
                    ><i></i></button>
                  </div>
                {/each}
                <div class="psych-foot">
                  <span>After answering, file in your Personnel Folder.</span>
                  <button type="button" class="file-btn" disabled={!agreeComplete} onclick={fileCard}>
                    {isFiled ? "Filed in Personnel Folder" : "File in Personnel Folder"}
                  </button>
                </div>
              </div>
            {:else if card.psychForm.kind === "tally-03-06"}
              <div class="psych-grid" role="group" aria-label="March Psychological Evaluation 03-06 Score Tally">
                <div class="psych-head">
                  <span>REVIEW QUESTIONS 1–4 · CIRCLE YOUR SCORE</span>
                  <span>AGREE</span>
                  <span>DISAGREE</span>
                </div>
                {#each card.psychForm.rows as row, idx (row.label)}
                  <div class="psych-row">
                    <span class="psych-q">{row.label}</span>
                    <button
                      type="button"
                      class="score-pill"
                      aria-pressed={tallyAnswers[idx] === "agree"}
                      onclick={() => {
                        tallyAnswers = tallyAnswers.map((v, i) => (i === idx ? "agree" : v));
                        soundscape.playFoley("typewriter");
                      }}
                    >{row.agreeScore}</button>
                    <button
                      type="button"
                      class="score-pill"
                      aria-pressed={tallyAnswers[idx] === "disagree"}
                      onclick={() => {
                        tallyAnswers = tallyAnswers.map((v, i) => (i === idx ? "disagree" : v));
                        soundscape.playFoley("typewriter");
                      }}
                    >{row.disagreeScore}</button>
                  </div>
                {/each}
                <div class="psych-foot">
                  <button
                    type="button"
                    class="bonus-toggle"
                    aria-pressed={tallyOps61Bonus}
                    onclick={() => {
                      tallyOps61Bonus = !tallyOps61Bonus;
                      soundscape.playFoley("paper-slide");
                    }}
                  >
                    {tallyOps61Bonus ? "✓ Ops 61 in Intel File (+2)" : "+ Ops 61 in Intel File (+2)"}
                  </button>
                  <span>
                    TOTAL: <strong>{tallyScore}</strong> → <strong>{tallyOutcome?.summary}</strong>
                  </span>
                </div>
                <p class="tally-rules">
                  If you receive a Restriction card, put it into the Operations area of the board, and continue to do so at the start of each game. Keep this card in your Personnel file.
                </p>
              </div>
            {:else}
              <div class="psych-grid" role="group" aria-label="July Psychological Evaluation 07-05 1 to 5 Scale">
                <div class="likert-head">
                  <span>STRONGLY DISAGREE (1) — STRONGLY AGREE (5)</span>
                  <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
                </div>
                {#each card.psychForm.questions as q, idx (idx)}
                  {@const picked = likertAnswers[`${card.id}:${idx}`]}
                  <div class="likert-row">
                    <span class="psych-q">{q}</span>
                    {#each ([1, 2, 3, 4, 5] as const) as num (num)}
                      <button
                        type="button"
                        class="score-pill"
                        aria-label={`Rate question ${idx + 10} as ${num}`}
                        aria-pressed={picked === num}
                        onclick={() => {
                          likertAnswers = { ...likertAnswers, [`${card.id}:${idx}`]: num };
                          soundscape.playFoley("typewriter");
                        }}
                      >{num}</button>
                    {/each}
                  </div>
                {/each}
                <div class="psych-foot">
                  <span>All group members must agree before filing.</span>
                  <button type="button" class="file-btn" disabled={!likertComplete} onclick={fileCard}>
                    {isFiled ? "Filed in Personnel Folder" : "File in Personnel Folder"}
                  </button>
                </div>
              </div>
            {/if}
          {/if}

          <!-- Interactive Campaign Reports (04-01 / 08-10) -->
          {#if card.reportOptions && showBack}
            <div class="report-box" role="group" aria-label={card.reportTitle}>
              <span class="report-kicker">{card.reportTitle} · CHECK ONE BOX</span>
              <div class="report-options">
                {#each card.reportOptions as opt (opt)}
                  <button
                    type="button"
                    class="check-opt"
                    aria-pressed={reportChoice[card.id] === opt}
                    onclick={() => {
                      reportChoice = { ...reportChoice, [card.id]: opt };
                      soundscape.playFoley("typewriter");
                    }}
                  >
                    <span class="check-sq" aria-hidden="true">{reportChoice[card.id] === opt ? "✕" : ""}</span>
                    <span>{opt}</span>
                  </button>
                {/each}
              </div>
              <div class="psych-foot">
                <span>Selected: <strong>{reportChoice[card.id] ?? "Pending group report"}</strong></span>
                <button type="button" class="file-btn" disabled={!reportChoice[card.id]} onclick={fileCard}>
                  {isFiled ? "Filed in Intelligence Folder" : "File in Intelligence Folder"}
                </button>
              </div>
            </div>
          {/if}

          <!-- Footer: Canonical Edges + Spoiler-Safe ScanPeek (hidden on sealed front gates and Box 0005 front to prevent reverse-side spoilers) -->
          {#if !isFrontGate && !isBox0005Front}
            <footer class="card-foot">
              <div class="edge-list">
                {#if card.edges.length > 0}
                  {#each card.edges.slice(0, 4) as edge (edge.targetId)}
                    <span class="edge-chip">{edge.type.toUpperCase()} · {edge.label}</span>
                  {/each}
                {/if}
              </div>

              {#if card.scanPath}
                <ScanPeek
                  {palette}
                  title={`Legacy Briefing · ${card.monthName}`}
                  code={card.monthName}
                  scanPath={card.scanPath}
                  caption={`Printed original scan of Season 0 Legacy Deck card (${card.monthLabel}).`}
                  bind:open={scanOpen}
                />
              {/if}
            </footer>
          {/if}
        </article>
      </PaperSheet>
    </div>
  </div>
</DeskSurface>

<style>
  .legacy-desk {
    position: relative;
    max-width: 66rem;
    margin-inline: auto;
    display: grid;
    grid-template-columns: 16.2rem minmax(0, 44rem);
    justify-content: center;
    gap: var(--space-5);
    align-items: start;
    min-height: 27rem;
    overflow: hidden;
  }

  .under-map {
    position: absolute;
    inset: 0.35rem;
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .under-map img {
    display: block;
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    object-fit: contain;
    border: 2px solid var(--surface-map-margin);
    box-shadow: var(--shadow-document);
  }

  .return-briefing {
    position: absolute;
    left: 0.75rem;
    top: 0.65rem;
    z-index: var(--z-pick);
    padding: var(--space-1-5) var(--space-3);
    border: 1.6px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.05em;
    box-shadow: var(--shadow-lifted);
    cursor: pointer;
  }

  .stack-column {
    position: relative;
    z-index: 1;
    display: grid;
    gap: var(--space-2);
    justify-items: center;
  }

  .deck-stack {
    position: relative;
    width: 15.2rem;
    aspect-ratio: 3 / 4;
  }

  .stack-depth-2,
  .stack-depth-1 {
    position: absolute;
    inset: 0;
    background: var(--surface-manila-deep);
    border: 1.5px solid var(--ink-paper);
    border-radius: 6px;
    box-shadow: var(--shadow-slip);
  }

  .stack-depth-2 {
    transform: translate(7px, 7px) rotate(1.4deg);
  }

  .stack-depth-1 {
    transform: translate(3.5px, 3.5px) rotate(-0.8deg);
  }

  .deck-face-btn {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 3px solid var(--surface-map-margin);
    outline: 1.8px solid var(--ink-paper);
    border-radius: 6px;
    background: var(--surface-reference-card);
    box-shadow: var(--shadow-document);
    overflow: hidden;
    cursor: pointer;
    transition: box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .deck-face-btn:hover {
    box-shadow: var(--shadow-lifted), 0 0 0 2px var(--signal-attention);
  }

  .deck-card-art {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .deck-card-turned {
    position: relative;
    width: 100%;
    height: 100%;
  }

  .sabik-ops-strip {
    margin: var(--space-2) 0 0;
    padding: var(--space-1-5) var(--space-2);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    font-family: var(--font-ui);
    font-style: normal;
    font-size: var(--font-size-sm);
    font-weight: 700;
    color: var(--ink-paper);
  }

  .deck-card-plate {
    position: absolute;
    left: 0.55rem;
    right: 0.55rem;
    bottom: 0.6rem;
    padding: var(--space-2) var(--space-2-5);
    border: 1.6px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 93%, transparent);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-0-5);
    text-align: center;
    box-shadow: var(--shadow-slip);
  }

  .deck-face-btn[data-marker="STOP"] .deck-card-plate {
    background: color-mix(in srgb, var(--signal-espionage-deep) 94%, transparent);
    border-color: var(--surface-map-margin);
    color: var(--surface-map-margin);
  }

  .deck-face-btn[data-marker="PAUSE"] .deck-card-plate {
    background: color-mix(in srgb, var(--signal-attention) 95%, transparent);
    border-color: var(--ink-paper);
    color: var(--ink-paper);
  }

  .plate-kicker {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.1em;
    opacity: 0.88;
  }

  .plate-title {
    font-family: var(--font-display);
    font-size: var(--font-size-2xl);
    font-weight: 800;
    letter-spacing: 0.06em;
    line-height: 1.05;
  }

  .plate-face {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    letter-spacing: 0.08em;
    opacity: 0.82;
  }

  .deck-edge-strip {
    width: 15.2rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: var(--space-1) var(--space-1-5);
    background: var(--surface-manila-deep);
    border: 1.5px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }

  .edge-tab {
    padding: var(--space-0-5) var(--space-2);
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 800;
    cursor: pointer;
  }

  .deck-era {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-paper);
  }

  .map-peek-slip {
    width: 15.2rem;
    padding: var(--space-1-5) var(--space-2);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 800;
    letter-spacing: 0.04em;
    box-shadow: var(--shadow-slip);
    transform: rotate(-0.6deg);
    cursor: pointer;
  }

  .reading-column {
    position: relative;
    z-index: 1;
    min-width: 0;
  }

  .briefing-card {
    padding: var(--space-3-5) var(--space-5);
    display: grid;
    gap: var(--space-2-5);
    color: var(--ink-paper);
  }

  .sabik-bare-wrap {
    padding: var(--space-6) var(--space-5);
    display: grid;
    gap: var(--space-2);
  }

  .sabik-hand {
    margin: 0;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: var(--font-size-lg);
    line-height: 1.55;
    color: var(--ink-paper);
  }

  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: var(--space-3);
  }

  .head-meta {
    display: grid;
    gap: var(--space-0-5);
  }

  .speaker-line {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .code-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .code-row strong {
    font-family: var(--font-display);
    font-size: var(--font-size-2xl);
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  .gate-pill {
    padding: var(--space-0-5) var(--space-2);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  .gate-pill[data-marker="STOP"] {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .gate-pill[data-marker="PAUSE"] {
    background: var(--signal-attention);
    border-color: var(--ink-paper);
    color: var(--ink-paper);
  }

  .filed-stamp {
    padding: var(--space-0-5) var(--space-2);
    border: 2px solid var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.1em;
    transform: rotate(-4deg);
  }

  .speaker-bust {
    width: 4.8rem;
    height: 5.8rem;
    margin-top: calc(-1 * var(--space-4));
    margin-bottom: calc(-1 * var(--space-2));
    object-fit: contain;
    display: block;
    flex-shrink: 0;
    filter: drop-shadow(0 6px 10px color-mix(in srgb, var(--ink-paper) 45%, transparent));
  }

  .crimson-rule {
    height: var(--space-0-5);
    background: var(--signal-espionage-deep);
  }

  .prose-body {
    display: grid;
    gap: var(--space-2);
  }

  .prose-body p {
    margin: 0;
    font-size: var(--font-size-base);
    line-height: 1.48;
  }

  .prose-body.sabik-note p {
    font-family: var(--font-typewriter);
    font-style: italic;
  }

  .psych-grid {
    border: 1.6px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 65%, transparent);
    display: grid;
  }

  .psych-head,
  .psych-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 4.4rem 5rem;
    align-items: center;
    border-bottom: 1.2px solid var(--ink-paper);
  }

  .likert-head,
  .likert-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) repeat(5, 2.3rem);
    align-items: center;
    border-bottom: 1.2px solid var(--ink-paper);
  }

  .psych-head,
  .likert-head {
    padding: var(--space-1) var(--space-2);
    font-family: var(--font-display);
    font-size: var(--font-size-xs);
    font-weight: 800;
    letter-spacing: 0.05em;
    background: color-mix(in srgb, var(--surface-manila-deep) 55%, transparent);
  }

  .psych-head span:not(:first-child),
  .likert-head span:not(:first-child) {
    text-align: center;
  }

  .psych-row,
  .likert-row {
    padding: var(--space-1-5) var(--space-2);
    gap: var(--space-1);
  }

  .psych-q {
    font-size: var(--font-size-sm);
    line-height: 1.32;
  }

  .bubble {
    justify-self: center;
    width: 2.6rem;
    height: 1.32rem;
    padding: var(--space-0-5);
    border: 1.5px solid var(--ink-paper);
    border-radius: 5px;
    background: var(--surface-map-margin);
    display: grid;
    place-items: center;
    cursor: pointer;
  }

  .bubble i {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 3px;
    background: transparent;
  }

  .bubble[aria-pressed="true"] i {
    background: var(--ink-paper);
  }

  .score-pill {
    justify-self: center;
    width: 1.85rem;
    height: 1.55rem;
    border: 1.4px solid var(--ink-paper);
    border-radius: 50%;
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    cursor: pointer;
  }

  .score-pill[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .bonus-toggle {
    padding: var(--space-0-5) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    font-weight: 700;
    cursor: pointer;
  }

  .bonus-toggle[aria-pressed="true"] {
    background: var(--signal-attention);
  }

  .psych-foot {
    padding: var(--space-1-5) var(--space-2);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
  }

  .tally-rules {
    margin: 0;
    padding: var(--space-1) var(--space-2) var(--space-1-5);
    border-top: 1px dashed var(--border-paper);
    font-size: var(--font-size-body);
    line-height: 1.32;
    color: var(--ink-paper);
  }

  .file-btn {
    padding: var(--space-1) var(--space-2-5);
    border: 1.4px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-xs);
    font-weight: 800;
    letter-spacing: 0.06em;
    cursor: pointer;
  }

  .file-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .report-box {
    border: 1.5px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 62%, transparent);
    display: grid;
    gap: var(--space-1-5);
    padding-top: var(--space-1-5);
  }

  .report-kicker {
    padding: 0 var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .report-options {
    padding: 0 var(--space-2);
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1-5);
  }

  .check-opt {
    padding: var(--space-1-5) var(--space-2);
    border: 1.4px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-ui);
    font-size: var(--font-size-sm);
    font-weight: 600;
    cursor: pointer;
  }

  .check-opt[aria-pressed="true"] {
    border-color: var(--ink-paper);
    background: color-mix(in srgb, var(--signal-attention) 42%, var(--surface-map-margin));
  }

  .check-sq {
    width: 1.05rem;
    height: 1.05rem;
    border: 1.5px solid var(--ink-paper);
    display: grid;
    place-items: center;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-sm);
    font-weight: 700;
  }

  .card-foot {
    padding-top: var(--space-1-5);
    border-top: 1px dashed var(--border-paper);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
  }

  .edge-list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
    align-items: center;
  }

  .edge-chip {
    display: inline-block;
    padding: var(--space-0-5) var(--space-2);
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .edge-quiet {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    color: var(--ink-paper-muted);
  }
</style>
