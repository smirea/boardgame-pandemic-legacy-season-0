import { appendLog } from "@stefan.inc/boardgame-engine";
import { pack } from "./content/pack";
import { recordSharedSections } from "./wardrobe";
import type { AliasView, PlayerView } from "./view";
import type { CityDef, InfiltrationEdgeDef } from "./content/pack";
import type {
  Affiliation,
  AssetId,
  CardId,
  CityId,
  InfiltrationSiteId,
  LiabilityId,
  OccupationId,
  PassportColor,
  PearlDoorNumber,
  PlayerId,
  RegionId,
  RestrictionId,
  RoomId,
  RuleId,
  SeatId,
  SecuritySymbol,
  SpecializationId,
  TeamId,
} from "./ids";
import { emitFrames, hasFrame, peekFrame, popFrame } from "./stack";
import type {
  ActiveObjective,
  AliasPage,
  AliasStats,
  AttachedAsset,
  Campaign,
  Decision,
  EffectFrame,
  Game,
  GameResult,
  LogInput,
  ThreatCard,
  Phase,
  PlayerCard,
  ReadingKind,
  TeamPiece,
  World,
} from "./state";

export function seatOfPlayer(world: World, player: PlayerId): SeatId | null {
  return world.table.seats.find((s) => s.player === player)?.seat ?? null;
}

export function pushEffect(world: World, ...frames: EffectFrame[]): void {
  emitFrames(world.stack, ...frames);
}

export function pushDecision(world: World, decision: Decision): void {
  emitFrames(world.stack, { t: "decide", decision });
}

export function topFrame(world: World): EffectFrame | undefined {
  return peekFrame(world.stack);
}

export function topDecision(world: World): Decision | null {
  const top = peekFrame(world.stack);
  return top?.t === "decide" ? top.decision : null;
}

export function pendingDecisions(world: World): Decision[] {
  const out: Decision[] = [];
  for (let i = world.stack.length - 1; i >= 0; i--) {
    const frame = world.stack[i]!;
    if (frame.t === "decide") out.push(frame.decision);
  }
  return out;
}

export function hasPendingWork(world: World): boolean {
  const top = peekFrame(world.stack);
  return top?.t === "decide" || top?.t === "scratch-cover" || top?.t === "scratch-passports" || top?.t === "return-burned-passport";
}

export function hasEscalationOnStack(world: World): boolean {
  return hasFrame(world.stack, (f) => f.t === "decide" && f.decision.t === "escalation");
}

export const framePhases = {
  lobby: "lobby",
  "read-legacy-setup": "setup.legacy",
  "prepare-threat-board": "setup.legacy",
  "wait-opening-threats": "setup.threat",
  "wait-events": "setup.events",
  "setup-player-deck": "setup.events",
  "wait-aliases": "setup.aliases",
  "start-turn": "playing.surveillance",
  "wait-begin-turn": "playing.surveillance",
  "finish-surveillance": "playing.surveillance",
  "wait-actions": "playing.actions",
  "mop-up": "playing.actions",
  "wait-draw-cards": "playing.draw",
  "discard-escalations": "playing.draw",
  "check-hand-limit": "playing.draw",
  "check-hassled": "playing.draw",
  "start-threat-step": "playing.draw",
  "wait-draw-threat": "playing.threat",
  "finish-turn": "playing.threat",
  "wait-continue": "over",
  "clear-end-area": "postgame",
  "resolve-postgame": "postgame",
  "route-after-postgame": "postgame",
  "wait-upkeep": "upkeep",
  "close-game": "upkeep",
  finished: "finished",
  decide: null,
  "incident-wave": null,
  "scratch-cover": null,
  "scratch-passports": null,
  "return-burned-passport": null,
  "grant-room-reward": null,
  "check-objectives-resolved": null,
  "eval-psych": null,
  "read-legacy-pause": null,
  "prepare-objectives": null,
  "may-reports": null,
  "june-trial": null,
} satisfies Record<EffectFrame["t"], Phase | null>;

/** A decision interrupts the underlying phase without replacing it. */
export function phaseOf({ stack }: World): Phase {
  for (let i = stack.length - 1; i >= 0; i--) {
    const phase = framePhases[stack[i]!.t];
    if (phase) return phase;
  }
  return "lobby";
}

export function cityDef(id: CityId): CityDef {
  return pack.cityById[id];
}

export function threatLabel(card: Pick<ThreatCard, "kind" | "city">) {
  return `${cityDef(card.city).name} (${card.kind === "infection" ? "Infection" : "City"})`;
}

export function counterIntelligenceMove(card: ThreatCard) {
  return `Moved ${threatLabel(card)} from Threat discard to Game End area`;
}

export const ASSET_SLOTS = 3;
export const BRIEFCASE_BONUS = 6;
export const BRIEFCASE_STICKERS = 6;

export function surveillanceMarks(campaign: Pick<Campaign, "cities">) {
  return pack.cities.reduce((total, city) => total + campaign.cities[city.id].surveillance, 0);
}

export function briefcaseAward(campaign: Pick<Campaign, "door14State">, game: Pick<Game, "upkeep" | "seats" | "outcome">) {
  if (!game.upkeep || campaign.door14State !== "opened-19") return 0;
  const base = game.seats.length + successBonus(game);
  return game.upkeep.budget === base + BRIEFCASE_BONUS ? BRIEFCASE_BONUS : 0;
}

export function successBonus(game: Pick<Game, "outcome">) {
  return game.outcome?.evaluation === "SUCCEEDING" ? 1 : 0;
}

export function hasRule(campaign: Pick<Campaign, "rules">, rule: RuleId): boolean {
  return campaign.rules.includes(rule);
}

export function log(game: Game, entry: LogInput): void {
  appendLog(game.log, entry, game.nextSeq++);
}

export function pushReading(
  world: World,
  kind: ReadingKind,
  ref: string,
  title: string,
  text: string,
): number {
  const id = world.campaign.nextReadingId++;
  world.campaign.readings.push({
    id,
    kind,
    ref,
    title,
    text,
    month: world.campaign.month,
    gameIndex: world.campaign.results.length,
  });
  if (world.game) {
    log(world.game, { t: "reading", readingId: id, kind, ref, title });
  }
  return id;
}

