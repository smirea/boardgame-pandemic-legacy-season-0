import { temporaryCard } from "#lib/cards/catalog.ts";
import {
  actionArrival, passageRoom, roomTitle, aliasHandLimit, decemberChoices, intelTransfer, isFreeAction, isRestrictionActive, isTeamActive, keepsFlightCard, pursuitPreview, teamOn, pack, safehouseRemovalLabel, viewOptions, type AssetId, type RestrictionId, type PassportColor,
  type Action, type Answer, type IntelAction, type EventId, type CityId, type Command, type Decision, type OptionItem, type ObjectiveView, type PlayerView, type SeatId, type TeamId, type ThreatCard,
} from "@repo/game";
import { assetDetails, identityDetails } from "#lib/passports/identityDetails.ts";
import { cityContext } from "#lib/board/cityInfo.ts";
import type { DeckPrompt } from "#lib/scene/cardMoves.ts";
import { SYMBOL_BY_ID, type FieldSymbolId } from "#lib/symbols/symbols.ts";

type Kind = Action["a"];
export const orders: Record<Kind, [string, FieldSymbolId]> = {
  drive: ["Drive or ferry", "action"],
  "commercial-flight": ["Commercial flight", "allied"],
  "unrecorded-flight": ["Unrecorded flight", "soviet"],
  "share-intel": ["Share intel", "player-card"],
  "neutralize-agent": ["Neutralize", "agent"],
  "build-safehouse": ["Build safehouse", "safehouse"],
  "identify-target-city": ["Identify city", "target"],
  "assemble-team": ["Assemble team", "van-allied"],
  "drive-team": ["Drive team", "van-neutral"],
  "acquire-targets": ["Acquire targets", "target"],
  treat: ["Treat", "medusa"],
  "disrupt-trial": ["Disrupt trial", "exposed"],
  "change-alias": ["Change alias", "cover"],
  "spend-action-token": ["Use action token", "action-token"],
  "create-checkpoint": ["Place checkpoint", "checkpoint"],
  "get-treatment": ["Get treatment", "quarantine"],
  "disable-satellite": ["Disable satellite", "satellite"],
  "enter-infiltration": ["Enter site", "target"],
  "exit-infiltration": ["Leave site", "target"],
  infiltrate: ["Infiltrate", "target"],
  "complete-infiltration-objective": ["Complete mission", "target"],
  "unlock-hatchway": ["Unlock hatchway", "tunnel"],
  "coordinator-move": ["Coordinate", "action"],
  "clinic-planner-flight": ["Clinic flight", "action"],
  "aluminum-take": ["Collect intel", "debrief"],
  "cargo-pilot-flight": ["Cargo flight", "action"],
  "first-assistant-draw": ["Recover intel", "debrief"],
  "visa-move": ["Use visa", "cover"],
  "shop-owner-swap": ["Exchange goods", "briefcase"],
  "crime-boss-remove": ["Remove agent", "agent"],
  "politician-give": ["Pass intel", "debrief"],
  "field-medic-treat": ["Field treatment", "medusa"],
  "cobbler-convert": ["Convert team", "van-allied"],
  "test-pilot-remove-satellite": ["Intercept satellite", "satellite"],
  "spy-camera-draw": ["Spy camera", "surveillance"],
  "auth-424-remove": ["Use 424", "agent"],
  "auth-715-clear": ["Use 715", "agent"],
  "auth-405-move-team": ["Use 405", "van-allied"],
  "black-book-safehouse": ["Black book", "safehouse"],
  "experimental-medicine-treat": ["Experimental care", "medusa"],
  "unapproved-supplements-treat": ["Supplements", "medusa"],
  "tracking-device-peek": ["Tracking device", "surveillance"],
  "use-help-from-sabik": ["Call Sabik", "debrief"],
};

export function orderName(action: string) {
  return Object.hasOwn(orders, action) ? orders[action as Kind][0] : undefined;
}

/** The person in a seat, for votes, the turn intro and records that outlast an alias. */
export function personOf(view: PlayerView, seat: SeatId) {
  return view.table.seats.find((p) => p.seat === seat)?.name ?? seat;
}

/** The identity a seat is playing under, or nothing between covers. */
export function aliasOf(view: PlayerView, seat: SeatId) {
  const player = view.game?.players[seat];
  if (player?.tempAlias) return temporaryCard(player.tempAlias);
  if (!player?.passport || !player.activeAlias || player.needsTempAlias) return;
  const alias = view.campaign.passports[player.passport].aliases[player.activeAlias];
  return alias.created && alias.name.trim() ? alias : undefined;
}

/** What the table calls a seat, matching the name beside its portrait. */
export function nameOf(view: PlayerView, seat: SeatId) {
  return aliasOf(view, seat)?.name ?? personOf(view, seat);
}

export function referenceOwner(view: PlayerView, seat: SeatId | null) {
  return seat === null ? "Reserve" : seat === view.viewerSeat ? "You" : nameOf(view, seat);
}

export function teamLabel(id: string) {
  return id.replace("-", " ").replace(/^./, c => c.toUpperCase());
}

const listOr = new Intl.ListFormat("en", { type: "disjunction" });
const listAnd = new Intl.ListFormat("en", { type: "conjunction" });

export function flightPrompt(view: PlayerView) {
  const game = view.game!;
  const labels = game.players[game.active].commercialDestinations.map(id => SYMBOL_BY_ID[id].label);
  return `Choose a city from your hand (${listOr.format(labels)})`;
}

function joinSentences(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ") || undefined;
}

function activeActor(view: PlayerView) {
  const game = view.game!;
  const seat = game.active;
  const player = game.players[seat];
  const here = pack.cityById[player.location];
  const city = game.cities[player.location];
  const alias = player.passport && player.activeAlias
    ? view.campaign.passports[player.passport].aliases[player.activeAlias]
    : null;
  const occupation = player.tempAlias ?? alias?.occupation ?? null;
  const specialization = alias?.specialization ?? null;
  const assets = alias ? alias.assets.filter(a => !a.dead) : [];
  const hasAsset = (id: AssetId) => assets.some(a => a.id === id);
  const contactCity = (id: AssetId) => {
    const c = assets.find(a => a.id === id)?.city;
    return c ? pack.cityById[c].name : null;
  };
  return { game, seat, player, here, city, alias, occupation, specialization, assets, hasAsset, contactCity };
}

