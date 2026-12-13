import { pack } from "./content/pack";
import { allAliasesChosen } from "./flow";
import { framePhases, phaseOf, topDecision } from "./helpers";
import { PASSPORT_COLORS, SEAT_IDS } from "./ids";
import type { ActiveObjective, Campaign, Decision, Game, PlayerCard, Table, ThreatCard, World } from "./state";
import { signatureRefusal, validateWardrobe } from "./wardrobe";

function invalid(detail: string): never {
  throw new Error(`Invalid save: ${detail}`);
}

function checkCampaign(c: Campaign, prior?: Campaign) {
  if (prior && c === prior) return;
  if (!c || !Number.isInteger(c.rng?.state) || !Number.isInteger(c.month) || ![1, 2].includes(c.attempt) ||
    !Number.isInteger(c.funding) || !c.psychAnswers || !c.wardrobe ||
    ![c.legacyOrder, c.openedBoxes, c.openedDoors, c.rules, c.readings, c.results, c.seating, c.intelFile,
      c.personnelFile, c.restrictions, c.infectionCards, c.destroyedSatellites, c.unlockedEvents,
      c.availableAssets, c.availableLiabilities, c.pearlOpenedDoors, c.pearlTunnels, c.destroyedOpsCards,
      c.endingDebriefs].every(Array.isArray)) invalid("incomplete campaign");

  if (c.readings !== prior?.readings && c.readings.some(reading =>
    typeof reading?.ref !== "string" || typeof reading.text !== "string")) invalid("incomplete reading");
  if (c.results !== prior?.results && c.results.some(result => !Array.isArray(result?.seats) ||
    result.seats.some(seat => !seat || (seat.burned !== undefined &&
      (seat.passport !== null || !PASSPORT_COLORS.includes(seat.burned?.passport) ||
        typeof seat.burned.alias !== "string" || !seat.burned.alias))))) invalid("incomplete result");
  if (c.wardrobe !== prior?.wardrobe) validateWardrobe(c.wardrobe);
  if (!prior || c.cities !== prior.cities) {
    for (const { id, name } of pack.cities) {
      if (!Number.isInteger(c.cities?.[id]?.surveillance)) invalid(`missing data for ${name}`);
    }
  }
  if (!prior || c.passports !== prior.passports) {
    for (const color of PASSPORT_COLORS) {
      const passport = c.passports?.[color];
      if (passport?.color !== color) invalid(`missing passport ${color}`);
      for (const aff of pack.affiliations) {
        const alias = passport.aliases?.[aff];
        if (alias?.affiliation !== aff || ![alias.coverTrack, alias.assets, alias.liabilities].every(Array.isArray)) {
          invalid(`missing alias ${color}/${aff}`);
        }
        const stats = alias.stats;
        if (stats !== undefined && (!stats || ![stats.missions, stats.neutralized, stats.teamsDriven, stats.safehouses]
          .every(count => Number.isSafeInteger(count) && count >= 0))) invalid(`invalid alias stats ${color}/${aff}`);
      }
    }
  }
}

function isCity(id: unknown) {
  return typeof id === "string" && Object.hasOwn(pack.cityById, id);
}

function cities(ids: unknown) {
  return Array.isArray(ids) && ids.every(isCity);
}

function validThreat(card: ThreatCard) {
  return typeof card?.id === "string" && isCity(card.city) && (card.kind === "city" ||
    (card.kind === "infection" && typeof card.infectionId === "string" && Number.isInteger(card.startingIntensity)));
}

function validPlayerCard(card: PlayerCard): boolean {
  switch (card.kind) {
    case "city": return isCity(card.city);
    case "event": return Object.hasOwn(pack.eventById, card.event);
    case "satellite": return pack.regions.includes(card.region);
    case "symptom": return typeof card.name === "string";
    case "escalation":
    case "relapse": return true;
  }
}