export function seatWithBurn(campaign: Campaign, game: Game, holder: GameResult["seats"][number], recordedName?: string) {
  if (holder.passport || campaign.month === 0) return holder;
  const burns = game.log.filter(entry => entry.t === "burned").filter(entry => entry.seat === holder.seat);
  const first = burns[0];
  if (!first || (holder.burned && burns.length === 1)) return holder;
  // The Inquiry can burn a page before opening Threats without taking the booklet.
  // A single in-play loss can burn several pages. Only its first flame returns it.
  const start = game.log.find(entry => entry.t === "threat" || entry.t === "turn")?.seq ?? 0;
  const pages = campaign.passports[first.passport].aliases;
  const loss = recordedName === pages[first.alias].name ? first : burns.find(entry => entry.seq >= start) ?? first;
  const name = campaign.passports[loss.passport].aliases[loss.alias].name;
  return name ? { ...holder, burned: { passport: loss.passport, alias: name } } : holder;
}

export function visibleIntelFile(campaign: Campaign) {
  // Skipping training files Coop's notes in the save before the table has heard his introduction.
  return campaign.month === 1 && !campaign.readings.length
    ? campaign.intelFile.filter(item => item.id !== "legacy/00-05")
    : campaign.intelFile;
}

export function visibleResult<T extends { reason: string }>(result: T): T {
  const reason = result.reason.replace("All objectives have been completed or failed", "All objectives resolved").replace(
    /^Needed to place an (Incident|Outbreak) token in (.+) but Incident\/Outbreak supply is empty$/,
    "No $1 token left for $2",
  );
  return reason === result.reason ? result : { ...result, reason };
}

export function canonicalEdge(a: CityId, b: CityId): [CityId, CityId] {
  return a < b ? [a, b] : [b, a];
}

export function hasCheckpoint(game: Pick<Game, "checkpoints">, a: CityId, b: CityId): boolean {
  return checkpointIndex(game, a, b) >= 0;
}

function checkpointIndex(game: Pick<Game, "checkpoints">, a: CityId, b: CityId) {
  const [x, y] = canonicalEdge(a, b);
  return game.checkpoints.findIndex(([ca, cb]) => ca === x && cb === y);
}

export function checkpointRefusal(game: Game, a: CityId, b: CityId, source?: [CityId, CityId]) {
  if (!areAdjacent(a, b)) return `${cityDef(a).name} and ${cityDef(b).name} are not connected.`;
  if (hasCheckpoint(game, a, b)) return "Route already has a checkpoint.";
  if (!game.supplies.checkpointTokens) {
    if (!Array.isArray(source) || source.length !== 2 || !hasCheckpoint(game, source[0], source[1])) {
      return "All 12 checkpoints placed — pick one to move.";
    }
  } else if (source) return "Checkpoints remain in supply.";
  return null;
}

export function placeCheckpoint(game: Game, a: CityId, b: CityId, source?: [CityId, CityId]) {
  const problem = checkpointRefusal(game, a, b, source);
  if (problem) throw new Error(problem);
  if (source) game.checkpoints.splice(checkpointIndex(game, ...source), 1);
  else game.supplies.checkpointTokens--;
  game.checkpoints.push(canonicalEdge(a, b));
  const route = `${cityDef(a).name} ↔ ${cityDef(b).name}`;
  return source
    ? `Moved checkpoint from ${cityDef(source[0]).name} ↔ ${cityDef(source[1]).name} to ${route}`
    : `Placed checkpoint · ${route}`;
}

export function safehouseRefusal(
  locations: Record<CityId, { safehouse: boolean }>, supply: number, target: CityId, source?: CityId,
) {
  if (locations[target].safehouse) return `${cityDef(target).name} already has a safehouse.`;
  if (!supply) {
    if (!source || !locations[source]?.safehouse) return "All 8 safehouses built — pick one to move.";
  } else if (source) return "Safehouses remain in supply.";
  return null;
}

export function placeSafehouse(game: Game, target: CityId, source?: CityId, by: "action" | "event" | "black-book" = "event") {
  const problem = safehouseRefusal(game.locations, game.supplies.safehouses, target, source);
  if (problem) throw new Error(problem);
  if (source) game.locations[source].safehouse = false;
  else game.supplies.safehouses--;
  game.locations[target].safehouse = true;
  const city = cityDef(target).name;
  if (source) {
    const move = `Moved safehouse from ${cityDef(source).name} to ${city}`;
    return by === "black-book" ? `Black Book · ${move}` : move;
  }
  const verb = by === "action" ? "Built" : by === "event" ? "Placed" : "Black Book placed";
  return `${verb} safehouse in ${city}`;
}

export function areAdjacent(a: CityId, b: CityId): boolean {
  return cityDef(a).connections.includes(b);
}

/** Shortest hop distance between two cities on the world map. */
export function cityDistance(from: CityId, to: CityId): number {
  if (from === to) return 0;
  const visited = new Set<CityId>([from]);
  const queue: [CityId, number][] = [[from, 0]];
  let head = 0;
  while (head < queue.length) {
    const [cur, dist] = queue[head++]!;
    for (const next of cityDef(cur).connections) {
      if (next === to) return dist + 1;
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([next, dist + 1]);
      }
    }
  }
  return Infinity;
}

/** Cities reachable within 1..maxSteps hops (excluding origin). */
export function citiesWithin(from: CityId, maxSteps: number): CityId[] {
  const visited = new Set<CityId>([from]);
  const result: CityId[] = [];
  const queue: [CityId, number][] = [[from, 0]];
  let head = 0;
  while (head < queue.length) {
    const [cur, dist] = queue[head++]!;
    if (dist >= maxSteps) continue;
    for (const next of cityDef(cur).connections) {
      if (!visited.has(next)) {
        visited.add(next);
        result.push(next);
        queue.push([next, dist + 1]);
      }
    }
  }
  return result;
}