function singleTransferStatus(view: PlayerView, offer: IntelAction) {
  const { active, players } = view.game!;
  const { from, to, netGain } = intelTransfer(active, offer);
  const card = players[from].hand.find(c => c.id === offer.card)?.card;
  if (card?.kind !== "city") return;
  const city = pack.cityById[card.city].name;
  const over = players[to].hand.length + netGain > players[to].handLimit ? " (over hand limit)" : "";
  return from === active
    ? `Gives ${city} to ${nameOf(view, to)}${over}.`
    : `Takes ${city} from ${nameOf(view, from)}${over}.`;
}

export function actionDescription(view: PlayerView, kind: Kind): string {
  const { game, player, occupation, specialization, assets, hasAsset, contactCity } = activeActor(view);
  switch (kind) {
    case "drive":
      return "Move to a connected city.";
    case "commercial-flight":
      return player.commercialDestinations.includes("soviet")
        ? "Fly to a city in your hand. Keep Allied cards; discard Neutral or Soviet."
        : "Fly to a city in your hand. Keep Allied cards; discard Neutral.";
    case "unrecorded-flight":
      return "Discard your current city's card to fly to any city.";
    case "share-intel":
      return occupation === "research-assistant"
        ? "Give any City card to a player in your current city, or take that city's card."
        : "Give or take your current city's card with another player in the same city.";
    case "neutralize-agent":
      if (specialization === "deep-cover") return "Remove all agents from your current city.";
      if (hasAsset("gunbrella")) return "Remove 1 or 2 agents from your current city.";
      return "Remove 1 agent from your current city.";
    case "build-safehouse":
      return occupation === "clinic-planner"
        ? "Build a safehouse in your current city (no card needed)."
        : "Build a safehouse in your current city by discarding its card.";
    case "identify-target-city": {
      const verb = occupation === "electrician" ? "show" : "discard";
      const count = hasAsset("code-book") ? 2 : 3;
      return hasAsset("shortwave-radio")
        ? `At any safehouse, ${verb} ${count} City cards from the target's region to reveal the city.`
        : `At a safehouse in the target's region, ${verb} ${count} City cards from that region to reveal the city.`;
    }
    case "assemble-team": {
      const count = occupation === "hospital-administrator" ? 4 : 5;
      return `Place a team in your current city by discarding ${count} City cards of its affiliation at a safehouse.`;
    }
    case "drive-team":
      return "Move any team to a connected city (from anywhere).";
    case "acquire-targets":
      return "Complete an objective once active teams are in its target cities.";
    case "treat":
      return "Remove 1 disease cube from your current city.";
    case "disrupt-trial": {
      const trial = game.objectives.find(o => o.status === "active" && o.kind === "disrupt-trial");
      return trial?.trialRequireAll
        ? "Disrupt all remaining trial cities at once with active teams."
        : "Disrupt trials in every trial city with an active team.";
    }
    case "change-alias":
      return "At a safehouse, switch to another alias in your passport.";
    case "spend-action-token":
      return "Spend 1 Action token for 1 extra action (free).";
    case "create-checkpoint":
      return "Discard a City card matching your current city's affiliation to block Pursuit on an adjacent route.";
    case "get-treatment":
      return "At a safehouse, remove 1 Symptom card from your hand.";
    case "disable-satellite":
      return "At a bugged Control Center, remove that region's Satellite for this game.";
    case "enter-infiltration":
      return "Enter the infiltration site in your current city with a matching alias.";
    case "exit-infiltration":
      return "Leave the infiltration site from the Entrance.";
    case "infiltrate": {
      const pad = hasAsset("portable-computing-device") ? " (keypads ±1)" : "";
      return view.campaign.rules.includes("S")
        ? `Show matching City cards for a doorway, or any City card for a tunnel, to enter the next room${pad}.`
        : `Show City cards matching a doorway's security to enter the next room${pad}.`;
    }
    case "complete-infiltration-objective": {
      const obj = player.infiltration && game.objectives.find(o =>
        o.status === "active" && o.infiltrationSite === player.infiltration!.site && o.infiltrationRoom === player.infiltration!.room);
      if (!obj) return "Discard the required City cards in the objective room to complete the site objective.";
      const need = obj.infiltrationDiscardCount ?? 3;
      const aff = obj.infiltrationDiscardAffiliation ? ` ${SYMBOL_BY_ID[obj.infiltrationDiscardAffiliation].label}` : "";
      const roomName = roomTitle(view.campaign, player.infiltration!.room);
      return `Discard ${need}${aff} City cards in ${roomName} to complete ${obj.title}.`;
    }
    case "unlock-hatchway":
      return "Discard City cards totaling 10+ on keypads to place a Tunnel on a hatchway.";
    case "coordinator-move":
      return "Move any team or another player up to 3 cities away.";
    case "clinic-planner-flight":
      return "At a safehouse, discard any City card to fly to any city.";
    case "aluminum-take":
      return "Take any City card from another player in your current city (once per turn).";
    case "cargo-pilot-flight":
      return "Fly to any city with a safehouse.";
    case "first-assistant-draw":
      return "Take a Soviet City card from the Player discard pile (once per turn).";
    case "visa-move": {
      const visas = assets.filter(a => pack.assetById[a.id].category === "visa" && a.city);
      if (visas.length === 1) return `Fly directly to ${pack.cityById[visas[0]!.city!].name}.`;
      return "Fly directly to a Visa city.";
    }
    case "shop-owner-swap":
      return `In ${contactCity("shop-owner") ?? "the Shop Owner's city"}, trade 2 City cards for 1 City card from discard.`;
    case "crime-boss-remove":
      return `Remove 1 agent from ${contactCity("crime-boss") ?? "the Crime Boss's city"} or an adjacent city (once per turn).`;
    case "politician-give":
      return `In ${contactCity("politician") ?? "the Politician's city"}, give any City card to any player (once per turn).`;
    case "field-medic-treat":
      return `Remove 1 disease cube from ${contactCity("field-medic") ?? "the Field Medic's city"} or an adjacent city.`;
    case "cobbler-convert":
      return `Discard 3 City cards of one affiliation to switch a team in ${contactCity("cobbler") ?? "the Cobbler's city"} to that affiliation.`;
    case "test-pilot-remove-satellite":
      return `In ${contactCity("test-pilot") ?? "the Test Pilot's city"}, remove any Satellite from the game.`;
    case "spy-camera-draw":
      return "Take your current city's card from the Player discard pile.";
    case "auth-424-remove":
      return "Remove 1 agent from an adjacent city (once per turn).";
    case "auth-715-clear":
      return "Remove all agents from a city with an active team.";
    case "auth-405-move-team":
      return "Discard a City card to move any team to that city.";
    case "black-book-safehouse":
      return "Discard a City card to place a safehouse in that city.";
    case "experimental-medicine-treat":
      return "Remove all disease cubes from your current city.";
    case "unapproved-supplements-treat":
      return "Remove 1 disease cube from an adjacent city.";
    case "tracking-device-peek":
      return "Peek at the top 2 Threat cards (free).";
    case "use-help-from-sabik":
      return "Ignore 1 active Restriction this turn (free).";
  }
}

