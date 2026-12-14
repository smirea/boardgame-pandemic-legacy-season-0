import { pack } from "./content/pack";
import {
  activeTeamsInCity,
  availableTempAliases,
  checkPursuitComplete,
  cityDef,
  createdUnburnedAliases,
  currentOccupation,
  effectiveSurveillance,
  eligibleCitiesForUnknownObjective,
  ensureHandLimitDecisions,
  findAsset,
  giveActionTokens,
  giveSymptoms,
  hasCheckpoint,
  hasLiability,
  hasRule,
  isTeamActive,
  liabilityRegion,
  log,
  markUnknownElimination,
  pearlAreaText,
  pushDecision,
  pushEffect,
  queueCoverLoss,
  scratchOneCoverNow,
  revealAdjacentSecurityTokens,
  ASSET_SLOTS,
} from "./helpers";
import type {
  Affiliation,
  OccupationId,
  CardId,
  CityId,
  EventId,
  InfiltrationSiteId,
  PassportColor,
  RegionId,
  SeatId,
  SecuritySymbol,
  TeamId,
} from "./ids";
import { codedLegacyDrafts, failureDebrief, offerCounterSurveillance, readDebrief, readLegacySetup } from "./legacy";
import {
  intensifiedCards,
  popThreatBottom,
  popThreatTop,
  pushThreatTopStratum,
  shiftPlayerDeckCard,
} from "./odds";
import { nextInt, shuffle } from "./rng";
import { peekFrame, popFrame, withFrameScope } from "./stack";
import type {
  ActiveInfiltrationSite,
  ActiveObjective,
  Decision,
  EffectFrame,
  Game,
  GameCity,
  PlayerState,
  TeamPiece,
  ThreatCard,
  World,
} from "./state";

export type SeatingInput = { seat: SeatId; passport: PassportColor | null };

export function endGameNow(world: World, reason: string): void {
  const game = world.game;
  if (!game || game.outcome) return;
  game.outcome = { ended: true, reason, evaluation: null };
  log(game, { t: "end", evaluation: null, reason });
}

export function isOver(world: World): boolean {
  return world.game?.outcome !== null && world.game?.outcome !== undefined;
}

/** Schedules an objective-completion check after any Debrief decisions already emitted in this step. */
export function checkAllObjectivesResolved(world: World): void {
  const game = world.game;
  if (!game || game.outcome || game.objectives.length === 0) return;
  pushEffect(world, { t: "check-objectives-resolved" });
}

export function evaluateObjectivesResolved(world: World): void {
  const game = world.game;
  if (!game || game.outcome || game.objectives.length === 0) return;
  if (game.objectives.every((o) => o.status !== "active")) {
    endGameNow(world, "All objectives have been completed or failed");
  }
}

export function addAgentsToCity(world: World, city: CityId, count: number): CityId[] {
  const game = world.game!;
  const loc = game.locations[city];
  const incidentCities: CityId[] = [];
  for (let i = 0; i < count; i++) {
    if (game.outcome) break;
    if (loc.agents >= 3) {
      incidentCities.push(city);
      break;
    }
    if (game.supplies.agents <= 0) {
      endGameNow(world, `Needed to place an agent in ${cityDef(city).name} but agent supply is empty`);
      break;
    }
    loc.agents += 1;
    game.supplies.agents -= 1;
  }
  return incidentCities;
}

export interface IncidentHistory {
  lastSovietCityOnly?: boolean;
  discardOnlyInfectionReport?: boolean;
  lateIncidentCover?: boolean;
  incidentPlacements?: Map<number, string>;
  incidentDetails?: Map<number, string>;
}

export type IncidentOrder = IncidentHistory & { disclosure?: IncidentDisclosure };

function hasCover(player: PlayerState): boolean {
  return !!(player.tempAlias || (player.passport && player.activeAlias));
}

/**
 * Resolves an Incident wave (rulebook p. 14):
 * Places an Incident token in each city in `cities`, scratches cover of players there without a safehouse,
 * draws ONE bottom Threat card to Game End Area and resolves its Incident effect, looping if that triggers
 * further 4th-agent incidents.
 */
export function resolveIncidentWave(world: World, initialCities: CityId[], placed = 0, order: IncidentOrder = {}): void {
  const game = world.game!;
  let wave = [...new Set(initialCities)];

  while (wave.length > 0 && !game.outcome) {
    // 1. Place Incident tokens & apply local cover loss + Recognized liability
    for (let i = placed; i < wave.length; i++) {
      const city = wave[i]!;
      if (game.supplies.incidentOutbreakTokens <= 0) {
        endGameNow(
          world,
          `Needed to place an Incident token in ${cityDef(city).name} but Incident/Outbreak supply is empty`,
        );
        return;
      }
      game.locations[city].incidents += 1;
      game.supplies.incidentOutbreakTokens -= 1;
      game.stats.incidents += 1;

      let coverDue = false;
      const incRegion = cityDef(city).region;
      for (const seat of game.seats) {
        const p = game.players[seat];
        if (p.infiltration || !hasCover(p)) continue;
        if (p.location === city && !game.locations[city].safehouse) {
          coverDue = true;
          queueCoverLoss(world, seat, 1, `Incident in ${cityDef(city).name}`);
        }
        // Liability: RECOGNIZED (if you are in this region, lose a cover whenever an Incident token is added to it)
        if (
          hasLiability(world, seat, "recognized-region") &&
          liabilityRegion(world, seat, "recognized-region") === incRegion &&
          cityDef(p.location).region === incRegion
        ) {
          coverDue = true;
          queueCoverLoss(world, seat, 1, `Recognized liability (Incident in ${pack.regionNames[incRegion]})`);
        }
      }
      // The projection skips private log entries between placements, so only full replay can match by sequence.
      const pause = order.disclosure
        ? order.disclosure.kind === "placement" && order.disclosure.city === city
        : order.incidentPlacements?.get(game.nextSeq) === city || (coverDue && !order.lateIncidentCover);
      if (pause) {
        log(game, { t: "incident-cover", city });
        pushEffect(world, { t: "incident-wave", cities: wave, placed: i + 1 });
        return;
      }
    }
    const alreadyPlaced = placed;
    placed = 0;

    // 2. Draw ONE bottom Threat card (skipping Infection cards? Rulebook: bottom card of Threat deck!
    // Infection cards have no incident effect; if bottom card happens to be an infection card, place in Game End area with no effect.)
    if (game.threatDeck.length === 0) {
      log(game, { t: "note", text: "Threat deck empty; no bottom card to draw for incident effect" });
      return;
    }
    const bottom = popThreatBottom(game)!;
    game.gameEndArea.push(bottom);
    const incident = {
      t: "incident" as const, city: wave[0]!, bottomCard: bottom.id,
      ...(wave.length > 1 && { cities: wave }),
      ...(alreadyPlaced && { alreadyPlaced }),
    };

    if (bottom.kind === "infection") {
      log(game, {
        ...incident,
        infection: { ...bottom },
        title: "INFECTION CARD DRAWN",
        detail: `Bottom card was Infection (${cityDef(bottom.city).name}); placed in Game End area (no incident effect).`,
      });
      return;
    }

    const def = cityDef(bottom.city);
    const eff = def.incidentEffect;
    const nextWave: CityId[] = [];

    switch (eff.kind) {
      case "sleeper-cells": {
        const targets = pack.cities.filter(
          (ct) => ct.region === eff.region && game.locations[ct.id].incidents > 0,
        );
        for (const ct of targets) {
          if (game.outcome) break;
          const inc = addAgentsToCity(world, ct.id, 1);
          nextWave.push(...inc);
        }
        log(game, {
          ...incident,
          title: def.incidentTitle,
          detail: `${def.incidentText} (affected ${targets.map((t) => t.name).join(", ") || "no cities"})`,
        });
        break;
      }
      case "safehouse-compromised": {
        const safehouses = pack.cities
          .filter((ct) => ct.region === eff.region && game.locations[ct.id].safehouse)
          .map((ct) => ct.id);
        if (safehouses.length === 1) {
          game.locations[safehouses[0]!].safehouse = false;
          game.supplies.safehouses += 1;
          log(game, {
            ...incident,
            title: def.incidentTitle,
            detail: `${def.incidentText} (removed safehouse in ${cityDef(safehouses[0]!).name})`,
          });
        } else if (safehouses.length > 1) {
          log(game, {
            ...incident,
            title: def.incidentTitle,
            detail: `${def.incidentText} (choose 1 safehouse in ${pack.regionNames[eff.region]} to remove)`,
          });
          pushDecision(world, {
            t: "remove-safehouse",
            region: eff.region,
            source: `${def.name} (${def.incidentTitle})`,
          });
        } else {
          log(game, {
            ...incident,
            title: def.incidentTitle,
            detail: `${def.incidentText} (no safehouse in ${pack.regionNames[eff.region]})`,
          });
        }
        break;
      }
      case "recognized": {
        const exposed = game.seats.filter(seat => {
          const player = game.players[seat];
          return !player.infiltration && !game.locations[player.location].safehouse &&
            eff.regions.includes(cityDef(player.location).region);
        });
        const describe = (seats: SeatId[]) => `${def.incidentText} (affected: ${seats.join(", ") || "none"})`;
        // A historical recording can pause before an already burned holder's no-op loss leaves the stack.
        const reported = order.incidentDetails?.get(game.nextSeq) === describe(exposed)
          ? exposed : exposed.filter(seat => hasCover(game.players[seat]));
        for (const seat of reported) queueCoverLoss(world, seat, 1, `Incident: ${def.incidentTitle} (${def.name})`);
        log(game, { ...incident, title: def.incidentTitle, detail: describe(reported) });
        break;
      }
      case "teams-compromised": {
        const shifted: string[] = [];
        for (const team of Object.values(game.teams)) {
          if (!team.city) continue;
          if (
            effectiveSurveillance(world, team.city) > 0 &&
            !game.locations[team.city].safehouse
          ) {
            const from = team.city;
            team.city = "washington";
            shifted.push(`${team.id} (${cityDef(from).name} -> Washington)`);
            log(game, {
              t: "team-move",
              team: team.id,
              from,
              to: "washington",
              by: "teams-compromised",
            });
            if (hasRule(world.campaign, "K") && isTeamActive(team) && game.locations.washington.pursuit) {
              game.locations.washington.pursuit = false;
              game.supplies.pursuitTokens += 1;
              if (!order.disclosure) checkAndCompletePursuitObjective(world, game.active);
            }
          }
        }
        log(game, {
          ...incident,
          title: def.incidentTitle,
          detail: `${def.incidentText} (shifted: ${shifted.join(", ") || "none"})`,
        });
        break;
      }
    }

    wave = [...new Set(nextWave)];
  }
}