export function aliasStats(world: World, color: PassportColor, affiliation: Affiliation): AliasStats {
  const { campaign, game } = world;
  const alias = campaign.passports[color].aliases[affiliation];
  if (alias.stats) return alias.stats;
  const name = alias.name || `${color} ${affiliation}`;
  const missions = campaign.results.filter(result => result.seats.some(seat =>
    (seat.passport === color && seat.alias === name) ||
    (seat.burned?.passport === color && seat.burned.alias === name))).length;
  const last = campaign.results.at(-1);
  const filed = game?.outcome && last?.month === campaign.month && last.attempt === campaign.attempt;
  const active = !filed && game?.seats.some(seat => {
    const player = game.players[seat];
    if (player.passport === color && (player.activeAlias === affiliation || player.aliasesUsed?.includes(affiliation))) return true;
    if (!player.passport && campaign.month > 0) {
      const burned = seatWithBurn(campaign, game, { seat, passport: null, alias: "" }).burned;
      return burned?.passport === color && burned.alias === name;
    }
    return false;
  });
  return { missions: missions + (active ? 1 : 0), neutralized: 0, teamsDriven: 0, safehouses: 0 };
}

export function recordAliasMissions(world: World) {
  const game = world.game;
  if (!game || game.outcome) return;
  for (const seat of game.seats) {
    const player = game.players[seat];
    const { passport, activeAlias } = player;
    if (!passport || !activeAlias) continue;
    const alias = world.campaign.passports[passport].aliases[activeAlias];
    const used = player.aliasesUsed ??= [];
    if (!alias.stats) alias.stats = aliasStats(world, passport, activeAlias);
    else if (!used.includes(activeAlias)) alias.stats.missions++;
    if (!used.includes(activeAlias)) used.push(activeAlias);
  }
}

export function activeAliasOf(world: World, seat: SeatId): AliasPage | null;
export function activeAliasOf(world: World | PlayerView, seat: SeatId): AliasPage | AliasView | null;
export function activeAliasOf(world: World | PlayerView, seat: SeatId) {
  const player = world.game?.players[seat];
  if (!player || !player.passport || !player.activeAlias) return null;
  return world.campaign.passports[player.passport].aliases[player.activeAlias];
}

export function currentOccupation(world: World | PlayerView, seat: SeatId): OccupationId | null {
  const player = world.game?.players[seat];
  if (!player) return null;
  if (player.tempAlias) return player.tempAlias;
  return activeAliasOf(world, seat)?.occupation ?? null;
}

export function currentSpecialization(world: World, seat: SeatId): SpecializationId | null {
  return activeAliasOf(world, seat)?.specialization ?? null;
}

export function activeAssets(world: World | PlayerView, seat: SeatId): AttachedAsset[] {
  const alias = activeAliasOf(world, seat);
  if (!alias) return [];
  return alias.assets.filter((a) => !a.dead);
}

export function hasAsset(world: World, seat: SeatId, id: AssetId): boolean {
  return activeAssets(world, seat).some((a) => a.id === id);
}

export function findAsset(world: World | PlayerView, seat: SeatId, id: AssetId): AttachedAsset | undefined {
  return activeAssets(world, seat).find((a) => a.id === id);
}

export function hasLiability(world: World, seat: SeatId, id: LiabilityId): boolean {
  const alias = activeAliasOf(world, seat);
  if (!alias) return false;
  return alias.liabilities.some((l) => l.id === id);
}

export function liabilityRegion(world: World, seat: SeatId, id: LiabilityId): RegionId | null {
  const alias = activeAliasOf(world, seat);
  if (!alias) return null;
  return alias.liabilities.find((l) => l.id === id)?.region ?? null;
}

type Restrictions = Pick<Game, "activeRestrictions" | "ignoredRestrictionsThisTurn">;

export function isRestrictionActive(game: Restrictions, id: RestrictionId): boolean {
  return game.activeRestrictions.includes(id) && !game.ignoredRestrictionsThisTurn.includes(id);
}

export function keepsFlightCard(game: Restrictions, destination: CityId): boolean {
  return cityDef(destination).affiliation === "allied" && !isRestrictionActive(game, "unpredictable");
}

export function teamOn(game: NonNullable<World["game"] | PlayerView["game"]>, id: TeamId) {
  return Array.isArray(game.teams) ? game.teams.find(t => t.id === id) : game.teams[id];
}

export function unusedTeam(game: Game, affiliation: Affiliation) {
  return Object.values(game.teams).find(t => t.affiliation === affiliation && t.city === null);
}

export function isTeamActive(team: TeamPiece, at = team.city): boolean {
  return !!at && cityDef(at).affiliation === team.affiliation;
}

export function activeTeamsInCity(game: Game, city: CityId): TeamPiece[] {
  return Object.values(game.teams).filter((t) => t.city === city && isTeamActive(t));
}

export function teamsInCity(game: Game, city: CityId): TeamPiece[] {
  return Object.values(game.teams).filter((t) => t.city === city);
}

export function effectiveSurveillance(world: World, city: CityId): number {
  const base = world.campaign.cities[city].surveillance;
  const sat = world.game?.satellites.includes(cityDef(city).region) ? 1 : 0;
  return Math.min(3, base + sat);
}

export function aliasHandLimit(alias: Pick<AliasPage, "assets"> | null): number {
  return alias?.assets.some(item => item.id === "prescription-pills" && !item.dead) ? 8 : 7;
}

export function handLimit(world: World, seat: SeatId): number {
  return aliasHandLimit(activeAliasOf(world, seat));
}

export function isSymptomCard(game: Game, cardId: CardId): boolean {
  return game.playerCards[cardId]?.kind === "symptom";
}

export function isCityCard(
  game: Game,
  cardId: CardId,
): game is Game & { playerCards: Record<CardId, Extract<PlayerCard, { kind: "city" }>> } {
  return game.playerCards[cardId]?.kind === "city";
}

export function cityOfCard(game: Game, cardId: CardId): CityId | null {
  const card = game.playerCards[cardId];
  return card?.kind === "city" ? card.city : null;
}

export function discardableHandCards(game: Game, seat: SeatId): CardId[] {
  return game.players[seat].hand.filter((id) => !isSymptomCard(game, id));
}

export function cityCardsInHand(game: Game, seat: SeatId): CardId[] {
  return game.players[seat].hand.filter((id) => game.playerCards[id]?.kind === "city");
}

export function seatsOverHandLimit(world: World): SeatId[] {
  const game = world.game;
  if (!game) return [];
  return game.seats.filter((seat) => {
    const hand = game.players[seat].hand;
    return hand.length > handLimit(world, seat) && discardableHandCards(game, seat).length > 0;
  });
}