function actionStatus(view: PlayerView, kind: Kind, choices: OptionItem[], reason?: string): string | undefined {
  if (reason) return reason === "No actions left." ? undefined : reason;
  if (!choices.length) return;
  const { game, player, here, city, alias, specialization, assets, hasAsset } = activeActor(view);
  const carryNote = specialization === "transport-crew" && game.teams.some(t => t.city === player.location)
    ? `Can bring teams in ${here.name} along.`
    : "";
  const gogglesNote = hasAsset("infrared-goggles") && !player.usedThisTurn.includes("infrared-goggles")
    ? "Gain 2 Action tokens (Infrared Goggles)."
    : "";
  const firstAction = choices[0]!.command.type === "ACTION" ? choices[0]!.command.action : null;

  switch (kind) {
    case "drive":
      return joinSentences(
        choices.length === 1 && firstAction?.a === "drive" && `Moves to ${pack.cityById[firstAction.to].name}.`,
        carryNote,
      );
    case "commercial-flight": {
      const blocked = view.targetRefusals?.filter(item => item.kind === "commercial-flight") ?? [];
      const blockedNotes = Array.from(Map.groupBy(blocked, item => item.reason), ([why, items]) => {
        const names = listAnd.format(items.map(item => pack.cityById[item.city].name));
        return why.startsWith("Blocked by Watch List")
          ? `Can't fly to ${names} (Watch List).`
          : `${names}: ${why}`;
      });
      return joinSentences(
        isRestrictionActive(game, "unpredictable") && "Unpredictable: Allied flights also discard the card.",
        isRestrictionActive(game, "hesitant") && "Hesitant: Neutral flights discard 1 extra City card.",
        ...blockedNotes,
        carryNote,
      );
    }
    case "unrecorded-flight":
      return carryNote || undefined;
    case "share-intel":
      return joinSentences(
        choices.length === 1 && firstAction?.a === "share-intel" && singleTransferStatus(view, firstAction),
        isRestrictionActive(game, "soft") && "Soft: also discard 1 City card.",
      );
    case "neutralize-agent":
      return specialization === "deep-cover" && city.agents > 1
        ? `Removes ${city.agents} agents in ${here.name}.`
        : undefined;
    case "build-safehouse":
      return joinSentences(
        game.supplies.safehouses <= 0 && "All 8 built — choose one to move.",
        isRestrictionActive(game, "passive") && "Passive: also discard 1 extra City card.",
      );
    case "identify-target-city": {
      const regions = [...new Set(choices.flatMap(({ command }) => {
        if (command.type !== "ACTION" || command.action.a !== "identify-target-city") return [];
        const id = command.action.objective;
        const region = game.objectives.find(o => o.id === id)?.unknownRegion;
        return region ? [pack.regionNames[region]] : [];
      }))];
      return joinSentences(
        regions.length > 0 && `Reveals the ${listOr.format(regions)} target.`,
        isRestrictionActive(game, "evasive") && "Evasive: discard 1 extra City card.",
      );
    }
    case "assemble-team": {
      const aff = SYMBOL_BY_ID[here.affiliation].label;
      const relocating = choices.some(c => c.command.type === "ACTION" && c.command.action.a === "assemble-team" && !!c.command.action.relocateTeam);
      return joinSentences(
        relocating
          ? `All ${aff} teams placed — choose one to move to ${here.name}.`
          : `Places ${here.affiliation === "allied" ? "an" : "a"} ${aff} team in ${here.name}.`,
        isRestrictionActive(game, "arrogant") && "Arrogant: also discard 1 extra City card.",
      );
    }
    case "drive-team": {
      const blocked = view.targetRefusals?.filter(item => item.kind === "drive-team") ?? [];
      return joinSentences(...new Set(blocked.map(item => item.reason)));
    }
    case "acquire-targets": {
      const ids = [...new Set(choices.flatMap(({ command }) =>
        command.type === "ACTION" && command.action.a === "acquire-targets" ? [command.action.objective] : []))];
      const ready = ids.map(id => game.objectives.find(o => o.id === id)).filter((o): o is ObjectiveView => !!o);
      if (ready.length === 1) {
        const obj = ready[0]!;
        if (obj.kind === "unknown-city" && !obj.targetRevealed) {
          const covered = obj.positions.filter(p => p.required && p.active >= p.required).length;
          const total = obj.remainingCandidates?.length ?? obj.positions.length;
          if (covered < total) return `Guesses ${obj.title} (${covered}/${total} possible cities covered — wrong guess fails).`;
        }
        return `Completes ${obj.title}.`;
      }
      if (ready.length > 1) {
        const hasGuess = ready.some(obj => {
          if (obj.kind !== "unknown-city" || obj.targetRevealed) return false;
          const covered = obj.positions.filter(p => p.required && p.active >= p.required).length;
          return covered < (obj.remainingCandidates?.length ?? obj.positions.length);
        });
        return joinSentences(
          `Ready: ${listAnd.format(ready.map(o => o.title))}.`,
          hasGuess && "Wrong guess on an unknown target fails it.",
        );
      }
      return;
    }
    case "treat":
      return;
    case "disrupt-trial": {
      const trial = game.objectives.find(o => o.status === "active" && o.kind === "disrupt-trial");
      if (!trial) return;
      const disrupted = trial.positions.filter(p => p.required && p.active >= p.required).map(p => pack.cityById[p.city].name);
      const remaining = trial.positions.filter(p => p.required && p.active < p.required).map(p => pack.cityById[p.city].name);
      const exposed = view.campaign.rules.includes("F");
      const outcome = remaining.length
        ? `Disrupts ${listAnd.format(disrupted)}; leaves ${listAnd.format(remaining)} ${exposed ? "exposed" : "undisrupted"}. Closes objective.`
        : `Disrupts ${listAnd.format(disrupted)} and closes objective.`;
      const incautious = alias?.liabilities.some(l => l.id === "incautious");
      const symptoms = !incautious ? ""
        : !game.supplies.symptoms.length ? "No Symptoms left in reserve."
        : game.supplies.symptoms.length === 1 ? "Gain the last Symptom."
        : "Gain 2 Symptoms.";
      return joinSentences(outcome, symptoms);
    }
    case "change-alias": {
      if (choices.length === 1) {
        const target = changingIdentity(view, choices[0]!.command);
        if (!target) return;
        const aff = SYMBOL_BY_ID[target.alias.affiliation].label;
        return joinSentences(`Switches to ${target.alias.name} (${aff}).`, target.handChange && `${target.handChange}.`);
      }
      const labels = choices.flatMap(({ command }) =>
        command.type === "ACTION" && command.action.a === "change-alias"
          ? [SYMBOL_BY_ID[command.action.affiliation].label] : []);
      return labels.length ? `Available: ${listOr.format(labels)}.` : undefined;
    }
    case "spend-action-token":
      return player.actionTokens === 1 ? "Last token." : `${player.actionTokens} tokens left.`;
    case "create-checkpoint": {
      const aff = SYMBOL_BY_ID[here.affiliation].label;
      return joinSentences(
        `Uses 1 ${aff} City card.`,
        choices[0]?.moveCheckpoint && "All 12 placed — choose one to move.",
      );
    }
    case "get-treatment": {
      if (choices.length !== 1 || firstAction?.a !== "get-treatment") return;
      const card = player.hand.find(c => c.id === firstAction.card)?.card;
      return card?.kind === "symptom" ? `Removes ${card.name}.` : undefined;
    }
    case "disable-satellite":
      return `Removes the ${pack.regionNames[here.region]} Satellite.`;
    case "enter-infiltration": {
      const site = firstAction?.a === "enter-infiltration" ? pack.sites[firstAction.site].name : null;
      return joinSentences(site && `Enters ${site}.`, gogglesNote);
    }
    case "exit-infiltration":
      return joinSentences(`Returns to ${here.name}.`, gogglesNote);
    case "infiltrate": {
      const rooms = [...new Set(choices.flatMap(({ command }) =>
        command.type === "ACTION" && command.action.a === "infiltrate"
          ? [roomTitle(view.campaign, command.action.to)] : []))];
      return rooms.length ? `Can enter ${listAnd.format(rooms)}.` : undefined;
    }
    case "complete-infiltration-objective":
      return;
    case "unlock-hatchway": {
      const rooms = [...new Set(choices.flatMap(({ command }) =>
        command.type === "ACTION" && command.action.a === "unlock-hatchway"
          ? [roomTitle(view.campaign, passageRoom(view, command.action.edgeId))] : []))];
      return rooms.length ? `Opens tunnel to ${listAnd.format(rooms)}.` : undefined;
    }
    case "coordinator-move":
    case "clinic-planner-flight":
      return;
    case "aluminum-take":
      return choices.length === 1 && firstAction?.a === "aluminum-take"
        ? singleTransferStatus(view, firstAction) : undefined;
    case "cargo-pilot-flight":
      return joinSentences(
        choices.length === 1 && firstAction?.a === "cargo-pilot-flight" && `Flies to ${pack.cityById[firstAction.to].name}.`,
        carryNote,
      );
    case "first-assistant-draw": {
      if (choices.length !== 1 || firstAction?.a !== "first-assistant-draw") return;
      const card = game.playerDiscard.find(c => c.id === firstAction.card)?.card;
      return card?.kind === "city" ? `Takes ${pack.cityById[card.city].name}.` : undefined;
    }
    case "visa-move": {
      const cities = [...new Set(choices.flatMap(item => {
        const id = destination(view, item.command);
        return id ? [pack.cityById[id].name] : [];
      }))];
      const multiple = assets.filter(a => pack.assetById[a.id].category === "visa" && a.city).length > 1;
      return joinSentences(multiple && cities.length > 0 && `Flies to ${listOr.format(cities)}.`, carryNote);
    }
    case "shop-owner-swap":
      return;
    case "crime-boss-remove":
      return choices.length === 1 && firstAction?.a === "crime-boss-remove"
        ? `Removes 1 agent in ${pack.cityById[firstAction.city].name}.` : undefined;
    case "politician-give":
      return choices.length === 1 && firstAction?.a === "politician-give"
        ? singleTransferStatus(view, firstAction) : undefined;
    case "field-medic-treat":
      return choices.length === 1 && firstAction?.a === "field-medic-treat"
        ? `Removes 1 disease cube in ${pack.cityById[firstAction.city].name}.` : undefined;
    case "cobbler-convert": {
      if (choices.length !== 1 || firstAction?.a !== "cobbler-convert") return;
      const cardId = firstAction.cards[0] ?? choices[0]!.payment?.pool[0];
      const card = player.hand.find(c => c.id === cardId)?.card;
      if (card?.kind !== "city") return;
      const targetAff = SYMBOL_BY_ID[pack.cityById[card.city].affiliation].label;
      return `Switches ${teamLabel(firstAction.team)} to ${targetAff}.`;
    }
    case "test-pilot-remove-satellite":
      return choices.length === 1 && firstAction?.a === "test-pilot-remove-satellite"
        ? `Removes the ${pack.regionNames[firstAction.region]} Satellite.` : undefined;
    case "spy-camera-draw":
      return `Takes ${here.name}.`;
    case "auth-424-remove":
      return choices.length === 1 && firstAction?.a === "auth-424-remove"
        ? `Removes 1 agent in ${pack.cityById[firstAction.city].name}.` : undefined;
    case "auth-715-clear": {
      if (choices.length !== 1 || firstAction?.a !== "auth-715-clear") return;
      const count = game.cities[firstAction.city].agents;
      return `Clears ${count} ${count === 1 ? "agent" : "agents"} in ${pack.cityById[firstAction.city].name}.`;
    }
    case "auth-405-move-team":
      return;
    case "black-book-safehouse":
      return game.supplies.safehouses <= 0 ? "All 8 built — choose one to move." : undefined;
    case "experimental-medicine-treat":
      return city.diseaseCubes > 1 ? `Removes ${city.diseaseCubes} disease cubes in ${here.name}.` : undefined;
    case "unapproved-supplements-treat":
      return choices.length === 1 && firstAction?.a === "unapproved-supplements-treat"
        ? `Removes 1 disease cube in ${pack.cityById[firstAction.city].name}.` : undefined;
    case "tracking-device-peek":
      return;
    case "use-help-from-sabik": {
      const left = view.campaign.helpFromSabikBoxesLeft;
      if (!left) return;
      return left === 1 ? "Last use — destroys this card." : `${left} uses left.`;
    }
  }
}