export type IncidentDisclosure =
  | { kind: "placement"; city: CityId }
  | { kind: "empty" }
  | { kind: "bottom"; card: string }
  | { kind: "temporary"; seat: SeatId; source: string };

// Replay only the physical part of the wave, leaving the next scratch or Pursuit reading with the conductor.
export function revealIncident(world: World, step: IncidentDisclosure): void {
  if (step.kind === "temporary") {
    scratchOneCoverNow(world, step.seat, step.source);
    return;
  }
  while (peekFrame(world.stack)?.t === "scratch-cover") popFrame(world.stack);
  const frame = peekFrame(world.stack);
  const game = world.game!;
  const start = game.nextSeq;
  const order = { disclosure: step };
  withFrameScope(world.stack, () => {
    if (frame?.t === "wait-draw-threat") drawOneThreatCard(world, order);
    else if (frame?.t === "decide" && frame.decision.t === "escalation" && frame.decision.step === "add-agents") {
      popFrame(world.stack);
      advanceEscalationStep(world, frame.decision, order);
    } else if (frame?.t === "incident-wave") {
      popFrame(world.stack);
      resolveIncidentWave(world, frame.cities, frame.placed, order);
    } else throw new Error("No Incident to disclose");
  });
  if (step.kind === "placement") {
    const entry = game.log.at(-1);
    if (entry?.t !== "incident-cover" || entry.city !== step.city) throw new Error("Incident placement does not match its cover loss");
  } else {
    const drawn = game.log.findLast(e => e.t === "incident" && e.seq >= start);
    if (step.kind === "empty") {
      if (drawn || game.threatDeck.length) throw new Error("Incident expected an empty Threat deck");
    } else if (drawn?.t !== "incident" || drawn.bottomCard !== step.card) {
      throw new Error("Incident does not match its bottom card");
    }
  }
}

/** Places 1 Disease cube in `city`, or resolves Outbreak + Chain Reaction Outbreaks (Rules Y, Z, AA). */
export function resolveDiseaseInfection(
  world: World,
  originCity: CityId,
  report?: (effect: string) => void,
): void {
  const game = world.game!;
  if (game.locations[originCity].diseaseCubes < 3) {
    if (game.supplies.diseaseCubes <= 0) {
      report?.("Disease cube supply empty");
      endGameNow(
        world,
        `Needed to add a Disease cube in ${cityDef(originCity).name} but Disease cube supply is empty`,
      );
      return;
    }
    game.locations[originCity].diseaseCubes += 1;
    game.supplies.diseaseCubes -= 1;
    report?.("+1 Disease cube");
    return;
  }

  // Outbreak + BFS chain reactions (Rule Z: each city may outbreak at most once per Infection card)
  const outbroken = new Set<CityId>([originCity]);
  const queue: { city: CityId; chain: boolean }[] = [{ city: originCity, chain: false }];

  while (queue.length > 0 && !game.outcome) {
    const { city, chain } = queue.shift()!;
    if (game.supplies.incidentOutbreakTokens <= 0) {
      if (!chain) report?.("Outbreak token supply empty");
      endGameNow(
        world,
        `Needed to place an Outbreak token in ${cityDef(city).name} but Incident/Outbreak supply is empty`,
      );
      return;
    }
    game.locations[city].outbreaks += 1;
    game.supplies.incidentOutbreakTokens -= 1;
    game.stats.outbreaks += 1;
    if (!chain) report?.("Outbreak");
    log(game, { t: "outbreak", city, chain });

    for (const neighbor of cityDef(city).connections) {
      if (outbroken.has(neighbor)) continue;
      if (game.locations[neighbor].diseaseCubes >= 3) {
        outbroken.add(neighbor);
        queue.push({ city: neighbor, chain: true });
      } else {
        if (game.supplies.diseaseCubes <= 0) {
          endGameNow(
            world,
            `Needed to add a Disease cube in ${cityDef(neighbor).name} during outbreak in ${cityDef(city).name}, but Disease cube supply is empty`,
          );
          return;
        }
        game.locations[neighbor].diseaseCubes += 1;
        game.supplies.diseaseCubes -= 1;
      }
    }
  }
}