export function ensureHandLimitDecisions(world: World): void {
  const game = world.game;
  if (!game || game.outcome) return;
  // Rulebook p. 15: resolve all Escalation cards before checking hand limit (preserving the Counter-Intelligence Intensify window)
  if (hasEscalationOnStack(world)) return;
  for (const seat of seatsOverHandLimit(world)) {
    const already = hasFrame(
      world.stack,
      (f) => f.t === "decide" && f.decision.t === "hand-limit" && f.decision.seat === seat,
    );
    if (!already) {
      pushDecision(world, { t: "hand-limit", seat });
    }
  }
}

export function discardFromHand(game: Game, seat: SeatId, cardId: CardId): void {
  const hand = game.players[seat].hand;
  const idx = hand.indexOf(cardId);
  if (idx === -1) throw new Error(`Card ${cardId} not in ${seat} hand`);
  hand.splice(idx, 1);
  const card = game.playerCards[cardId];
  if (card?.kind === "symptom") {
    game.supplies.symptoms.push(card.name);
    log(game, { t: "symptom", seat, action: "returned", name: card.name });
  } else {
    game.playerDiscard.push(cardId);
  }
}

export function giveSymptomCard(world: World, seat: SeatId): boolean {
  const game = world.game;
  if (!game || game.supplies.symptoms.length === 0) return false;
  const name = game.supplies.symptoms.shift()!;
  const id = `symptom-${game.nextSeq++}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  game.playerCards[id] = { id, kind: "symptom", name };
  game.players[seat].hand.push(id);
  log(game, { t: "symptom", seat, action: "gained", name });
  return true;
}

// A replay draft lives for one command. Adding an unrecorded note would shift subsequent card IDs.
export const silentSymptomDrafts = new WeakSet<Game>();

export function giveSymptoms(world: World, seat: SeatId, count: number, source: string): void {
  const game = world.game!;
  for (let i = 0; i < count; i++) {
    if (giveSymptomCard(world, seat)) continue;
    if (!silentSymptomDrafts.has(game)) {
      log(game, { t: "note", text: `Symptom supply empty · ${seat} short ${count - i} of ${count} (${source})` });
    }
    break;
  }
}

export function returnAllSymptoms(game: Game, seat: SeatId): number {
  const player = game.players[seat];
  const symptoms = player.hand.filter((id) => isSymptomCard(game, id));
  for (const id of symptoms) {
    discardFromHand(game, seat, id);
  }
  return symptoms.length;
}

export function pearlRewardDetail(room: "pearl-courtyard" | "pearl-directors-office", count: number): string {
  const plural = count === 1 ? "" : "s";
  return room === "pearl-courtyard"
    ? `Took ${count} Action token${plural}`
    : `Took ${count} City card${plural} from discard`;
}

export function giveActionTokens(game: Game, seat: SeatId, count: number): number {
  const given = Math.min(count, game.supplies.actionTokens);
  if (given <= 0) return 0;
  game.supplies.actionTokens -= given;
  game.players[seat].actionTokens += given;
  return given;
}

function matchesUnknown(world: World, obj: ActiveObjective, city: CityId) {
  const def = cityDef(city);
  return (!obj.unknownRegion || def.region === obj.unknownRegion)
    && (!obj.unknownAffiliation || def.affiliation === obj.unknownAffiliation)
    && (!obj.unknownControlCentersOnly || world.campaign.cities[city].controlCenter);
}

export function eligibleCitiesForUnknownObjective(world: World, obj: ActiveObjective): CityId[] {
  return pack.cities.filter(ct => matchesUnknown(world, obj, ct.id)).map(ct => ct.id);
}

export function markUnknownElimination(world: World, city: CityId): void {
  const game = world.game;
  if (!game) return;
  for (const obj of game.objectives) {
    if (obj.kind !== "unknown-city" || obj.status !== "active" || obj.targetRevealed) continue;
    if (matchesUnknown(world, obj, city) && !obj.eliminatedCities.includes(city)) obj.eliminatedCities.push(city);
  }
}

export function usesAcquireTargets(obj: ActiveObjective) {
  return obj.kind === "known-cities" || obj.kind === "bug-existing-control-center" ||
    obj.kind === "unknown-city" || obj.kind === "quarantine-exposed";
}

/** Only public locations. A hidden card can resolve a guess but must never help make it. */
export function objectiveCities(world: World, obj: ActiveObjective): CityId[] {
  const game = world.game!;
  switch (obj.kind) {
    case "known-cities": return obj.targetCities ?? [];
    case "unknown-city": {
      if (!obj.targetRevealed) return eligibleCitiesForUnknownObjective(world, obj).filter(id => !obj.eliminatedCities.includes(id));
      const city = obj.revealedTargetCity ?? (obj.hiddenCardId ? cityOfCard(game, obj.hiddenCardId) : null);
      return city ? [city] : [];
    }
    case "disrupt-trial": return obj.trialCardIds.flatMap(id => cityOfCard(game, id) ?? []);
    case "pursuit": return pack.cities.filter(c => game.locations[c.id].pursuit).map(c => c.id);
    case "infiltration": return obj.infiltrationSite ? [pack.sites[obj.infiltrationSite].city] : [];
    case "quarantine-exposed":
      return pack.cities.filter(c => c.region === obj.region && world.campaign.cities[c.id].exposedIntensity !== null).map(c => c.id);
    case "bug-existing-control-center":
      return pack.cities.filter(c => c.region === obj.region && world.campaign.cities[c.id].controlCenter).map(c => c.id);
  }
}

export function unusedTrialCards(trial: ActiveObjective, written: number) {
  return (trial.trialCount ?? trial.trialCardIds.length) - written;
}

export function trialBlankSummary(count: number) {
  return count > 0 ? `; destroyed ${count} unused blank Infection card(s)` : "";
}

export function trialCoverage(world: World, obj: ActiveObjective) {
  const cities = objectiveCities(world, obj);
  const disrupted: CityId[] = [];
  const remaining: CityId[] = [];
  for (const city of cities) {
    const covered = activeTeamsInCity(world.game!, city).length >= objectiveTeamCount(obj);
    (covered ? disrupted : remaining).push(city);
  }
  return { cities, disrupted, remaining };
}

export function objectiveTeamCount(obj: ActiveObjective) {
  return obj.requiredTeamsPerCity ?? (obj.kind === "quarantine-exposed" || obj.kind === "bug-existing-control-center" ? 2 : 1);
}

function removesPursuit(world: World | PlayerView, teamId: TeamId, to: CityId): boolean {
  const game = world.game!;
  const city = "cities" in game ? game.cities[to] : game.locations[to];
  return city.pursuit && hasRule(world.campaign, "K") && isTeamActive(teamOn(game, teamId)!, to);
}

export function pursuitPreview(world: World | PlayerView, moves: readonly { team: TeamId; to: CityId }[]) {
  const stops = moves.filter(m => removesPursuit(world, m.team, m.to));
  if (!stops.length) return;
  const cities = new Set(stops.map(m => m.to));
  const last = checkPursuitComplete(world, cities);
  const tokens = cities.size > 1 ? `${cities.size} Pursuit tokens` : "a Pursuit token";
  const text = last
    ? `Remove the last ${cities.size > 1 ? tokens : "Pursuit token"} and complete the objective`
    : `Remove ${tokens}`;
  return { teams: stops.map(m => m.team), text };
}

export function moveTeam(world: World, teamId: TeamId, to: CityId, by: string): void {
  const game = world.game!;
  const team = game.teams[teamId]!;
  const from = team.city;
  team.city = to;
  log(game, { t: "team-move", team: teamId, from, to, by });
  if (removesPursuit(world, teamId, to)) {
    game.locations[to].pursuit = false;
    game.supplies.pursuitTokens += 1;
    log(game, {
      t: "pursuit",
      detail: `Active ${team.affiliation} team (${teamId}) removed Pursuit token in ${cityDef(to).name}`,
    });
  }
}

export function checkPursuitComplete(world: World | PlayerView, removing?: ReadonlySet<CityId>): boolean {
  const game = world.game;
  if (!game) return false;
  const pursuitObj = game.objectives.find((o) => o.kind === "pursuit" && o.status === "active");
  if (!pursuitObj) return false;
  const cities = "cities" in game ? game.cities : game.locations;
  return !Object.entries(cities).some(([city, loc]) => loc.pursuit && !removing?.has(city as CityId));
}

export function symptomExposure(world: World | PlayerView, to: CityId) {
  if (!world.game) return 0;
  const { diseaseCubes, contaminated } = "viewer" in world
    ? world.game.cities[to]
    : { diseaseCubes: world.game.locations[to].diseaseCubes, contaminated: world.campaign.cities[to].contaminated };
  return Number(hasRule(world.campaign, "H") && diseaseCubes > 0) + Number(hasRule(world.campaign, "J") && contaminated);
}

export function cityEntrySymptomEffect(
  world: World | PlayerView,
  seat: SeatId,
  to: CityId,
  available = world.game?.supplies.symptoms.length ?? 0,
) {
  if (!world.game) return { clearsSymptoms: false, symptomsGained: 0, requested: 0 };
  const isRedArmyDoctorInSoviet =
    currentOccupation(world, seat) === "red-army-doctor" && cityDef(to).affiliation === "soviet";
  const armyDoc = findAsset(world, seat, "army-doctor");
  const isArmyDoctorCity = Boolean(armyDoc && armyDoc.city === to);

  // Official Errata (BGG #2543098): Red Army Doctor entering a Soviet city (and Army Doctor contact)
  // takes no Symptom cards from Disease cubes / Contamination and returns all existing Symptoms.
  if (isRedArmyDoctorInSoviet || isArmyDoctorCity) {
    return { clearsSymptoms: true, symptomsGained: 0, requested: 0 };
  }

  const requested = symptomExposure(world, to);
  return { clearsSymptoms: false, requested, symptomsGained: Math.min(requested, available) };
}

export function pawnArrivals(view: PlayerView, to: CityId, seats: readonly SeatId[]) {
  const game = view.game!;
  let available = game.supplies.symptoms.length;
  return seats.map(seat => {
    const effect = cityEntrySymptomEffect(view, seat, to, available);
    const symptomsReturned = effect.clearsSymptoms
      ? game.players[seat].hand.filter(item => item.card.kind === "symptom").length : 0;
    available += symptomsReturned - effect.symptomsGained;
    return { seat, ...effect, symptomsReturned };
  });
}

export function agentsRemovedOnEntry(world: World, seat: SeatId, to: CityId, by: string) {
  const game = world.game!;
  const count = game.locations[to].agents;
  if (!count) return;
  if (currentOccupation(world, seat) === "street-cleaner" && cityDef(to).affiliation === "soviet") {
    return { count, text: `Street Cleaner removed ${count} agent(s) on entering ${cityDef(to).name}` };
  }
  if (by === "drive" && game.coverOfDarknessActive && seat === game.active) {
    return { count: 1, text: `Cover of Darkness removed 1 agent in ${cityDef(to).name}` };
  }
}

/**
 * Handles moving a player's pawn into `to`, firing all entry effects:
 * - Disease cubes (Rule H) & Contamination (Rule J) Symptom cards
 * - Red Army Doctor (return all Symptoms on entering Soviet city)
 * - Army Doctor contact (return all Symptoms on entering contact's city)
 * - Street Cleaner (remove all agents on entering Soviet city)
 * - Cover of Darkness (remove 1 agent when active player drives/ferries)
 * - Transport Crew (move carried teams along)
 */
export function enterCity(
  world: World,
  seat: SeatId,
  to: CityId,
  options: {
    by: string;
    carryTeams?: TeamId[];
  },
): void {
  const game = world.game!;
  const player = game.players[seat];
  const from = player.location;
  player.location = to;
  const { passport, activeAlias } = player;
  const { wardrobe, passports, month, attempt } = world.campaign;
  if (from !== to && month > 0 && passport && activeAlias && !player.tempAlias) {
    const page = passports[passport].aliases[activeAlias];
    const stamps = wardrobe.operatives[passport].books[activeAlias].stamps;
    if (page.created && !page.burned && !stamps.some(s => s.city === to)) {
      stamps.push({ city: to, month, attempt });
      recordSharedSections(world.campaign);
    }
  }
  log(game, { t: "move", seat, from, to, by: options.by });

  const loc = game.locations[to];
  const symptomEffect = cityEntrySymptomEffect(world, seat, to);
  if (symptomEffect.clearsSymptoms) {
    returnAllSymptoms(game, seat);
  } else {
    giveSymptoms(world, seat, symptomEffect.requested, cityDef(to).name);
  }
  const stats = activeAliasOf(world, seat)?.stats;
  const removal = agentsRemovedOnEntry(world, seat, to, options.by);
  if (removal) {
    loc.agents -= removal.count;
    game.supplies.agents += removal.count;
    if (stats) stats.neutralized += removal.count;
    log(game, { t: "note", text: removal.text });
  }

  // Transport Crew: carry chosen teams with you
  if (options.carryTeams?.length) {
    for (const teamId of options.carryTeams) {
      moveTeam(world, teamId, to, "transport-crew");
    }
    if (stats) stats.teamsDriven += options.carryTeams.length;
  }

  ensureHandLimitDecisions(world);
}

/** Can this seat mitigate 1 cover loss via Suitcase Full of Money or Collective Manager? */
const coverPips = new Set<string>(Object.values(pack.passportTracks).flat());

export function isCoverPip(result: string) {
  return coverPips.has(result);
}

export function canMitigateCover(world: World, seat: SeatId): {
  suitcase: boolean;
  collectiveManager: boolean;
} {
  const game = world.game;
  if (!game) return { suitcase: false, collectiveManager: false };
  const alias = activeAliasOf(world, seat);
  if (!alias || alias.burned) return { suitcase: false, collectiveManager: false };
  const suitcaseAsset = findAsset(world, seat, "suitcase-full-of-money");
  const suitcase = Boolean(suitcaseAsset && suitcaseAsset.boxesChecked < 3);
  const collectiveManager =
    currentOccupation(world, seat) === "collective-manager" &&
    cityCardsInHand(game, seat).length > 0;
  return { suitcase, collectiveManager };
}

/**
 * Schedules `count` cover losses for `seat` on `world.stack`.
 * Each `scratch-cover` frame resolves immediately unless mitigation, discard choice, or liability choice pauses it.
 */
export function queueCoverLoss(world: World, seat: SeatId, count: number, source: string): void {
  if (!world.game || count <= 0) return;
  const frames: EffectFrame[] = [];
  for (let i = 0; i < count; i++) {
    frames.push({ t: "scratch-cover", seat, source, more: count - 1 - i });
  }
  pushEffect(world, ...frames);
}

/** Resolves a single `scratch-cover` frame popped from `world.stack`. */
export function resolveOneCoverScratch(
  world: World,
  seat: SeatId,
  source: string,
  more: number,
  immediateReturn = false,
): void {
  const game = world.game;
  if (!game) return;
  const player = game.players[seat];
  // If the player was already burned earlier in the same burst, cancel remaining scratches on that burned alias
  if (!player.tempAlias && (!player.passport || !player.activeAlias)) return;
  const mit = canMitigateCover(world, seat);
  if (mit.suitcase || mit.collectiveManager) {
    pushDecision(world, { t: "cover-mitigation", seat, source, more });
    return;
  }
  scratchOneCoverNow(world, seat, source, immediateReturn);
}

/** Immediately burns `seat`'s active alias per rulebook p. 7. */
export function burnActiveAlias(world: World, seat: SeatId, immediateReturn = false): void {
  const game = world.game!;
  const player = game.players[seat];
  if (!player.passport || !player.activeAlias) return;
  burnPassportPage(world, seat, player.passport, player.activeAlias, immediateReturn);
}

function burnPassportPage(world: World, seat: SeatId, passportColor: PassportColor, affiliation: Affiliation, immediate = false) {
  const game = world.game!;
  const player = game.players[seat];
  world.campaign.passports[passportColor].aliases[affiliation].burned = true;
  if (player.passport !== passportColor) return;

  log(game, { t: "burned", seat, passport: passportColor, alias: affiliation });

  if (!immediate) {
    if (!player.activeAlias || hasFrame(world.stack, f => f.t === "return-burned-passport" && f.seat === seat)) return;
    const next = topFrame(world);
    if (next?.t === "scratch-passports" && next.pages[0]?.passport === passportColor) {
      // Resolve the rest of this booklet with the same hand, city and protection.
      const pages = next.pages.filter(page => page.passport === passportColor);
      popFrame(world.stack);
      pushEffect(world, { ...next, pages }, { t: "return-burned-passport", seat, passport: passportColor, alias: affiliation });
      if (next.pages.length > pages.length) pushEffect(world, { ...next, pages: next.pages.slice(pages.length) });
      return;
    }
  }
  returnBurnedPassport(world, seat, passportColor, affiliation);
}

export function returnBurnedPassport(world: World, seat: SeatId, passportColor: PassportColor, affiliation: Affiliation) {
  const game = world.game!;
  const player = game.players[seat];
  const discardedNames: string[] = [];
  while (player.hand.length > 0) {
    const cid = player.hand[0]!;
    const card = game.playerCards[cid];
    if (card?.kind === "city") discardedNames.push(cityDef(card.city).name);
    else if (card?.kind === "event") discardedNames.push(pack.eventById[card.event].name);
    discardFromHand(game, seat, cid);
  }
  if (discardedNames.length > 0) {
    log(game, {
      t: "note",
      text: `Burned alias (${passportColor}/${affiliation}) discarded hand: ${discardedNames.join(", ")}`,
    });
  }
  // Lose any remaining actions if it is currently this player's turn
  if (game.active === seat) {
    game.actionsLeft = 0;
  }
  const from = player.location;
  player.infiltration = null;
  player.location = "washington";
  log(game, { t: "move", seat, from, to: "washington", by: "burned" });

  // Return passport to reserve; player will pick a Temporary Alias at the start of their next turn
  player.passport = null;
  player.activeAlias = null;
  player.tempAlias = null;
  player.needsTempAlias = true;
}

function discardForCover(world: World, seat: SeatId, source: string) {
  const game = world.game!;
  const discardable = discardableHandCards(game, seat);
  if (discardable.length === 1) {
    discardFromHand(game, seat, discardable[0]!);
  } else if (discardable.length > 1) {
    pushDecision(world, { t: "discard-card", seat, remaining: 1, source: `cover-pip:${source}` });
  }
}

/** Performs 1 actual scratch on `seat`'s active alias (after any mitigation choice was declined). */
export function scratchOneCoverNow(world: World, seat: SeatId, source: string, immediateReturn = false): void {
  const game = world.game!;
  const player = game.players[seat];

  // Temporary alias (Prologue or post-burn): discard 1 card instead of scratching cover
  if (player.tempAlias) {
    const discardable = discardableHandCards(game, seat);
    if (discardable.length === 0) {
      log(game, { t: "cover", seat, result: "temp-no-cards", source });
    } else if (discardable.length === 1) {
      discardFromHand(game, seat, discardable[0]!);
      log(game, { t: "cover", seat, result: "temp-discard", source });
    } else {
      log(game, { t: "cover", seat, result: "temp-discard-choice", source });
      pushDecision(world, { t: "discard-card", seat, remaining: 1, source });
    }
    return;
  }

  // Already burned and awaiting temp alias on next turn: nothing to scratch
  const alias = activeAliasOf(world, seat);
  if (!alias || alias.burned) return;

  if (alias.coverScratched >= alias.coverTrack.length) {
    burnActiveAlias(world, seat, immediateReturn);
    return;
  }

  const pip = alias.coverTrack[alias.coverScratched]!;
  alias.coverScratched += 1;
  log(game, { t: "cover", seat, result: pip, source, passport: player.passport!, alias: player.activeAlias! });

  if (pip === "empty") return;
  if (pip === "discard") {
    discardForCover(world, seat, source);
    return;
  }
  if (pip === "liability") {
    if (alias.liabilities.length < 2 && world.campaign.availableLiabilities.length > 0) {
      pushDecision(world, {
        t: "choose-liability",
        seat,
        region: cityDef(player.location).region,
      });
    }
    return;
  }
  if (pip === "burned") {
    burnActiveAlias(world, seat, immediateReturn);
  }
}

type PassportLoss = Extract<EffectFrame, { t: "scratch-passports" }>;

export function resolvePassportLoss(world: World, frame: PassportLoss, simultaneous: boolean, immediate = false) {
  const first = frame.pages[0]!;
  const active = first.holder && world.game!.players[first.holder].activeAlias;
  if (!simultaneous && !immediate && active && first.affiliation !== active && first.passport === frame.pages[1]?.passport) {
    // Like an active scratch, a direct scratch must see the rest of the booklet on the stack.
    pushEffect(world, { ...frame, pages: [first] }, { ...frame, pages: frame.pages.slice(1) });
    return;
  }
  // Older attempts marked every inactive page before resolving the first choice.
  const count = simultaneous ? frame.pages.length : 1;
  for (const page of frame.pages.slice(0, count)) {
    scratchAliasCoverDirect(world, page.passport, page.affiliation, frame.source, simultaneous ? null : page.holder, simultaneous, immediate);
  }
  if (frame.pages.length > count) pushEffect(world, { ...frame, pages: frame.pages.slice(count) });
}

export function scratchAliasCoverDirect(
  world: World,
  passport: PassportColor,
  affiliation: Affiliation,
  source: string,
  holder = world.game?.seats.find(s => world.game!.players[s].passport === passport) ?? null,
  simultaneous = false,
  immediate = false,
): void {
  const { campaign, game } = world;
  const alias = campaign.passports[passport].aliases[affiliation];
  if (!alias.created || alias.burned) return;
  const active = game?.seats.find(s => game.players[s].passport === passport && game.players[s].activeAlias === affiliation);
  if (active) {
    queueCoverLoss(world, active, 1, source);
    return;
  }
  if (alias.coverScratched >= alias.coverTrack.length) return;
  const pip = alias.coverTrack[alias.coverScratched++]!;
  if (game) {
    log(game, { t: "reserve-cover", passport, alias: affiliation, result: pip, source, ...(simultaneous ? {} : { holder }) });
  }
  if (pip === "burned") {
    if (holder && game) burnPassportPage(world, holder, passport, affiliation, immediate);
    else alias.burned = true;
  } else if (pip === "discard" && holder && game) {
    discardForCover(world, holder, `${alias.name} · ${source}`);
  } else if (pip === "liability" && alias.liabilities.length < 2 && campaign.availableLiabilities.length > 0) {
    if (game) {
      pushDecision(world, {
        t: "choose-liability",
        seat: holder ?? game.seats[0]!,
        region: cityDef(holder ? game.players[holder].location : "washington").region,
        targetAlias: { passport, affiliation },
      });
    } else {
      const lib = campaign.availableLiabilities.shift()!;
      const def = pack.liabilityById[lib];
      alias.liabilities.push({ id: lib, region: def.needsRegion ? "north-america" : null });
    }
  }
}

// ============================================================================
// Infiltration & Security Token helpers
// ============================================================================

export function edgesOfRoom(site: InfiltrationSiteId, room: RoomId): InfiltrationEdgeDef[] {
  return pack.sites[site].edges.filter((e) => e.a === room || e.b === room);
}

export function otherRoom(edge: InfiltrationEdgeDef, from: RoomId): RoomId {
  return edge.a === from ? edge.b : edge.a;
}

export function findInfiltrationEdge(
  site: InfiltrationSiteId,
  from: RoomId,
  to: RoomId,
): InfiltrationEdgeDef | undefined {
  return pack.sites[site].edges.find(
    (e) => (e.a === from && e.b === to) || (e.a === to && e.b === from),
  );
}

export function roomInstruction(id: RoomId, door41Placed: boolean) {
  const room = pack.roomById[id];
  if (!door41Placed || id !== "pearl-records-room") return room.text;
  const label = room.name.toUpperCase() + " ";
  const sticker = pack.doorArchive["41"]?.find(text => text.startsWith(label));
  if (!sticker) throw new Error("Missing Records Room sticker in Door 41");
  return sticker.slice(label.length);
}

export function pearlAreaText(door: number, door41Placed = false) {
  const rooms = pack.sites.pearl.rooms.filter(r => r.pearlDoor === door);
  if (!rooms.length) throw new Error(`Unknown PEARL area ${door}`);
  return rooms.map(room => {
    const overlay = door41Placed && room.id === "pearl-records-room";
    const title = room.name.toUpperCase() + (overlay ? " · DOOR 41" : "");
    return `${title}\n${roomInstruction(room.id, door41Placed)}`;
  }).join("\n\n");
}

export function roomTitle(campaign: Pick<Campaign, "pearlOpenedDoors">, id: RoomId): string {
  const room = pack.roomById[id];
  return isRoomDiscovered(campaign, room.site, id) ? room.name : `Door ${room.pearlDoor}`;
}

export function isRoomDiscovered(campaign: Pick<Campaign, "pearlOpenedDoors">, site: InfiltrationSiteId, room: RoomId): boolean {
  if (site !== "pearl") return true;
  const door = pack.roomById[room].pearlDoor;
  return door !== undefined && campaign.pearlOpenedDoors.includes(door);
}

/** Reveals all facedown security tokens on walls adjacent to `room`. */
export function revealAdjacentSecurityTokens(
  game: Game,
  site: InfiltrationSiteId,
  room: RoomId,
): number {
  const active = game.infiltrationSites[site];
  if (!active) return 0;
  const adjEdgeIds = new Set(edgesOfRoom(site, room).map((e) => e.id));
  let revealedCount = 0;
  for (const tok of active.tokens) {
    if (adjEdgeIds.has(tok.edgeId) && !tok.revealed) {
      tok.revealed = true;
      revealedCount += 1;
    }
  }
  return revealedCount;
}

export function formatSecuritySymbol(sym: SecuritySymbol): string {
  if (sym.kind === "keypad") return `#${sym.value}`;
  if (sym.kind === "region") return pack.regionNames[sym.region];
  return sym.affiliation.toUpperCase();
}

