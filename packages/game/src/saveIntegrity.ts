import { pack } from "./content/pack";
import { phaseOf } from "./helpers";
import { PASSPORT_COLORS, SEAT_IDS } from "./ids";
import type { Campaign, Game, Table, World } from "./state";
import { validateWardrobe } from "./wardrobe";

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
  if (c.results !== prior?.results && c.results.some(result => !Array.isArray(result?.seats))) invalid("incomplete result");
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
      }
    }
  }
}

function checkGame(g: Game, table: Table) {
  if (!g || !g.stats || !g.playerCards || !g.infiltrationSites ||
    ![g.log, g.objectives, g.seats, g.checkpoints, g.satellites, g.supplies?.symptoms,
      g.playerDeck, g.playerDiscard, g.threatDeck, g.threatDiscard, g.gameEndArea, g.pickedEvents,
      g.aliasesChosen, g.activeRestrictions].every(Array.isArray)) invalid("incomplete game");

  if (g.escalationsInPlay !== undefined && (!Array.isArray(g.escalationsInPlay) || g.firstDraw ||
    g.escalationsInPlay.length < 1 || g.escalationsInPlay.length > 2)) invalid("invalid Escalation draw");
  if (!g.players || g.seats.length < 2 || g.seats.length !== table.seats.length ||
    g.seats.length !== Object.keys(g.players).length || new Set(g.seats).size !== g.seats.length ||
    !g.seats.includes(g.active)) invalid("inconsistent active player or seats");
  for (const { seat } of table.seats) {
    const player = g.players[seat];
    if (!g.seats.includes(seat) || player?.seat !== seat || !Object.hasOwn(pack.cityById, player.location) ||
      !Array.isArray(player.hand) || !Array.isArray(player.usedThisTurn)) invalid(`missing player ${seat}`);
  }

  for (const objective of g.objectives) {
    if (typeof objective?.kind !== "string" || !Array.isArray(objective.eliminatedCities) ||
      !Array.isArray(objective.trialCardIds)) invalid("incomplete objective");
  }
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

export function validateSavedWorld({ table, stack, campaign, game }: World, previous?: World) {
  if (!Array.isArray(stack) || stack.some(frame => typeof frame?.t !== "string")) invalid("missing world.stack");
  if (!Array.isArray(table?.seats) || table.seats.some(s =>
    typeof s?.name !== "string" || typeof s.player !== "string" || !SEAT_IDS.includes(s.seat)) ||
    new Set(table.seats.map(s => s.seat)).size !== table.seats.length) invalid("invalid seats");

  checkCampaign(campaign, previous?.campaign);
  for (const frame of stack) {
    if (frame.t !== "scratch-passports") continue;
    if (!game || !Array.isArray(frame.pages) || !frame.pages.length || typeof frame.source !== "string" ||
      frame.pages.some(page => !PASSPORT_COLORS.includes(page?.passport) || !pack.affiliations.includes(page.affiliation) ||
        (page.holder !== null && !game.seats?.includes(page.holder)))) invalid("invalid passport loss");
  }
  if (game === null) return;
  checkGame(game, table);
  if (phaseOf({ table, stack, campaign, game }) === "lobby") invalid("missing mission phase");
  if (game.prologueRestore !== null || campaign.month === 0) {
    if (!game.prologueRestore || game.prologueRestore.month !== 0) invalid("missing Prologue checkpoint");
    checkCampaign(game.prologueRestore, previous?.game?.prologueRestore ?? undefined);
  }
}