export function createGame(world: World, seating: SeatingInput[], assignedTemporaries = false): void {
  const c = world.campaign;
  const prologueRestore = c.month === 0 ? (JSON.parse(JSON.stringify(c)) as typeof c) : null;

  const seats = seating.map((s) => s.seat);
  const locations = Object.fromEntries(
    pack.cities.map((city): [CityId, GameCity] => [
      city.id,
      {
        agents: 0,
        diseaseCubes: 0,
        safehouse: c.cities[city.id].permanentSafehouse,
        incidents: 0,
        outbreaks: 0,
        pursuit: false,
      },
    ]),
  ) as Record<CityId, GameCity>;

  const permanentSafehouseCount = Object.values(locations).filter((l) => l.safehouse).length;

  const teams: Record<TeamId, TeamPiece> = {};
  for (const aff of pack.affiliations) {
    for (let i = 1; i <= pack.supplies.teamsPerAffiliation; i++) {
      const id = `${aff}-${i}`;
      teams[id] = { id, affiliation: aff, city: null };
    }
  }

  const players = Object.fromEntries(
    seating.map(({ seat, passport }, idx): [SeatId, PlayerState] => {
      const prologueTemp =
        assignedTemporaries && c.month === 0
          ? pack.occupations.filter((o) => o.affiliation === "allied")[idx]!.id
          : null;
      return [
        seat,
        {
          seat,
          passport: c.month === 0 ? null : passport,
          activeAlias: null,
          tempAlias: prologueTemp,
          needsTempAlias: false,
          location: "washington",
          infiltration: null,
          hand: [],
          actionTokens: 0,
          usedThisTurn: [],
        },
      ];
    }),
  ) as Record<SeatId, PlayerState>;

  const game: Game = {
    seats,
    players,
    active: seats[0]!,
    turn: 1,
    actionsLeft: 4,
    coverOfDarknessActive: false,
    ignoredRestrictionsThisTurn: [],
    openingThreatsLeft: 9,
    threatsLeft: 0,
    threatsDrawnThisTurn: 0,
    skipThreat: false,
    threatLevelIndex: 0,
    locations,
    teams,
    checkpoints: [],
    satellites: [],
    removedSatellites: 0,
    supplies: {
      agents: pack.supplies.agents,
      incidentOutbreakTokens: pack.supplies.incidentOutbreakTokens,
      diseaseCubes: c.diseaseCubeSupplyMax,
      safehouses: pack.supplies.safehouses - permanentSafehouseCount,
      actionTokens: hasRule(c, "E") ? pack.supplies.actionTokens : 0,
      pursuitTokens: hasRule(c, "K") ? pack.supplies.pursuitTokens : 0,
      checkpointTokens: hasRule(c, "N") ? pack.supplies.checkpointTokens : 0,
      satellites: hasRule(c, "D") ? pack.supplies.satellites : 0,
      symptoms: hasRule(c, "H") ? [...pack.symptomNames] : [],
    },
    playerCards: {},
    playerDeck: [],
    playerDeckPiles: [],
    playerDiscard: [],
    threatDeck: [],
    threatStrataSizes: [],
    threatDiscard: [],
    gameEndArea: [],
    pickedEvents: [],
    discretionaryCheckedThisGame: 0,
    aliasesChosen: [],
    objectives: [],
    activeRestrictions: [...c.restrictions],
    infiltrationSites: {},
    loadingDockVisitsThisGame: 0,
    stats: { incidents: 0, outbreaks: 0, escalations: 0 },
    outcome: null,
    upkeep: null,
    log: [],
    nextSeq: 1,
    prologueRestore,
  };

  world.game = game;
  log(game, {
    t: "note",
    text: `Starting ${pack.monthNames[c.month]}${c.month > 0 ? ` (Attempt ${c.attempt})` : ""} with ${seats.length} players (Funding ${c.funding})`,
  });
}

/** Step 1 of Setup: apply any deferred Door 24 placements and read the month's Legacy Deck cards. */
export function runLegacySetupStep(world: World, resume = false): void {
  if (resume) return readLegacySetup(world, true);
  const c = world.campaign;
  if (c.door24CounterSurvPending) {
    const remaining = c.door24CounterSurvPending;
    c.door24CounterSurvPending = 0;
    if (offerCounterSurveillance(world, remaining)) {
      pushEffect(world, { t: "read-legacy-setup" });
      return;
    }
  }
  readLegacySetup(world);
}

/**
 * Runs once `setup.legacy` decisions are cleared, transitioning into `setup.threat`:
 * - Initializes Threat deck (48 shuffled city cards)
 * - Places Pursuit objective starting token
 * - Initializes Infiltration site security tokens (shared shuffled pool of 9 or 30 tokens)
 * - Default picks first `funding` unlocked Events for `setup.events`
 */
export function prepareThreatAndBoardSetup(world: World, earlyInfections = false): void {
  const c = world.campaign;
  const game = world.game!;

  // Sync supplies that might have unlocked during setup.legacy
  game.supplies.diseaseCubes = c.diseaseCubeSupplyMax;
  if (hasRule(c, "E")) game.supplies.actionTokens = pack.supplies.actionTokens;
  if (hasRule(c, "K")) {
    game.supplies.pursuitTokens = pack.supplies.pursuitTokens - Object.values(game.locations).filter(loc => loc.pursuit).length;
  }
  if (hasRule(c, "N")) game.supplies.checkpointTokens = pack.supplies.checkpointTokens - game.checkpoints.length;
  if (hasRule(c, "D")) game.supplies.satellites = pack.supplies.satellites;
  if (hasRule(c, "H")) game.supplies.symptoms = [...pack.symptomNames];
  game.activeRestrictions = [...c.restrictions];

  // Threat deck: 48 city Threat cards, shuffled
  const cityThreats: ThreatCard[] = pack.cities.map((ct) => ({
    id: `threat-${ct.id}`,
    kind: "city",
    city: ct.id,
  }));
  game.threatDeck = shuffle(c.rng, cityThreats);
  game.threatStrataSizes = game.threatDeck.length > 0 ? [game.threatDeck.length] : [];
  game.threatDiscard = [];
  game.openingThreatsLeft = 9;

  if (earlyInfections) {
    placeOpeningInfections(world);
    if (game.outcome) return;
  }
  prepareObjectives(world);

  // Default event selection equal to funding
  const count = Math.min(c.funding, c.unlockedEvents.length);
  game.pickedEvents = c.unlockedEvents.slice(0, count);
}

function sameSecuritySymbol(a: SecuritySymbol, b: SecuritySymbol): boolean {
  if (a.kind === "keypad") return b.kind === a.kind && a.value === b.value;
  if (a.kind === "region") return b.kind === a.kind && a.region === b.region;
  return b.kind === a.kind && a.affiliation === b.affiliation;
}

// Sealed November sets up its first two objectives as they arrive. A retry restores them together.
export function prepareObjectives(world: World): void {
  const c = world.campaign;
  const game = world.game!;
  // Pursuit objectives: place starting Pursuit token (unless already completed on attempt 1)
  for (const obj of game.objectives) {
    if (obj.kind === "pursuit" && obj.status === "active" && obj.pursuitStartCity) {
      if (!game.locations[obj.pursuitStartCity].pursuit && game.supplies.pursuitTokens > 0) {
        game.locations[obj.pursuitStartCity].pursuit = true;
        game.supplies.pursuitTokens -= 1;
        log(game, {
          t: "pursuit",
          detail: `Placed starting Pursuit token in ${cityDef(obj.pursuitStartCity).name}`,
        });
      }
    }
  }

  // Infiltration sites: build shared shuffled Security token pool (9 from Box 0006 + 21 from Box 0003)
  const newSites: InfiltrationSiteId[] = [];
  for (const obj of game.objectives) {
    if (
      obj.status === "active" &&
      obj.kind === "infiltration" &&
      obj.infiltrationSite &&
      !game.infiltrationSites[obj.infiltrationSite] &&
      !newSites.includes(obj.infiltrationSite)
    ) {
      newSites.push(obj.infiltrationSite);
    }
  }
  // Once PEARL is opened (month >= 9), PEARL is always infiltrateable even if only for side rooms/Loading Dock
  if (c.openedBoxes.includes("0003") && !game.infiltrationSites.pearl && !newSites.includes("pearl")) {
    newSites.push("pearl");
  }
  if (newSites.length > 0) {
    const rawPool: SecuritySymbol[] = [
      ...pack.box0006Tokens,
      ...(c.openedBoxes.includes("0003") ? pack.box0003Tokens : []),
    ];
    for (const site of Object.values(game.infiltrationSites)) {
      for (const { symbol } of site.tokens) {
        const index = rawPool.findIndex(s => sameSecuritySymbol(s, symbol));
        if (index === -1) throw new Error("Placed Security token missing from the shared pool");
        rawPool.splice(index, 1);
      }
    }
    const tokenPool = shuffle(c.rng, rawPool);
    let cursor = 0;
    for (const siteId of newSites) {
      const siteDef = pack.sites[siteId];
      const placed: ActiveInfiltrationSite["tokens"] = [];
      for (const edge of siteDef.edges) {
        for (let slot = 0; slot < edge.securitySlots; slot++) {
          const sym = tokenPool[cursor++];
          if (!sym) throw new Error(`Security token pool exhausted while setting up ${siteId}`);
          placed.push({
            id: `${siteId}:${edge.id}:${slot}`,
            edgeId: edge.id,
            slotIndex: slot,
            symbol: sym,
            revealed: false,
          });
        }
      }
      game.infiltrationSites[siteId] = { site: siteId, tokens: placed };
    }
  }

  // Sabik branch November special setup bonuses (apply whenever objective is active, including Attempt 2):
  // sealed-11-03: immediately turn over 4 Security tokens in PEARL
  if (
    game.objectives.some((o) => o.cardCode === "sealed-11-03" && o.status === "active") &&
    newSites.includes("pearl")
  ) {
    pushDecision(world, {
      t: "reveal-pearl-tokens",
      seat: game.seats[0]!,
      remaining: 4,
      source: codedLegacyDrafts.has(world)
        ? "Legacy sealed-11-03 (Sabik's PEARL Intel)" : "Sabik's PEARL Intel",
    });
  }
  // sealed-11-04: immediately place 1 Checkpoint token on the board
  if (!game.checkpoints.length && game.objectives.some((o) => o.cardCode === "sealed-11-04" && o.status === "active")) {
    pushDecision(world, {
      t: "place-free-checkpoint",
      seat: game.seats[0]!,
      source: codedLegacyDrafts.has(world)
        ? "Legacy sealed-11-04 (Sabik's Australian Contact)" : "Sabik's Australian Contact",
    });
  }
}