function validObjective(o: ActiveObjective, game: Game): boolean {
  if (!o || typeof o.id !== "string" || !["active", "completed", "failed"].includes(o.status) ||
    !cities(o.eliminatedCities) || !Array.isArray(o.trialCardIds) ||
    (o.revealedTargetCity !== undefined && !isCity(o.revealedTargetCity)) ||
    (o.targetCities !== undefined && !cities(o.targetCities))) return false;
  switch (o.kind) {
    case "known-cities": return !!o.targetCities?.length;
    case "unknown-city": return (o.unknownRegion === undefined || pack.regions.includes(o.unknownRegion)) &&
      (o.unknownAffiliation === undefined || pack.affiliations.includes(o.unknownAffiliation));
    case "disrupt-trial": return o.trialRegion === undefined
      ? o.status !== "active" || o.trialCardIds.length > 0
      : pack.regions.includes(o.trialRegion);
    case "pursuit": return o.pursuitStartCity === undefined
      ? o.status !== "active" || pack.cities.some(city => game.locations[city.id]?.pursuit)
      : isCity(o.pursuitStartCity);
    case "infiltration": return !!o.infiltrationRoom && !!o.infiltrationSite &&
      pack.roomById[o.infiltrationRoom]?.site === o.infiltrationSite;
    case "quarantine-exposed":
    case "bug-existing-control-center": return !!o.region && pack.regions.includes(o.region);
  }
}

function validDecision(d: Decision, game: Game): boolean {
  if (!d || typeof d !== "object" ||
    ("source" in d && typeof d.source !== "string")) return false;
  switch (d.t) {
    case "create-aliases": {
      if (!pack.affiliations.includes(d.affiliation)) return false;
      if (d.signed === undefined) return true;
      if (!d.signed || typeof d.signed !== "object" || Array.isArray(d.signed)) return false;
      const taken = new Set<string>();
      for (const [color, entry] of Object.entries(d.signed)) {
        if (!PASSPORT_COLORS.some(c => c === color) || !entry || taken.has(entry.occupation) ||
          signatureRefusal(d.affiliation, entry.name, entry.occupation)) return false;
        taken.add(entry.occupation);
      }
      return true;
    }
    case "psych-questions": return typeof d.cardId === "string" && Array.isArray(d.questions) && d.questions.length > 0 &&
      d.questions.every(q => Number.isInteger(q?.number) && typeof q.prompt === "string" &&
        (q.kind === "agree-disagree" || q.kind === "scale-1-5"));
    case "transmission-report":
    case "deployment-report": return typeof d.cardId === "string";
    case "file-report": return typeof d.prompt === "string" && Array.isArray(d.options) &&
      d.options.length === 2 && d.options.every(Number.isInteger);
    case "december-choice": return (d.variant === "cia-sabik" || d.variant === "sabik-cooper") &&
      game.objectives.some(o => o.id === d.objectiveId);
    case "discard-card":
    case "remove-agents-board":
    case "reveal-pearl-tokens": return game.seats.includes(d.seat) && Number.isInteger(d.remaining) && d.remaining > 0;
    case "place-counter-surveillance":
    case "distribute-action-tokens": return Number.isInteger(d.remaining) && d.remaining > 0;
    case "place-free-checkpoint":
    case "hand-limit":
    case "pick-temp-alias": return game.seats.includes(d.seat);
    case "cover-mitigation": return game.seats.includes(d.seat) && Number.isInteger(d.more);
    case "choose-liability": return game.seats.includes(d.seat) && pack.regions.includes(d.region) &&
      (d.targetAlias === undefined || (PASSPORT_COLORS.includes(d.targetAlias?.passport) &&
        pack.affiliations.includes(d.targetAlias.affiliation)));
    case "escalation": return ["increase", "add-agents", "intensify", "pursuit"].includes(d.step) &&
      Number.isInteger(d.escalationsLeft) && (d.drawnBottomCity === undefined || isCity(d.drawnBottomCity));
    case "remove-safehouse": return pack.regions.includes(d.region);
    case "forecast": return game.seats.includes(d.seat) && Array.isArray(d.cards) &&
      d.cards.length > 0 && d.cards.length <= 6 && d.cards.every((card, i) => {
        const drawn = game.threatDeck[i];
        return validThreat(card) && card.id === drawn?.id && card.kind === drawn.kind && card.city === drawn.city &&
          (card.kind === "city" || (drawn.kind === "infection" &&
            card.infectionId === drawn.infectionId && card.startingIntensity === drawn.startingIntensity));
      });
    case "border-security": return Array.isArray(d.seatsLeft) && d.seatsLeft.length > 0 &&
      d.seatsLeft.every(seat => game.seats.includes(seat)) && Number.isInteger(d.placedByCurrent);
    case "room-choice": return game.seats.includes(d.seat) && Object.hasOwn(pack.roomById, d.room);
    case "kill-contact":
    case "choose-return-symptom":
    case "sabik-offer":
    case "door14-briefcase":
    case "free-infrared-goggles": return true;
  }
}

