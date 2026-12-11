<script lang="ts">
  import {
    pack,
    type AssetId,
    type CityId,
    type Decision,
    type DeploymentAnswer,
    type LiabilityId,
    type PassportColor,
    type PlayerView,
    type RegionId,
    type SeatId,
    type TransmissionMethod,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import CityCard from "#lib/cards/CityCard.svelte";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { paintSafeDepositBox } from "#lib/packages/packageData.ts";
  import { paintCoverPipCanvas } from "#lib/passports/passportData.ts";
  import RitualBench from "#lib/rituals/RitualBench.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TableConsensusGate from "#lib/surfaces/TableConsensusGate.svelte";
  import TabletopOverlay from "#lib/surfaces/TabletopOverlay.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";

  let {
    view,
    session,
    palette,
    mapBase,
    decision,
    visibleSeats,
    steppedAside = $bindable(false),
    onopensite,
  }: {
    view: PlayerView;
    session: SessionView;
    palette: Palette;
    mapBase: HTMLImageElement;
    decision: Decision;
    visibleSeats: readonly PassportColor[];
    steppedAside?: boolean;
    onopensite?: (siteId: "pearl" | "sabik-safehouse" | "sabik-hq" | "langley") => void;
  } = $props();

  const game = $derived(view.game);
  const options = $derived(view.options);
  const decisionOptions = $derived(options.filter((o) => o.category === "decision"));

  let psychDraft = $state<Record<number, "AGREE" | "DISAGREE" | 1 | 2 | 3 | 4 | 5>>({});
  let fileReportChoice = $state<number | null>(null);
  let selectedKillIdx = $state<number | null>(null);
  let forecastOrder = $state<string[]>([]);

  let foilScratch = $state(0);
  let foilDragging = $state(false);
  let foilCanvas = $state<HTMLCanvasElement | null>(null);
  let genericPage = $state(0);
  let armoryPage = $state(0);
  let genericRegion = $state<RegionId | "all">("all");
  let armoryPendingAsset = $state<AssetId | null>(null);
  const GENERIC_PAGE_SIZE = 12;

  const ownerSeat = $derived(view.decisionOwner);
  const canAct = $derived(session.mode === "solo" || !ownerSeat || view.viewerSeat === ownerSeat);
  const myPassportColor = $derived<PassportColor | null>(
    session.mode === "solo" || !view.viewerSeat ? null : passportForSeat(view, view.viewerSeat),
  );
  const seatIdByPassport = $derived.by(() => {
    const out = {} as Partial<Record<PassportColor, SeatId>>;
    for (const s of view.table.seats) {
      out[passportForSeat(view, s.seat)] = s.seat;
    }
    return out;
  });

  function syncedChoiceVotes(key: string): Partial<Record<PassportColor, "A" | "B">> {
    const raw = session.consensusVotes[key] ?? {};
    const out: Partial<Record<PassportColor, "A" | "B">> = {};
    for (const color of visibleSeats) {
      const sid = seatIdByPassport[color];
      const v = sid ? raw[sid] : undefined;
      if (v === "A" || v === "B") out[color] = v;
    }
    return out;
  }

  function syncedUnanimousVotes(key: string): Record<PassportColor, boolean> {
    const raw = session.consensusVotes[key] ?? {};
    const out: Record<PassportColor, boolean> = {
      green: false,
      black: false,
      pink: false,
      white: false,
    };
    for (const color of visibleSeats) {
      const sid = seatIdByPassport[color];
      out[color] = Boolean(sid && raw[sid] === "yes");
    }
    return out;
  }

  const stickerBg = $derived(stickerPaperTextureUrl(palette, 61));
  const box0005Url = $derived(
    decision.t === "sabik-offer"
      ? paintSafeDepositBox(palette, "0005", "sealed").toDataURL("image/png")
      : "",
  );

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
      genericPage = 0;
      armoryPage = 0;
      genericRegion = "all";
      armoryPendingAsset = null;

      if (d.t === "psych-questions") {
        // Leave optical bubbles unmarked so players actively record every answer before filing.
        psychDraft = {};
      } else if (d.t === "forecast") {
        forecastOrder = d.cards.map((c) => c.id);
      } else if (d.t === "escalation") {
        soundscape.playFoley(d.step === "increase" ? "stamp-thump" : "radio-click");
      }
    });
  });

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

  function stepAside() {
    steppedAside = true;
    soundscape.playFoley("paper-slide");
  }

  function triggerScratchCover() {
    if (!canAct) return;
    foilScratch = 1;
    soundscape.playFoley("foil-scratch");
    const err = session.sendAsActive((player) => ({
      type: "DECIDE",
      player,
      answer: { t: "cover-mitigation", choice: "scratch" },
    }));
    if (err) {
      foilScratch = 0;
      soundscape.playFoley("ui-reject");
    }
  }

  function onFoilDown(event: PointerEvent) {
    if (!canAct || foilScratch >= 0.99) return;
    foilDragging = true;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    foilScratch = Math.min(1, foilScratch + 0.34);
    soundscape.playFoley("foil-scratch");
    if (foilScratch >= 0.95) triggerScratchCover();
  }

  function onFoilMove(event: PointerEvent) {
    if (!canAct || !foilDragging || foilScratch >= 0.99) return;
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
    decision.t === "hand-limit" ? options.filter((o) => o.command.type === "PLAY") : [],
  );

  const ownerName = $derived.by(() => {
    if (!ownerSeat) return null;
    const pColor = passportForSeat(view, ownerSeat);
    return agentRoster[pColor].surname;
  });

  const filteredGenericOptions = $derived.by(() => {
    if (genericRegion === "all") return decisionOptions;
    return decisionOptions.filter((opt) => {
      if (opt.command.type !== "DECIDE") return true;
      const ans = opt.command.answer;
      if ("city" in ans && ans.city) {
        return pack.cityById[ans.city]?.region === genericRegion;
      }
      if ("a" in ans && "b" in ans && ans.a && ans.b) {
        return (
          pack.cityById[ans.a as CityId]?.region === genericRegion ||
          pack.cityById[ans.b as CityId]?.region === genericRegion
        );
      }
      if ("neighbor" in ans && ans.neighbor) {
        return pack.cityById[ans.neighbor as CityId]?.region === genericRegion;
      }
      if ("edge" in ans && Array.isArray(ans.edge)) {
        const [a, b] = ans.edge as [CityId, CityId];
        return (
          pack.cityById[a]?.region === genericRegion ||
          pack.cityById[b]?.region === genericRegion
        );
      }
      return true;
    });
  });

  const genericNeedsRegionFilter = $derived(
    decision.t === "place-counter-surveillance" ||
      decision.t === "remove-agents-board" ||
      decision.t === "place-free-checkpoint" ||
      decision.t === "border-security",
  );

  const genericPageCount = $derived(
    Math.max(1, Math.ceil(filteredGenericOptions.length / GENERIC_PAGE_SIZE)),
  );
  const clampedGenericPage = $derived(Math.min(genericPage, genericPageCount - 1));
  const pagedGenericOptions = $derived(
    filteredGenericOptions.slice(
      clampedGenericPage * GENERIC_PAGE_SIZE,
      (clampedGenericPage + 1) * GENERIC_PAGE_SIZE,
    ),
  );

  const armoryCities = $derived.by(() => {
    if (!armoryPendingAsset) return [];
    const def = pack.assetById[armoryPendingAsset];
    return pack.cities.filter((c) => {
      if (def?.sovietOnly && c.affiliation !== "soviet") return false;
      if (genericRegion !== "all" && c.region !== genericRegion) return false;
      return true;
    });
  });
  const armoryPageCount = $derived(
    Math.max(1, Math.ceil(armoryCities.length / GENERIC_PAGE_SIZE)),
  );
  const clampedArmoryPage = $derived(Math.min(armoryPage, armoryPageCount - 1));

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
    { id: "intensify", num: 3, title: "Intensify", detail: "Shuffle Threat discard on top of deck." },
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