export function exchangeLabel(view: PlayerView, offer: IntelAction, selecting = false) {
  const { active, players } = view.game!;
  const { from: giver, to: recipient, netGain } = intelTransfer(active, offer);
  const city = (seat: SeatId, id: string) => {
    const card = players[seat].hand.find(c => c.id === id)?.card;
    if (card?.kind !== "city") throw new Error("A proposed exchange requires a held City card");
    return pack.cityById[card.city];
  };
  const card = city(giver, offer.card);
  const { hand, handLimit } = players[recipient];
  const count = hand.length + netGain;
  const over = count > handLimit ? ` · Over hand limit · ${count}/${handLimit}` : "";
  const exchange = `${nameOf(view, giver)} → ${nameOf(view, recipient)} · ${card.name} · ${cityContext(card.id)}${over}`;
  if (offer.a === "politician-give") return `Politician · ${exchange}`;
  if (offer.a === "aluminum-take") return `Aluminum Salesperson · ${exchange}`;
  if (!offer.extraDiscard) return exchange;
  const cost = selecting ? "discard one City card" : `${nameOf(view, active)} discards ${city(active, offer.extraDiscard).name}`;
  return `${exchange} · Soft · ${cost}`;
}

export function changingIdentity(view: PlayerView, cmd: Command) {
  if (cmd.type !== "ACTION" || cmd.action.a !== "change-alias" || !view.game) return;
  const player = view.game.players[view.game.active];
  if (!player.passport) return;
  const alias = view.campaign.passports[player.passport].aliases[cmd.action.affiliation];
  const limit = aliasHandLimit(alias);
  const handChange = limit === player.handLimit ? "" : player.hand.length > limit
    ? `Over hand limit · ${player.hand.length}/${limit}`
    : `Hand limit ${player.handLimit} → ${limit}`;
  return { alias, handChange, ...identityDetails(alias, player.usedThisTurn) };
}