function checkUpkeep({ upkeep }: Game) {
  if (upkeep === null) return;
  if (!Number.isInteger(upkeep?.budget) || !Number.isInteger(upkeep.spent) ||
    !cities(upkeep.safehouseCities) || !cities(upkeep.surveillanceAdded) || !cities(upkeep.contaminationAdded) ||
    !Array.isArray(upkeep.done) || !Array.isArray(upkeep.bought)) invalid("invalid upgrade budget");
  for (const { cost, purchase } of upkeep.bought) {
    if (!Number.isInteger(cost) || !purchase) invalid("invalid purchase");
    if (purchase.t === "asset") {
      if (!PASSPORT_COLORS.includes(purchase.passport) || !pack.affiliations.includes(purchase.affiliation) ||
        !Object.hasOwn(pack.assetById, purchase.asset) || (purchase.city !== undefined && !isCity(purchase.city))) {
        invalid("invalid asset purchase");
      }
    } else if ((purchase.t !== "permanent-safehouse" && purchase.t !== "counter-surveillance") || !isCity(purchase.city)) {
      invalid("invalid city purchase");
    }
  }
}

function checkGame(g: Game, table: Table, prior?: Game | null) {
  if (!g || !g.stats || !g.playerCards || !g.infiltrationSites ||
    ![g.log, g.objectives, g.seats, g.checkpoints, g.satellites, g.supplies?.symptoms,
      g.playerDeck, g.playerDiscard, g.threatDeck, g.threatDiscard, g.gameEndArea, g.pickedEvents,
      g.aliasesChosen, g.activeRestrictions, g.ignoredRestrictionsThisTurn, g.playerDeckPiles, g.threatStrataSizes].every(Array.isArray)) invalid("incomplete game");

  for (const pile of g.playerDeckPiles) {
    if (!pile || !Number.isSafeInteger(pile.size) || pile.size <= 0 ||
      !Number.isSafeInteger(pile.escalations) || pile.escalations < 0 ||
      !Number.isSafeInteger(pile.satellites) || pile.satellites < 0 ||
      pile.escalations + pile.satellites > pile.size) invalid("invalid Player deck pile");
  }
  if (!g.threatStrataSizes.every(n => Number.isSafeInteger(n) && n > 0)) invalid("invalid Threat deck group");
  if (!Number.isSafeInteger(g.removedSatellites) || g.removedSatellites < 0 ||
    g.removedSatellites > pack.supplies.satellites) invalid("invalid removed Satellite count");

  if (g.escalationsInPlay !== undefined && (!Array.isArray(g.escalationsInPlay) || g.firstDraw ||
    g.escalationsInPlay.length < 1 || g.escalationsInPlay.length > 2)) invalid("invalid Escalation draw");
  if (!g.players || g.seats.length < 2 || g.seats.length !== table.seats.length ||
    g.seats.length !== Object.keys(g.players).length || new Set(g.seats).size !== g.seats.length ||
    !g.seats.includes(g.active)) invalid("inconsistent active player or seats");
  for (const { seat } of table.seats) {
    const player = g.players[seat];
    if (!g.seats.includes(seat) || player?.seat !== seat || !isCity(player.location) ||
      (player.passport !== null && !PASSPORT_COLORS.includes(player.passport)) ||
      (player.activeAlias !== null && !pack.affiliations.includes(player.activeAlias)) ||
      (player.aliasesUsed !== undefined && (!Array.isArray(player.aliasesUsed) ||
        !player.aliasesUsed.every(aff => pack.affiliations.includes(aff)))) ||
      (player.tempAlias !== null && !Object.hasOwn(pack.occupationById, player.tempAlias)) ||
      (player.infiltration !== null && (!player.infiltration?.room || !player.infiltration.site ||
        pack.roomById[player.infiltration.room]?.site !== player.infiltration.site || !g.infiltrationSites[player.infiltration.site])) ||
      !Array.isArray(player.hand) || !Array.isArray(player.usedThisTurn)) invalid(`missing player ${seat}`);
  }

  if (!g.objectives.every(o => validObjective(o, g))) invalid("invalid objective");
  if (g.playerCards !== prior?.playerCards) {
    for (const [id, card] of Object.entries(g.playerCards)) {
      if (card?.id !== id || !validPlayerCard(card)) invalid(`invalid Player card ${id}`);
    }
  }
  for (const pile of ["threatDeck", "threatDiscard", "gameEndArea"] as const) {
    if (g[pile] !== prior?.[pile] && !g[pile].every(validThreat)) invalid(`invalid Threat card in ${pile}`);
  }
  if (g.upkeep !== prior?.upkeep) checkUpkeep(g);
  for (const [id, site] of Object.entries(g.infiltrationSites)) {
    if (site?.site !== id || !Object.hasOwn(pack.sites, id) || !Array.isArray(site.tokens) ||
      site.tokens.some(token => !pack.sites[site.site].edges.some(edge => edge.id === token?.edgeId))) {
      invalid("invalid infiltration site or security tokens");
    }
  }
  if (pack.cities.some(({ id }) => !g.locations?.[id])) invalid("incomplete game board");
  for (const affiliation of pack.affiliations) {
    for (let n = 1; n <= pack.supplies.teamsPerAffiliation; n++) {
      const id = `${affiliation}-${n}`;
      const team = g.teams?.[id];
      if (team?.id !== id || team.affiliation !== affiliation ||
        (team.city !== null && !Object.hasOwn(pack.cityById, team.city))) invalid(`invalid team ${id}`);
    }
  }
}