/**
 * Checks whether revealing `cards` satisfies all `required` security symbols.
 * - Before Rule R: each revealed card can satisfy at most 1 symbol.
 * - With Rule R: one card can satisfy up to 1 keypad, 1 region, AND 1 affiliation symbol simultaneously.
 * - With Portable Computing Device: keypad numbers may be ±1 of the required number.
 */
export function canSatisfySecurityTokens(
  world: World,
  seat: SeatId,
  required: readonly SecuritySymbol[],
  cardIds: readonly CardId[],
): boolean {
  const game = world.game!;
  if (required.length === 0) return true;
  if (new Set(cardIds).size !== cardIds.length) return false;
  const cities: CityDef[] = [];
  for (const id of cardIds) {
    if (!game.players[seat].hand.includes(id)) return false;
    const city = cityOfCard(game, id);
    if (!city) return false;
    cities.push(cityDef(city));
  }

  const allowMultiSymbol = hasRule(world.campaign, "R");
  const hasPortable = hasAsset(world, seat, "portable-computing-device");

  // Build available slots from the revealed cards.
  // Before Rule R: 1 slot per card (matches any single symbol of that card).
  // With Rule R: 3 slots per card (keypad, region, affiliation).
  type Slot =
    | { cardIdx: number; mode: "any" }
    | { cardIdx: number; mode: "keypad" | "region" | "affiliation" };

  const slots: Slot[] = [];
  for (let i = 0; i < cities.length; i++) {
    if (allowMultiSymbol) {
      slots.push({ cardIdx: i, mode: "keypad" });
      slots.push({ cardIdx: i, mode: "region" });
      slots.push({ cardIdx: i, mode: "affiliation" });
    } else {
      slots.push({ cardIdx: i, mode: "any" });
    }
  }

  const matches = (slot: Slot, sym: SecuritySymbol): boolean => {
    const c = cities[slot.cardIdx]!;
    if (slot.mode !== "any" && slot.mode !== sym.kind) return false;
    if (sym.kind === "keypad") {
      return hasPortable ? Math.abs(c.keypad - sym.value) <= 1 : c.keypad === sym.value;
    }
    if (sym.kind === "region") return c.region === sym.region;
    return c.affiliation === sym.affiliation;
  };

  // Standard augmenting-path bipartite matching (small: <= 3 tokens, <= 8 cards)
  const slotOwner: (number | null)[] = slots.map(() => null);
  const dfs = (tokIdx: number, visited: Set<number>): boolean => {
    const sym = required[tokIdx]!;
    for (let s = 0; s < slots.length; s++) {
      if (visited.has(s) || !matches(slots[s]!, sym)) continue;
      visited.add(s);
      if (slotOwner[s] === null || dfs(slotOwner[s]!, visited)) {
        slotOwner[s] = tokIdx;
        return true;
      }
    }
    return false;
  };

  for (let t = 0; t < required.length; t++) {
    if (!dfs(t, new Set())) return false;
  }
  return true;
}

