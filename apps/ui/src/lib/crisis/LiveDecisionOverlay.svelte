<script lang="ts">
  import {
    pack,
    type Decision,
    type DeploymentAnswer,
    type LiabilityId,
    type PassportColor,
    type PlayerView,
    type SeatId,
    type TransmissionMethod,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintCoverPipCanvas } from "#lib/passports/passportData.ts";
  import RitualBench from "#lib/rituals/RitualBench.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TableConsensusGate from "#lib/surfaces/TableConsensusGate.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";

  let {
    view,
    session,
    palette,
    decision,
    visibleSeats,
  }: {
    view: PlayerView;
    session: SessionView;
    palette: Palette;
    decision: Decision;
    visibleSeats: readonly PassportColor[];
  } = $props();

  const game = $derived(view.game);
  const options = $derived(view.options);
  const decisionOptions = $derived(options.filter((o) => o.category === "decision"));

  let steppedAside = $state(false);

  // Psych questionnaire answers
  let psychDraft = $state<Record<number, "AGREE" | "DISAGREE" | 1 | 2 | 3 | 4 | 5>>({});

  // Field report 2-step flow: pick report to file -> RitualBench destroys the rejected report
  let fileReportChoice = $state<number | null>(null);

  // Kill-contact 2-step flow: pick contact (or auto if 1) -> RitualBench strikes it out
  let selectedKillIdx = $state<number | null>(null);

  // Forecast order state
  let forecastOrder = $state<string[]>([]);

  // Cover foil pointer-coupled scratch state
  let foilScratch = $state(0);
  let foilDragging = $state(false);
  let foilCanvas = $state<HTMLCanvasElement | null>(null);

  // Consensus votes for Sabik Offer / December Choice
  let schismVotes = $state<Record<PassportColor, "A" | "B">>({
    green: "A",
    black: "A",
    pink: "A",
    white: "A",
  });

  const stage = new Stage();
  stage.add("dec", { aside: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const pose = $derived(stage.poses.dec ?? { aside: 0 });

  let lastDecisionKey = "";
  $effect(() => {
    const d = decision;
    const key =
      d.t === "psych-questions"
        ? `psych:${d.cardId}`
        : d.t === "escalation"
          ? `esc:${d.step}:${d.escalationsLeft}:${d.drawnBottomCity ?? ""}`
          : d.t === "forecast"
            ? `fc:${d.cards.map((c) => c.id).join(",")}`
            : d.t === "file-report"
              ? `fr:${d.options.join(",")}`
              : d.t === "cover-mitigation"
                ? `cm:${d.seat}:${d.source}:${d.more}`
                : `${d.t}:${"seat" in d ? d.seat : ""}:${"remaining" in d ? d.remaining : ""}`;
    if (key === lastDecisionKey) return;
    lastDecisionKey = key;
    untrack(() => {
      steppedAside = false;
      fileReportChoice = null;
      selectedKillIdx = null;
      foilScratch = 0;
      foilDragging = false;
      if (stage.poses.dec) stage.poses.dec.aside = 0;

      if (d.t === "psych-questions") {
        const init: Record<number, "AGREE" | "DISAGREE" | 1 | 2 | 3 | 4 | 5> = {};
        for (const q of d.questions) {
          init[q.number] = q.kind === "agree-disagree" ? "AGREE" : 3;
        }
        psychDraft = init;
      } else if (d.t === "forecast") {
        forecastOrder = d.cards.map((c) => c.id);
      } else if (d.t === "escalation") {
        soundscape.playFoley(d.step === "increase" ? "stamp-thump" : "radio-click");
      }
    });
  });

  // Paint interactive cover scratch-off foil pip using shared canvas painter.
  $effect(() => {
    const el = foilCanvas;
    if (!el || decision.t !== "cover-mitigation") return;
    const size = 96;
    const dpr = 2;
    el.width = size * dpr;
    el.height = size * dpr;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    paintCoverPipCanvas(ctx, palette, "empty", foilScratch, 17, size);
    ctx.restore();
  });

  function toggleAside() {
    steppedAside = !steppedAside;
    soundscape.playFoley("paper-slide");
    stage.play({
      name: steppedAside ? "Slide decision aside to inspect board" : "Return decision to desk",
      steps: [{ move: "dec", to: { aside: steppedAside ? 1 : 0 }, ms: 260, ease: "glide" }],
    });
  }

  function triggerScratchCover() {
    foilScratch = 1;
    soundscape.playFoley("foil-scratch");
    session.sendAsActive((player) => ({
      type: "DECIDE",
      player,
      answer: { t: "cover-mitigation", choice: "scratch" },
    }));
  }

  function onFoilDown(event: PointerEvent) {
    if (foilScratch >= 0.99) return;
    foilDragging = true;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    foilScratch = Math.min(1, foilScratch + 0.34);
    soundscape.playFoley("foil-scratch");
    if (foilScratch >= 0.95) triggerScratchCover();
  }

  function onFoilMove(event: PointerEvent) {
    if (!foilDragging || foilScratch >= 0.99) return;
    const step = Math.hypot(event.movementX, event.movementY) / 90;
    if (step > 0.02) {
      foilScratch = Math.min(1, foilScratch + step);
      if (foilScratch >= 0.92) {
        foilDragging = false;
        triggerScratchCover();
      }
    }
  }

  function onFoilUp() {
    foilDragging = false;
  }

  function moveForecastCard(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= forecastOrder.length) return;
    const next = [...forecastOrder];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item!);
    forecastOrder = next;
    soundscape.playFoley("paper-slide");
  }

  const counterIntelOptions = $derived(
    options.filter((o) => o.command.type === "PLAY" && o.command.play.e === "counter-intelligence"),
  );

  const handLimitEventOptions = $derived(
    decision.t === "hand-limit"
      ? options.filter((o) => o.command.type === "PLAY")
      : [],
  );

  const ownerSeat = $derived(view.decisionOwner);
  const ownerName = $derived.by(() => {
    if (!ownerSeat) return null;
    const pColor = passportForSeat(view, ownerSeat);
    return agentRoster[pColor].surname;
  });

  const killContactItems = $derived.by(() => {
    if (decision.t !== "kill-contact") return [];
    return decisionOptions
      .map((o) => {
        if (o.command.type !== "DECIDE" || o.command.answer.t !== "kill-contact") return null;
        const ans = o.command.answer;
        const alias = view.campaign.passports[ans.passport]?.aliases[ans.affiliation];
        const attached = alias?.assets[ans.assetIndex];
        const def = attached ? pack.assetById[attached.id] : null;
        return {
          opt: o,
          name: def?.name ?? o.label,
          city: attached?.city ? pack.cityById[attached.city].name : "Field",
          passport: ans.passport,
          affiliation: ans.affiliation,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  });

  const activeKillItem = $derived(
    killContactItems.length === 1
      ? killContactItems[0]!
      : selectedKillIdx !== null
        ? killContactItems[selectedKillIdx] ?? null
        : null,
  );

  const TRANSMISSION_OPTIONS: readonly { id: TransmissionMethod; label: string }[] = [
    { id: "airborne", label: "Airborne Aerosol" },
    { id: "animal-contact", label: "Animal / Marine Contact" },
    { id: "saliva", label: "Saliva / Direct Exposure" },
    { id: "waterborne", label: "Waterborne Contamination" },
  ];

  const DEPLOYMENT_OPTIONS: readonly { id: DeploymentAnswer; label: string }[] = [
    { id: "jellyfish", label: "Antarctic Jellyfish Toxin" },
    { id: "agent-sabik", label: "Agent Sabik (Human Vector)" },
    { id: "pollen", label: "Ragweed Pollen Spores" },
    { id: "unknown", label: "Unknown Vector" },
  ];

  const ESCALATION_STEPS = [
    { id: "increase", num: 1, title: "Increase Threat", detail: "Advance Threat Level marker 1 slot." },
    { id: "add-agents", num: 2, title: "Add Agents", detail: "Draw bottom Threat card and place 3 Soviet agents." },
    { id: "intensify", num: 3, title: "Intensify", detail: "Shuffle Threat discard on top of deck. Counter-Intelligence window open." },
    { id: "pursuit", num: 4, title: "Advance Pursuit", detail: "Advance Pursuit trail toward Soviet territory." },
  ] as const;

  const psychAllAnswered = $derived(
    decision.t === "psych-questions" &&
      decision.questions.every((q) => psychDraft[q.number] !== undefined),
  );

  function cleanLabel(raw: string): string {
    return raw
      .replace(/\s*\(or\s+['"][^)]*\)?/gi, "")
      .replace(/\bseat-([1-4])\b/g, (m) => agentRoster[passportForSeat(view, m as SeatId)].surname)
      .trim();
  }
</script>

<div
  class="decision-backdrop"
  class:aside={steppedAside}
  role="dialog"
  aria-modal={!steppedAside}
  aria-label={`Pending decision: ${decision.t}`}
  {@attach feedback("LiveDecisionOverlay", () => ({
    decision: decision.t,
    owner: ownerSeat,
    steppedAside,
  }))}
>
  {#if steppedAside}
    <button
      type="button"
      class="return-pill"
      data-testid="decision-return"
      onclick={toggleAside}
    >
      Return to Decision
    </button>
  {/if}

  <div
    class="decision-shell"
    style:transform={`translateY(${pose.aside * 112}%)`}
    style:opacity={Math.max(0, 1 - pose.aside * 1.1)}
    style:pointer-events={steppedAside ? "none" : "auto"}
  >
    {#if decision.t === "door14-briefcase"}
      <RitualBench
        {palette}
        ritual="nz-briefcase"
        syncedWitness={session.mode !== "solo"}
        live={{
          seats: visibleSeats,
          onstepaside: toggleAside,
          oncommit: (outcome) => {
            const choice = outcome === "blow-up" ? "blow-up" : "open";
            session.sendAsActive((player) => ({
              type: "DECIDE",
              player,
              answer: { t: "door14-briefcase", choice },
            }));
          },
          onignore: () => {
            session.sendAsActive((player) => ({
              type: "DECIDE",
              player,
              answer: { t: "door14-briefcase", choice: "ignore" },
            }));
          },
        }}
      />

    {:else if decision.t === "file-report" && fileReportChoice !== null}
      {@const rejected = decision.options.find((n) => n !== fileReportChoice) ?? decision.options[1]}
      <RitualBench
        {palette}
        ritual="card-tear"
        syncedWitness={false}
        live={{
          code: `OPS ${rejected} · DESTROY UNCHOSEN REPORT`,
          title: `Destroy Operations Card ${rejected}`,
          ruleText: `Operations Card ${fileReportChoice} is filed into your Intelligence Folder. Choose an implement and permanently destroy Operations Card ${rejected}.`,
          commitLabel: `Destroy Ops ${rejected} & File Ops ${fileReportChoice}`,
          seats: visibleSeats,
          onstepaside: toggleAside,
          oncommit: () => {
            const chosen = fileReportChoice!;
            soundscape.playFoley("folder-tuck");
            session.sendAsActive((player) => ({
              type: "DECIDE",
              player,
              answer: { t: "file-report", chosen },
            }));
          },
        }}
      />

    {:else if decision.t === "kill-contact" && activeKillItem}
      <RitualBench
        {palette}
        ritual="contact-strike"
        syncedWitness={false}
        live={{
          code: "DEBRIEF 139 · CONTACT COMPROMISED",
          title: `Cross Out ${activeKillItem.name}`,
          ruleText: `Strike through ${activeKillItem.name} on ${activeKillItem.passport} (${activeKillItem.affiliation}). That contact is permanently dead.`,
          commitLabel: `Strike Out ${activeKillItem.name}`,
          contactName: activeKillItem.name,
          contactCity: activeKillItem.city,
          seats: visibleSeats,
          onstepaside: toggleAside,
          oncommit: () => {
            session.send(activeKillItem.opt.command);
          },
        }}
      />

    {:else if decision.t === "escalation"}
      <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.3} seed={701}>
        <section class="dec-pad compact" aria-label="Escalation Sequence">
          <header class="dec-head">
            <div>
              <span class="kicker">ESCALATION ALERT · {decision.escalationsLeft} REMAINING</span>
              <h2>Resolve Escalation Sequence</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="esc-steps">
            {#each ESCALATION_STEPS as st (st.id)}
              {@const active = decision.step === st.id}
              <div class="esc-step" data-active={active}>
                <span class="esc-num">{st.num}</span>
                <div>
                  <strong>{st.title}</strong>
                  <p>{st.detail}</p>
                </div>
              </div>
            {/each}
          </div>

          {#if decision.drawnBottomCity}
            <p class="esc-callout">
              Bottom Threat drawn: <strong>{pack.cityById[decision.drawnBottomCity].name}</strong> (+3 Soviet agents)
            </p>
          {/if}

          {#if decision.step === "intensify" && counterIntelOptions.length > 0}
            <div class="ci-window" role="region" aria-label="Counter-Intelligence window">
              <span class="kicker">COUNTER-INTELLIGENCE WINDOW OPEN · EXILE 1 THREAT DISCARD</span>
              <div class="chip-grid">
                {#each counterIntelOptions as ciOpt (ciOpt.key)}
                  <button
                    type="button"
                    class="choice-chip accent"
                    onclick={() => {
                      soundscape.playFoley("card-play");
                      session.send(ciOpt.command);
                    }}
                    data-testid={`ci-${ciOpt.key}`}
                  >
                    {ciOpt.label}
                  </button>
                {/each}
              </div>
            </div>
          {/if}

          <footer class="dec-foot">
            <span>Step: <strong>{decision.step.toUpperCase()}</strong></span>
            <button
              type="button"
              class="btn-primary danger"
              data-testid="escalation-continue"
              onclick={() => {
                soundscape.playFoley("stamp-thump");
                session.sendAsActive((player) => ({
                  type: "DECIDE",
                  player,
                  answer: { t: "escalation" },
                }));
              }}
            >
              {decision.step === "intensify" ? "Intensify Threat Deck" : "Continue Escalation"}
            </button>
          </footer>
        </section>
      </PaperSheet>

    {:else if decision.t === "forecast"}
      <PaperSheet {palette} stock="security" elevated tilt={0.2} seed={709}>
        <section class="dec-pad" aria-label="Forecast Threat Deck Order">
          <header class="dec-head">
            <div>
              <span class="kicker">FORECAST · REORDER TOP {forecastOrder.length} THREAT CARDS</span>
              <h2>Arrange Upcoming Soviet Operations</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="forecast-strip">
            {#each forecastOrder as cardId, idx (cardId)}
              {@const card = decision.cards.find((c) => c.id === cardId)}
              {#if card}
                {@const city = pack.cityById[card.city]}
                <div class="forecast-card" data-aff={city.affiliation}>
                  <span class="fc-rank">#{idx + 1}{idx === 0 ? " NEXT" : ""}</span>
                  <strong>{city.name}</strong>
                  <span class="fc-sub">
                    {card.kind === "infection" ? `MEDUSA · Int ${card.startingIntensity}` : pack.regionNames[city.region]}
                  </span>
                  <div class="fc-controls">
                    <button
                      type="button"
                      class="mini-move"
                      disabled={idx === 0}
                      aria-label={`Move ${city.name} earlier`}
                      onclick={() => moveForecastCard(idx, -1)}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      class="mini-move"
                      disabled={idx === forecastOrder.length - 1}
                      aria-label={`Move ${city.name} later`}
                      onclick={() => moveForecastCard(idx, 1)}
                    >
                      →
                    </button>
                  </div>
                </div>
              {/if}
            {/each}
          </div>

          <footer class="dec-foot">
            <span>#1 is drawn first on the next Threat step.</span>
            <button
              type="button"
              class="btn-primary"
              data-testid="forecast-confirm"
              onclick={() => {
                soundscape.playFoley("card-deal");
                session.sendAsActive((player) => ({
                  type: "DECIDE",
                  player,
                  answer: { t: "forecast", order: forecastOrder },
                }));
              }}
            >
              Confirm Top {forecastOrder.length} Order
            </button>
          </footer>
        </section>
      </PaperSheet>

    {:else if decision.t === "cover-mitigation"}
      {@const suitcaseOpt = decisionOptions.find((o) => o.command.type === "DECIDE" && o.command.answer.t === "cover-mitigation" && o.command.answer.choice === "suitcase")}
      {@const managerOpts = decisionOptions.filter((o) => o.command.type === "DECIDE" && o.command.answer.t === "cover-mitigation" && o.command.answer.choice === "collective-manager")}
      <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.25} seed={719}>
        <section class="dec-pad compact" aria-label="Cover Compromised">
          <header class="dec-head">
            <div>
              <span class="kicker">COVER EXPOSURE · {ownerName?.toUpperCase() ?? decision.seat.toUpperCase()}</span>
              <h2>Mitigate or Scratch 1 Cover Pip</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <p class="dec-body">
            Source: <strong>{decision.source}</strong>
            {#if decision.more > 0}· {decision.more} additional cover loss queued after this.{/if}
          </p>

          <div class="cover-mitigation-row">
            <div class="foil-well">
              <canvas
                bind:this={foilCanvas}
                class="foil-canvas"
                aria-label="Scratch metallic foil cover pip"
                onpointerdown={onFoilDown}
                onpointermove={onFoilMove}
                onpointerup={onFoilUp}
                onpointercancel={onFoilUp}
              ></canvas>
              <button
                type="button"
                class="btn-primary danger"
                data-testid="cover-scratch-btn"
                onclick={triggerScratchCover}
              >
                Scratch Cover Pip
              </button>
            </div>

            <div class="mitigation-alts">
              {#if suitcaseOpt}
                <button
                  type="button"
                  class="choice-chip accent"
                  data-testid="cover-suitcase-btn"
                  onclick={() => {
                    soundscape.playFoley("stamp-thump");
                    session.send(suitcaseOpt.command);
                  }}
                >
                  Check Suitcase Full of Money (Prevent Loss)
                </button>
              {/if}
              {#each managerOpts as mOpt (mOpt.key)}
                <button
                  type="button"
                  class="choice-chip accent"
                  onclick={() => {
                    soundscape.playFoley("card-discard");
                    session.send(mOpt.command);
                  }}
                >
                  {mOpt.label}
                </button>
              {/each}
              {#if !suitcaseOpt && managerOpts.length === 0}
                <p class="waiting-copy">No mitigation assets or cards available. Rub the silver foil or click Scratch Cover Pip.</p>
              {/if}
            </div>
          </div>
        </section>
      </PaperSheet>

    {:else if decision.t === "choose-liability"}
      <PaperSheet {palette} stock="manila-deep" elevated tilt={0.25} seed={727}>
        <section class="dec-pad" aria-label="Assign Permanent Liability">
          <header class="dec-head">
            <div>
              <span class="kicker">COVER BLOWN · {pack.regionNames[decision.region].toUpperCase()}</span>
              <h2>Paste Liability Sticker onto {ownerName ?? decision.seat}</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="liability-grid">
            {#each decisionOptions as opt (opt.key)}
              {#if opt.command.type === "DECIDE" && opt.command.answer.t === "choose-liability"}
                {@const liab = pack.liabilityById[opt.command.answer.liability as LiabilityId]}
                <button
                  type="button"
                  class="liability-card"
                  onclick={() => {
                    soundscape.playFoley("sticker-press");
                    session.send(opt.command);
                  }}
                  data-testid={`liability-${opt.command.answer.liability}`}
                >
                  <strong>{liab?.name ?? opt.label}</strong>
                  <p><RulesCopy text={liab?.text ?? ""} /></p>
                </button>
              {/if}
            {/each}
          </div>
        </section>
      </PaperSheet>

    {:else if decision.t === "hand-limit" || decision.t === "discard-card"}
      {@const ownerPlayer = game?.players[decision.seat]}
      <PaperSheet {palette} stock="manila" elevated tilt={-0.2} seed={733}>
        <section class="dec-pad" aria-label="Discard Hand Card">
          <header class="dec-head">
            <div>
              <span class="kicker">
                {decision.t === "hand-limit"
                  ? `HAND LIMIT EXCEEDED · ${ownerName?.toUpperCase() ?? decision.seat.toUpperCase()}`
                  : `FORCED DISCARD · ${decision.remaining} LEFT · ${decision.source.toUpperCase()}`}
              </span>
              <h2>Choose Card to Discard{decision.t === "hand-limit" ? " or Play Event" : ""}</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="discard-hand-grid">
            {#each ownerPlayer?.hand ?? [] as entry (entry.id)}
              {@const discardOpt = decisionOptions.find(
                (o) =>
                  o.command.type === "DECIDE" &&
                  (o.command.answer.t === "hand-limit" || o.command.answer.t === "discard-card") &&
                  o.command.answer.card === entry.id,
              )}
              {@const isSymptom = entry.card.kind === "symptom"}
              {@const title =
                entry.card.kind === "city"
                  ? pack.cityById[entry.card.city].name
                  : entry.card.kind === "event"
                    ? pack.eventById[entry.card.event].name
                    : entry.card.kind === "symptom"
                      ? entry.card.name
                      : entry.card.kind}
              <button
                type="button"
                class="discard-card-tile"
                class:locked={isSymptom || !discardOpt}
                disabled={!discardOpt}
                onclick={() => {
                  if (!discardOpt) return;
                  soundscape.playFoley("card-discard");
                  session.send(discardOpt.command);
                }}
                data-testid={`discard-card-${entry.id}`}
              >
                <span class="dc-kind">
                  {entry.card.kind === "city"
                    ? pack.cityById[entry.card.city].affiliation.toUpperCase()
                    : entry.card.kind.toUpperCase()}
                </span>
                <strong>{title}</strong>
                <span class="dc-status">{isSymptom ? "Symptom · Locked" : discardOpt ? "Click to Discard" : "Unavailable"}</span>
              </button>
            {/each}
          </div>

          {#if handLimitEventOptions.length > 0}
            <div class="ci-window">
              <span class="kicker">OR PLAY AN EVENT TO REDUCE HAND SIZE</span>
              <div class="chip-grid">
                {#each handLimitEventOptions as evOpt (evOpt.key)}
                  <button
                    type="button"
                    class="choice-chip accent"
                    onclick={() => {
                      soundscape.playFoley("card-play");
                      session.send(evOpt.command);
                    }}
                  >
                    {cleanLabel(evOpt.label)}
                  </button>
                {/each}
              </div>
            </div>
          {/if}
        </section>
      </PaperSheet>

    {:else if decision.t === "psych-questions"}
      <PaperSheet {palette} stock="security" elevated tilt={-0.25} seed={743}>
        <section class="dec-pad compact" aria-label="Langley Psychological Evaluation">
          <header class="dec-head">
            <div>
              <span class="kicker">PERSONNEL FILE · PSYCHOLOGICAL EVALUATION ({decision.cardId.toUpperCase()})</span>
              <h2>Answer as a Team</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="psych-list">
            {#each decision.questions as q (q.number)}
              <div class="psych-row">
                <p class="psych-prompt"><strong>Q{q.number}.</strong> {q.prompt}</p>
                {#if q.kind === "agree-disagree"}
                  <div class="psych-choices" role="radiogroup" aria-label={`Question ${q.number}`}>
                    {#each (["AGREE", "DISAGREE"] as const) as val (val)}
                      <button
                        type="button"
                        role="radio"
                        class="psych-btn"
                        aria-checked={psychDraft[q.number] === val}
                        onclick={() => {
                          psychDraft = { ...psychDraft, [q.number]: val };
                          soundscape.playFoley("typewriter");
                        }}
                        data-testid={`psych-q${q.number}-${val.toLowerCase()}`}
                      >
                        {val}
                      </button>
                    {/each}
                  </div>
                {:else}
                  <div class="psych-choices" role="radiogroup" aria-label={`Question ${q.number} scale 1 to 5`}>
                    {#each ([1, 2, 3, 4, 5] as const) as n (n)}
                      <button
                        type="button"
                        role="radio"
                        class="psych-btn num"
                        aria-checked={psychDraft[q.number] === n}
                        onclick={() => {
                          psychDraft = { ...psychDraft, [q.number]: n };
                          soundscape.playFoley("typewriter");
                        }}
                        data-testid={`psych-q${q.number}-${n}`}
                      >
                        {n}
                      </button>
                    {/each}
                  </div>
                {/if}
              </div>
            {/each}
          </div>

          <footer class="dec-foot">
            <span>Logged permanently into your Personnel File.</span>
            <button
              type="button"
              class="btn-primary"
              disabled={!psychAllAnswered}
              data-testid="psych-submit"
              onclick={() => {
                soundscape.playFoley("folder-tuck");
                session.sendAsActive((player) => ({
                  type: "DECIDE",
                  player,
                  answer: { t: "psych-questions", answers: { ...psychDraft } },
                }));
              }}
            >
              File Evaluation in Personnel Folder
            </button>
          </footer>
        </section>
      </PaperSheet>

    {:else if decision.t === "file-report"}
      <PaperSheet {palette} stock="manila" elevated tilt={0.2} seed={751}>
        <section class="dec-pad" aria-label="File Field Report Dilemma">
          <header class="dec-head">
            <div>
              <span class="kicker">INTELLIGENCE DILEMMA · CHOOSE 1 TO FILE, DESTROY THE OTHER</span>
              <h2>{decision.prompt}</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="report-pair">
            {#each decision.options as opsNum (opsNum)}
              {@const opsCard = pack.operationsArchive[opsNum]}
              {@const opsText = (opsCard?.flavor || opsCard?.text || "").replace(/\s+/g, " ").trim()}
              <article class="report-option">
                <span class="kicker">OPERATIONS CARD {opsNum}</span>
                <p class="report-copy">{opsText || `Field Report ${opsNum}`}</p>
                <button
                  type="button"
                  class="btn-primary"
                  data-testid={`file-report-pick-${opsNum}`}
                  onclick={() => {
                    soundscape.playFoley("paper-slide");
                    fileReportChoice = opsNum;
                  }}
                >
                  File Ops {opsNum} & Destroy Other
                </button>
              </article>
            {/each}
          </div>
        </section>
      </PaperSheet>

    {:else if decision.t === "transmission-report" || decision.t === "deployment-report"}
      <PaperSheet {palette} stock="manila" elevated tilt={-0.2} seed={757}>
        <section class="dec-pad compact" aria-label="Intelligence Filing">
          <header class="dec-head">
            <div>
              <span class="kicker">
                {decision.t === "transmission-report"
                  ? "APRIL · MEDUSA TRANSMISSION REPORT (04-01)"
                  : "AUGUST · MEDUSA DEPLOYMENT REPORT (08-10)"}
              </span>
              <h2>
                {decision.t === "transmission-report"
                  ? "How Does MEDUSA Spread?"
                  : "How Will the Soviets Deploy MEDUSA?"}
              </h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="memo-options">
            {#if decision.t === "transmission-report"}
              {#each TRANSMISSION_OPTIONS as item (item.id)}
                <button
                  type="button"
                  class="memo-btn"
                  data-testid={`transmission-${item.id}`}
                  onclick={() => {
                    soundscape.playFoley("stamp-thump");
                    session.sendAsActive((player) => ({
                      type: "DECIDE",
                      player,
                      answer: { t: "transmission-report", method: item.id },
                    }));
                  }}
                >
                  {item.label}
                </button>
              {/each}
            {:else}
              {#each DEPLOYMENT_OPTIONS as item (item.id)}
                <button
                  type="button"
                  class="memo-btn"
                  data-testid={`deployment-${item.id}`}
                  onclick={() => {
                    soundscape.playFoley("stamp-thump");
                    session.sendAsActive((player) => ({
                      type: "DECIDE",
                      player,
                      answer: { t: "deployment-report", answer: item.id },
                    }));
                  }}
                >
                  {item.label}
                </button>
              {/each}
            {/if}
          </div>
        </section>
      </PaperSheet>

    {:else if decision.t === "sabik-offer"}
      <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.3} seed={1101}>
        <section class="dec-pad" aria-label="November Schism — Sabik's Offer">
          <header class="dec-head">
            <div>
              <span class="kicker">NOVEMBER 1962 · OPERATIONS 76 · IRREVERSIBLE CAMPAIGN FORK</span>
              <h2>An Offer from Agent Charles Sabik</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="schism-pair">
            <div class="schism-side cia">
              <img class="schism-still" src={getCardArtUrl("story", "05-01-langley-raid")} alt="CIA Langley Directorate" />
              <strong>Decline Sabik · Remain with CIA</strong>
              <p>Cross out one Contact (Debrief 139), keep the CIA Legacy Deck, and destroy Safe Deposit Box 0005 unopened.</p>
            </div>
            <div class="schism-side sabik">
              <img class="schism-still" src={getCardArtUrl("story", "11-01-sabik-note")} alt="Agent Sabik folded note" />
              <strong>Accept Sabik · Open Box 0005</strong>
              <p>Destroy the remaining CIA Legacy Deck unread, join Project ZODIAC (Debrief 242), and infiltrate Langley HQ.</p>
            </div>
          </div>

          {#if session.mode !== "solo"}
            <TableConsensusGate
              {palette}
              mode="choice"
              seats={visibleSeats}
              enabled
              bind:choiceVotes={schismVotes}
              optionA={{ tag: "CIA DIRECTORATE", label: "Decline Sabik (D139)" }}
              optionB={{ tag: "AGENT SABIK · 0005", label: "Accept Offer (D242)" }}
              onCommitChoice={(choice) => {
                soundscape.playStinger("sabik-unmask");
                session.sendAsActive((player) => ({
                  type: "DECIDE",
                  player,
                  answer: { t: "sabik-offer", choice: choice === "A" ? "decline" : "accept" },
                }));
              }}
            />
          {:else}
            <div class="solo-fork-row">
              <button
                type="button"
                class="btn-secondary"
                data-testid="sabik-decline"
                onclick={() => {
                  soundscape.playStinger("sabik-unmask");
                  session.sendAsActive((player) => ({
                    type: "DECIDE",
                    player,
                    answer: { t: "sabik-offer", choice: "decline" },
                  }));
                }}
              >
                Decline Sabik (Stay CIA · D139)
              </button>
              <button
                type="button"
                class="btn-primary danger"
                data-testid="sabik-accept"
                onclick={() => {
                  soundscape.playStinger("sabik-unmask");
                  session.sendAsActive((player) => ({
                    type: "DECIDE",
                    player,
                    answer: { t: "sabik-offer", choice: "accept" },
                  }));
                }}
              >
                Accept Sabik's Offer (Open Box 0005 · D242)
              </button>
            </div>
          {/if}
        </section>
      </PaperSheet>

    {:else if decision.t === "december-choice"}
      {@const isCia = decision.variant === "cia-sabik"}
      <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.3} seed={1281}>
        <section class="dec-pad compact" aria-label="December Final Confrontation">
          <header class="dec-head">
            <div>
              <span class="kicker">DECEMBER 1962 · FINAL CONFRONTATION · {isCia ? "DEBRIEF 181" : "DEBRIEF 184"}</span>
              <h2>{isCia ? "Agent Sabik Holds the COdA Syringe" : "John Cooper Stands at Gunpoint"}</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <p class="dec-body">
            {isCia
              ? "Sabik's hand trembles over the injector. Decide as a table how to end the standoff."
              : "You have cornered John Cooper in the final hour. Decide his fate."}
          </p>

          <div class="solo-fork-row">
            <button
              type="button"
              class="btn-primary danger"
              data-testid="december-choice-a"
              onclick={() => {
                soundscape.playFoley("stamp-thump");
                session.sendAsActive((player) => ({
                  type: "DECIDE",
                  player,
                  answer: { t: "december-choice", choice: "a" },
                }));
              }}
            >
              {isCia ? "Forcefully Stop Sabik (D144)" : "Turn Cooper in to Sabik (D138)"}
            </button>
            <button
              type="button"
              class="btn-primary"
              data-testid="december-choice-b"
              onclick={() => {
                soundscape.playFoley("stamp-thump");
                session.sendAsActive((player) => ({
                  type: "DECIDE",
                  player,
                  answer: { t: "december-choice", choice: "b" },
                }));
              }}
            >
              {isCia ? "Try to Talk Sabik Down (D164)" : "Let Cooper Go (D158)"}
            </button>
          </div>
        </section>
      </PaperSheet>

    {:else if decision.t === "kill-contact"}
      <PaperSheet {palette} stock="manila-deep" elevated tilt={0.2} seed={139}>
        <section class="dec-pad compact" aria-label="Select Compromised Contact">
          <header class="dec-head">
            <div>
              <span class="kicker">DEBRIEF 139 · SELECT CONTACT TO CROSS OUT</span>
              <h2>Choose Compromised Contact</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>
          <div class="chip-grid">
            {#each killContactItems as item, idx (item.opt.key)}
              <button
                type="button"
                class="choice-chip accent"
                onclick={() => (selectedKillIdx = idx)}
                data-testid={`kill-contact-pick-${idx}`}
              >
                {item.name} ({item.city} · {item.passport} {item.affiliation})
              </button>
            {/each}
          </div>
        </section>
      </PaperSheet>

    {:else}
      <!-- Tactical map / supply / room choice decisions backed 100% by engine optionsFor() -->
      <PaperSheet {palette} stock="security" elevated tilt={0.2} seed={769}>
        <section class="dec-pad compact" aria-label={`Decision: ${decision.t}`}>
          <header class="dec-head">
            <div>
              <span class="kicker">
                {decision.t.replace(/-/g, " ").toUpperCase()}
                {#if "remaining" in decision}· {decision.remaining} LEFT{/if}
                {#if ownerName}· {ownerName.toUpperCase()}{/if}
              </span>
              <h2>
                {#if decision.t === "distribute-action-tokens"}
                  Assign Action Token to an Operative
                {:else if decision.t === "choose-return-symptom"}
                  Return a Symptom Card to Supply
                {:else if decision.t === "remove-safehouse"}
                  Remove 1 Safehouse in {pack.regionNames[decision.region]}
                {:else if decision.t === "place-counter-surveillance"}
                  Place Counter-Surveillance Sticker
                {:else if decision.t === "remove-agents-board"}
                  Remove Soviet Agent from Board
                {:else if decision.t === "border-security"}
                  Place Border Security Checkpoint
                {:else if decision.t === "place-free-checkpoint"}
                  Place Sabik Setup Checkpoint
                {:else if decision.t === "free-infrared-goggles"}
                  Attach Free Infrared Goggles
                {:else if decision.t === "reveal-pearl-tokens"}
                  Reveal PEARL Security Token
                {:else if decision.t === "room-choice"}
                  {pack.roomById[decision.room]?.name ?? decision.room}
                {:else}
                  Resolve Field Decision
                {/if}
              </h2>
            </div>
            <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          {#if decisionOptions.length > 0}
            <div class="chip-grid">
              {#each decisionOptions.slice(0, 24) as opt (opt.key)}
                <button
                  type="button"
                  class="choice-chip"
                  data-testid={`decide-${opt.key}`}
                  onclick={() => {
                    soundscape.playFoley("stamp-thump");
                    session.send(opt.command);
                  }}
                >
                  {opt.label}
                </button>
              {/each}
            </div>
          {:else}
            <p class="waiting-copy">Waiting for {ownerName ?? "active operative"} to resolve this decision.</p>
          {/if}
        </section>
      </PaperSheet>
    {/if}
  </div>
</div>

<style>
  .decision-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4.5rem 1.25rem 1.25rem;
    background: color-mix(in srgb, var(--surface-desk) 60%, transparent);
    transition: background var(--dur-quick) var(--ease-mechanical);
  }

  .decision-backdrop.aside {
    background: transparent;
    pointer-events: none;
  }

  .decision-shell {
    width: min(58rem, 100%);
    max-height: calc(100vh - 5.75rem);
  }

  .dec-pad {
    padding: 0.95rem 1.15rem 1.05rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.72rem;
  }

  .dec-pad.compact {
    max-width: 52rem;
    margin-inline: auto;
  }

  .dec-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    padding-bottom: 0.5rem;
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .kicker {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--signal-espionage-deep);
    text-transform: uppercase;
  }

  .dec-head h2 {
    margin: 0.14rem 0 0;
    font-family: var(--font-display);
    font-size: 1.24rem;
    font-weight: 800;
  }

  .dec-body,
  .waiting-copy {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.42;
  }

  .esc-steps {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  .esc-step {
    display: grid;
    grid-template-columns: 1.8rem minmax(0, 1fr);
    gap: 0.45rem;
    padding: 0.48rem 0.58rem;
    border: 1.2px solid color-mix(in srgb, var(--ink-paper) 24%, transparent);
    background: color-mix(in srgb, var(--surface-map-margin) 65%, transparent);
    opacity: 0.65;
  }

  .esc-step[data-active="true"] {
    opacity: 1;
    border-color: var(--signal-espionage-deep);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-slip);
  }

  .esc-num {
    width: 1.65rem;
    height: 1.65rem;
    display: grid;
    place-items: center;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
    font-weight: 800;
  }

  .esc-step[data-active="true"] .esc-num {
    background: var(--signal-espionage-deep);
  }

  .esc-step strong {
    display: block;
    font-family: var(--font-display);
    font-size: 0.92rem;
  }

  .esc-step p {
    margin: 0.12rem 0 0;
    font-size: 0.84rem;
    line-height: 1.3;
  }

  .esc-callout {
    margin: 0;
    padding: 0.42rem 0.65rem;
    border-left: 3px solid var(--signal-espionage-deep);
    background: color-mix(in srgb, var(--surface-map-margin) 75%, transparent);
    font-size: 0.9rem;
  }

  .ci-window {
    display: grid;
    gap: 0.45rem;
    padding: 0.6rem 0.72rem;
    border: 1.4px solid var(--surface-blueprint-deep);
    background: color-mix(in srgb, var(--surface-map-margin) 80%, transparent);
  }

  .forecast-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
    gap: 0.55rem;
  }

  .forecast-card {
    display: grid;
    gap: 0.25rem;
    padding: 0.55rem;
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-slip);
  }

  .forecast-card[data-aff="soviet"] {
    border-top: 3px solid var(--signal-espionage-deep);
  }

  .fc-rank {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 800;
    color: var(--signal-espionage-deep);
  }

  .forecast-card strong {
    font-family: var(--font-display);
    font-size: 0.95rem;
  }

  .fc-sub {
    font-size: 0.8rem;
    color: var(--ink-paper-muted);
  }

  .fc-controls {
    display: flex;
    gap: 0.35rem;
    margin-top: 0.25rem;
  }

  .mini-move {
    flex: 1;
    padding: 0.22rem;
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    font-weight: 800;
    cursor: pointer;
  }

  .mini-move:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .cover-mitigation-row {
    display: grid;
    grid-template-columns: 12rem minmax(0, 1fr);
    gap: 1.1rem;
    align-items: center;
  }

  .foil-well {
    display: grid;
    justify-items: center;
    gap: 0.55rem;
  }

  .foil-canvas {
    width: 6rem;
    height: 6rem;
    cursor: grab;
    touch-action: none;
  }

  .mitigation-alts {
    display: grid;
    gap: 0.5rem;
  }

  .liability-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
    gap: 0.55rem;
  }

  .liability-card {
    display: grid;
    gap: 0.22rem;
    padding: 0.62rem 0.72rem;
    border: 1.5px solid var(--signal-espionage-deep);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .liability-card strong {
    font-family: var(--font-display);
    font-size: 0.94rem;
    color: var(--signal-espionage-deep);
  }

  .liability-card p {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.35;
  }

  .discard-hand-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
    gap: 0.5rem;
  }

  .discard-card-tile {
    display: grid;
    gap: 0.18rem;
    padding: 0.55rem 0.65rem;
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 38%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .discard-card-tile:hover:not(:disabled) {
    border-color: var(--signal-espionage-deep);
  }

  .discard-card-tile.locked {
    opacity: 0.48;
    cursor: not-allowed;
    border-style: dashed;
  }

  .dc-kind {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    color: var(--surface-blueprint-deep);
  }

  .discard-card-tile strong {
    font-family: var(--font-display);
    font-size: 0.94rem;
  }

  .dc-status {
    font-size: 0.8rem;
    color: var(--ink-paper-muted);
  }

  .psych-list {
    display: grid;
    gap: 0.55rem;
  }

  .psych-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
    padding: 0.5rem 0.65rem;
    border: 1.2px solid color-mix(in srgb, var(--ink-paper) 24%, transparent);
    background: var(--surface-map-margin);
  }

  .psych-prompt {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.35;
  }

  .psych-choices {
    display: inline-flex;
    gap: 0.35rem;
    flex-shrink: 0;
  }

  .psych-btn {
    padding: 0.3rem 0.68rem;
    border: 1.3px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    font-weight: 800;
    cursor: pointer;
  }

  .psych-btn.num {
    min-width: 2.1rem;
  }

  .psych-btn[aria-checked="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .report-pair,
  .schism-pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
  }

  .report-option,
  .schism-side {
    display: grid;
    gap: 0.5rem;
    align-content: space-between;
    padding: 0.75rem 0.85rem;
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-slip);
  }

  .schism-still {
    width: 100%;
    height: clamp(8.5rem, 20vh, 13.5rem);
    object-fit: cover;
    display: block;
  }

  .report-copy,
  .schism-side p {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.42;
  }

  .schism-side strong {
    font-family: var(--font-display);
    font-size: 1rem;
  }

  .memo-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.55rem;
  }

  .memo-btn {
    padding: 0.65rem 0.8rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.94rem;
    font-weight: 800;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .memo-btn:hover {
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
  }

  .chip-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.42rem;
  }

  .choice-chip {
    padding: 0.36rem 0.72rem;
    border: 1.3px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 700;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .choice-chip.accent {
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
    border-color: var(--ink-passport-foil);
  }

  .choice-chip:hover {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .solo-fork-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.6rem;
  }

  .dec-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding-top: 0.55rem;
    border-top: 1.5px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
    font-size: 0.86rem;
  }

  .btn-primary,
  .btn-secondary {
    padding: 0.42rem 0.92rem;
    border: 1.4px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .btn-primary {
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
    border-color: var(--ink-passport-foil);
  }

  .btn-primary.danger {
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .btn-primary:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .btn-secondary {
    background: var(--surface-map-margin);
    color: var(--ink-paper);
  }

  .return-pill {
    position: fixed;
    bottom: 1.1rem;
    left: 50%;
    transform: translateX(-50%);
    pointer-events: auto;
    padding: 0.5rem 1.05rem;
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.85rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    box-shadow: var(--shadow-document);
    cursor: pointer;
  }
</style>