function placeOpeningInfections(world: World) {
  const { campaign: c, game } = world;
  // Restored tables can already have the cards and starting cubes from pre-step-5 setup.
  if (!game || game.threatDiscard.some(card => card.kind === "infection")) return;
  // Rule B: Add all named Infection cards faceup to Threat discard pile
  if (hasRule(c, "B") && c.infectionCards.length > 0) {
    for (const inf of c.infectionCards) {
      game.threatDiscard.push({
        id: inf.id,
        kind: "infection",
        infectionId: inf.id,
        city: inf.city,
        startingIntensity: inf.startingIntensity,
      });
    }
    log(game, {
      t: "note",
      text: `Rule B setup: added ${c.infectionCards.length} Infection card(s) faceup to Threat discard (${c.infectionCards.map((inf) => cityDef(inf.city).name).join(", ")})`,
    });
  }

  // Rule C: Add Disease cubes to cities with a starting intensity
  if (hasRule(c, "C")) {
    const seeded: string[] = [];
    for (const inf of c.infectionCards) {
      if (inf.startingIntensity <= 0) continue;
      for (let i = 0; i < inf.startingIntensity; i++) {
        if (game.supplies.diseaseCubes <= 0) {
          endGameNow(world, `Ran out of Disease cubes during starting intensity setup in ${cityDef(inf.city).name}`);
          return;
        }
        game.locations[inf.city].diseaseCubes += 1;
        game.supplies.diseaseCubes -= 1;
      }
      seeded.push(`${cityDef(inf.city).name}(+${inf.startingIntensity})`);
    }
    if (seeded.length > 0) {
      log(game, {
        t: "note",
        text: `Rule C setup: placed starting-intensity Disease cubes in ${seeded.join(", ")}`,
      });
    }
  }
}

/** Flips 1 of the 9 opening Threat cards (3×3 agents, 3×2 agents, 3×1 agent). */
export function flipOpeningThreat(world: World, recordedEffect?: string): void {
  const game = world.game!;
  if (game.openingThreatsLeft <= 0 || game.outcome) return;
  const idx = 9 - game.openingThreatsLeft; // 0..8
  const agentsToAdd = idx < 3 ? 3 : idx < 6 ? 2 : 1;
  const card = popThreatTop(game)!;
  game.threatDiscard.push(card);
  game.openingThreatsLeft -= 1;

  if (card.kind === "city") {
    const before = game.supplies.agents;
    addAgentsToCity(world, card.city, agentsToAdd);
    const placed = before - game.supplies.agents;
    const requested = `opening setup: +${agentsToAdd} agent(s)`;
    log(game, {
      t: "threat",
      card: card.id,
      city: card.city,
      effect: recordedEffect === requested ? requested : `opening setup: +${placed} agent(s)`,
    });
  }
  if (!game.openingThreatsLeft && !game.outcome) placeOpeningInfections(world);
}

function drawTrial(world: World, objective: ActiveObjective, reserved: Set<CardId>): void {
  if (objective.kind !== "disrupt-trial" || objective.status !== "active" || objective.trialCardIds.length) return;
  const { trialRegion, trialCount } = objective;
  const pool = pack.cities.filter(city => city.region === trialRegion && !reserved.has(`city:${city.id}`));
  if (!trialRegion || !trialCount || pool.length < trialCount) throw new Error(`Invalid trial setup for ${objective.id}`);
  const picked = shuffle(world.campaign.rng, pool).slice(0, trialCount);
  dealTrialCities(world.game!, objective, picked.map(city => city.id));
  for (const id of objective.trialCardIds) reserved.add(id);
}

export function dealTrialCities(game: Game, objective: ActiveObjective, cities: CityId[]): void {
  if (objective.trialCardIds.length || cities.length !== objective.trialCount) throw new Error(`Invalid trial deal for ${objective.id}`);
  objective.trialCardIds = cities.map(city => {
    const id = `city:${city}`;
    game.playerCards[id] ??= { id, kind: "city", city };
    return id;
  });
  log(game, {
    t: "note",
    text: `Trial cities for ${objective.title}: ${cities.map(city => cityDef(city).name).join(", ")}`,
  });
}

export function prepareTrialCities(world: World, start = 0): void {
  if (!world.game || !world.stack.some(frame => frame.t === "setup-player-deck")) return;
  const reserved = new Set(world.game.objectives.flatMap(o => o.trialCardIds));
  for (const objective of world.game.objectives.slice(start)) drawTrial(world, objective, reserved);
}

/**
 * Steps 7–9 & 11 of Setup:
 * - Removes objective target/trial City cards from the 48 City cards
 * - Adds chosen Events (+ Discretionary Budget extras) and Relapse (if in deck)
 * - Shuffles & deals starting hands (2p=4, 3p=3, 4p=2)
 * - Splits remaining cards into 5 piles (smaller piles on the right), shuffles 1 Escalation into each
 * - Adds Satellite cards (Rule D) into piles starting from the right
 * - Stacks left-to-right into `playerDeck`
 * - Leaves temporary or multiple surviving identities for the players to choose
 */