export function liabilityTarget(view: PlayerView) {
  const pending = view.game?.pendingTop;
  if (!view.game || pending?.t !== "choose-liability") return;
  const player = view.game.players[pending.seat];
  const color = pending.targetAlias?.passport ?? player.passport;
  const affiliation = pending.targetAlias?.affiliation ?? player.activeAlias;
  if (!color || !affiliation) return;
  const alias = view.campaign.passports[color].aliases[affiliation];
  return `${alias.name} · ${affiliation[0]!.toUpperCase() + affiliation.slice(1)}`;
}

export function gogglesCandidate(view: PlayerView, answer: Answer) {
  if (answer.t !== "free-infrared-goggles" || answer.skip) return;
  const { passport, affiliation } = answer;
  if (!passport || !affiliation) throw new Error("Missing passport page for Infrared Goggles");
  const alias = view.campaign.passports[passport].aliases[affiliation];
  return { alias, holder: passportHolder(view, passport), cover: identityDetails(alias).cover };
}

function passportHolder(view: PlayerView, passport: PassportColor) {
  const game = view.game!;
  const seat = game.seats.find(id => game.players[id].passport === passport)
    ?? view.campaign.seating.find(entry => entry.passport === passport)?.seat;
  return seat ? nameOf(view, seat) : "Reserve";
}

export function contactChoice(view: PlayerView, answer: Answer) {
  if (answer.t !== "kill-contact") return;
  const { passport, affiliation, assetIndex } = answer;
  const alias = view.campaign.passports[passport].aliases[affiliation];
  const item = alias.assets[assetIndex]!;
  const { asset, label, city } = assetDetails(item, []);
  if (!city || asset.category !== "contact") throw new Error("Missing contact or city for cross-out");
  const holder = passportHolder(view, passport);
  const duplicate = Object.values(view.campaign.passports).some(book =>
    book.color !== passport && book.aliases[affiliation].name === alias.name &&
    book.aliases[affiliation].assets.some(other => other.id === item.id && other.city === item.city && !other.dead));
  const slot = alias.assets.filter(other => other.id === item.id && other.city === item.city && !other.dead).length > 1;
  const owner = [holder, alias.name, SYMBOL_BY_ID[affiliation].label, duplicate && `${passport} passport`, slot && `Slot ${assetIndex + 1}`].filter(Boolean).join(" · ");
  return { title: `${label} · ${city}`, owner, ability: asset.text };
}