<TabletopOverlay
  origin={decision.t === "forecast" || decision.t === "escalation" ? "deck" : "center"}
  align={decision.t === "sabik-offer" || decision.t === "december-choice" ? "bottom" : "center"}
  label={`Field decision: ${decision.t}`}
  returnLabel="Return to Decision"
  bind:steppedAside
>
  {#if decision.t === "door14-briefcase"}
    <RitualBench
      {palette}
      ritual="nz-briefcase"
      syncedWitness={session.mode !== "solo"}
      live={{
        seats: visibleSeats,
        allowedSeat: myPassportColor,
        syncedVotes: session.mode !== "solo" ? syncedUnanimousVotes("door14-briefcase") : undefined,
        onToggleVote:
          session.mode !== "solo"
            ? (color, next) => {
                const sid = seatIdByPassport[color];
                if (sid) session.castConsensusVote("door14-briefcase", sid, next ? "yes" : null);
              }
            : undefined,
        onstepaside: stepAside,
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
        code: `DESTROY REPORT ${rejected}`,
        title: `Destroy Field Report ${rejected}`,
        ruleText: `Report ${fileReportChoice} is filed into your Intelligence Folder. Select an implement and permanently destroy Report ${rejected}.`,
        commitLabel: `Destroy Report ${rejected} & File ${fileReportChoice}`,
        seats: visibleSeats,
        onstepaside: stepAside,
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
        code: "CONTACT COMPROMISED",
        title: `Cross Out ${activeKillItem.name}`,
        ruleText: `Strike through ${activeKillItem.name} on ${agentRoster[activeKillItem.passport].surname}'s ${activeKillItem.affiliation} passport.`,
        commitLabel: `Strike Out ${activeKillItem.name}`,
        contactName: activeKillItem.name,
        contactCity: activeKillItem.city,
        seats: visibleSeats,
        onstepaside: stepAside,
        oncommit: () => {
          session.send(activeKillItem.opt.command);
        },
      }}
    />

  {:else if decision.t === "escalation"}
    <div
      class="escalation-spread"
      {@attach feedback("EscalationCrisis", () => ({
        step: decision.step,
        left: decision.escalationsLeft,
        city: decision.drawnBottomCity ?? null,
      }))}
    >
      <div class="esc-card-col" {@attach feedback("EscalationCardVisual", () => ({ city: decision.drawnBottomCity ?? null }))}>
        {#if decision.drawnBottomCity}
          <DeckCard
            {palette}
            {mapBase}
            kind="threat"
            city={decision.drawnBottomCity}
            title={pack.cityById[decision.drawnBottomCity].name}
            body="Place 3 Soviet agents in this city."
            size="lg"
          />
        {:else}
          <DeckCard
            {palette}
            {mapBase}
            kind="escalation"
            artUrl="/art/cards/escalation-alert.webp"
            size="lg"
          />
        {/if}
      </div>

      <div class="compact-card-wrap">
        <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.3} seed={701}>
          <section class="dec-pad" aria-label="Escalation Sequence">
            <header class="dec-head">
              <div>
                <span class="kicker">ESCALATION · {decision.escalationsLeft} REMAINING</span>
                <h2>Resolve Escalation</h2>
              </div>
              <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
                Inspect Board
              </button>
            </header>

            <div class="esc-steps">
              {#each ESCALATION_STEPS as st (st.id)}
                {@const active = decision.step === st.id}
                <div
                  class="esc-step"
                  data-active={active}
                  {@attach feedback("EscalationStep", () => ({ step: st.id, active }))}
                >
                  <span class="esc-num">{st.num}</span>
                  <div>
                    <strong>{st.title}</strong>
                    <p>{st.detail}</p>
                  </div>
                </div>
              {/each}
            </div>

            {#if decision.step === "intensify" && counterIntelOptions.length > 0}
              <div class="ci-window" role="region" aria-label="Counter-Intelligence window">
                <span class="kicker">COUNTER-INTELLIGENCE · EXILE 1 THREAT DISCARD</span>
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
                      {@attach feedback("CounterIntelOption", () => ({ key: ciOpt.key }))}
                    >
                      {ciOpt.label}
                    </button>
                  {/each}
                </div>
              </div>
            {/if}

            <footer class="dec-foot">
              <span></span>
              <button
                type="button"
                class="btn-primary danger"
                data-testid="escalation-continue"
                disabled={!canAct}
                onclick={() => {
                  soundscape.playFoley("stamp-thump");
                  session.sendAsActive((player) => ({
                    type: "DECIDE",
                    player,
                    answer: { t: "escalation" },
                  }));
                }}
              >
                {!canAct
                  ? `Waiting for ${ownerName ?? "active operative"}`
                  : decision.step === "intensify"
                    ? "Intensify Threat Deck"
                    : "Continue Escalation"}
              </button>
            </footer>
          </section>
        </PaperSheet>
      </div>
    </div>

  {:else if decision.t === "forecast"}
    <section
      class="card-spread-stage"
      aria-label="Forecast Threat Deck Order"
      {@attach feedback("ForecastSpread", () => ({ count: forecastOrder.length }))}
    >
      <div class="spread-bar">
        <PaperSheet {palette} stock="security" elevated tilt={0.18} seed={709}>
          <div class="bar-inner">
            <div>
              <span class="kicker">FORECAST · TOP {forecastOrder.length} THREAT CARDS</span>
              <h2>Order Next Draws (#1 Drawn First)</h2>
            </div>
            <div class="bar-actions">
              <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
                Inspect Board
              </button>
              <button
                type="button"
                class="btn-primary"
                data-testid="forecast-confirm"
                disabled={!canAct}
                onclick={() => {
                  soundscape.playFoley("card-deal");
                  session.sendAsActive((player) => ({
                    type: "DECIDE",
                    player,
                    answer: { t: "forecast", order: forecastOrder },
                  }));
                }}
              >
                {canAct ? "Confirm Order" : `Waiting for ${ownerName ?? "active operative"}`}
              </button>
            </div>
          </div>
        </PaperSheet>
      </div>

      <div class="forecast-cards-row">
        {#each forecastOrder as cardId, idx (cardId)}
          {@const card = decision.cards.find((c) => c.id === cardId)}
          {#if card}
            {@const city = pack.cityById[card.city]}
            <div
              class="forecast-slot"
              {@attach feedback("ForecastCard", () => ({ rank: idx + 1, city: card.city, kind: card.kind }))}
            >
              <span class="rank-pill">{idx === 0 ? "#1 NEXT" : `#${idx + 1}`}</span>
              <DeckCard
                {palette}
                {mapBase}
                kind={card.kind === "infection" ? "infection" : "threat"}
                city={card.city}
                title={city.name}
                body={card.kind === "infection" ? `MEDUSA Intensity ${card.startingIntensity}` : pack.regionNames[city.region]}
                size="md"
              />
              <div class="fc-controls">
                <button
                  type="button"
                  class="mini-move"
                  disabled={!canAct || idx === 0}
                  aria-label={`Move ${city.name} earlier`}
                  onclick={() => moveForecastCard(idx, -1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  class="mini-move"
                  disabled={!canAct || idx === forecastOrder.length - 1}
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
    </section>

  {:else if decision.t === "cover-mitigation"}
    {@const suitcaseOpt = decisionOptions.find((o) => o.command.type === "DECIDE" && o.command.answer.t === "cover-mitigation" && o.command.answer.choice === "suitcase")}
    {@const managerOpts = decisionOptions.filter((o) => o.command.type === "DECIDE" && o.command.answer.t === "cover-mitigation" && o.command.answer.choice === "collective-manager")}
    <div class="compact-card-wrap">
      <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.25} seed={719}>
        <section class="dec-pad" aria-label="Cover Compromised">
          <header class="dec-head">
            <div>
              <span class="kicker">COVER EXPOSURE · {ownerName?.toUpperCase() ?? decision.seat.toUpperCase()}</span>
              <h2>Scratch 1 Cover Pip</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <p class="dec-body">
            Exposure from <strong>{decision.source}</strong>{#if decision.more > 0} ({decision.more} more queued){/if}.
          </p>

          <div class="cover-mitigation-row">
            <div class="foil-well" {@attach feedback("CoverFoilPip", () => ({ seat: decision.seat, progress: foilScratch }))}>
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
                disabled={!canAct}
                onclick={triggerScratchCover}
              >
                {canAct ? "Scratch Foil" : `Waiting for ${ownerName ?? "operative"}`}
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
                  {@attach feedback("CoverMitigationOption", () => ({ kind: "suitcase" }))}
                >
                  Use Suitcase Full of Money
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
                  {@attach feedback("CoverMitigationOption", () => ({ kind: "collective-manager", key: mOpt.key }))}
                >
                  {mOpt.label}
                </button>
              {/each}
              {#if !suitcaseOpt && managerOpts.length === 0}
                <p class="waiting-copy">Rub the silver foil across the pip or press Scratch Foil.</p>
              {/if}
            </div>
          </div>
        </section>
      </PaperSheet>
    </div>

  {:else if decision.t === "choose-liability"}
    <section
      class="card-spread-stage"
      aria-label="Assign Permanent Liability"
      {@attach feedback("LiabilitySpread", () => ({ region: decision.region, owner: ownerSeat }))}
    >
      <div class="spread-bar">
        <PaperSheet {palette} stock="manila-deep" elevated tilt={0.22} seed={727}>
          <div class="bar-inner">
            <div>
              <span class="kicker">COVER BLOWN · {pack.regionNames[decision.region].toUpperCase()}</span>
              <h2>Affix Liability to {ownerName ?? decision.seat}</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </div>
        </PaperSheet>
      </div>

      <div class="liability-spread">
        {#each decisionOptions as opt, idx (opt.key)}
          {#if opt.command.type === "DECIDE" && opt.command.answer.t === "choose-liability"}
            {@const liabId = opt.command.answer.liability as LiabilityId}
            {@const liab = pack.liabilityById[liabId]}
            <button
              type="button"
              class="liability-sticker"
              style:background-image={`url(${stickerBg})`}
              style:--tile-tilt={`${((idx % 3) - 1) * 0.9}deg`}
              onclick={() => {
                soundscape.playFoley("sticker-press");
                session.send(opt.command);
              }}
              data-testid={`liability-${liabId}`}
              {@attach feedback("LiabilitySticker", () => ({ id: liabId }))}
            >
              <strong>{liab?.name ?? opt.label}</strong>
              <p><RulesCopy text={liab?.text ?? ""} /></p>
            </button>
          {/if}
        {/each}
      </div>
    </section>

  {:else if decision.t === "hand-limit" || decision.t === "discard-card"}
    {@const ownerPlayer = game?.players[decision.seat]}
    <section
      class="card-spread-stage"
      aria-label="Discard Hand Card"
      {@attach feedback("DiscardSpread", () => ({ kind: decision.t, seat: decision.seat }))}
    >
      <div class="spread-bar">
        <PaperSheet {palette} stock="manila" elevated tilt={-0.18} seed={733}>
          <div class="bar-inner">
            <div>
              <span class="kicker">
                {decision.t === "hand-limit"
                  ? `HAND LIMIT · ${ownerName?.toUpperCase() ?? decision.seat.toUpperCase()}`
                  : `FORCED DISCARD · ${decision.remaining} LEFT`}
              </span>
              <h2>Choose Card to Discard{decision.t === "hand-limit" ? " or Play Event" : ""}</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </div>
        </PaperSheet>
      </div>

      <div class="discard-cards-row">
        {#each ownerPlayer?.hand ?? [] as entry (entry.id)}
          {@const discardOpt = decisionOptions.find(
            (o) =>
              o.command.type === "DECIDE" &&
              (o.command.answer.t === "hand-limit" || o.command.answer.t === "discard-card") &&
              o.command.answer.card === entry.id,
          )}
          {@const isSymptom = entry.card.kind === "symptom"}
          <button
            type="button"
            class="discard-real-card"
            class:locked={isSymptom || !discardOpt}
            disabled={!discardOpt}
            onclick={() => {
              if (!discardOpt) return;
              soundscape.playFoley("card-discard");
              session.send(discardOpt.command);
            }}
            data-testid={`discard-card-${entry.id}`}
            {@attach feedback("DiscardCard", () => ({ cardId: entry.id, kind: entry.card.kind, locked: !discardOpt }))}
          >
            {#if entry.card.kind === "city"}
              <div class="city-card-box">
                <CityCard {palette} {mapBase} city={entry.card.city} size="md" fill />
              </div>
            {:else if entry.card.kind === "event"}
              {@const ev = pack.eventById[entry.card.event]}
              <DeckCard
                {palette}
                {mapBase}
                kind="event"
                artUrl={getCardArtUrl("event", entry.card.event)}
                title={ev.name}
                body={ev.text}
                size="md"
              />
            {:else if entry.card.kind === "symptom"}
              <DeckCard
                {palette}
                {mapBase}
                kind="symptom"
                artUrl={getCardArtUrl("symptom", entry.card.name)}
                title={entry.card.name}
                body="Cannot be discarded."
                size="md"
              />
            {/if}
          </button>
        {/each}
      </div>

      {#if handLimitEventOptions.length > 0}
        <div class="spread-bar">
          <PaperSheet {palette} stock="security" tilt={0.12} seed={739}>
            <div class="ci-strip">
              <span class="kicker">PLAY EVENT</span>
              {#each handLimitEventOptions as evOpt (evOpt.key)}
                <button
                  type="button"
                  class="choice-chip accent"
                  onclick={() => {
                    soundscape.playFoley("card-play");
                    session.send(evOpt.command);
                  }}
                  {@attach feedback("HandLimitEvent", () => ({ key: evOpt.key }))}
                >
                  {cleanLabel(evOpt.label)}
                </button>
              {/each}
            </div>
          </PaperSheet>
        </div>
      {/if}
    </section>

  {:else if decision.t === "psych-questions"}
    <!-- Compact optical-bubble evaluation slip matching printed 01-05b (zero raw Legacy deck numbers) -->
    <div
      class="bubble-card-wrap"
      {@attach feedback("PsychEvaluationCard", () => ({ questions: decision.questions.length }))}
    >
      <PaperSheet {palette} stock="security" elevated tilt={-0.28} seed={743}>
        <section class="dec-pad bubble-card" aria-label="Langley Psychological Evaluation">
          <header class="dec-head">
            <div>
              <span class="kicker">PERSONNEL EVALUATION · {view.campaign.monthName.toUpperCase()} 1962</span>
              <h2>Psychological Assessment</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="psych-list">
            {#each decision.questions as q (q.number)}
              <div
                class="psych-row"
                {@attach feedback("PsychQuestion", () => ({ number: q.number, answer: psychDraft[q.number] }))}
              >
                <p class="psych-prompt"><strong>{q.number}.</strong> {q.prompt}</p>
                {#if q.kind === "agree-disagree"}
                  <div class="bubble-group" role="radiogroup" aria-label={`Question ${q.number}`}>
                    {#each (["AGREE", "DISAGREE"] as const) as val (val)}
                      <button
                        type="button"
                        role="radio"
                        class="bubble-opt"
                        aria-checked={psychDraft[q.number] === val}
                        onclick={() => {
                          psychDraft = { ...psychDraft, [q.number]: val };
                          soundscape.playFoley("typewriter");
                        }}
                        data-testid={`psych-q${q.number}-${val.toLowerCase()}`}
                      >
                        <span class="bubble-dot" aria-hidden="true"></span>
                        <span>{val}</span>
                      </button>
                    {/each}
                  </div>
                {:else}
                  <div class="bubble-group" role="radiogroup" aria-label={`Question ${q.number} scale 1 to 5`}>
                    {#each ([1, 2, 3, 4, 5] as const) as n (n)}
                      <button
                        type="button"
                        role="radio"
                        class="bubble-opt num"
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
            <span></span>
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
              File Evaluation
            </button>
          </footer>
        </section>
      </PaperSheet>
    </div>

  {:else if decision.t === "file-report"}
    <div class="report-stage-wrap">
      <PaperSheet {palette} stock="manila" elevated tilt={0.2} seed={751}>
        <section class="dec-pad" aria-label="File Field Report Dilemma">
          <header class="dec-head">
            <div>
              <span class="kicker">INTELLIGENCE FILING · DESTROY UNCHOSEN REPORT</span>
              <h2>{decision.prompt}</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          <div class="report-pair">
            {#each decision.options as opsNum (opsNum)}
              {@const opsCard = pack.operationsArchive[opsNum]}
              {@const opsText = (opsCard?.flavor || opsCard?.text || "").replace(/\s+/g, " ").trim()}
              <article
                class="report-option"
                {@attach feedback("FieldReportOption", () => ({ opsNum }))}
              >
                <span class="kicker">REPORT {opsNum}</span>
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
                  File Report {opsNum}
                </button>
              </article>
            {/each}
          </div>
        </section>
      </PaperSheet>
    </div>

  {:else if decision.t === "transmission-report" || decision.t === "deployment-report"}
    <div class="bubble-card-wrap">
      <PaperSheet {palette} stock="manila" elevated tilt={-0.2} seed={757}>
        <section class="dec-pad bubble-card" aria-label="Intelligence Filing">
          <header class="dec-head">
            <div>
              <span class="kicker">
                {decision.t === "transmission-report"
                  ? "APRIL 1962 · MEDUSA TRANSMISSION REPORT"
                  : "AUGUST 1962 · MEDUSA DEPLOYMENT REPORT"}
              </span>
              <h2>
                {decision.t === "transmission-report"
                  ? "How Does MEDUSA Spread?"
                  : "How Will the Soviets Deploy MEDUSA?"}
              </h2>
            </div>
            <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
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
                  {@attach feedback("IntelMemoOption", () => ({ kind: "transmission", id: item.id }))}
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
                  {@attach feedback("IntelMemoOption", () => ({ kind: "deployment", id: item.id }))}
                >
                  {item.label}
                </button>
              {/each}
            {/if}
          </div>
        </section>
      </PaperSheet>
    </div>

  {:else if decision.t === "sabik-offer"}
    <!-- Dramatic November Great Schism confrontation over the darkened 3D desk (strictly spoiler-free!) -->
    <section
      class="confrontation-stage"
      aria-label="November Schism — Agent Sabik's Offer"
      {@attach feedback("NovemberSchismStage", () => ({ mode: session.mode }))}
    >
      <div
        class="bust-stage"
        {@attach feedback("SabikBust", () => ({ pose: "bitter" }))}
      >
        <img
          class="confrontation-bust"
          src="/art/characters/sabik-bitter.webp"
          alt="Agent Charles Sabik, unmasked"
          draggable="false"
        />
      </div>

      <div class="schism-desk-right">
        <div class="schism-artifacts">
          <figure
            class="folded-note-card"
            {@attach feedback("SabikNote", () => ({ artifact: "11-01-sabik-note" }))}
          >
            <img
              src={getCardArtUrl("story", "11-01-sabik-note")}
              alt="Handwritten note from Charles Sabik"
              draggable="false"
            />
          </figure>
          <figure
            class="box0005-card"
            {@attach feedback("Box0005Sealed", () => ({ box: "0005", state: "sealed" }))}
          >
            <img src={box0005Url} alt="Sealed Safe Deposit Box 0005" draggable="false" />
          </figure>
        </div>

        <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.35} seed={1101}>
          <div class="schism-slip">
            <header class="dec-head">
              <div>
                <span class="kicker">NOVEMBER 1962 · OPERATIONS 76 · IRREVERSIBLE CHOICE</span>
                <h2>An Offer from Agent Sabik</h2>
              </div>
              <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
                Inspect Board
              </button>
            </header>

            <p class="schism-quote">
              “Look at what Langley has kept buried while you bled for them. Walk away from Morris's dossier and open Box 0005—or close the lid and finish their war.”
            </p>

            {#if session.mode !== "solo"}
              <TableConsensusGate
                {palette}
                mode="choice"
                seats={visibleSeats}
                allowedSeat={myPassportColor}
                enabled
                choiceVotes={syncedChoiceVotes("sabik-offer")}
                onToggleChoice={(color, next) => {
                  const sid = seatIdByPassport[color];
                  if (sid) session.castConsensusVote("sabik-offer", sid, next);
                }}
                optionA={{ tag: "LANGLEY", label: "Decline & Remain with CIA" }}
                optionB={{ tag: "BOX 0005", label: "Accept Sabik's Offer" }}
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
                  {@attach feedback("SchismChoice", () => ({ choice: "decline" }))}
                >
                  Decline & Remain with Langley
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
                  {@attach feedback("SchismChoice", () => ({ choice: "accept" }))}
                >
                  Accept & Unseal Box 0005
                </button>
              </div>
            {/if}
          </div>
        </PaperSheet>
      </div>
    </section>

  {:else if decision.t === "december-choice"}
    {@const isCia = decision.variant === "cia-sabik"}
    <section
      class="confrontation-stage standoff-dual"
      aria-label="December Final Confrontation"
      {@attach feedback("DecemberStandoffStage", () => ({ variant: decision.variant }))}
    >
      <div class="bust-stage" {@attach feedback("StandoffBust", () => ({ speaker: "sabik" }))}>
        <img
          class="confrontation-bust"
          src="/art/characters/sabik-intense.webp"
          alt="Agent Sabik holding the COdA syringe"
          draggable="false"
        />
      </div>

      <div class="schism-desk-right">
        <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.3} seed={1281}>
          <div class="schism-slip">
            <header class="dec-head">
              <div>
                <span class="kicker">DECEMBER 1962 · {isCia ? "DEBRIEF 181" : "DEBRIEF 184"} · FINAL STANDOFF</span>
                <h2>{isCia ? "Sabik Raises the Syringe" : "“This Is What You Did to Me.”"}</h2>
              </div>
              <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
                Inspect Board
              </button>
            </header>

            <p class="schism-quote">
              {#if isCia}
                “You have to listen to me. I was set up! They betrayed me. They'll betray you too! Look at me! LOOK WHAT THEY DID TO ME!” Sabik brings the syringe toward Cooper's neck.
              {:else}
                “This is COdA.” Sabik's voice is calm now, his hand steady as he walks toward the terrified Cooper with the filled syringe. “This is what you did to me.”
              {/if}
            </p>

            {#if session.mode !== "solo"}
              <TableConsensusGate
                {palette}
                mode="choice"
                seats={visibleSeats}
                allowedSeat={myPassportColor}
                enabled
                choiceVotes={syncedChoiceVotes("december-choice")}
                onToggleChoice={(color, next) => {
                  const sid = seatIdByPassport[color];
                  if (sid) session.castConsensusVote("december-choice", sid, next);
                }}
                optionA={{
                  tag: isCia ? "STOP SABIK" : "ALLOW",
                  label: isCia ? "Forcefully Stop Sabik" : "Allow Sabik to Proceed",
                }}
                optionB={{
                  tag: isCia ? "TALK DOWN" : "STOP SABIK",
                  label: isCia ? "Talk Sabik Out of Killing Cooper" : "Forcefully Stop Sabik",
                }}
                onCommitChoice={(choice) => {
                  soundscape.playFoley("stamp-thump");
                  session.sendAsActive((player) => ({
                    type: "DECIDE",
                    player,
                    answer: { t: "december-choice", choice: choice === "A" ? "a" : "b" },
                  }));
                }}
              />
            {:else}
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
                  {@attach feedback("StandoffChoice", () => ({ choice: "a", variant: decision.variant }))}
                >
                  {isCia ? "Forcefully Stop Sabik" : "Allow Sabik to Proceed"}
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
                  {@attach feedback("StandoffChoice", () => ({ choice: "b", variant: decision.variant }))}
                >
                  {isCia ? "Talk Sabik Down" : "Forcefully Stop Sabik"}
                </button>
              </div>
            {/if}
          </div>
        </PaperSheet>
      </div>

      <div class="bust-stage opposing-bust" {@attach feedback("StandoffBust", () => ({ speaker: "coop" }))}>
        <img
          class="confrontation-bust coop-receding"
          src="/art/characters/coop-grim.webp"
          alt="John Cooper cornered"
          draggable="false"
        />
      </div>
    </section>

  {:else if decision.t === "kill-contact"}
    <div class="compact-card-wrap">
      <PaperSheet {palette} stock="manila-deep" elevated tilt={0.2} seed={139}>
        <section class="dec-pad" aria-label="Select Compromised Contact">
          <header class="dec-head">
            <div>
              <span class="kicker">CONTACT COMPROMISED</span>
              <h2>Choose Compromised Contact</h2>
            </div>
            <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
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
                {@attach feedback("KillContactOption", () => ({ name: item.name, passport: item.passport }))}
              >
                {item.name} ({item.city} · {agentRoster[item.passport].surname})
              </button>
            {/each}
          </div>
        </section>
      </PaperSheet>
    </div>

  {:else}
    <div class="compact-card-wrap">
      <PaperSheet {palette} stock="security" elevated tilt={0.2} seed={769}>
        <section class="dec-pad" aria-label={`Decision: ${decision.t}`}>
          <header class="dec-head">
            <div>
              <span class="kicker">
                {decision.t.replace(/-/g, " ").toUpperCase()}
                {#if "remaining" in decision}· {decision.remaining} LEFT{/if}
                {#if ownerName}· {ownerName.toUpperCase()}{/if}
              </span>
              <h2>
                {#if decision.t === "distribute-action-tokens"}
                  Assign Action Token
                {:else if decision.t === "choose-return-symptom"}
                  Return Symptom Card
                {:else if decision.t === "remove-safehouse"}
                  Remove Safehouse in {pack.regionNames[decision.region]}
                {:else if decision.t === "place-counter-surveillance"}
                  Place Counter-Surveillance Sticker
                {:else if decision.t === "remove-agents-board"}
                  Remove Soviet Agent
                {:else if decision.t === "border-security"}
                  Place Border Checkpoint
                {:else if decision.t === "place-free-checkpoint"}
                  Place Checkpoint
                {:else if decision.t === "free-infrared-goggles"}
                  Attach Infrared Goggles
                {:else if decision.t === "reveal-pearl-tokens"}
                  Reveal PEARL Security Token
                {:else if decision.t === "room-choice"}
                  {pack.roomById[decision.room]?.name ?? decision.room}
                {:else}
                  Field Decision
                {/if}
              </h2>
            </div>
            <button type="button" class="btn-secondary" onclick={stepAside} data-testid="decision-step-aside">
              Inspect Board
            </button>
          </header>

          {#if decision.t === "room-choice"}
            {#if pack.roomById[decision.room]?.text}
              <p class="dec-body"><RulesCopy text={pack.roomById[decision.room]!.text} /></p>
            {/if}
          {:else if decision.t === "reveal-pearl-tokens" && onopensite}
            <div class="bar-actions">
              <button
                type="button"
                class="btn-secondary"
                onclick={() => onopensite("pearl")}
                data-testid="open-pearl-for-tokens"
              >
                Inspect PEARL Blueprint
              </button>
            </div>
          {/if}

          {#if armoryPendingAsset}
            {@const armDef = pack.assetById[armoryPendingAsset]}
            <div class="region-filter-row">
              <span class="kicker">ASSIGN CITY · {armDef?.name.toUpperCase()}</span>
              <button
                type="button"
                class="btn-secondary"
                onclick={() => {
                  armoryPendingAsset = null;
                  genericRegion = "all";
                }}
              >
                ◂ Back to Armory
              </button>
            </div>
            <div class="region-filter-row">
              {#each (["all", "north-america", "south-america", "europe", "africa", "asia", "pacific-rim"] as const) as reg (reg)}
                <button
                  type="button"
                  class="choice-chip"
                  aria-pressed={genericRegion === reg}
                  onclick={() => {
                    genericRegion = reg;
                    armoryPage = 0;
                  }}
                >
                  {reg === "all" ? "All Regions" : pack.regionNames[reg]}
                </button>
              {/each}
            </div>
            <div class="chip-grid">
              {#each armoryCities.slice(clampedArmoryPage * GENERIC_PAGE_SIZE, (clampedArmoryPage + 1) * GENERIC_PAGE_SIZE) as city (city.id)}
                <button
                  type="button"
                  class="choice-chip"
                  disabled={!canAct}
                  onclick={() => {
                    const assetId = armoryPendingAsset!;
                    soundscape.playFoley("stamp-thump");
                    session.sendAsActive((player) => ({
                      type: "DECIDE",
                      player,
                      answer: {
                        t: "room-choice",
                        choice: { room: "lg-armory", skip: false, asset: assetId, city: city.id },
                      },
                    }));
                  }}
                >
                  {city.name}
                </button>
              {/each}
            </div>
            {#if armoryPageCount > 1}
              <div class="pager-row">
                <button
                  type="button"
                  class="btn-secondary"
                  disabled={clampedArmoryPage <= 0}
                  onclick={() => (armoryPage = Math.max(0, clampedArmoryPage - 1))}
                >
                  ◂ Prev
                </button>
                <span class="waiting-copy">Leaf {clampedArmoryPage + 1} / {armoryPageCount}</span>
                <button
                  type="button"
                  class="btn-secondary"
                  disabled={clampedArmoryPage >= armoryPageCount - 1}
                  onclick={() => (armoryPage = Math.min(armoryPageCount - 1, clampedArmoryPage + 1))}
                >
                  Next ▸
                </button>
              </div>
            {/if}
          {:else if decisionOptions.length > 0 && canAct}
            {#if genericNeedsRegionFilter}
              <div class="region-filter-row">
                {#each (["all", "north-america", "south-america", "europe", "africa", "asia", "pacific-rim"] as const) as reg (reg)}
                  <button
                    type="button"
                    class="choice-chip"
                    aria-pressed={genericRegion === reg}
                    onclick={() => {
                      genericRegion = reg;
                      genericPage = 0;
                    }}
                  >
                    {reg === "all" ? "All Regions" : pack.regionNames[reg]}
                  </button>
                {/each}
              </div>
            {/if}
            <div class="chip-grid">
              {#each pagedGenericOptions as opt (opt.key)}
                {@const isArmoryCityAsset =
                  decision.t === "room-choice" &&
                  decision.room === "lg-armory" &&
                  opt.command.type === "DECIDE" &&
                  opt.command.answer.t === "room-choice" &&
                  opt.command.answer.choice.room === "lg-armory" &&
                  !opt.command.answer.choice.skip &&
                  Boolean(pack.assetById[opt.command.answer.choice.asset]?.needsCity)}
                <button
                  type="button"
                  class="choice-chip"
                  data-testid={`decide-${opt.key}`}
                  onclick={() => {
                    if (
                      isArmoryCityAsset &&
                      opt.command.type === "DECIDE" &&
                      opt.command.answer.t === "room-choice" &&
                      opt.command.answer.choice.room === "lg-armory" &&
                      !opt.command.answer.choice.skip
                    ) {
                      armoryPendingAsset = opt.command.answer.choice.asset;
                      genericRegion = "all";
                      armoryPage = 0;
                      soundscape.playFoley("radio-click");
                      return;
                    }
                    soundscape.playFoley("stamp-thump");
                    session.send(opt.command);
                  }}
                  {@attach feedback("DecisionOption", () => ({ decision: decision.t, key: opt.key }))}
                >
                  {isArmoryCityAsset &&
                  opt.command.type === "DECIDE" &&
                  opt.command.answer.t === "room-choice" &&
                  opt.command.answer.choice.room === "lg-armory" &&
                  !opt.command.answer.choice.skip
                    ? `Add ${pack.assetById[opt.command.answer.choice.asset]?.name} (Choose City…)`
                    : cleanLabel(opt.label)}
                </button>
              {/each}
            </div>
            {#if genericPageCount > 1}
              <div class="pager-row">
                <button
                  type="button"
                  class="btn-secondary"
                  disabled={clampedGenericPage <= 0}
                  onclick={() => (genericPage = Math.max(0, clampedGenericPage - 1))}
                >
                  ◂ Prev
                </button>
                <span class="waiting-copy">Leaf {clampedGenericPage + 1} / {genericPageCount}</span>
                <button
                  type="button"
                  class="btn-secondary"
                  disabled={clampedGenericPage >= genericPageCount - 1}
                  onclick={() => (genericPage = Math.min(genericPageCount - 1, clampedGenericPage + 1))}
                >
                  Next ▸
                </button>
              </div>
            {/if}
          {:else}
            <p class="waiting-copy">Waiting for {ownerName ?? "active operative"}.</p>
          {/if}
        </section>
      </PaperSheet>
    </div>
  {/if}
</TabletopOverlay>

<style>
  .bubble-card-wrap {
    width: min(35rem, 100%);
  }

  .compact-card-wrap {
    width: min(40rem, 100%);
  }

  .report-stage-wrap {
    width: min(52rem, 100%);
  }

  .dec-pad {
    padding: var(--space-4) var(--space-5) var(--space-4);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-3);
  }

  .dec-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
    padding-bottom: var(--space-2);
    border-bottom: 1.5px solid var(--border-paper);
  }

  .kicker {
    display: block;
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--signal-espionage-deep);
  }

  .dec-head h2,
  .bar-inner h2 {
    margin: var(--space-0-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    line-height: 1.12;
    color: var(--ink-paper);
  }

  .dec-body,
  .waiting-copy {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.4;
    color: var(--ink-paper);
  }

  .dec-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-top: var(--space-2);
    border-top: 1.5px solid var(--border-paper);
  }

  /* Escalation with real painted card beside dispatch slip */
  .escalation-spread {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-5);
    max-width: 58rem;
  }

  .esc-card-col {
    flex-shrink: 0;
    transform: rotate(-2.5deg);
    filter: drop-shadow(0 12px 18px var(--shadow-soft));
  }

  .esc-steps {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .esc-step {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2-5);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    opacity: 0.58;
  }

  .esc-step[data-active="true"] {
    opacity: 1;
    border-color: var(--signal-espionage-deep);
    background: var(--surface-manila);
  }

  .esc-num {
    width: 1.45rem;
    height: 1.45rem;
    display: grid;
    place-items: center;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    flex-shrink: 0;
  }

  .esc-step[data-active="true"] .esc-num {
    background: var(--signal-espionage-deep);
  }

  .esc-step p {
    margin: var(--space-0-5) 0 0;
    font-size: var(--font-size-body);
    line-height: 1.3;
    color: var(--ink-paper-muted);
  }

  .ci-window {
    display: grid;
    gap: var(--space-1-5);
    padding: var(--space-2) var(--space-2-5);
    border: 1.5px solid var(--surface-passport-allied);
    background: var(--surface-sticker);
  }

  /* Tabletop card spreads (Forecast, Hand Limit, Liabilities) */
  .card-spread-stage {
    width: 100%;
    max-width: 70rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3-5);
  }

  .spread-bar {
    width: min(56rem, 100%);
  }

  .bar-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-2-5) var(--space-3-5);
    color: var(--ink-paper);
  }

  .bar-actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .forecast-cards-row,
  .discard-cards-row,
  .liability-spread {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    gap: var(--space-3);
  }

  .forecast-slot {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1-5);
  }

  .rank-pill {
    padding: var(--space-0-5) var(--space-2);
    background: var(--surface-desk);
    border: 1.5px solid var(--ink-passport-foil);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  .fc-controls {
    display: flex;
    gap: var(--space-1-5);
  }

  .mini-move {
    width: 2.1rem;
    height: 1.6rem;
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-weight: 800;
    cursor: pointer;
  }

  .mini-move:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .discard-real-card {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    filter: drop-shadow(0 8px 14px var(--shadow-soft));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .discard-real-card:hover:not(:disabled) {
    transform: translateY(-8px);
    outline: 2.5px solid var(--signal-espionage-deep);
    outline-offset: 2px;
    border-radius: 7px;
  }

  .discard-real-card.locked {
    opacity: 0.52;
    cursor: not-allowed;
  }

  .city-card-box {
    width: var(--card-width-md);
  }

  .ci-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3-5);
  }

  .liability-sticker {
    width: 15.5rem;
    display: grid;
    gap: var(--space-1);
    padding: var(--space-3) var(--space-3-5);
    border: 1.5px solid var(--signal-espionage-deep);
    background-size: 160px 160px;
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-document);
    transform: rotate(var(--tile-tilt, 0deg));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .liability-sticker:hover {
    transform: translateY(-5px) rotate(0deg);
  }

  .liability-sticker p {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.35;
    color: var(--ink-paper-muted);
  }

  /* Cover mitigation foil */
  .cover-mitigation-row {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--space-4);
    align-items: center;
  }

  .foil-well {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
  }

  .foil-canvas {
    width: var(--space-24);
    height: var(--space-24);
    cursor: grab;
    touch-action: none;
  }

  .mitigation-alts {
    display: grid;
    gap: var(--space-2);
  }

  /* Optical-bubble Psych Evaluation card matching printed 01-05b (hairline-ruled on card stock, zero sub-boxes) */
  .psych-list {
    display: grid;
    gap: 0;
    border-top: 1.5px solid var(--ink-paper);
  }

  .psych-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3-5);
    padding: var(--space-2-5) var(--space-0-5);
    border-bottom: 1px solid var(--border-paper);
  }

  .psych-prompt {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.38;
    color: var(--ink-paper);
  }

  .bubble-group {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
  }

  .bubble-opt {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-1-5);
    border: 0;
    background: transparent;
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .bubble-dot {
    width: 0.92rem;
    height: 0.92rem;
    border-radius: 50%;
    border: 2px solid var(--ink-paper);
    background: transparent;
  }

  .bubble-opt:hover .bubble-dot {
    background: color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .bubble-opt[aria-checked="true"] .bubble-dot {
    background: var(--ink-paper);
  }

  .bubble-opt.num {
    width: 2rem;
    height: 2rem;
    border: 1.8px solid var(--ink-paper);
    border-radius: 50%;
    justify-content: center;
    padding: 0;
  }

  .bubble-opt.num[aria-checked="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  /* Field reports & intelligence memos */
  .report-pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3-5);
  }

  .report-option {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: var(--space-2-5);
    padding: var(--space-3) var(--space-3-5);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
  }

  .report-copy {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.44;
    color: var(--ink-paper);
  }

  .memo-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .memo-btn {
    padding: var(--space-2-5) var(--space-3-5);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    text-align: left;
    cursor: pointer;
  }

  .memo-btn:hover {
    border-color: var(--ink-paper);
    background: var(--surface-manila-deep);
  }

  /* November Schism & December Final Confrontation — bust anchored flush to bottom viewport edge like DialogueTheater */
  .confrontation-stage {
    width: min(72rem, 100%);
    display: grid;
    grid-template-columns: minmax(18rem, 25rem) minmax(0, 1fr);
    align-items: end;
    gap: var(--space-6);
    margin-bottom: calc(-1 * var(--space-2-5));
  }

  .confrontation-stage.standoff-dual {
    width: min(78rem, calc(100vw - 1.5rem));
    grid-template-columns: minmax(15rem, 21rem) minmax(0, 1fr) minmax(12rem, 16.5rem);
    gap: var(--space-4);
  }

  .coop-receding {
    max-height: 28rem;
    opacity: 0.9;
    filter: saturate(0.84) brightness(0.92) drop-shadow(0 14px 22px var(--shadow-heavy));
  }

  .bust-stage {
    display: flex;
    justify-content: center;
    align-items: flex-end;
    pointer-events: none;
    line-height: 0;
  }

  .confrontation-bust {
    width: 100%;
    max-height: 36rem;
    object-fit: contain;
    object-position: bottom center;
    display: block;
    filter: drop-shadow(0 18px 28px var(--shadow-heavy));
  }

  .schism-desk-right {
    display: grid;
    gap: var(--space-3);
    padding-bottom: var(--space-6);
  }

  .schism-artifacts {
    display: grid;
    grid-template-columns: 1.35fr 1fr;
    gap: var(--space-3-5);
    align-items: center;
  }

  .folded-note-card,
  .box0005-card {
    margin: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    filter: drop-shadow(0 14px 20px var(--shadow-heavy));
  }

  .folded-note-card img {
    width: 100%;
    max-height: 11.5rem;
    object-fit: cover;
    border-radius: 4px;
    border: 1.5px solid var(--ink-passport-foil);
    transform: rotate(-1.4deg);
  }

  .box0005-card img {
    width: 100%;
    max-width: 14rem;
    height: auto;
    transform: rotate(1.8deg);
  }

  .schism-slip {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-3-5) var(--space-4) var(--space-4);
    color: var(--ink-paper);
  }

  .schism-quote {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.44;
    color: var(--ink-paper);
  }

  .solo-fork-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2-5);
  }

  .region-filter-row,
  .pager-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1-5);
  }

  .chip-grid {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
  }

  .choice-chip {
    padding: var(--space-1-5) var(--space-3);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    cursor: pointer;
  }

  .choice-chip:hover {
    border-color: var(--ink-paper);
    background: var(--surface-manila-deep);
  }

  .choice-chip.accent {
    border-color: var(--surface-passport-allied);
    color: var(--surface-passport-allied);
  }

  .btn-primary {
    padding: var(--space-2) var(--space-3-5);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .btn-primary:hover:not(:disabled) {
    background: var(--ink-stamp-allied);
  }

  .btn-primary.danger {
    background: var(--signal-espionage-deep);
  }

  .btn-primary:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-secondary {
    padding: var(--space-1-5) var(--space-3);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .btn-secondary:hover {
    border-color: var(--ink-paper);
    background: var(--surface-manila-deep);
  }
</style>