export function setupPlayerDeck(world: World, { assignedTemporaries, earlyFirstPlayer }: {
  assignedTemporaries?: boolean;
  earlyFirstPlayer?: boolean;
} = {}): void {
  const c = world.campaign;
  const game = world.game!;

  // Consume checked Discretionary Budget boxes
  if (game.discretionaryCheckedThisGame > 0 && c.discretionaryBudgetBoxesLeft !== null) {
    const before = c.discretionaryBudgetBoxesLeft;
    c.discretionaryBudgetBoxesLeft = Math.max(
      0,
      c.discretionaryBudgetBoxesLeft - game.discretionaryCheckedThisGame,
    );
    const remaining = c.discretionaryBudgetBoxesLeft;
    if (c.discretionaryBudgetBoxesLeft === 0) c.discretionaryBudgetBoxesLeft = null;
    log(game, {
      t: "note",
      text: `Discretionary Budget: checked ${game.discretionaryCheckedThisGame} box(es) (${before} → ${remaining} left${remaining === 0 ? "; card destroyed" : ""})`,
    });
  }

  // Create the 48 City Player cards
  const cityCardIdByCity = {} as Record<CityId, CardId>;
  const availableCityCardIds: CardId[] = [];
  for (const ct of pack.cities) {
    const id = `city:${ct.id}`;
    game.playerCards[id] ??= { id, kind: "city", city: ct.id };
    cityCardIdByCity[ct.id] = id;
    availableCityCardIds.push(id);
  }

  const removedIds = new Set(game.objectives.flatMap(o => o.trialCardIds));

  // Older recordings drew trials in objective order alongside hidden targets.
  for (const obj of game.objectives) {
    if (obj.status !== "active") continue;
    if (obj.kind === "unknown-city") {
      const pool = eligibleCitiesForUnknownObjective(world, obj).filter(
        (cid) => !removedIds.has(cityCardIdByCity[cid]),
      );
      if (pool.length === 0) {
        // Edge case: e.g. Dec Stop LION'S TOOTH with 0 Control Centers (impossible in real play, safe fallback)
        const fallback = pack.cities.filter((ct) => !removedIds.has(cityCardIdByCity[ct.id])).map((ct) => ct.id);
        const picked = shuffle(c.rng, fallback)[0]!;
        const cardId = cityCardIdByCity[picked];
        removedIds.add(cardId);
        obj.hiddenCardId = cardId;
      } else {
        const picked = shuffle(c.rng, pool)[0]!;
        const cardId = cityCardIdByCity[picked];
        removedIds.add(cardId);
        obj.hiddenCardId = cardId;
      }
    } else {
      drawTrial(world, obj, removedIds);
    }
  }

  // Remaining City cards + picked Event cards + Relapse (if active)
  const deckCards: CardId[] = availableCityCardIds.filter((id) => !removedIds.has(id));
  for (const ev of game.pickedEvents) {
    const id = `event:${ev}`;
    game.playerCards[id] = { id, kind: "event", event: ev };
    deckCards.push(id);
  }
  if (c.relapseInDeck) {
    const id = "relapse-09-11";
    game.playerCards[id] = { id, kind: "relapse" };
    deckCards.push(id);
  }

  const shuffled = shuffle(c.rng, deckCards);
  const handSize = game.seats.length === 2 ? 4 : game.seats.length === 3 ? 3 : 2;
  let relapseDealt = false;

  for (const seat of game.seats) {
    let dealt = 0;
    while (dealt < handSize && shuffled.length > 0) {
      const cardId = shuffled.shift()!;
      const card = game.playerCards[cardId]!;
      if (card.kind === "relapse") {
        relapseDealt = true;
        game.playerDiscard.push(cardId);
      } else {
        game.players[seat].hand.push(cardId);
        if (card.kind === "city") markUnknownElimination(world, card.city);
        dealt += 1;
      }
    }
  }

  if (relapseDealt) {
    triggerRelapse(world, "dealt during setup");
  }

  // Divide remaining cards into 5 piles as equal as possible, smaller piles toward the right
  const baseSize = Math.floor(shuffled.length / 5);
  const extra = shuffled.length % 5;
  const piles: CardId[][] = [];
  let cursor = 0;
  for (let p = 0; p < 5; p++) {
    const size = baseSize + (p < extra ? 1 : 0);
    piles.push(shuffled.slice(cursor, cursor + size));
    cursor += size;
  }

  // Shuffle 1 Escalation card into each of the 5 piles
  for (let p = 0; p < 5; p++) {
    const escId = `escalation-${p + 1}`;
    game.playerCards[escId] = { id: escId, kind: "escalation" };
    piles[p]!.push(escId);
  }

  // Rule D: Add Satellite cards to piles starting from the right (pile index 4 down to 0)
  if (hasRule(c, "D")) {
    game.satellitePool = eligibleSatelliteRegions(c);
    const satRegions = shuffle(c.rng, [...game.satellitePool]).slice(0, 5);
    for (let i = 0; i < satRegions.length; i++) {
      const region = satRegions[i]!;
      const satId = `satellite:${region}`;
      game.playerCards[satId] = { id: satId, kind: "satellite", region };
      const pileIdx = 4 - i;
      piles[pileIdx]!.push(satId);
    }
  }

  // Shuffle each pile independently and stack left (0) on top to right (4) on bottom
  const shuffledPiles = piles.map((pile) => shuffle(c.rng, pile));
  game.playerDeck = shuffledPiles.flat();
  game.playerDeckPiles = shuffledPiles
    .filter((pile) => pile.length > 0)
    .map((pile) => ({
      size: pile.length,
      escalations: pile.filter((id) => game.playerCards[id]?.kind === "escalation").length,
      satellites: pile.filter((id) => game.playerCards[id]?.kind === "satellite").length,
    }));

  game.aliasesChosen = [];
  for (const seat of game.seats) {
    const player = game.players[seat];
    if (player.tempAlias) {
      game.aliasesChosen.push(seat);
      continue;
    }
    const choices = player.passport ? createdUnburnedAliases(c, player.passport) : [];
    if (choices.length === 0) {
      player.passport = null;
      player.activeAlias = null;
      if (assignedTemporaries) {
        player.tempAlias = availableTempAliases(game)[0]!;
        game.aliasesChosen.push(seat);
      }
    } else if (choices.length === 1) {
      player.activeAlias = choices[0]!;
      game.aliasesChosen.push(seat);
    }
  }
  if (allAliasesChosen(world) || (earlyFirstPlayer && c.month !== 0)) chooseFirstPlayer(world);
  else if (c.month !== 0) game.firstPlayerPending = true;
}

function chooseFirstPlayer(world: World): void {
  const game = world.game!;
  game.active = game.seats[nextInt(world.campaign.rng, game.seats.length)]!;
}

export function allAliasesChosen(world: World): boolean {
  const game = world.game;
  if (!game) return false;
  return game.seats.every((s) => game.aliasesChosen.includes(s));
}

export type StartingAlias =
  | { affiliation: Affiliation; temporary?: never }
  | { temporary: OccupationId | null; affiliation?: never };

export function chooseStartingAlias(world: World, seat: SeatId, choice: StartingAlias): void {
  const game = world.game!;
  const player = game.players[seat];
  if (choice.temporary === undefined) player.activeAlias = choice.affiliation;
  else player.tempAlias = choice.temporary;
  if (choice.temporary === null) {
    game.aliasesChosen = game.aliasesChosen.filter(s => s !== seat);
    return;
  }
  if (!game.aliasesChosen.includes(seat)) game.aliasesChosen.push(seat);
  // Older mid-deal campaign saves already drew the first player. Training always draws after the last claim.
  if ((game.firstPlayerPending || world.campaign.month === 0) && allAliasesChosen(world)) {
    delete game.firstPlayerPending;
    chooseFirstPlayer(world);
  }
}

export function surveillanceAtTurnStart(world: World): number {
  const game = world.game!;
  const player = game.players[game.active];
  if (player.infiltration || game.locations[player.location].safehouse) return 0;
  return effectiveSurveillance(world, player.location);
}

export const roomCoverRisks = {
  greenhouse: [2, `Mop Up in ${pack.roomById["pearl-greenhouse"].name}`],
  holdingCells: [3, "PEARL Holding Cells"],
  briefingRoom: [2, "Langley Briefing Room"],
} as const;

export function surveillanceRisk(world: World): [number, string] {
  const game = world.game!;
  const location = game.players[game.active].location;
  return [surveillanceAtTurnStart(world), `Surveillance in ${cityDef(location).name}`];
}

export function turnTokenGrants(world: World, seat: SeatId, available: number) {
  const player = world.game!.players[seat];
  const technician = currentOccupation(world, seat) === "plastics-technician" ? Math.min(1, available) : 0;
  const doctor = findAsset(world, seat, "dr-robert");
  const robert = doctor?.city === player.location && !player.infiltration ? Math.min(2, available - technician) : 0;
  return { technician, robert };
}

/** Step 1 of Player Turn: Check Surveillance (+ start-of-turn Plastics Technician / Dr. Robert / burned Temp Alias). */
export function runCheckSurveillance(world: World): void {
  const game = world.game!;
  const seat = game.active;
  const player = game.players[seat];

  if (player.needsTempAlias) {
    pushDecision(world, { t: "pick-temp-alias", seat });
    return;
  }

  log(game, { t: "turn", turn: game.turn, seat });

  const { technician, robert } = turnTokenGrants(world, seat, game.supplies.actionTokens);
  if (technician) {
    giveActionTokens(game, seat, technician);
    log(game, { t: "note", text: `Plastics Technician gained ${technician} Action token` });
  }
  if (robert) {
    giveActionTokens(game, seat, robert);
    log(game, { t: "note", text: `Dr. Robert granted ${robert} Action token(s)` });
  }

  queueCoverLoss(world, seat, ...surveillanceRisk(world));
}

/** Step 3 of Player Turn: Mop Up! */
export function runMopUp(world: World): void {
  const game = world.game!;
  const seat = game.active;
  const player = game.players[seat];

  // 1. Remove ALL agents in every city containing an active team
  for (const city of pack.cities) {
    const loc = game.locations[city.id];
    if (loc.agents > 0 && activeTeamsInCity(game, city.id).length > 0) {
      game.supplies.agents += loc.agents;
      log(game, {
        t: "note",
        text: `Mop Up: active team removed ${loc.agents} agent(s) in ${city.name}`,
      });
      loc.agents = 0;
    }
  }

  // 2. Room Mop Up cover-scratch penalties (before Get Out shifts pawn out!)
  if (player.infiltration) {
    const room = player.infiltration.room;
    if (room === "ss-front-room" || room === "pearl-gatehouse" || room === "pearl-barracks") {
      queueCoverLoss(world, seat, 1, `Mop Up in ${pack.roomById[room].name}`);
    } else if (room === "pearl-greenhouse") {
      queueCoverLoss(world, seat, ...roomCoverRisks.greenhouse);
    }
    // 3. Rule V (Get Out!): shift pawn back to Infiltration city (no Symptom cards!)
    const siteCity = pack.sites[player.infiltration.site].city;
    player.infiltration = null;
    player.location = siteCity;
    log(game, {
      t: "note",
      text: `Get Out! shifted ${seat} back to ${cityDef(siteCity).name}`,
    });
  }

  // 4. Rule E: discard down to 3 Action tokens at end of Mop Up
  if (player.actionTokens > 3) {
    const excess = player.actionTokens - 3;
    player.actionTokens = 3;
    game.supplies.actionTokens += excess;
    log(game, { t: "note", text: `${seat} discarded ${excess} excess Action token(s) down to 3` });
  }
}