export function decisionLabel(view: PlayerView, answer: Answer) {
  const game = view.game;
  if (!game) return;
  switch (answer.t) {
    case "choose-liability": {
      const def = pack.liabilityById[answer.liability];
      const region = def.needsRegion && game.pendingTop?.t === answer.t ? ` · ${pack.regionNames[game.pendingTop.region]}` : "";
      return `${def.name}${region} — ${def.text}`;
    }
    case "december-choice":
      if (game.pendingTop?.t === answer.t) return decemberChoices[game.pendingTop.variant][answer.choice].label;
      break;
    case "kill-contact": {
      const { title, owner } = contactChoice(view, answer)!;
      return `Cross out ${title} · ${owner}`;
    }
    case "free-infrared-goggles": {
      const candidate = gogglesCandidate(view, answer);
      if (!candidate) return "Decline Infrared Goggles";
      const { holder, alias } = candidate;
      return `${holder} · ${alias.name} · ${SYMBOL_BY_ID[alias.affiliation].label}`;
    }
    case "distribute-action-tokens":
      return `Give 1 Action token to ${nameOf(view, answer.seat)}`;
    case "choose-return-symptom": {
      if (answer.skip) return "Keep all Symptoms";
      if (!answer.seat) break;
      const card = game.players[answer.seat].hand.find(h => h.id === answer.card)?.card;
      if (card?.kind === "symptom") return `Return ${card.name} · ${nameOf(view, answer.seat)}`;
      break;
    }
    case "remove-safehouse":
      return safehouseRemovalLabel(answer.city, game.cities[answer.city].permanentSafehouse);
  }
}

export function orderLabel(view: PlayerView, item: OptionItem) {
  const cmd = item.command;
  if (cmd.type === "DECIDE") return decisionLabel(view, cmd.answer) ?? readable(view, item.label);
  const changing = changingIdentity(view, cmd);
  if (changing) return [changing.alias.name, changing.occupation?.name].filter(Boolean).join(" · ");
  return cmd.type === "ACTION" && (cmd.action.a === "share-intel" || cmd.action.a === "politician-give" || cmd.action.a === "aluminum-take")
    ? exchangeLabel(view, cmd.action, !!item.payment)
    : readable(view, item.label);
}