export function validateSavedWorld(world: World, previous?: World) {
  const { table, stack, campaign, game } = world;
  if (!Array.isArray(stack) || !stack.length || stack.some(f => typeof f?.t !== "string" ||
    !Object.hasOwn(framePhases, f.t))) invalid("invalid effect stack");
  if (!Array.isArray(table?.seats) || table.seats.some(s =>
    typeof s?.name !== "string" || typeof s.player !== "string" || !SEAT_IDS.includes(s.seat)) ||
    new Set(table.seats.map(s => s.seat)).size !== table.seats.length) invalid("invalid seats");

  checkCampaign(campaign, previous?.campaign);
  if (game === null) {
    if (stack.length !== 1 || stack[0]!.t !== "lobby") invalid("missing game");
    return;
  }
  checkGame(game, table, previous?.game);
  const phase = phaseOf(world);
  if (phase === "lobby" || stack.some(f => f.t === "lobby")) invalid("missing mission phase");
  if (phase === "setup.threat") {
    const left = game.openingThreatsLeft;
    const flipped = game.threatDiscard.filter(card => card.kind === "city").length;
    if (!Number.isInteger(left) || left < 1 || left > 9 || flipped !== 9 - left ||
      game.threatDeck.length < left || game.threatDeck.some(card => card.kind !== "city")) invalid("incomplete opening Threat deal");
  }
  if (game.firstPlayerPending !== undefined && (game.firstPlayerPending !== true || phase !== "setup.aliases" ||
    campaign.month === 0 || allAliasesChosen(world))) {
    invalid("unexpected first player draw");
  }
  if (phase === "upkeep" && !game.upkeep) invalid("missing upgrade budget");
  const completed = ["over", "postgame", "upkeep", "finished"].includes(phase);
  const result = game.outcome;
  if (completed !== (result !== null)) invalid("mission result does not match phase");
  if (result !== null && (result?.ended !== true || typeof result.reason !== "string" ||
    (result.evaluation !== null && !["SUCCEEDING", "ADEQUATE", "FAILING"].includes(result.evaluation)))) {
    invalid("invalid mission result");
  }
  if (game.objectiveRetirement !== undefined) {
    const grade = campaign.results.at(-1);
    if (game.objectiveRetirement !== "legacy" || campaign.month !== 12 || campaign.attempt !== 1 ||
      (phase !== "postgame" && phase !== "finished") || result?.evaluation !== "FAILING" ||
      grade?.month !== 12 || grade.attempt !== 1 || grade.evaluation !== "FAILING") {
      invalid("unexpected objective retirement");
    }
  }
  const waveIndex = stack.findIndex(frame => frame.t === "incident-wave");
  const wave = stack[waveIndex];
  if (wave?.t === "incident-wave") {
    const below = stack[waveIndex - 1];
    const resumesDraw = (phase === "playing.threat" && below?.t === "wait-draw-threat") ||
      (phase === "playing.draw" && below?.t === "decide" && below.decision?.t === "escalation" &&
        below.decision.step === "intensify");
    const choice = topDecision(world)?.t;
    // An empty deck closes the wave with a note instead of an Incident card.
    const placement = game.log.findLast(entry => entry.t === "incident-cover" || entry.t === "incident" ||
      entry.t === "threat" || entry.t === "escalation" || entry.t === "turn" ||
      (entry.t === "note" && entry.text.startsWith("Threat deck empty;")));
    if (!resumesDraw || stack.slice(waveIndex + 1, -1).some(frame => frame.t !== "scratch-cover") ||
      (choice !== "cover-mitigation" && choice !== "discard-card" && choice !== "choose-liability") ||
      !cities(wave.cities) || new Set(wave.cities).size !== wave.cities.length ||
      !Number.isInteger(wave.placed) || wave.placed < 1 || wave.placed > wave.cities.length ||
      placement?.t !== "incident-cover" || placement.city !== wave.cities[wave.placed - 1] ||
      wave.cities.slice(0, wave.placed).some(city => !game.locations[city].incidents)) invalid("invalid Incident wave");
  }
  for (const frame of stack) {
    if (frame.t === "decide" && !validDecision(frame.decision, game)) invalid("invalid pending decision");
    if (frame.t === "june-trial" && !cities(frame.disrupted)) invalid("invalid trial");
    if (frame.t === "clear-end-area" && (!cities(frame.surveillance) || !cities(frame.contamination))) {
      invalid("invalid cleanup");
    }
    if (frame.t === "scratch-cover" && (!game.seats.includes(frame.seat) || !Number.isInteger(frame.more))) {
      invalid("invalid cover loss");
    }
    if (frame.t === "return-burned-passport" && (!game.seats.includes(frame.seat) ||
      game.players[frame.seat].passport !== frame.passport || !PASSPORT_COLORS.includes(frame.passport) ||
      !pack.affiliations.includes(frame.alias) || !campaign.passports[frame.passport].aliases[frame.alias].burned)) {
      invalid("invalid passport return");
    }
    if (frame.t === "grant-room-reward" && (!game.seats.includes(frame.seat) ||
      !["courtyard", "directors-office", "briefing-room"].includes(frame.reward?.kind) ||
      (frame.reward.kind === "directors-office" && (!Array.isArray(frame.reward.cards) ||
        frame.reward.cards.some(id => !Object.hasOwn(game.playerCards, id)))) ||
      (frame.reward.kind === "briefing-room" && !Object.hasOwn(pack.eventById, frame.reward.event)))) invalid("invalid reward");
    if (frame.t !== "scratch-passports") continue;
    if (!Array.isArray(frame.pages) || !frame.pages.length || typeof frame.source !== "string" ||
      frame.pages.some(page => !PASSPORT_COLORS.includes(page?.passport) || !pack.affiliations.includes(page.affiliation) ||
        (page.holder !== null && !game.seats?.includes(page.holder)))) invalid("invalid passport loss");
  }
  if (game.prologueRestore !== null || campaign.month === 0) {
    if (!game.prologueRestore || game.prologueRestore.month !== 0) invalid("missing Prologue checkpoint");
    checkCampaign(game.prologueRestore, previous?.game?.prologueRestore ?? undefined);
  }
}