function triggerRelapse(world: World, when: string, deferHandLimit = false): void {
  const game = world.game!;
  log(game, { t: "note", text: `RELAPSE triggered (${when})!` });
  for (const seat of game.seats) {
    const p = game.players[seat];
    if (!p.passport) continue;
    const count = world.campaign.passports[p.passport].chronicInfections * 2;
    giveSymptoms(world, seat, count, "Relapse");
  }
  if (!deferHandLimit) ensureHandLimitDecisions(world);
}

export function revealFirstPlayerCard(world: World) {
  const game = world.game!;
  game.firstDraw = shiftPlayerDeckCard(game)!;
  log(game, { t: "draw", seat: game.active, cards: [game.firstDraw] });
}

// Both reveals resolve together. A Satellite in the second slot still precedes an Escalation in the first.
export function drawTwoPlayerCards(world: World, earlyDiscard = false): void {
  const game = world.game!;
  const seat = game.active;
  if (game.playerDeck.length < (game.firstDraw ? 1 : 2)) {
    endGameNow(world, "Cannot draw 2 Player cards — Player deck exhausted");
    return;
  }

  const drawn = [game.firstDraw ?? shiftPlayerDeckCard(game)!, shiftPlayerDeckCard(game)!];
  log(game, { t: "draw", seat, cards: game.firstDraw ? drawn.slice(1) : drawn });
  delete game.firstDraw;

  const satellites: RegionId[] = [];
  const escalations: CardId[] = [];
  let relapseCount = 0;
  const drawnCities: CityId[] = [];

  for (const cardId of drawn) {
    const card = game.playerCards[cardId]!;
    if (card.kind === "satellite") {
      satellites.push(card.region);
      game.playerDiscard.push(cardId);
    } else if (card.kind === "escalation") {
      escalations.push(cardId);
      if (earlyDiscard) game.playerDiscard.push(cardId);
    } else if (card.kind === "relapse") {
      relapseCount += 1;
      game.playerDiscard.push(cardId);
    } else {
      game.players[seat].hand.push(cardId);
      if (card.kind === "city") {
        drawnCities.push(card.city);
        markUnknownElimination(world, card.city);
      }
    }
  }

  // Rule W: Resolve Satellite cards FIRST before Escalations!
  for (const region of satellites) {
    if (!game.satellites.includes(region) && game.supplies.satellites > 0) {
      game.satellites.push(region);
      game.supplies.satellites -= 1;
      log(game, { t: "satellite", region, action: "launched" });
    }
  }

  // Resolve Relapse if drawn (hand limit runs via the stack's `check-hand-limit` frame after any Escalations)
  for (let i = 0; i < relapseCount; i++) {
    triggerRelapse(world, "drawn from Player deck", escalations.length > 0);
  }

  // Monitored liabilities: if you draw 2 City cards of matching affiliation at end of turn, lose 1 cover
  if (drawnCities.length === 2) {
    const a1 = cityDef(drawnCities[0]!).affiliation;
    const a2 = cityDef(drawnCities[1]!).affiliation;
    if (a1 === a2) {
      const libMap = {
        soviet: "monitored-soviet",
        neutral: "monitored-neutral",
        allied: "monitored-allied",
      } as const;
      if (hasLiability(world, seat, libMap[a1])) {
        queueCoverLoss(world, seat, 1, `Monitored (${a1}) liability`);
      }
    }
  }

  // Queue Escalations directly on `world.stack` above `check-hand-limit` (rulebook p. 15)
  if (escalations.length > 0) {
    const frames: EffectFrame[] = [];
    for (let k = escalations.length; k >= 1; k--) {
      frames.push({
        t: "decide",
        decision: { t: "escalation", step: "increase", escalationsLeft: k },
      });
    }
    if (!earlyDiscard) {
      game.escalationsInPlay = escalations;
      frames.push({ t: "discard-escalations" });
    }
    pushEffect(world, ...frames);
  }
}

/** Resolves one popped Escalation step and emits the next step (leaving Intensify open to Counter-Intelligence). */
export function advanceEscalationStep(
  world: World,
  dec: Extract<Decision, { t: "escalation" }>,
  order: IncidentOrder = {},
): void {
  const game = world.game!;

  if (dec.step === "increase") {
    game.stats.escalations += 1;
    if (game.threatLevelIndex < pack.threatTrack.length - 1) {
      game.threatLevelIndex += 1;
    }
    const level = pack.threatTrack[game.threatLevelIndex]!;
    log(game, {
      t: "escalation",
      step: "increase",
      detail: `Threat Level marker advanced to slot ${game.threatLevelIndex + 1}/${pack.threatTrack.length} (Threat Level ${level})`,
    });
    pushDecision(world, {
      t: "escalation",
      step: "add-agents",
      escalationsLeft: dec.escalationsLeft,
    });
    return;
  }

  if (dec.step === "add-agents") {
    if (game.threatDeck.length === 0) {
      log(game, { t: "escalation", step: "add-agents", detail: "Threat deck empty" });
      pushDecision(world, {
        t: "escalation",
        step: "intensify",
        escalationsLeft: dec.escalationsLeft,
      });
      return;
    }
    const bottom = popThreatBottom(game)!;
    game.threatDiscard.push(bottom);
    if (bottom.kind === "city") {
      const loc = game.locations[bottom.city];
      let added = 0;
      let incidentTriggered = false;
      for (let i = 0; i < 3; i++) {
        if (game.outcome) break;
        if (loc.agents >= 3) {
          incidentTriggered = true;
          break;
        }
        if (game.supplies.agents <= 0) {
          log(game, {
            t: "escalation",
            step: "add-agents",
            detail: `Bottom Threat card ${cityDef(bottom.city).name}: +${added} agent(s) (agent supply empty)`,
          });
          endGameNow(
            world,
            `Needed to place an agent in ${cityDef(bottom.city).name} during Escalation but supply is empty`,
          );
          return;
        }
        loc.agents += 1;
        game.supplies.agents -= 1;
        added += 1;
      }
      log(game, {
        t: "escalation",
        step: "add-agents",
        detail: `Bottom Threat card ${cityDef(bottom.city).name}: +${added} agent(s)${incidentTriggered ? " + INCIDENT" : ""}`,
      });
      if (incidentTriggered) {
        resolveIncidentWave(world, [bottom.city], 0, order);
      }
      if (!game.outcome) {
        pushDecision(world, {
          t: "escalation",
          step: "intensify",
          escalationsLeft: dec.escalationsLeft,
          drawnBottomCity: bottom.city,
        });
      }
    } else {
      const city = cityDef(bottom.city).name;
      resolveDiseaseInfection(world, bottom.city, effect => {
        log(game, {
          t: "escalation",
          step: "add-agents",
          detail: order.discardOnlyInfectionReport
            ? `Bottom card was Infection (${city}); placed in Threat discard`
            : `Bottom Infection · ${city} · ${effect} · Threat discard`,
        });
      });
      if (!game.outcome) {
        pushDecision(world, {
          t: "escalation",
          step: "intensify",
          escalationsLeft: dec.escalationsLeft,
        });
      }
    }
    return;
  }

  if (dec.step === "intensify") {
    const intensified = intensifiedCards(game.threatDiscard);
    const reshuffled = shuffle(world.campaign.rng, game.threatDiscard);
    pushThreatTopStratum(game, reshuffled);
    game.threatDiscard = [];
    log(game, {
      t: "escalation",
      step: "intensify",
      intensified,
      detail: `Shuffled ${reshuffled.length} Threat discard card(s) onto top of Threat deck`,
    });

    if (escalationIncludesPursuit(world)) {
      pushDecision(world, {
        t: "escalation",
        step: "pursuit",
        escalationsLeft: dec.escalationsLeft,
      });
    }
    return;
  }

  if (dec.step === "pursuit") {
    const spread = placeEscalationPursuit(world, order.lastSovietCityOnly);
    if (spread?.objective.status === "failed") {
      const { objective } = spread;
      readDebrief(world, failureDebrief(objective, world.campaign.attempt), { objective });
      checkAllObjectivesResolved(world);
    }
  }
}