export function readable(view: PlayerView, text: string) {
  return text
    .replaceAll("cover-pip:", "Cover loss · ")
    .replace(/\s*\(or\s+['"][^)]*\)?/gi, "")
    .replace(/;\s*or\s+['"][^'"]*['"]/gi, "")
    .replaceAll(" <-> ", " ↔ ").replaceAll(" -> ", " → ")
    .replace(/\b(?:allied|neutral|soviet)-\d+\b/g, teamLabel)
    .replace(/\b(?:city:|event:)?([a-z]+(?:-[a-z]+)*)\b/g, (word, key) => pack.cityById[key as CityId]?.name ?? pack.eventById[key as EventId]?.name ?? word)
    .replace(/\b(?:seat-|Agent )([1-4])\b/g, (_, num) => nameOf(view, `seat-${num}` as SeatId));
}

const affectedOrder: Record<RestrictionId, Kind> = {
  "oversight-required": "acquire-targets",
  erratic: "share-intel",
  "too-cautious": "assemble-team",
  passive: "build-safehouse",
  evasive: "identify-target-city",
  arrogant: "assemble-team",
  hesitant: "commercial-flight",
  unpredictable: "commercial-flight",
  soft: "share-intel",
  callous: "drive-team",
};

export function actionRows(view: PlayerView) {
  const options = viewOptions(view, "active");
  return (Object.keys(orders) as Kind[]).flatMap((kind) => {
    const choices = options.filter((o) => o.command.type === "ACTION" && o.command.action.a === kind);
    const reason = view.unavailableReasons[kind];
    if (!choices.length && !reason) return [];
    const [name, symbol] = orders[kind];
    const restrictions = view.game?.activeRestrictions
      .filter(id => affectedOrder[id] === kind && isRestrictionActive(view.game!, id))
      .map(id => pack.restrictionById[id]) ?? [];
    const description = actionDescription(view, kind);
    const status = actionStatus(view, kind, choices, reason);
    return [{ kind, name, symbol, description, status, choices, reason, restrictions }];
  });
}

export function destination(view: PlayerView, cmd: Command): CityId | undefined {
  if (cmd.type === "ACTION") {
    const act = cmd.action;
    if ((act.a === "commercial-flight" || act.a === "black-book-safehouse" || act.a === "auth-405-move-team") && view.game) {
      const card = view.game.players[view.game.active].hand.find((h) => h.id === act.card)?.card;
      return card?.kind === "city" ? card.city : undefined;
    }
    if (act.a === "visa-move" && view.game) {
      const { passport, activeAlias } = view.game.players[view.game.active];
      if (passport && activeAlias) return view.campaign.passports[passport].aliases[activeAlias].assets.find((a) => a.id === act.asset)?.city ?? undefined;
    }
    if ("city" in act) return act.city;
    if ("neighbor" in act) return act.neighbor;
    if ("targetCity" in act) return act.targetCity;
    if ("to" in act && act.a !== "infiltrate" && act.a !== "politician-give") return act.to;
  }
  if (cmd.type === "PLAY") {
    const play = cmd.play;
    if ("city" in play) return play.city;
    if ("to" in play) return play.to;
  }
  if (cmd.type === "DECIDE") {
    if ("city" in cmd.answer) return cmd.answer.city;
    if (cmd.answer.t === "border-security") return cmd.answer.neighbor;
    if (cmd.answer.t === "room-choice") {
      const pick = cmd.answer.choice;
      if ("city" in pick) return pick.city;
      if (pick.room === "pearl-archives") {
        const card = view.game?.playerDiscard.find(c => c.id === pick.card)?.card;
        if (card?.kind === "city") return card.city;
      }
    }
  }
  return undefined;
}

export function involves(option: OptionItem, card: string) {
  const cmd = option.command;
  if (option.payment?.pool.includes(card)) return true;
  const inputs = cmd.type === "ACTION" ? cmd.action : cmd.type === "PLAY" ? cmd.play : cmd.type === "DECIDE" ? cmd.answer : null;
  return inputs && Object.values(inputs).some((v) => v === card || (Array.isArray(v) && v.includes(card)));
}

export function immediate(view: PlayerView, choices: OptionItem[], aimed = false): boolean {
  if (choices.length !== 1) return false;
  const item = choices[0]!;
  const cmd = item.command;
  if (cmd.type !== "ACTION" || item.payment || item.moveCheckpoint || item.passengers?.length ||
    item.blockedOnArrival || item.removesPursuit) return false;
  const a = cmd.action;
  if (("relocateFrom" in a && a.relocateFrom) || ("relocateTeam" in a && a.relocateTeam) ||
    ("extraDiscard" in a && a.extraDiscard) || ("extraCard" in a && a.extraCard)) return false;
  const game = view.game!;
  switch (a.a) {
    case "spend-action-token": case "neutralize-agent": case "treat": case "crime-boss-remove":
    case "field-medic-treat": case "experimental-medicine-treat": case "unapproved-supplements-treat":
    case "auth-715-clear": case "auth-424-remove": case "get-treatment": case "disable-satellite":
    case "test-pilot-remove-satellite": case "exit-infiltration": case "build-safehouse":
    case "assemble-team": case "cobbler-convert":
      return true;
    case "share-intel": case "politician-give": case "aluminum-take": {
      const { to, netGain } = intelTransfer(game.active, a);
      const recipient = game.players[to];
      return recipient.hand.length + netGain <= recipient.handLimit;
    }
    case "spy-camera-draw": case "first-assistant-draw": {
      const player = game.players[game.active];
      return (aimed || a.a === "spy-camera-draw") && player.hand.length < player.handLimit;
    }
    case "create-checkpoint": case "black-book-safehouse":
      return aimed;
    case "drive-team": case "auth-405-move-team":
      return aimed && item.removesPursuit === false;
    case "drive": case "commercial-flight": case "unrecorded-flight": case "cargo-pilot-flight":
    case "clinic-planner-flight": case "visa-move": case "coordinator-move": {
      if (!aimed && a.a !== "drive") return false;
      if (a.a === "coordinator-move" && a.target.kind === "team") return item.removesPursuit === false;
      const city = destination(view, cmd);
      return !!city && simpleArrival(view, item, city);
    }
    default: return false;
  }
}

function simpleArrival(view: PlayerView, item: OptionItem, city: CityId) {
  const cmd = item.command;
  if (item.blockedOnArrival || item.passengers?.length ||
    (cmd.type === "ACTION" && "carryTeams" in cmd.action && cmd.action.carryTeams?.length)) return false;
  const arrival = actionArrival(view, item, city);
  return !!arrival && !arrival.requested && !arrival.symptomsReturned;
}

function agentCount(count: number) {
  return `${count} agent${count === 1 ? "" : "s"}`;
}

export function endMopUp(view: PlayerView) {
  const game = view.game!;
  const covered = new Set(game.teams.flatMap(team => team.city && isTeamActive(team) ? [team.city] : []));
  const total = [...covered].reduce((sum, city) => sum + game.cities[city].agents, 0);
  return total ? `Mop Up clears ${agentCount(total)}` : undefined;
}

export function arrivalSymptomText(arrival: { symptomsReturned: number; requested: number; symptomsGained: number }): string | null {
  if (arrival.symptomsReturned) {
    return `Return ${arrival.symptomsReturned} ${arrival.symptomsReturned === 1 ? "Symptom" : "Symptoms"} on arrival.`;
  }
  if (!arrival.requested) return null;
  const gained = `Gain ${arrival.symptomsGained} ${arrival.symptomsGained === 1 ? "Symptom" : "Symptoms"} on arrival.`;
  return arrival.symptomsGained < arrival.requested
    ? `${gained} Symptom supply exhausted · short ${arrival.requested - arrival.symptomsGained}.`
    : gained;
}

export function teamArrival(view: PlayerView, city: CityId, teams: TeamId[], removed = 0) {
  const game = view.game!;
  const active = teams.some(id => isTeamActive(teamOn(game, id)!, city));
  const covered = game.teams.some(team => team.city === city && !teams.includes(team.id) && isTeamActive(team));
  const count = game.cities[city].agents - removed;
  if (!count) return removed ? "None left for Mop Up" : "No agents to clear";
  if (covered) return `Already covered · Mop Up clears ${agentCount(count)}`;
  return active ? `Mop Up clears ${agentCount(count)} if still in ${pack.cityById[city].name}` : "Mop Up clears none";
}

export function driveTeamHint(view: PlayerView, item: OptionItem) {
  const cmd = item.command;
  if (cmd.type !== "ACTION" || cmd.action.a !== "drive-team") return;
  const { team, to } = cmd.action;
  const active = isTeamActive(teamOn(view.game!, team)!, to);
  const effect = pursuitPreview(view, [{ team, to }])?.text ?? teamArrival(view, to, [team]);
  return `${active ? "Active" : "Inactive"} · ${effect}`;
}

export function routeHint(view: PlayerView, city: CityId, choices: OptionItem[]) {
  const item = choices[0]!;
  const cmd = item.command;
  if (cmd.type !== "ACTION") return;
  switch (cmd.action.a) {
    case "commercial-flight":
      if (keepsFlightCard(view.game!, city)) return "Keep card";
      return item.payment ? `Discard ${1 + item.payment.count} cards` : "Discard card";
    case "drive":
    case "drive-team":
      return [immediate(view, choices, true) ? "Move now" : "Review move", driveTeamHint(view, item)].filter(Boolean).join(" · ");
  }
}

const spendsCard = new Set<Kind>([
  "unrecorded-flight", "clinic-planner-flight", "build-safehouse", "create-checkpoint", "black-book-safehouse", "auth-405-move-team",
]);

/** What an order takes: an action unless it is free, and the City cards it needs when every way of taking it needs as many. */
export function orderCost(view: PlayerView, choices: readonly OptionItem[]) {
  const counts = new Set(choices.map(({ command, payment }) => {
    if (command.type !== "ACTION") return 0;
    const a = command.action;
    if (a.a === "commercial-flight") {
      return Number(!keepsFlightCard(view.game!, destination(view, command)!)) + (payment?.count ?? 0);
    }
    if (payment) return payment.count + Number(a.a === "build-safehouse" && !!a.card);
    if (a.a === "shop-owner-swap") return a.discardCards.length;
    if ("cards" in a) return a.cards.length;
    return Number(spendsCard.has(a.a) && "card" in a && !!a.card);
  }));
  const command = choices[0]?.command;
  return { free: command?.type === "ACTION" && isFreeAction(command.action), cards: counts.size === 1 ? [...counts][0]! : 0 };
}

export function verb(cmd: Command) {
  switch (cmd.type) {
    case "ACTION": return isFreeAction(cmd.action) ? "Use free action" : "Spend 1 action";
    case "PLAY": return "Play event";
    case "END_ACTIONS": return "End actions";
    case "PURCHASE": return "Purchase";
    case "REFUND": return "Refund";
    case "UNDO": return "Undo";
    default: return "Confirm";
  }
}

type Escalation = Extract<Decision, { t: "escalation" }>;

export function threatNames(cards: readonly Pick<ThreatCard, "kind" | "city">[]) {
  return cards.map(c => pack.cityById[c.city].name + (c.kind === "infection" ? " (Infection)" : "")).join(", ");
}

export function readyOrder(view: PlayerView, objective: ObjectiveView) {
  if (objective.status !== "active") return;
  if ((objective.remainingCandidates || objective.kind === "disrupt-trial") &&
    objective.positions.some(p => p.required && p.active < p.required)) return;
  for (const { command } of viewOptions(view, "active")) {
    if (command.type !== "ACTION") continue;
    const action = command.action;
    if ((action.a === "acquire-targets" || action.a === "disrupt-trial") && action.objective === objective.id) {
      return orders[action.a][0];
    }
  }
}

export function pursuitWarning(spread: NonNullable<ObjectiveView["pursuit"]>) {
  const reasons = [];
  if (spread.shortfall) reasons.push(`Short by ${spread.shortfall}`);
  if (spread.soviet.length) reasons.push(`Would reach ${spread.soviet.map(id => pack.cityById[id].name).join(", ")}`);
  if (reasons.length) return `Spreading now would fail this objective. ${reasons.join(" · ")}`;
}

/** `prompt` names the object that carries the step out. A step with nothing to handle has none. */
export function escalationStep(game: NonNullable<PlayerView["game"]>, pending: Escalation): { action: string; detail: string; prompt?: DeckPrompt } {
  switch (pending.step) {
    case "increase": {
      const next = pack.threatTrack[game.threatLevelIndex + 1];
      return {
        action: next === undefined ? "Continue" : "Advance threat marker",
        prompt: next === undefined ? undefined : { at: "track", label: `Push to ${next}` },
        detail: next === undefined ? `Last space · Threat level ${game.threatLevel}.`
          : next === game.threatLevel ? `Next space · still ${next} Threat draws.` : `Threat level ${game.threatLevel} → ${next}.`,
      };
    }
    case "add-agents": return game.threatDeckCount ? {
      action: "Draw bottom Threat",
      detail: "Draw from the bottom. Add three agents for a City card.",
      prompt: { at: "bottom", label: "Pull the bottom card" },
    } : { action: "Continue", detail: "No Threat card to draw." };
    case "intensify": return {
      action: "Intensify",
      prompt: game.threatDiscard.length ? { at: "threatDiscard", label: "Shuffle back in" } : undefined,
      detail: game.threatDiscard.length && game.threatDiscard.length <= 4
        ? `Shuffle ${threatNames(game.threatDiscard)} onto the Threat deck.`
        : `Shuffle ${game.threatDiscard.length} discarded cards onto the Threat deck.`,
    };
    case "pursuit": {
      const spread = game.objectives.find(o => o.pursuit)?.pursuit;
      if (!spread) return { action: "Continue", detail: "No active Pursuit." };
      return {
        action: spread.needed ? "Spread pursuit" : "Continue",
        prompt: spread.needed ? { at: "pursuit", label: "Spread pursuit" } : undefined,
        detail: pursuitWarning(spread) ?? (spread.needed
          ? `Place ${spread.needed} Pursuit token${spread.needed === 1 ? "" : "s"} in adjacent cities.`
          : "All routes blocked. No tokens to place."),
      };
    }
  }
}

export function decisionTitle(view: PlayerView, pending: Decision) {
  if (pending.t === "room-choice") return roomTitle(view.campaign, pending.room);
  const title = decisionTitles[pending.t];
  return pending.t === "distribute-action-tokens" ? `${title} · ${pending.remaining} left` : title;
}

export const decisionTitles: Record<Decision["t"], string> = {
  "create-aliases": "Sign your passport",
  "psych-questions": "Mental assessment",
  "transmission-report": "Transmission report",
  "deployment-report": "Deployment report",
  "sabik-offer": "Sabik's offer",
  "file-report": "File one report",
  "door14-briefcase": "The briefcase",
  "place-counter-surveillance": "Place counter-surveillance",
  "kill-contact": "Choose a contact",
  "free-infrared-goggles": "Issue infrared goggles",
  "december-choice": "Make a choice",
  "distribute-action-tokens": "Assign an action token",
  "choose-return-symptom": "Return a symptom",
  "remove-agents-board": "Remove an agent",
  "reveal-pearl-tokens": "Reveal security",
  "place-free-checkpoint": "Place a checkpoint",
  "pick-temp-alias": "Choose a temporary alias",
  "hand-limit": "Over hand limit",
  "discard-card": "Discard a card",
  "cover-mitigation": "Protect your cover",
  "choose-liability": "Choose a liability",
  escalation: "Escalation",
  "remove-safehouse": "Remove a safehouse",
  forecast: "Reorder the threat cards",
  "border-security": "Border security",
  "room-choice": "Inspect this room",
};