export function usedTempAliases(game: Game): OccupationId[] {
  return game.seats
    .map((s) => game.players[s].tempAlias)
    .filter((occ): occ is OccupationId => occ !== null);
}

export function availableTempAliases(game: Game): OccupationId[] {
  const used = new Set(usedTempAliases(game));
  return pack.occupations
    .filter((o) => o.affiliation === "allied" && !used.has(o.id))
    .map((o) => o.id);
}

export function createdUnburnedAliases(campaign: Campaign, passport: PassportColor): Affiliation[] {
  const p = campaign.passports[passport];
  return (["allied", "neutral", "soviet"] as const).filter(
    (aff) => p.aliases[aff].created && !p.aliases[aff].burned,
  );
}

export function activeContactsList(
  campaign: Campaign | PlayerView["campaign"],
): { passport: PassportColor; affiliation: Affiliation; assetIndex: number; asset: AttachedAsset }[] {
  const out: {
    passport: PassportColor;
    affiliation: Affiliation;
    assetIndex: number;
    asset: AttachedAsset;
  }[] = [];
  for (const color of Object.keys(campaign.passports) as PassportColor[]) {
    const p = campaign.passports[color];
    for (const aff of ["allied", "neutral", "soviet"] as const) {
      const alias = p.aliases[aff];
      if (!alias.created || alias.burned) continue;
      alias.assets.forEach((asset, assetIndex) => {
        if (!asset.dead && pack.assetById[asset.id].category === "contact") {
          out.push({ passport: color, affiliation: aff, assetIndex, asset });
        }
      });
    }
  }
  return out;
}

export function playerDisplayName(world: World, seat: SeatId): string {
  const p = world.game?.players[seat];
  if (!p) return seat;
  if (p.tempAlias) return `${seat} (${pack.occupationById[p.tempAlias].name})`;
  const alias = activeAliasOf(world, seat);
  if (alias) return `${alias.name || `${p.passport} ${p.activeAlias}`} (${seat})`;
  return seat;
}

export function formatPearlDoorRooms(door: PearlDoorNumber): string {
  const rooms = pack.sites.pearl.rooms.filter((r) => r.pearlDoor === door);
  return rooms.map((r) => `${r.name}: ${r.text}`).join("\n");
}
