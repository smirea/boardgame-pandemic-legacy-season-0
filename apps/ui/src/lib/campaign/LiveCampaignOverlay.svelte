<script lang="ts">
  import {
    pack,
    type Affiliation,
    type AssetId,
    type EventId,
    type OccupationId,
    type PassportColor,
    type PlayerView,
    type Purchase,
    type RegionId,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintRubberStamp } from "#lib/passports/passportData.ts";
  import { paintPassportCover } from "#lib/scene/art.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TabletopOverlay from "#lib/surfaces/TabletopOverlay.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";

  let {
    view,
    session,
    palette,
    mapBase,
    steppedAside = $bindable(false),
  }: {
    view: PlayerView;
    session: SessionView;
    palette: Palette;
    mapBase: HTMLImageElement;
    steppedAside?: boolean;
  } = $props();

  const campaign = $derived(view.campaign);
  const game = $derived(view.game);
  const pendingTop = $derived(game?.pendingTop ?? null);
  const options = $derived(view.options);
  const upkeep = $derived(game?.upkeep ?? null);

  let selectedEvents = $state<EventId[]>([]);
  let discretionaryBoxes = $state(0);
  let lastEventsPhaseKey = "";

  type UpkeepTab = "gear" | "contact" | "visa" | "board" | "receipt";
  let upkeepTab = $state<UpkeepTab>("gear");
  let targetPassport = $state<PassportColor>("green");
  let targetAffiliation = $state<Affiliation>("allied");
  let pendingCityPurchase = $state<
    | { kind: "asset"; asset: AssetId; sovietOnly: boolean }
    | { kind: "permanent-safehouse" }
    | { kind: "counter-surveillance" }
    | null
  >(null);
  let cityFilterRegion = $state<RegionId | "all">("all");
  let evalStampCanvas = $state<HTMLCanvasElement | null>(null);

  const stage = new Stage();
  stage.add("stamp", { drop: 1 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const stampPose = $derived(stage.poses.stamp ?? { drop: 1 });

  const stickerBg = $derived(stickerPaperTextureUrl(palette, 37));

  let lastPhase = "";
  $effect(() => {
    const ph = `${view.phase}:${pendingTop?.t ?? ""}`;
    if (ph === lastPhase) return;
    lastPhase = ph;
    untrack(() => {
      steppedAside = false;
      pendingCityPurchase = null;
      if (view.phase === "over") {
        soundscape.playFoley("stamp-thump");
        if (stage.poses.stamp) stage.poses.stamp.drop = 0;
        stage.play({
          name: "Slam post-game evaluation stamp",
          steps: [{ move: "stamp", to: { drop: 1 }, ms: 220, ease: "drop" }],
        });
      }
    });
  });

  $effect(() => {
    if (view.phase !== "setup.events" || !game) return;
    const key = `${campaign.month}:${campaign.attempt}:${game.pickedEvents.join(",")}`;
    if (key === lastEventsPhaseKey) return;
    lastEventsPhaseKey = key;
    untrack(() => {
      discretionaryBoxes = game.discretionaryCheckedThisGame ?? 0;
      const limit = Math.min(
        campaign.unlockedEvents.length,
        campaign.funding + discretionaryBoxes,
      );
      if (game.pickedEvents.length > 0) {
        selectedEvents = [...game.pickedEvents];
      } else {
        selectedEvents = campaign.unlockedEvents.slice(0, limit);
      }
    });
  });

  const maxDiscretionary = $derived(
    Math.min(3, Math.max(0, campaign.discretionaryBudgetBoxesLeft ?? 0)),
  );
  const maxEventsAllowed = $derived(
    Math.min(campaign.unlockedEvents.length, campaign.funding + discretionaryBoxes),
  );

  $effect(() => {
    const cap = maxEventsAllowed;
    if (selectedEvents.length > cap) {
      selectedEvents = selectedEvents.slice(0, cap);
    }
  });

  const eventCardWidth = $derived(
    campaign.unlockedEvents.length <= 6
      ? 152
      : campaign.unlockedEvents.length <= 10
        ? 130
        : 112,
  );

  function toggleEventPick(id: EventId) {
    if (selectedEvents.includes(id)) {
      selectedEvents = selectedEvents.filter((e) => e !== id);
      soundscape.playFoley("paper-slide");
      return;
    }
    if (selectedEvents.length >= maxEventsAllowed) {
      soundscape.playFoley("ui-reject");
      return;
    }
    selectedEvents = [...selectedEvents, id];
    soundscape.playFoley("card-deal");
  }

  function submitEvents() {
    if (!game) return;
    const desired = selectedEvents.slice(0, maxEventsAllowed);
    const samePicked =
      desired.length === game.pickedEvents.length &&
      desired.every((id) => game.pickedEvents.includes(id)) &&
      discretionaryBoxes === game.discretionaryCheckedThisGame;
    if (!samePicked) {
      const err = session.sendAsActive((player) => ({
        type: "PICK_EVENTS",
        player,
        events: desired,
        discretionaryBoxes,
      }));
      if (err) return;
    }
    soundscape.playFoley("deck-shuffle");
    session.sendAsActive((player) => ({ type: "CONFIRM_EVENTS", player }));
  }

  const eligibleAliasTargets = $derived.by(() => {
    const list: {
      passport: PassportColor;
      affiliation: Affiliation;
      surname: string;
      slotsUsed: number;
    }[] = [];
    for (const s of view.table.seats) {
      const pColor = passportForSeat(view, s.seat);
      const pData = campaign.passports[pColor];
      if (!pData) continue;
      for (const aff of pack.affiliations) {
        const al = pData.aliases[aff];
        if (al.created && !al.burned) {
          list.push({
            passport: pColor,
            affiliation: aff,
            surname: al.name.trim() || agentRoster[pColor].aliases[aff].surname,
            slotsUsed: al.assets.length,
          });
        }
      }
    }
    return list;
  });

  $effect(() => {
    if (eligibleAliasTargets.length === 0) return;
    const exists = eligibleAliasTargets.some(
      (t) => t.passport === targetPassport && t.affiliation === targetAffiliation,
    );
    if (!exists) {
      const firstOpen = eligibleAliasTargets.find((t) => t.slotsUsed < 3) ?? eligibleAliasTargets[0]!;
      targetPassport = firstOpen.passport;
      targetAffiliation = firstOpen.affiliation;
    }
  });

  const budgetRemaining = $derived(upkeep ? upkeep.budget - upkeep.spent : 0);

  const availableByCategory = $derived.by(() => {
    const gear: AssetId[] = [];
    const contact: AssetId[] = [];
    const visa: AssetId[] = [];
    const seen = new Set<AssetId>();
    for (const id of campaign.availableAssets) {
      if (seen.has(id)) continue;
      seen.add(id);
      const def = pack.assetById[id];
      if (!def) continue;
      if (def.category === "contact") contact.push(id);
      else if (def.category === "visa") visa.push(id);
      else gear.push(id);
    }
    return { gear, contact, visa };
  });

  const targetAliasFull = $derived.by(() => {
    const match = eligibleAliasTargets.find(
      (t) => t.passport === targetPassport && t.affiliation === targetAffiliation,
    );
    return !match || match.slotsUsed >= 3;
  });

  const candidateCitiesForPending = $derived.by(() => {
    const req = pendingCityPurchase;
    if (!req || !game) return [];
    if (req.kind === "permanent-safehouse") {
      return (upkeep?.safehouseCities ?? []).map((id) => pack.cityById[id]);
    }
    if (req.kind === "counter-surveillance") {
      return pack.cities.filter((c) => {
        const st = game.cities[c.id];
        return st && st.surveillance > 0 && (cityFilterRegion === "all" || c.region === cityFilterRegion);
      });
    }
    return pack.cities.filter((c) => {
      if (req.sovietOnly && c.affiliation !== "soviet") return false;
      return cityFilterRegion === "all" || c.region === cityFilterRegion;
    });
  });

  function sendPurchase(purchase: Purchase) {
    const err = session.sendAsActive((player) => ({ type: "PURCHASE", player, purchase }));
    if (!err) {
      pendingCityPurchase = null;
      soundscape.playFoley("stamp-thump");
    } else {
      soundscape.playFoley("ui-reject");
    }
  }

  function clickAssetBuy(assetId: AssetId) {
    const def = pack.assetById[assetId];
    if (!def || def.cost > budgetRemaining || targetAliasFull) {
      soundscape.playFoley("ui-reject");
      return;
    }
    if (def.needsCity) {
      cityFilterRegion = "all";
      pendingCityPurchase = { kind: "asset", asset: assetId, sovietOnly: Boolean(def.sovietOnly) };
      soundscape.playFoley("radio-click");
      return;
    }
    sendPurchase({
      t: "asset",
      passport: targetPassport,
      affiliation: targetAffiliation,
      asset: assetId,
    });
  }

  function describePurchase(p: Purchase): string {
    if (p.t === "permanent-safehouse") {
      return `Permanent Safehouse · ${pack.cityById[p.city].name}`;
    }
    if (p.t === "counter-surveillance") {
      return `Counter-Surveillance · ${pack.cityById[p.city].name}`;
    }
    const def = pack.assetById[p.asset];
    const citySuffix = p.city ? ` (${pack.cityById[p.city].name})` : "";
    return `${def?.name ?? p.asset}${citySuffix} · ${agentRoster[p.passport].surname}`;
  }

  function finishUpkeepClick() {
    if (!upkeep) return;
    soundscape.playFoley("folder-tuck");
    if (session.mode === "solo") {
      // Sign off every local solo operative in one decisive action.
      for (const s of view.table.seats) {
        if (!upkeep.done.includes(s.player)) {
          const err = session.send({ type: "FINISH_UPKEEP", player: s.player });
          if (err) break;
        }
      }
      return;
    }
    session.send({ type: "FINISH_UPKEEP", player: session.activeLocalPlayer });
  }

  const aliasOptions = $derived(options.filter((o) => o.command.type === "CHOOSE_ALIAS"));
  const aliasPickerSeat = $derived.by(() => {
    const first = aliasOptions[0]?.command;
    if (!first || first.type !== "CHOOSE_ALIAS") return null;
    return view.table.seats.find((s) => s.player === first.player) ?? null;
  });

  const tempAliasOptions = $derived(
    options.filter((o) => o.command.type === "DECIDE" && o.command.answer.t === "pick-temp-alias"),
  );

  const computedEvalTier = $derived.by<"SUCCEEDING" | "ADEQUATE" | "FAILING">(() => {
    if (game?.outcome?.evaluation) return game.outcome.evaluation;
    if (!game) return "ADEQUATE";
    const failed = game.objectives.filter((o) => o.status !== "completed").length;
    if (failed === 0) return "SUCCEEDING";
    if (failed === 1) return "ADEQUATE";
    return "FAILING";
  });

  const afterActionSummary = $derived.by(() => {
    const raw = game?.outcome?.reason ?? "";
    if (!raw) return "Operation concluded.";
    const incMatch = raw.match(/Incident token in ([A-Za-z .'-]+) but/i);
    if (incMatch) return `Soviet escalation overwhelmed ${incMatch[1]}.`;
    if (/player deck/i.test(raw)) return "Time ran out before the final objective cleared.";
    if (/agent supply/i.test(raw)) return "Soviet operatives flooded the network.";
    if (/disease|cube/i.test(raw)) return "MEDUSA containment collapsed across the map.";
    if (/completed|won|success/i.test(raw)) return "All mission directives achieved.";
    return raw;
  });

  const evalFundingDelta = $derived.by(() => {
    const ev = computedEvalTier;
    if (ev === "SUCCEEDING") return "−1 Funding · Advance Month";
    if (ev === "ADEQUATE") return "+1 Funding · Advance Month";
    return "+2 Funding · Late Attempt";
  });

  // Paint distressed 1962 rubber ink stamp onto canvas for the Postgame After-Action slip.
  $effect(() => {
    const canvas = evalStampCanvas;
    if (!canvas || view.phase !== "over") return;
    const tier = computedEvalTier;
    const w = 220;
    const h = 96;
    const dpr = 2;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    const stampColor =
      tier === "SUCCEEDING"
        ? palette.stampInk.allied
        : tier === "ADEQUATE"
          ? palette.classifiedDeep
          : palette.stampDeep;
    paintRubberStamp(ctx, palette, {
      width: w,
      height: h,
      color: stampColor,
      shape: "box",
      title: tier,
      subtitle: `${campaign.monthName.toUpperCase()} 1962`,
      seed: campaign.month * 31 + campaign.attempt * 7 + 11,
    });
    ctx.restore();
  });

  const viewerUpkeepDone = $derived(Boolean(upkeep?.done.includes(session.activeLocalPlayer)));
  const overlayOrigin = $derived(
    view.phase === "setup.events"
      ? "deck"
      : view.phase === "setup.aliases" || pendingTop?.t === "pick-temp-alias"
        ? "passport"
        : "center",
  );
  const overlayLabel = $derived(
    view.phase === "setup.events"
      ? "Funded Operations Events"
      : view.phase === "setup.aliases"
        ? "Starting Cover Identity"
        : pendingTop?.t === "pick-temp-alias"
          ? "Temporary Alias"
          : view.phase === "over"
            ? "After-Action Evaluation"
            : "Between-Months Requisition",
  );
</script>

{#if view.phase === "setup.events" || view.phase === "setup.aliases" || pendingTop?.t === "pick-temp-alias" || view.phase === "over" || view.phase === "upkeep"}
  <TabletopOverlay
    origin={overlayOrigin}
    label={overlayLabel}
    returnLabel="Return to Desk Spread"
    bind:steppedAside
  >
    {#if view.phase === "setup.events" && game}
      <section
        class="spread-stage"
        aria-label="Funded Operations Events"
        {@attach feedback("EventDraftSpread", () => ({
          selected: selectedEvents.length,
          cap: maxEventsAllowed,
          discretionary: discretionaryBoxes,
        }))}
      >
        <div
          class="spread-bar"
          {@attach feedback("EventDraftControls", () => ({
            funding: campaign.funding,
            discretionaryBoxes,
            maxDiscretionary,
          }))}
        >
          <PaperSheet {palette} stock="manila" elevated tilt={-0.2} seed={103}>
            <div class="bar-inner">
              <div class="bar-title">
                <span class="kicker">
                  {campaign.monthName.toUpperCase()} · FUNDING {campaign.funding}{discretionaryBoxes > 0 ? ` + ${discretionaryBoxes}` : ""}
                </span>
                <h2>Select {maxEventsAllowed} Operations Events</h2>
              </div>

              {#if maxDiscretionary > 0}
                <div class="disc-group" role="group" aria-label="Coop's Discretionary Budget">
                  <span class="disc-label">Discretionary</span>
                  {#each Array.from({ length: maxDiscretionary }, (_, idx) => idx + 1) as boxNum (boxNum)}
                    <button
                      type="button"
                      class="disc-box"
                      aria-pressed={discretionaryBoxes >= boxNum}
                      onclick={() => {
                        discretionaryBoxes = discretionaryBoxes === boxNum ? boxNum - 1 : boxNum;
                        soundscape.playFoley("stamp-thump");
                      }}
                      data-testid={`discretionary-box-${boxNum}`}
                    >
                      {discretionaryBoxes >= boxNum ? "✓" : "+1"}
                    </button>
                  {/each}
                </div>
              {/if}

              <div class="bar-actions">
                <button
                  type="button"
                  class="btn-secondary"
                  onclick={() => {
                    steppedAside = true;
                    soundscape.playFoley("paper-slide");
                  }}
                  data-testid="campaign-step-aside"
                >
                  Inspect Board
                </button>
                <button
                  type="button"
                  class="btn-primary"
                  disabled={selectedEvents.length !== maxEventsAllowed}
                  onclick={submitEvents}
                  data-testid="confirm-events"
                >
                  Shuffle Deck
                </button>
              </div>
            </div>
          </PaperSheet>
        </div>

        <div class="card-fan-spread" role="group" aria-label="Unlocked Operations Events">
          {#each campaign.unlockedEvents as evId, idx (evId)}
            {@const def = pack.eventById[evId]}
            {@const picked = selectedEvents.includes(evId)}
            {@const tilt = ((idx % 5) - 2) * 0.75}
            <InspectSlip {palette} compact stamp={picked ? "FUNDED" : "RESERVE"} headline={def.name}>
              <p class="slip-copy"><RulesCopy text={def.text} /></p>
              {#snippet trigger()}
                <button
                  type="button"
                  class="desk-card-pick"
                  class:picked
                  style:--card-tilt={`${tilt}deg`}
                  aria-pressed={picked}
                  onclick={() => toggleEventPick(evId)}
                  data-testid={`event-pick-${evId}`}
                  {@attach feedback("EventDraftCard", () => ({ id: evId, picked }))}
                >
                  <DeckCard
                    {palette}
                    {mapBase}
                    kind="event"
                    artUrl={getCardArtUrl("event", evId)}
                    title={def.name}
                    body={def.text}
                    shownAt={eventCardWidth}
                  />
                  <span class="funded-seal" data-picked={picked} aria-hidden="true">
                    {picked ? "✓ FUNDED" : "RESERVE"}
                  </span>
                </button>
              {/snippet}
            </InspectSlip>
          {/each}
        </div>
      </section>

    {:else if view.phase === "setup.aliases" && game}
      {@const seatColor = aliasPickerSeat ? passportForSeat(view, aliasPickerSeat.seat) : "green"}
      <section
        class="spread-stage compact-spread"
        aria-label="Choose Starting Cover Identity"
        {@attach feedback("StartingAliasSpread", () => ({
          seat: aliasPickerSeat?.seat ?? null,
          options: aliasOptions.length,
        }))}
      >
        <div class="spread-bar">
          <PaperSheet {palette} stock="manila" elevated tilt={0.2} seed={117}>
            <div class="bar-inner">
              <div class="bar-title">
                <span class="kicker">{campaign.monthName.toUpperCase()} · STARTING COVER</span>
                <h2>{aliasPickerSeat ? `${aliasPickerSeat.name}: Select Passport` : "Awaiting Cover Selection"}</h2>
              </div>
              <button
                type="button"
                class="btn-secondary"
                onclick={() => {
                  steppedAside = true;
                  soundscape.playFoley("paper-slide");
                }}
                data-testid="campaign-step-aside"
              >
                Inspect Board
              </button>
            </div>
          </PaperSheet>
        </div>

        {#if aliasOptions.length > 0}
          <div class="passport-spread-row">
            {#each aliasOptions as opt (opt.key)}
              {#if opt.command.type === "CHOOSE_ALIAS"}
                {@const aff = opt.command.affiliation}
                {@const al = campaign.passports[seatColor]?.aliases[aff]}
                {@const occ = al?.occupation ? pack.occupationById[al.occupation] : null}
                {@const coverUrl = paintPassportCover(palette, seatColor, {
                  ...agentRoster[seatColor],
                  surname: al?.name || agentRoster[seatColor].aliases[aff].surname,
                  trade: occ?.name ?? "Operative",
                  affiliation: aff,
                }).toDataURL("image/png")}
                <button
                  type="button"
                  class="passport-desk-pick"
                  data-aff={aff}
                  onclick={() => {
                    soundscape.playFoley("paper-slide");
                    session.send(opt.command);
                  }}
                  data-testid={`choose-alias-${aff}`}
                  {@attach feedback("StartingAliasCard", () => ({ seat: seatColor, affiliation: aff }))}
                >
                  <img class="passport-cover-art" src={coverUrl} alt={`${aff} passport`} />
                  <PaperSheet {palette} stock="security" tilt={0.3} seed={121}>
                    <div class="passport-pick-caption">
                      <span class="aff-pill" data-aff={aff}>
                        <InlineSymbol id={aff} size="0.88rem" />
                        <span>{al?.name || agentRoster[seatColor].aliases[aff].surname}</span>
                      </span>
                      {#if occ}
                        <strong>{occ.name}</strong>
                        <p class="occ-text"><RulesCopy text={occ.text} /></p>
                      {/if}
                      <span class="cover-line">
                        Cover {Math.max(0, (al?.coverTrackLength ?? 10) - (al?.coverScratched ?? 0))}
                        {#if al && al.assets.length > 0}· {al.assets.length} Assets{/if}
                      </span>
                    </div>
                  </PaperSheet>
                </button>
              {/if}
            {/each}
          </div>
        {/if}
      </section>

    {:else if pendingTop?.t === "pick-temp-alias"}
      {@const seatColor = passportForSeat(view, pendingTop.seat)}
      <section
        class="spread-stage"
        aria-label="Temporary Alias Selection"
        {@attach feedback("TempAliasSpread", () => ({ seat: seatColor, options: tempAliasOptions.length }))}
      >
        <div class="spread-bar">
          <PaperSheet {palette} stock="manila" elevated tilt={-0.18} seed={129}>
            <div class="bar-inner">
              <div class="bar-title">
                <span class="kicker">TEMPORARY COVER · {agentRoster[seatColor].surname.toUpperCase()}</span>
                <h2>Choose Temporary Alias</h2>
              </div>
              <button
                type="button"
                class="btn-secondary"
                onclick={() => {
                  steppedAside = true;
                  soundscape.playFoley("paper-slide");
                }}
                data-testid="campaign-step-aside"
              >
                Inspect Board
              </button>
            </div>
          </PaperSheet>
        </div>

        <div class="card-fan-spread">
          {#each tempAliasOptions as opt, idx (opt.key)}
            {#if opt.command.type === "DECIDE" && opt.command.answer.t === "pick-temp-alias"}
              {@const occId = opt.command.answer.occupation as OccupationId}
              {@const occ = pack.occupationById[occId]}
              <button
                type="button"
                class="desk-card-pick"
                style:--card-tilt={`${((idx % 3) - 1) * 1.1}deg`}
                onclick={() => {
                  soundscape.playFoley("stamp-thump");
                  session.send(opt.command);
                }}
                data-testid={`temp-alias-${occId}`}
                {@attach feedback("TempAliasCard", () => ({ occupation: occId }))}
              >
                <DeckCard
                  {palette}
                  {mapBase}
                  kind="temp-alias"
                  affiliation={occ?.affiliation ?? "allied"}
                  title={occ?.name ?? occId}
                  body={occ?.text ?? ""}
                  shownAt={176}
                />
              </button>
            {/if}
          {/each}
        </div>
      </section>

    {:else if view.phase === "over" && game}
      {@const evalTier = computedEvalTier}
      <div
        class="after-action-wrap"
        {@attach feedback("PostgameDossier", () => ({
          month: campaign.month,
          tier: evalTier,
          funding: campaign.funding,
        }))}
      >
        <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.35} seed={209}>
          <section class="after-action-slip" aria-label="Langley After-Action Evaluation">
            <header class="slip-head">
              <div>
                <span class="kicker">LANGLEY EVALUATION · {campaign.monthName.toUpperCase()}</span>
                <h2>{evalTier === "FAILING" ? "Operation Compromised" : "Operation Complete"}</h2>
              </div>
              <button
                type="button"
                class="btn-secondary"
                onclick={() => {
                  steppedAside = true;
                  soundscape.playFoley("paper-slide");
                }}
                data-testid="campaign-step-aside"
              >
                Inspect Board
              </button>
            </header>

            <p class="after-action-summary">{afterActionSummary}</p>

            <div class="after-action-body">
              <div class="eval-obj-list">
                {#each game.objectives as obj (obj.id)}
                  <div
                    class="eval-obj-row"
                    data-status={obj.status}
                    {@attach feedback("PostgameObjective", () => ({ id: obj.id, status: obj.status }))}
                  >
                    <span class="obj-mark">{obj.status === "completed" ? "✓" : "✗"}</span>
                    <strong>{obj.title}</strong>
                  </div>
                {/each}
              </div>

              <div
                class="stamp-plate"
                {@attach feedback("PostgameStamp", () => ({ tier: evalTier, delta: evalFundingDelta }))}
              >
                <canvas
                  bind:this={evalStampCanvas}
                  class="stamp-canvas"
                  aria-label={`${evalTier} stamp for ${campaign.monthName} 1962`}
                  style:transform={`rotate(-6deg) scale(${1.28 - stampPose.drop * 0.28})`}
                  style:opacity={stampPose.drop}
                ></canvas>
                <span class="eval-delta">{evalFundingDelta}</span>
              </div>
            </div>

            <footer
              class="slip-foot"
              {@attach feedback("PostgameActions", () => ({ month: campaign.month }))}
            >
              <button
                type="button"
                class="btn-primary"
                data-testid="continue-postgame"
                onclick={() => {
                  soundscape.playFoley("folder-tuck");
                  session.sendAsActive((player) => ({ type: "CONTINUE", player }));
                }}
              >
                Proceed to Debrief
              </button>
            </footer>
          </section>
        </PaperSheet>
      </div>

    {:else if view.phase === "upkeep" && game && upkeep}
      <section
        class="spread-stage upkeep-stage"
        aria-label="Between-Months Asset Requisition"
        {@attach feedback("UpkeepSpread", () => ({
          budgetRemaining,
          tab: upkeepTab,
          bought: upkeep.bought.length,
        }))}
      >
        <div
          class="spread-bar upkeep-bar"
          {@attach feedback("UpkeepHeader", () => ({
            budgetRemaining,
            budget: upkeep.budget,
            targetPassport,
            targetAffiliation,
          }))}
        >
          <PaperSheet {palette} stock="manila" elevated tilt={0.18} seed={311}>
            <div class="upkeep-head-grid">
              <div class="bar-title">
                <span class="kicker">
                  {campaign.monthName.toUpperCase()} REQUISITION
                  {#if campaign.door19BonusPending}· DOOR 19 BONUS{/if}
                </span>
                <h2>{budgetRemaining} BU Available</h2>
              </div>

              {#if eligibleAliasTargets.length > 0}
                <div class="target-portraits" role="group" aria-label="Target passport">
                  {#each eligibleAliasTargets as t (`${t.passport}-${t.affiliation}`)}
                    <button
                      type="button"
                      class="target-portrait-btn"
                      aria-pressed={targetPassport === t.passport && targetAffiliation === t.affiliation}
                      disabled={t.slotsUsed >= 3}
                      onclick={() => {
                        targetPassport = t.passport;
                        targetAffiliation = t.affiliation;
                        soundscape.playFoley("radio-click");
                      }}
                      data-testid={`upkeep-target-${t.passport}-${t.affiliation}`}
                      {@attach feedback("UpkeepTargetPassport", () => ({
                        passport: t.passport,
                        affiliation: t.affiliation,
                        slotsUsed: t.slotsUsed,
                      }))}
                    >
                      <div class="mini-avatar">
                        <AgentPortrait
                          {palette}
                          appearance={agentRoster[t.passport].aliases[t.affiliation].appearance}
                          seat={t.passport}
                          width={30}
                          height={34}
                        />
                      </div>
                      <div class="target-meta">
                        <span class="target-name">
                          <InlineSymbol id={t.affiliation} size="0.78rem" />
                          {t.surname}
                        </span>
                        <span class="slot-pips" aria-label={`${t.slotsUsed} of 3 slots filled`}>
                          {#each [0, 1, 2] as dot (dot)}
                            <span class="slot-pip" class:filled={dot < t.slotsUsed}></span>
                          {/each}
                        </span>
                      </div>
                    </button>
                  {/each}
                </div>
              {/if}

              <div class="bar-actions">
                <button
                  type="button"
                  class="btn-secondary"
                  onclick={() => {
                    steppedAside = true;
                    soundscape.playFoley("paper-slide");
                  }}
                  data-testid="campaign-step-aside"
                >
                  Inspect Board
                </button>
                <button
                  type="button"
                  class="btn-primary"
                  disabled={session.mode !== "solo" && viewerUpkeepDone}
                  data-testid="finish-upkeep"
                  onclick={finishUpkeepClick}
                >
                  {session.mode !== "solo" && viewerUpkeepDone ? "Signed Off" : "Finish Upkeep"}
                </button>
              </div>
            </div>
          </PaperSheet>
        </div>

        <!-- Physical unboxed folder-divider strip (zero (N) count badges) -->
        <div class="divider-strip" role="tablist" aria-label="Requisition categories">
          {#each [
            { id: "gear", label: "Gear" },
            { id: "contact", label: "Contacts" },
            { id: "visa", label: "Visas" },
            { id: "board", label: "Board Stickers" },
            { id: "receipt", label: "Requisitioned" },
          ] as tabItem (tabItem.id)}
            <button
              type="button"
              role="tab"
              class="divider-tab"
              aria-selected={upkeepTab === tabItem.id}
              onclick={() => {
                upkeepTab = tabItem.id as UpkeepTab;
                pendingCityPurchase = null;
                soundscape.playFoley("paper-slide");
              }}
              data-testid={`upkeep-tab-${tabItem.id}`}
              {@attach feedback("UpkeepCategoryTab", () => ({ tab: tabItem.id }))}
            >
              {tabItem.label}
            </button>
          {/each}
        </div>

        {#if pendingCityPurchase}
          <div class="city-picker-wrap">
            <PaperSheet {palette} stock="security" elevated tilt={-0.18} seed={317}>
              <div class="city-picker-inner" role="region" aria-label="Select city for sticker">
                <div class="city-picker-head">
                  <strong>
                    {#if pendingCityPurchase.kind === "permanent-safehouse"}
                      Place Permanent Safehouse (6 BU)
                    {:else if pendingCityPurchase.kind === "counter-surveillance"}
                      Place Counter-Surveillance Sticker (3 BU)
                    {:else}
                      Assign City · {pack.assetById[pendingCityPurchase.asset].name}
                    {/if}
                  </strong>
                  <button type="button" class="btn-secondary" onclick={() => (pendingCityPurchase = null)}>
                    Back
                  </button>
                </div>

                {#if pendingCityPurchase.kind !== "permanent-safehouse"}
                  <div class="region-filter-row">
                    {#each ["all", "north-america", "south-america", "europe", "africa", "asia", "pacific-rim"] as const as reg (reg)}
                      <button
                        type="button"
                        class="reg-btn"
                        aria-pressed={cityFilterRegion === reg}
                        onclick={() => (cityFilterRegion = reg)}
                      >
                        {reg === "all" ? "All Regions" : pack.regionNames[reg]}
                      </button>
                    {/each}
                  </div>
                {/if}

                <div class="city-chip-grid">
                  {#each candidateCitiesForPending.slice(0, 24) as c (c.id)}
                    <button
                      type="button"
                      class="city-pick-btn"
                      data-aff={c.affiliation}
                      onclick={() => {
                        if (!pendingCityPurchase) return;
                        if (pendingCityPurchase.kind === "permanent-safehouse") {
                          sendPurchase({ t: "permanent-safehouse", city: c.id });
                        } else if (pendingCityPurchase.kind === "counter-surveillance") {
                          sendPurchase({ t: "counter-surveillance", city: c.id });
                        } else {
                          sendPurchase({
                            t: "asset",
                            passport: targetPassport,
                            affiliation: targetAffiliation,
                            asset: pendingCityPurchase.asset,
                            city: c.id,
                          });
                        }
                      }}
                      data-testid={`upkeep-city-${c.id}`}
                    >
                      {c.name}
                    </button>
                  {/each}
                </div>
              </div>
            </PaperSheet>
          </div>
        {:else if upkeepTab === "board"}
          <div class="sticker-spread">
            <button
              type="button"
              class="sticker-tile wide"
              style:background-image={`url(${stickerBg})`}
              disabled={budgetRemaining < 6 || upkeep.safehouseCities.length === 0}
              onclick={() => (pendingCityPurchase = { kind: "permanent-safehouse" })}
              data-testid="buy-permanent-safehouse"
              {@attach feedback("UpkeepBoardSticker", () => ({ kind: "permanent-safehouse", cost: 6 }))}
            >
              <span class="sticker-cost">6 BU</span>
              <strong>Permanent Safehouse</strong>
              <p>
                {upkeep.safehouseCities.length > 0
                  ? `Make a temporary safehouse permanent (${upkeep.safehouseCities.map((c) => pack.cityById[c].name).join(", ")}).`
                  : "No temporary safehouses on the board."}
              </p>
            </button>

            <button
              type="button"
              class="sticker-tile wide"
              style:background-image={`url(${stickerBg})`}
              disabled={budgetRemaining < 3 || campaign.availableCounterSurveillance <= 0}
              onclick={() => {
                cityFilterRegion = "all";
                pendingCityPurchase = { kind: "counter-surveillance" };
              }}
              data-testid="buy-counter-surveillance"
              {@attach feedback("UpkeepBoardSticker", () => ({
                kind: "counter-surveillance",
                cost: 3,
                left: campaign.availableCounterSurveillance,
              }))}
            >
              <span class="sticker-cost">3 BU</span>
              <strong>Counter-Surveillance Sticker</strong>
              <p>Permanently reduce a city's surveillance by 1 ({campaign.availableCounterSurveillance} in sheet).</p>
            </button>
          </div>
        {:else if upkeepTab === "receipt"}
          <div class="receipt-wrap">
            <PaperSheet {palette} stock="security" elevated tilt={-0.15} seed={331}>
              <div class="receipt-inner">
                {#if upkeep.bought.length === 0}
                  <p class="empty-copy">No requisitions logged yet.</p>
                {:else}
                  {#each upkeep.bought as item, idx (idx)}
                    <div
                      class="receipt-row"
                      {@attach feedback("UpkeepReceiptRow", () => ({ index: idx, purchase: item.purchase.t }))}
                    >
                      <span>{describePurchase(item.purchase)}</span>
                      <button
                        type="button"
                        class="btn-secondary"
                        data-testid={`refund-purchase-${idx}`}
                        onclick={() => {
                          soundscape.playFoley("ui-undo");
                          session.sendAsActive((player) => ({ type: "REFUND", player, index: idx }));
                        }}
                      >
                        Refund
                      </button>
                    </div>
                  {/each}
                {/if}
              </div>
            </PaperSheet>
          </div>
        {:else}
          {@const list =
            upkeepTab === "gear"
              ? availableByCategory.gear
              : upkeepTab === "contact"
                ? availableByCategory.contact
                : availableByCategory.visa}
          <div class="sticker-spread">
            {#each list as assetId, idx (assetId)}
              {@const def = pack.assetById[assetId]}
              {@const affordable = def.cost <= budgetRemaining && !targetAliasFull}
              <InspectSlip {palette} compact stamp={`${def.cost} BU`} headline={def.name}>
                <p class="slip-copy"><RulesCopy text={def.text} /></p>
                {#snippet trigger()}
                  <button
                    type="button"
                    class="sticker-tile"
                    style:background-image={`url(${stickerBg})`}
                    style:--tile-tilt={`${((idx % 5) - 2) * 0.6}deg`}
                    disabled={!affordable}
                    onclick={() => clickAssetBuy(assetId)}
                    data-testid={`buy-asset-${assetId}`}
                    {@attach feedback("UpkeepAssetCard", () => ({
                      id: assetId,
                      cost: def.cost,
                      affordable,
                    }))}
                  >
                    <div class="sticker-art">
                      <img src={getCardArtUrl("asset", assetId)} alt={def.name} draggable="false" />
                      <span class="sticker-cost">{def.cost} BU</span>
                    </div>
                    <strong class="sticker-name">{def.name}</strong>
                    {#if def.needsCity}
                      <span class="sticker-meta">{def.sovietOnly ? "Soviet city" : "Assign city"}</span>
                    {/if}
                  </button>
                {/snippet}
              </InspectSlip>
            {:else}
              <PaperSheet {palette} stock="security" tilt={0.1} seed={337}>
                <p class="empty-copy empty-pad">No remaining stickers in this sheet.</p>
              </PaperSheet>
            {/each}
          </div>
        {/if}
      </section>
    {/if}
  </TabletopOverlay>
{/if}

<style>
  .spread-stage {
    width: 100%;
    max-width: 72rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.9rem;
  }

  .compact-spread {
    max-width: 58rem;
  }

  .spread-bar {
    width: min(60rem, 100%);
  }

  .bar-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.62rem 0.95rem;
    color: var(--ink-paper);
  }

  .bar-title {
    display: grid;
    gap: 0.1rem;
  }

  .kicker {
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--signal-espionage-deep);
  }

  .bar-title h2,
  .slip-head h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.38rem;
    font-weight: 800;
    line-height: 1.1;
    color: var(--ink-paper);
  }

  .bar-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
  }

  .disc-group {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.24rem 0.52rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
  }

  .disc-label {
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .disc-box {
    width: 1.85rem;
    height: 1.6rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 800;
    cursor: pointer;
  }

  .disc-box[aria-pressed="true"] {
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .card-fan-spread {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    gap: 0.85rem;
    max-width: 68rem;
  }

  .desk-card-pick {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.32rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    transform: rotate(var(--card-tilt, 0deg));
    opacity: 0.72;
    filter: drop-shadow(0 8px 14px var(--shadow-soft));
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      opacity var(--duration-fast) var(--ease-mechanical);
  }

  .desk-card-pick:hover {
    opacity: 0.96;
    transform: translateY(-6px) rotate(0deg);
  }

  .desk-card-pick.picked {
    opacity: 1;
    transform: translateY(-10px) rotate(0deg);
  }

  .desk-card-pick.picked :global(canvas) {
    outline: 3px solid var(--signal-attention);
    outline-offset: 2px;
  }

  .funded-seal {
    padding: 0.14rem 0.52rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-muted);
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  .funded-seal[data-picked="true"] {
    border-color: var(--surface-map-margin);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
  }

  .passport-spread-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 1.15rem;
  }

  .passport-desk-pick {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.45rem;
    width: 15.5rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .passport-desk-pick:hover {
    transform: translateY(-6px);
  }

  .passport-cover-art {
    width: 9.8rem;
    height: auto;
    border-radius: 6px;
    box-shadow: var(--shadow-lifted);
  }

  .passport-pick-caption {
    display: grid;
    gap: 0.22rem;
    padding: 0.55rem 0.72rem;
    text-align: left;
    color: var(--ink-paper);
  }

  .aff-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .occ-text {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.32;
    color: var(--ink-paper-muted);
  }

  .cover-line {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-paper-muted);
  }

  /* Compact After-Action Slip (zero dead paper void, real canvas rubber stamp) */
  .after-action-wrap {
    width: min(36rem, 100%);
  }

  .after-action-slip {
    display: grid;
    gap: 0.8rem;
    padding: 1.05rem 1.25rem 1.1rem;
    color: var(--ink-paper);
  }

  .slip-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    padding-bottom: 0.55rem;
    border-bottom: 1.5px solid var(--border-paper);
  }

  .after-action-summary {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.92rem;
    line-height: 1.38;
    color: var(--ink-paper);
  }

  .after-action-body {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 1rem;
    align-items: center;
  }

  .eval-obj-list {
    display: grid;
    gap: 0.42rem;
  }

  .eval-obj-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.38rem 0.58rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    font-size: 0.9rem;
  }

  .eval-obj-row[data-status="completed"] .obj-mark {
    color: var(--surface-passport-allied);
  }

  .eval-obj-row[data-status="failed"] .obj-mark,
  .eval-obj-row[data-status="active"] .obj-mark {
    color: var(--signal-espionage-deep);
  }

  .obj-mark {
    font-weight: 800;
    font-size: 1rem;
  }

  .stamp-plate {
    display: grid;
    justify-items: center;
    gap: 0.35rem;
  }

  .stamp-canvas {
    width: 12.2rem;
    height: auto;
    display: block;
  }

  .eval-delta {
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    color: var(--ink-paper-muted);
  }

  .slip-foot {
    display: flex;
    justify-content: flex-end;
    padding-top: 0.55rem;
    border-top: 1.5px solid var(--border-paper);
  }

  /* Upkeep Requisition Spread */
  .upkeep-bar {
    width: min(64rem, 100%);
  }

  .upkeep-head-grid {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.9rem;
    padding: 0.58rem 0.9rem;
    color: var(--ink-paper);
  }

  .target-portraits {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .target-portrait-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.42rem;
    padding: 0.22rem 0.48rem 0.22rem 0.28rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    cursor: pointer;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
  }

  .target-portrait-btn[aria-pressed="true"] {
    border-color: var(--ink-paper);
    background: var(--surface-manila-deep);
    box-shadow: inset 0 -2px 0 var(--surface-passport-allied);
  }

  .target-portrait-btn:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }

  .mini-avatar {
    border-radius: 2px;
    overflow: hidden;
    line-height: 0;
  }

  .target-meta {
    display: grid;
    gap: 0.14rem;
    text-align: left;
  }

  .target-name {
    display: inline-flex;
    align-items: center;
    gap: 0.24rem;
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  .slot-pips {
    display: inline-flex;
    gap: 0.22rem;
  }

  .slot-pip {
    width: 0.42rem;
    height: 0.42rem;
    border-radius: 50%;
    border: 1.2px solid var(--ink-paper-muted);
    background: transparent;
  }

  .slot-pip.filled {
    background: var(--surface-passport-allied);
    border-color: var(--surface-passport-allied);
  }

  .divider-strip {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.35rem;
  }

  .divider-tab {
    padding: 0.36rem 0.82rem;
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .divider-tab[aria-selected="true"] {
    background: var(--surface-manila);
    color: var(--ink-paper);
    border-color: var(--ink-paper);
  }

  .sticker-spread {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.78rem;
    max-width: 66rem;
  }

  .sticker-tile {
    display: flex;
    flex-direction: column;
    gap: 0.34rem;
    width: 11.4rem;
    padding: 0.45rem;
    border: 1.5px solid var(--border-paper);
    background-size: 160px 160px;
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-document);
    transform: rotate(var(--tile-tilt, 0deg));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .sticker-tile.wide {
    width: 19rem;
    padding: 0.78rem 0.92rem;
    gap: 0.38rem;
  }

  .sticker-tile.wide p {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.35;
    color: var(--ink-paper-muted);
  }

  .sticker-tile:hover:not(:disabled) {
    transform: translateY(-5px) rotate(0deg);
    border-color: var(--signal-attention);
  }

  .sticker-tile:disabled {
    opacity: 0.46;
    cursor: not-allowed;
  }

  .sticker-art {
    position: relative;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background: var(--surface-desk);
  }

  .sticker-art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .sticker-cost {
    align-self: flex-start;
    padding: 0.1rem 0.36rem;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
  }

  .sticker-art .sticker-cost {
    position: absolute;
    bottom: 0.25rem;
    right: 0.25rem;
  }

  .sticker-name {
    font-family: var(--font-display);
    font-size: 0.92rem;
    font-weight: 800;
    line-height: 1.15;
  }

  .sticker-meta {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    color: var(--ink-paper-muted);
  }

  .city-picker-wrap,
  .receipt-wrap {
    width: min(46rem, 100%);
  }

  .city-picker-inner,
  .receipt-inner {
    display: grid;
    gap: 0.6rem;
    padding: 0.85rem 1rem;
    color: var(--ink-paper);
  }

  .city-picker-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
  }

  .region-filter-row,
  .city-chip-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .reg-btn,
  .city-pick-btn {
    padding: 0.28rem 0.56rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 800;
    cursor: pointer;
  }

  .reg-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .city-pick-btn:hover {
    border-color: var(--signal-espionage-deep);
    background: var(--surface-manila-deep);
  }

  .receipt-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.7rem;
    padding: 0.38rem 0.58rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    font-size: 0.88rem;
  }

  .empty-copy {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    color: var(--ink-paper-muted);
  }

  .empty-pad {
    padding: 0.8rem 1.2rem;
  }

  .slip-copy {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.38;
  }

  .btn-primary {
    padding: 0.44rem 0.92rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .btn-primary:hover:not(:disabled) {
    background: var(--ink-stamp-allied);
  }

  .btn-primary:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-secondary {
    padding: 0.4rem 0.78rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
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