export function escalationIncludesPursuit(world: World): boolean {
  return hasRule(world.campaign, "X") && !!world.game?.objectives.some((o) => o.kind === "pursuit" && o.status === "active");
}

export function pursuitSpread(game: Game) {
  const existing = pack.cities.filter((ct) => game.locations[ct.id].pursuit).map((ct) => ct.id);
  const toAdd = new Set<CityId>();
  const blocked = new Map<CityId, "checkpoint" | "active team">();
  for (const city of existing) {
    for (const neighbor of cityDef(city).connections) {
      if (game.locations[neighbor].pursuit) continue;
      if (hasCheckpoint(game, city, neighbor)) {
        if (!blocked.has(neighbor)) blocked.set(neighbor, "checkpoint");
        continue;
      }
      if (activeTeamsInCity(game, neighbor).length > 0) {
        blocked.set(neighbor, "active team");
        continue;
      }
      toAdd.add(neighbor);
    }
  }
  for (const city of toAdd) blocked.delete(city);

  const placed = [...toAdd].slice(0, game.supplies.pursuitTokens);
  const soviet = placed.filter(city => cityDef(city).affiliation === "soviet");
  return { placed, blocked, soviet, shortfall: toAdd.size - placed.length };
}

export function placeEscalationPursuit(world: World, lastSovietCityOnly = false) {
  const game = world.game!;
  const pursuitObj = game.objectives.find((o) => o.kind === "pursuit" && o.status === "active");
  if (!pursuitObj) return;

  const { placed, blocked, soviet, shortfall } = pursuitSpread(game);
  for (const city of placed) {
    game.locations[city].pursuit = true;
    game.supplies.pursuitTokens -= 1;
  }
  const reached = lastSovietCityOnly ? soviet.slice(-1) : soviet;
  const shortage = shortfall ? "Needed to place a Pursuit token but supply is empty" : "";
  const crossing = reached.length ? "Pursuit token reached Soviet city" : "";
  const destinations = reached.map(c => cityDef(c).name).join(", ");
  const arrival = reached.length > 1 ? `Pursuit tokens reached Soviet cities ${destinations}`
    : crossing && `${crossing} ${destinations}`;
  const failedReason = lastSovietCityOnly ? shortage || arrival : [shortage, arrival].filter(Boolean).join(" · ");
  const spreadReason = lastSovietCityOnly ? failedReason : shortage || crossing;
  const placements = placed.map(c => cityDef(c).name + (!lastSovietCityOnly && soviet.includes(c) ? " [Soviet]" : ""));

  const blockedNote =
    blocked.size > 0
      ? ` (blocked: ${[...blocked.entries()].map(([c, why]) => `${cityDef(c).name} [${why}]`).join(", ")})`
      : "";
  log(game, {
    t: "pursuit",
    detail: `Escalation Pursuit spread to: ${placements.join(", ") || "none"}${blockedNote}${spreadReason ? ` -> FAILED (${spreadReason})` : ""}`,
  });

  if (failedReason) {
    pursuitObj.status = "failed";
    log(game, {
      t: "objective",
      objective: pursuitObj.id,
      status: "failed",
      detail: `${pursuitObj.title}: ${failedReason}`,
    });
  }
  return { objective: pursuitObj, placed };
}

/** Hassled liabilities: after Draw Cards, if in matching city without safehouse, discard 1 card. */
export function runHassledCheck(world: World): void {
  const game = world.game;
  if (!game || game.outcome) return;
  const seat = game.active;
  const player = game.players[seat];
  if (player.infiltration || game.locations[player.location].safehouse) return;
  const aff = cityDef(player.location).affiliation;
  const libMap = {
    soviet: "hassled-soviet",
    neutral: "hassled-neutral",
    allied: "hassled-allied",
  } as const;
  if (!hasLiability(world, seat, libMap[aff])) return;
  const discardable = player.hand.filter((id) => game.playerCards[id]?.kind !== "symptom");
  if (discardable.length > 0) {
    pushDecision(world, {
      t: "discard-card",
      seat,
      remaining: 1,
      source: `Hassled (${aff}) liability`,
    });
  }
}

export function startThreatStep(world: World): void {
  const game = world.game!;
  game.threatsDrawnThisTurn = 0;
  game.threatsLeft = game.skipThreat ? 0 : pack.threatTrack[game.threatLevelIndex]!;
  if (game.skipThreat) {
    log(game, { t: "note", text: "One Quiet Night skipped the Draw Threat Cards step" });
  }
}

/** Flips 1 Threat/Infection card during Step 5 (Draw Threat Cards). */
export function drawOneThreatCard(world: World, order: IncidentOrder = {}): void {
  const game = world.game!;
  if (game.threatsLeft <= 0 || game.outcome) return;
  game.threatsLeft -= 1;
  game.threatsDrawnThisTurn += 1;

  if (game.threatDeck.length === 0) {
    log(game, { t: "note", text: "Threat deck empty; no card drawn" });
    return;
  }

  const card = popThreatTop(game)!;
  game.threatDiscard.push(card);

  if (card.kind === "infection") {
    const beforeOutbreaks = game.stats.outbreaks;
    const endedBefore = game.outcome !== null;
    resolveDiseaseInfection(world, card.city);
    const outcomeAfter = world.game!.outcome;
    log(game, {
      t: "threat",
      card: card.id,
      city: card.city,
      infection: { ...card },
      effect:
        !endedBefore && outcomeAfter
          ? outcomeAfter.reason.includes("Incident/Outbreak")
            ? "FAILED (Incident/Outbreak supply empty)"
            : "FAILED (Disease cube supply empty)"
          : game.stats.outbreaks > beforeOutbreaks
            ? "INFECTION -> OUTBREAK"
            : "INFECTION (+1 Disease cube)",
    });
    return;
  }

  const endedBefore = game.outcome !== null;
  const inc = addAgentsToCity(world, card.city, 1);
  const incidentSupplyEmpty = inc.length > 0 && game.supplies.incidentOutbreakTokens <= 0;
  log(game, {
    t: "threat",
    card: card.id,
    city: card.city,
    effect:
      !endedBefore && game.outcome
        ? "FAILED (agent supply empty)"
        : incidentSupplyEmpty
          ? "FAILED (Incident supply empty)"
          : inc.length > 0
            ? "INCIDENT (4th agent)"
            : "+1 agent",
  });
  if (inc.length > 0) {
    resolveIncidentWave(world, inc, 0, order);
  }
}

/** Finishes current player's turn (Followed liability + clockwise handoff). */
export function finishTurn(world: World): void {
  const game = world.game!;
  const seat = game.active;
  const player = game.players[seat];

  // Followed liabilities: if you end your turn in a matching city without an agent, add 1 agent
  if (!player.infiltration && game.locations[player.location].agents === 0) {
    const aff = cityDef(player.location).affiliation;
    const libMap = {
      soviet: "followed-soviet",
      neutral: "followed-neutral",
      allied: "followed-allied",
    } as const;
    if (hasLiability(world, seat, libMap[aff])) {
      addAgentsToCity(world, player.location, 1);
      log(game, {
        t: "note",
        text: `Followed (${aff}) liability ${game.outcome ? "needed an agent in" : "added 1 agent to"} ${cityDef(player.location).name}`,
      });
      if (game.outcome) return;
    }
  }

  const nextIdx = (game.seats.indexOf(seat) + 1) % game.seats.length;
  game.active = game.seats[nextIdx]!;
  game.turn += 1;
  game.actionsLeft = 4;
  game.coverOfDarknessActive = false;
  game.ignoredRestrictionsThisTurn = [];
  game.threatsDrawnThisTurn = 0;
  game.skipThreat = false;
  game.players[game.active].usedThisTurn = [];
}

/** Completes Pursuit objective immediately if active team removed the final Pursuit token. */
export function checkAndCompletePursuitObjective(world: World, seat: SeatId): void {
  const game = world.game;
  if (!game || !checkPursuitComplete(world)) return;
  const obj = game.objectives.find((o) => o.kind === "pursuit" && o.status === "active");
  if (!obj) return;
  obj.status = "completed";
  log(game, {
    t: "objective",
    objective: obj.id,
    status: "completed",
    detail: `Completed ${obj.title} — last Pursuit token removed`,
  });
  readDebrief(world, obj.debriefComplete, { seat, objective: obj });
  checkAllObjectivesResolved(world);
}

/** Helper used when entering an infiltration room to reveal adjacent tokens and trigger room entry effects. */
export function enterInfiltrationRoom(
  world: World,
  seat: SeatId,
  site: InfiltrationSiteId,
  room: keyof typeof pack.roomById,
): void {
  const game = world.game!;
  const c = world.campaign;
  const player = game.players[seat];
  player.infiltration = { site, room };

  const roomDef = pack.roomById[room];
  if (site === "pearl" && roomDef.pearlDoor !== undefined && !c.pearlOpenedDoors.includes(roomDef.pearlDoor)) {
    c.pearlOpenedDoors.push(roomDef.pearlDoor);
    const doorRooms = pack.sites.pearl.rooms.filter((r) => r.pearlDoor === roomDef.pearlDoor);
    const text = pearlAreaText(roomDef.pearlDoor);
    log(game, {
      t: "infiltration",
      seat,
      site,
      room,
      detail: `Opened PEARL Door ${roomDef.pearlDoor}: ${doorRooms.map((r) => r.name).join(" & ")}`,
    });
    // Keep the original insert in the save. The public reading adds any earned overlay.
    const id = c.nextReadingId++;
    c.readings.push({
      id,
      kind: "room",
      ref: `pearl/door-${roomDef.pearlDoor}`,
      title: `PEARL Area ${roomDef.pearlDoor}: ${doorRooms.map((r) => r.name).join(" & ")}`,
      text,
      month: c.month,
      gameIndex: c.results.length,
    });
    log(game, {
      t: "reading",
      readingId: id,
      kind: "room",
      ref: `pearl/door-${roomDef.pearlDoor}`,
      title: `PEARL Area ${roomDef.pearlDoor}: ${doorRooms.map((r) => r.name).join(" & ")}`,
    });
  }

  const flipped = revealAdjacentSecurityTokens(game, site, room);
  log(game, {
    t: "infiltration",
    seat,
    site,
    room,
    detail: `Entered ${roomDef.name} (${flipped} security token(s) revealed)`,
  });

  // Trigger room entry effects!
  switch (room) {
    case "hq-office":
    case "pearl-manufacturing-facility": {
      const got = giveActionTokens(game, seat, 1);
      if (got > 0) log(game, { t: "note", text: `${roomDef.name}: gained ${got} Action token` });
      break;
    }
    case "pearl-records-room": {
      if (c.pearlDoor41Placed) {
        // Door 41 overrides Records Room: reveal City card underneath Stop Operation LION'S TOOTH!
        const lion = game.objectives.find(
          (o) => (o.cardCode === "12-05" || o.cardCode === "sealed-12-04") && o.status === "active",
        );
        if (lion && !lion.targetRevealed) {
          lion.targetRevealed = true;
          const hidden = lion.hiddenCardId ? game.playerCards[lion.hiddenCardId] : null;
          if (hidden?.kind === "city") lion.revealedTargetCity = hidden.city;
          const cityName = hidden?.kind === "city" ? cityDef(hidden.city).name : "unknown";
          log(game, {
            t: "note",
            text: `Records Room (Door 41): revealed Operation LION'S TOOTH target city — ${cityName}!`,
          });
        }
      } else {
        const got = giveActionTokens(game, seat, 1);
        if (got > 0) log(game, { t: "note", text: `Records Room: gained ${got} Action token` });
      }
      break;
    }
    case "hq-security":
      queueCoverLoss(world, seat, 1, "Sabik's HQ Security Room");
      break;
    case "pearl-holding-cells":
      queueCoverLoss(world, seat, ...roomCoverRisks.holdingCells);
      break;
    case "pearl-monitoring-room": {
      const unrevealed = game.infiltrationSites.pearl?.tokens.filter((t) => !t.revealed).length ?? 0;
      if (unrevealed > 0) {
        pushDecision(world, {
          t: "reveal-pearl-tokens",
          seat,
          remaining: Math.min(2, unrevealed),
          source: "PEARL Monitoring Room",
        });
      }
      break;
    }
    case "pearl-loading-dock": {
      const hasTrialCards = game.objectives.some(
        (o) => o.kind === "disrupt-trial" && o.status === "active" && o.trialCardIds.length > 0,
      );
      if (hasTrialCards) {
        pushDecision(world, { t: "room-choice", seat, room: "pearl-loading-dock" });
      }
      break;
    }
    case "pearl-control-room": {
      const canMatchSat = game.satellites.some((r) =>
        player.hand.some((id) => {
          const card = game.playerCards[id];
          return card?.kind === "city" && cityDef(card.city).region === r;
        }),
      );
      if (canMatchSat) {
        pushDecision(world, { t: "room-choice", seat, room: "pearl-control-room" });
      }
      break;
    }
    case "pearl-courtyard": {
      if (game.supplies.actionTokens >= 2) {
        pushDecision(world, { t: "room-choice", seat, room: "pearl-courtyard" });
      }
      break;
    }
    case "pearl-archives": {
      const hasCityDiscard = game.playerDiscard.some((id) => game.playerCards[id]?.kind === "city");
      if (hasCityDiscard) {
        pushDecision(world, { t: "room-choice", seat, room: "pearl-archives" });
      }
      break;
    }
    case "pearl-directors-office": {
      const discardCityCount = game.playerDiscard.filter((id) => game.playerCards[id]?.kind === "city").length;
      if (discardCityCount >= 2) {
        pushDecision(world, { t: "room-choice", seat, room: "pearl-directors-office" });
      }
      break;
    }
    case "pearl-access-panel": {
      const faceup = game.infiltrationSites.pearl?.tokens.filter((t) => t.revealed).length ?? 0;
      if (faceup >= 2) {
        pushDecision(world, { t: "room-choice", seat, room: "pearl-access-panel" });
      }
      break;
    }
    case "lg-briefing-room": {
      if (activeEventsInReserve(world).length > 0) {
        pushDecision(world, { t: "room-choice", seat, room: "lg-briefing-room" });
      }
      break;
    }
    case "lg-armory": {
      const alliedAlias = player.passport ? c.passports[player.passport].aliases.allied : null;
      if (
        alliedAlias &&
        alliedAlias.created &&
        !alliedAlias.burned &&
        alliedAlias.assets.length < ASSET_SLOTS &&
        c.availableAssets.length > 0
      ) {
        pushDecision(world, { t: "room-choice", seat, room: "lg-armory" });
      }
      break;
    }
    default:
      break;
  }
}

function eligibleSatelliteRegions(c: World["campaign"]) {
  return pack.regions.filter(r => !c.destroyedSatellites.includes(r) &&
    pack.cities.some(ct => ct.region === r && c.cities[ct.id].controlCenter));
}

export function reserveCards(world: World) {
  const { campaign: c, game: g } = world;
  const inUse = new Set<string>();
  for (const card of g ? [...g.threatDeck, ...g.threatDiscard, ...g.gameEndArea] : []) {
    if (card.kind === "infection") inUse.add(card.infectionId);
  }
  const eligible = g?.satellitePool ??
    (g && Object.values(g.playerCards).some(card => card.kind === "satellite") ? eligibleSatelliteRegions(c) : []);
  return {
    events: activeEventsInReserve(world),
    infections: c.infectionCards.filter(card => !inUse.has(card.id)),
    satellites: hasRule(c, "D") ? pack.regions.filter(r => !eligible.includes(r) && !c.destroyedSatellites.includes(r)) : [],
    sealedSatellite: eligible.length > 5,
  };
}

export function activeEventsInReserve(world: World): EventId[] {
  const c = world.campaign;
  const game = world.game;
  if (!game) return [...c.unlockedEvents];
  return c.unlockedEvents.filter(
    (ev) => !Object.values(game.playerCards).some((pc) => pc.kind === "event" && pc.event === ev),
  );
}
