import { combinations, comparePayments, hatchwaySummary, officeOffer, siteOffer, siteSelection } from "./siteOffers";
import { canPreparePassport, defaultAliasEntries, signingStage } from "./wardrobe";
import { assetStacks, placementCities } from "./legacy";
import { actionCost, assemblyRequirements, cardsByAffiliation, checkpointRequirements, intelExchanges, neutralizeRestriction, priceText, TRACKING_DEVICE_LIMIT, type Action } from "./actions";
import { pack } from "./content/pack";
import { activeEventsInReserve } from "./flow";
import {
  activeContactsList,
  agentsRemovedOnEntry,
  activeTeamsInCity,
  objectiveCities,
  usesAcquireTargets,
  trialCoverage,
  hasLiability,
  objectiveTeamCount,
  availableTempAliases,
  canMitigateCover,
  citiesWithin,
  cityDef,
  cityOfCard,
  threatLabel,
  cityEntrySymptomEffect,
  createdUnburnedAliases,
  currentOccupation,
  currentSpecialization,
  discardableHandCards,
  edgesOfRoom,
  findAsset,
  formatSecuritySymbol,
  hasAsset,
  hasCheckpoint,
  hasPendingWork,
  hasRule,
  isRestrictionActive,
  keepsFlightCard,
  isSymptomCard,
  otherRoom,
  phaseOf,
  pawnArrivals,
  pursuitPreview,
  unusedTeam,
  roomTitle,
  seatOfPlayer,
  topDecision,
  ASSET_SLOTS,
} from "./helpers";
import type {
  AssetId,
  CardId,
  CityId,
  InfiltrationSiteId,
  ObjectiveId,
  TeamId,
  PlayerId,
  SeatId,
} from "./ids";
import { PASSPORT_COLORS } from "./ids";
import type { Command } from "./engine";
import { reject } from "./engine";
import type { Answer, Play } from "./plays";
import { decemberChoices, decisionOwner } from "./plays";
import type { PlayerView } from "./view";
import type { Game, PlayerState, Purchase, World } from "./state";

export type OptionItem = {
  key: string;
  label: string;
  category: "setup" | "turn" | "action" | "event" | "decision" | "upkeep" | "lobby";
  command: Command;
  symptomsOnArrival?: number;
  blockedOnArrival?: { seat: SeatId; reason: string };
  removesPursuit?: boolean;
  payment?: CityPayment;
  passengers?: TeamId[];
  agentsRemovedOnArrival?: number;
  passengerPursuit?: NonNullable<ReturnType<typeof pursuitPreview>>;
  moveCheckpoint?: boolean;
};

export function actionArrival(view: PlayerView, item: OptionItem, to: CityId) {
  if (item.symptomsOnArrival === undefined || item.command.type !== "ACTION") return;
  const { action } = item.command;
  const seat = action.a === "coordinator-move" && action.target.kind === "pawn" ? action.target.seat : view.game!.active;
  return pawnArrivals(view, to, [seat])[0];
}

function addIfLegal(
  out: OptionItem[],
  world: World,
  undoDepth: number,
  item: OptionItem,
): void {
  if (reject(world, item.command, undoDepth) === null) {
    const c = item.command;
    if ((c.type === "ACTION" && c.action.a === "create-checkpoint" && c.action.relocateFrom)
      || (c.type === "DECIDE" && (c.answer.t === "place-free-checkpoint" || c.answer.t === "border-security") && c.answer.relocateFrom)) {
      item.moveCheckpoint = true;
    }
    out.push(item);
  }
}

function* selections<T>(items: readonly T[], min: number, max = min): Generator<T[]> {
  const chosen: T[] = [];
  function* choose(start: number, needed: number): Generator<T[]> {
    if (needed === 0) {
      yield [...chosen];
      return;
    }
    for (let i = start; i <= items.length - needed; i++) {
      chosen.push(items[i]!);
      yield* choose(i + 1, needed - 1);
      chosen.pop();
    }
  }
  for (let count = min; count <= Math.min(items.length, max); count++) yield* choose(0, count);
}

export type CityPayment = {
  site?: { choices: number; title?: string; examples?: CardId[][] };
  pool: CardId[];
  count: number;
  /** One card may be outside this set under Arrogant or Evasive. */
  matching?: CardId[];
  reveal?: boolean;
  discardAfterReveal?: CardId;
  instruction?: string;
};

type PricedAction =
  | { a: "identify-target-city"; objective: ObjectiveId }
  | { a: "assemble-team"; relocateTeam?: TeamId }
  | { a: "cobbler-convert"; team: TeamId }
  | { a: "shop-owner-swap"; takeCard: CardId }
  | { a: "clinic-planner-flight"; to: CityId }
  | { a: "create-checkpoint"; neighbor: CityId; relocateFrom?: [CityId, CityId] }
  | Extract<Action, { a: "commercial-flight" | "build-safehouse" | "share-intel" }>;

function pay(action: PricedAction | Action, cards: CardId[], discardAfterReveal?: CardId): Action {
  switch (action.a) {
    case "commercial-flight":
    case "build-safehouse": return { ...action, extraCard: cards[0]! };
    case "share-intel": return { ...action, extraDiscard: cards[0]! };
    case "create-checkpoint":
    case "clinic-planner-flight": return { ...action, card: cards[0]! };
    case "shop-owner-swap": return { ...action, discardCards: [cards[0]!, cards[1]!] };
    case "identify-target-city": return { ...action, cards: discardAfterReveal ? [...cards, discardAfterReveal] : cards };
    case "assemble-team":
    case "cobbler-convert": return { ...action, cards };
    default: throw new Error(`No card selection for ${action.a}`);
  }
}

function* eligiblePayments({ count, pool, matching }: CityPayment) {
  for (const cards of selections(pool, count)) {
    if (matching && cards.filter(id => !matching.includes(id)).length > 1) continue;
    yield cards;
  }
}

function paidKey(key: string, action: Action, cards: CardId[], first: boolean) {
  const cities = cards.map(id => id.slice("city:".length));
  if (action.a === "clinic-planner-flight") return `clinic-fly:${cities[0]}:${action.to}`;
  if (action.a === "create-checkpoint") return `${key}:${cities[0]}`;
  return first ? key : `${key}:pay:${cities.join("+")}`;
}

/** Expand a single chosen order after its recipient, destination and any relocation are known. */
export function paymentOptions(item: OptionItem) {
  const { payment, command, key, label, ...rest } = item;
  if (payment?.site) {
    const unlock = command.type === "ACTION" && command.action.a === "unlock-hatchway";
    const sets = [...selections(payment.pool, payment.count, unlock ? payment.pool.length : payment.count)];
    if (unlock) sets.sort(comparePayments);
    return sets.flatMap(cards => {
      const paid = siteSelection(item, cards).item;
      return paid ? [{ cards, item: paid }] : [];
    });
  }
  if (!payment || command.type !== "ACTION") throw new Error("Order has no City payment");
  const choices: { cards: CardId[]; item: OptionItem }[] = [];
  const title = (id: CardId) => cityDef(id.slice("city:".length) as CityId).name;
  for (const cards of eligiblePayments(payment)) {
    const action = pay(command.action, cards, payment.discardAfterReveal);
    const spend = payment.reveal ? "Reveal" : "Discard";
    const price = `${spend} ${cards.map(title).join(" + ")}`;
    choices.push({
      cards,
      item: {
        ...rest, key: paidKey(key, action, cards, choices.length === 0),
        label: `${label} · ${price}`,
        command: { ...command, action },
      },
    });
  }
  return choices;
}

function canCarry(action: Action): action is Extract<Action, { carryTeams?: TeamId[] }> {
  return action.a === "drive" || action.a === "commercial-flight" || action.a === "unrecorded-flight" ||
    action.a === "cargo-pilot-flight" || action.a === "visa-move";
}

export function withPassengers(item: OptionItem, teams: TeamId[]): OptionItem {
  if (!teams.length) return item;
  const { command, passengers } = item;
  if (command.type !== "ACTION" || !canCarry(command.action) ||
      new Set(teams).size !== teams.length || !teams.every(id => passengers?.includes(id))) {
    throw new Error("Unavailable passenger");
  }
  const key = item.key.replace(":", "-carry:");
  const effect = item.passengerPursuit;
  const removal = effect && teams.some(team => effect.teams.includes(team));
  return {
    ...item,
    key: teams.length === passengers?.length ? key : `${key}:with:${teams.join("+")}`,
    label: `${item.label} · Carry ${teams.join(" + ")}${removal ? " · " + effect.text : ""}`,
    removesPursuit: !!removal,
    command: { ...command, action: { ...command.action, carryTeams: teams } },
  };
}

export function checkpointOptions(item: OptionItem, checkpoints: [CityId, CityId][]): OptionItem[] {
  if (!item.moveCheckpoint) return [item];
  const { moveCheckpoint: _move, command, ...order } = item;
  return checkpoints.map((from, index) => {
    const [a, b] = from;
    const key = index ? `${order.key}:from:${a}:${b}` : order.key;
    const label = `${order.label} · Move from ${cityDef(a).name} ↔ ${cityDef(b).name}`;
    if (command.type === "ACTION" && command.action.a === "create-checkpoint") {
      return { ...order, key, label, command: { ...command, action: { ...command.action, relocateFrom: from } } };
    }
    if (command.type === "DECIDE" && ((command.answer.t === "place-free-checkpoint" && !command.answer.skip) || command.answer.t === "border-security")) {
      return { ...order, key, label, command: { ...command, answer: { ...command.answer, relocateFrom: from } } };
    }
    throw new Error("Only checkpoint placement can relocate a checkpoint");
  });
}

function cityCardShort(world: World, cardId: CardId): string {
  const card = world.game?.playerCards[cardId];
  if (!card) return cardId;
  if (card.kind === "city") return card.city;
  if (card.kind === "event") return card.event;
  if (card.kind === "symptom") return card.name;
  return card.kind;
}

export function safehouseRemovalLabel(city: CityId, permanent: boolean) {
  return `Remove safehouse from ${pack.cityById[city].name}${permanent ? " · Returns next setup" : ""}`;
}

function addDecisionOptions(
  out: OptionItem[],
  world: World,
  player: PlayerId,
  seat: SeatId,
  undoDepth: number,
  compactSites: boolean,
): void {
  const game = world.game;
  const top = topDecision(world);
  if (!game || !top) return;
  const owner = decisionOwner(world);
  if (owner !== null && owner !== seat) return;

  const push = (key: string, label: string, answer: Answer) =>
    addIfLegal(out, world, undoDepth, {
      key,
      label,
      category: "decision",
      command: { type: "DECIDE", player, answer },
    });

  const c = world.campaign;

  switch (top.t) {
    case "create-aliases": {
      const defaults = defaultAliasEntries(top.affiliation, top.signed, c.wardrobe);
      const signedIn = signingStage(c.seating, top.signed) !== "personal";
      push(
        `create-aliases:${top.affiliation}`,
        signedIn ? "File the passports" : `Create ${top.affiliation} aliases (default names/occupations; or customize via JSON)`,
        { t: "create-aliases", entries: defaults },
      );
      for (const color of PASSPORT_COLORS) {
        if (top.signed?.[color] || !canPreparePassport(c.seating, top.signed, seat, color)) continue;
        addIfLegal(out, world, undoDepth, {
          key: `sign-passport:${color}`, label: `Sign ${defaults[color].name}`, category: "decision",
          command: { type: "SIGN_PASSPORT", color, affiliation: top.affiliation, ...defaults[color], player },
        });
      }
      break;
    }

    case "psych-questions": {
      const sample: Record<number, "AGREE" | "DISAGREE" | 1 | 2 | 3 | 4 | 5> = {};
      const alt: Record<number, "AGREE" | "DISAGREE" | 1 | 2 | 3 | 4 | 5> = {};
      for (const q of top.questions) {
        sample[q.number] = q.kind === "agree-disagree" ? "AGREE" : 3;
        alt[q.number] = q.kind === "agree-disagree" ? "DISAGREE" : 5;
      }
      push(
        `psych:${top.cardId}:a`,
        `Answer Psych Questions (${top.questions.map((q) => `Q${q.number}=${sample[q.number]}`).join(", ")})`,
        { t: "psych-questions", answers: sample },
      );
      push(
        `psych:${top.cardId}:b`,
        `Answer Psych Questions (${top.questions.map((q) => `Q${q.number}=${alt[q.number]}`).join(", ")})`,
        { t: "psych-questions", answers: alt },
      );
      break;
    }

    case "transmission-report":
      for (const method of ["airborne", "animal-contact", "saliva", "waterborne"] as const) {
        push(`report-transmission:${method}`, `Report MEDUSA transmission: ${method}`, {
          t: "transmission-report",
          method,
        });
      }
      break;

    case "deployment-report":
      for (const answer of ["jellyfish", "agent-sabik", "pollen", "unknown"] as const) {
        push(`report-deployment:${answer}`, `Report MEDUSA deployment: ${answer}`, {
          t: "deployment-report",
          answer,
        });
      }
      break;

    case "sabik-offer":
      push("sabik-offer:decline", "Decline Sabik's offer", {
        t: "sabik-offer",
        choice: "decline",
      });
      push("sabik-offer:accept", "Accept Sabik's offer", {
        t: "sabik-offer",
        choice: "accept",
      });
      break;

    case "file-report":
      for (const chosen of top.options) {
        push(`file-report:${chosen}`, `File Operations Card ${chosen} in Intelligence File`, {
          t: "file-report",
          chosen,
        });
      }
      break;

    case "door14-briefcase":
      push("door14:open", "Open the briefcase", {
        t: "door14-briefcase",
        choice: "open",
      });
      push("door14:blow-up", "Blow up the briefcase", {
        t: "door14-briefcase",
        choice: "blow-up",
      });
      push("door14:ignore", "Ignore the briefcase for now", {
        t: "door14-briefcase",
        choice: "ignore",
      });
      break;

    case "place-counter-surveillance":
      for (const ct of pack.cities) {
        if (c.cities[ct.id].surveillance > 0) {
          push(
            `counter-surv:${ct.id}`,
            `Remove 1 Surveillance from ${ct.name} (currently ${c.cities[ct.id].surveillance})`,
            { t: "place-counter-surveillance", city: ct.id },
          );
        }
      }
      break;

    case "kill-contact":
      for (const item of activeContactsList(c)) {
        const name = pack.assetById[item.asset.id].name;
        push(
          `kill-contact:${item.passport}:${item.affiliation}:${item.assetIndex}`,
          `Cross out ${name} on ${item.passport} (${item.affiliation})`,
          {
            t: "kill-contact",
            passport: item.passport,
            affiliation: item.affiliation,
            assetIndex: item.assetIndex,
          },
        );
      }
      break;

    case "free-infrared-goggles": {
      let any = false;
      for (const color of PASSPORT_COLORS) {
        for (const aff of ["allied", "neutral", "soviet"] as const) {
          const al = c.passports[color].aliases[aff];
          if (al.created && !al.burned && al.assets.length < ASSET_SLOTS) {
            any = true;
            push(
              `free-goggles:${color}:${aff}`,
              `Attach free Infrared Goggles to ${color} (${aff})`,
              { t: "free-infrared-goggles", passport: color, affiliation: aff },
            );
          }
        }
      }
      push("free-goggles:skip", any ? "Decline Infrared Goggles" : "No room for Infrared Goggles", {
        t: "free-infrared-goggles",
        skip: true,
      });
      break;
    }

    case "december-choice":
      for (const choice of ["a", "b"] as const) {
        push(`december-choice:${choice}`, decemberChoices[top.variant][choice].label, { t: top.t, choice });
      }
      break;

    case "distribute-action-tokens":
      for (const s of game.seats) {
        push(`give-action-token:${s}`, `Give 1 Action token to ${s}`, {
          t: "distribute-action-tokens",
          seat: s,
        });
      }
      break;

    case "choose-return-symptom":
      push("return-symptom:skip", "Decline to return a Symptom card", {
        t: "choose-return-symptom",
        skip: true,
      });
      for (const s of game.seats) {
        for (const id of game.players[s].hand) {
          if (isSymptomCard(game, id)) {
            push(`return-symptom:${s}:${id}`, `Return ${cityCardShort(world, id)} from ${s}`, {
              t: "choose-return-symptom",
              seat: s,
              card: id,
            });
          }
        }
      }
      break;

    case "remove-agents-board":
      for (const ct of pack.cities) {
        if (game.locations[ct.id].agents > 0) {
          push(
            `remove-agent:${ct.id}`,
            `Remove 1 agent from ${ct.name} (${game.locations[ct.id].agents} there)`,
            { t: "remove-agents-board", city: ct.id },
          );
        }
      }
      push("remove-agent:skip", "Leave all agents in place", { t: top.t, skip: true });
      break;

    case "reveal-pearl-tokens":
      for (const tok of game.infiltrationSites.pearl?.tokens ?? []) {
        if (!tok.revealed) {
          const edge = pack.sites.pearl.edges.find((e) => e.id === tok.edgeId);
          const desc = edge
            ? `${roomTitle(world.campaign, edge.a)} ↔ ${roomTitle(world.campaign, edge.b)}`
            : tok.edgeId;
          push(`reveal-pearl:${tok.id}`, `Reveal token ${tok.slotIndex + 1} · ${desc}`, {
            t: "reveal-pearl-tokens",
            tokenId: tok.id,
          });
        }
      }
      push("reveal-pearl:stop", "Leave the rest face down", { t: top.t, tokenId: null });
      break;

    case "place-free-checkpoint": {
      const relocate = game.supplies.checkpointTokens <= 0 ? game.checkpoints[0] : undefined;
      for (const ct of pack.cities) {
        for (const nb of ct.connections) {
          if (ct.id < nb && !hasCheckpoint(game, ct.id, nb)) {
            push(
              `free-checkpoint:${ct.id}:${nb}`,
              `Place Checkpoint between ${ct.name} and ${cityDef(nb).name}`,
              { t: "place-free-checkpoint", a: ct.id, b: nb, relocateFrom: relocate },
            );
          }
        }
      }
      push("free-checkpoint:skip", "Decline the free checkpoint", { t: top.t, skip: true });
      break;
    }

    case "pick-temp-alias":
      for (const occ of availableTempAliases(game)) {
        push(`temp-alias:${occ}`, `Take Temporary Alias: ${pack.occupationById[occ].name}`, {
          t: "pick-temp-alias",
          occupation: occ,
        });
      }
      break;

    case "hand-limit":
      for (const id of discardableHandCards(game, top.seat)) {
        push(`discard:${cityCardShort(world, id)}`, `Discard ${cityCardShort(world, id)} (hand limit)`, {
          t: "hand-limit",
          card: id,
        });
      }
      break;

    case "discard-card":
      for (const id of discardableHandCards(game, top.seat)) {
        push(`discard:${cityCardShort(world, id)}`, `Discard ${cityCardShort(world, id)} (${top.source})`, {
          t: "discard-card",
          card: id,
        });
      }
      break;

    case "cover-mitigation": {
      push("cover:scratch", `Scratch 1 cover (${top.source})`, {
        t: "cover-mitigation",
        choice: "scratch",
      });
      const mit = canMitigateCover(world, top.seat);
      if (mit.suitcase) {
        push("cover:suitcase", "Prevent cover scratch with Suitcase Full of Money", {
          t: "cover-mitigation",
          choice: "suitcase",
        });
      }
      if (mit.collectiveManager) {
        for (const id of game.players[top.seat].hand) {
          if (cityOfCard(game, id)) {
            push(
              `cover:cm:${cityCardShort(world, id)}`,
              `Prevent cover scratch via Collective Manager (discard ${cityCardShort(world, id)})`,
              { t: "cover-mitigation", choice: "collective-manager", card: id },
            );
          }
        }
      }
      break;
    }

    case "choose-liability": {
      const targetNote = top.targetAlias
        ? ` for ${c.passports[top.targetAlias.passport].aliases[top.targetAlias.affiliation].name}`
        : "";
      for (const lib of c.availableLiabilities) {
        const def = pack.liabilityById[lib];
        const regNote = def.needsRegion ? ` · ${pack.regionNames[top.region]}` : "";
        push(`liability:${lib}`, `Take Liability${targetNote}: ${def.name}${regNote} — ${def.text}`, {
          t: "choose-liability",
          liability: lib,
        });
      }
      break;
    }

    case "escalation":
      push(`escalation:${top.step}`, `Resolve Escalation step: ${top.step}`, { t: "escalation" });
      break;

    case "remove-safehouse":
      for (const ct of pack.cities) {
        if (ct.region === top.region && game.locations[ct.id].safehouse) {
          push(`remove-safehouse:${ct.id}`, safehouseRemovalLabel(ct.id, world.campaign.cities[ct.id].permanentSafehouse), {
            t: "remove-safehouse",
            city: ct.id,
          });
        }
      }
      break;

    case "forecast": {
      const keep = top.cards.map((card) => card.id);
      const reverse = [...keep].reverse();
      push(
        "forecast:keep",
        `Keep Threat order (${top.cards.map((x) => x.city).join(" -> ")}; or 'forecast:<id1>,<id2>,...' for any custom order)`,
        {
          t: "forecast",
          order: keep,
        },
      );
      if (keep.length > 1) {
        push(
          "forecast:reverse",
          `Reverse Threat order (${[...top.cards].reverse().map((x) => x.city).join(" -> ")})`,
          { t: "forecast", order: reverse },
        );
      }
      break;
    }

    case "border-security": {
      const curSeat = top.seatsLeft[0]!;
      const loc = game.players[curSeat].location;
      const relocate = game.supplies.checkpointTokens <= 0 ? game.checkpoints[0] : undefined;
      for (const nb of cityDef(loc).connections) {
        if (!hasCheckpoint(game, loc, nb)) {
          push(
            `border-checkpoint:${nb}`,
            `Place Checkpoint ${cityDef(loc).name} <-> ${cityDef(nb).name}`,
            { t: "border-security", neighbor: nb, relocateFrom: relocate },
          );
        }
      }
      push("border-checkpoint:done", "Done placing Border Security Checkpoints", {
        t: "border-security",
        done: true,
      });
      break;
    }

    case "room-choice": {
      const p = game.players[top.seat];
      switch (top.room) {
        case "pearl-loading-dock": {
          push("room:skip", "Skip Loading Dock", {
            t: "room-choice",
            choice: { room: "pearl-loading-dock", skip: true },
          });
          const trialObj = game.objectives.find(
            (o) => o.kind === "disrupt-trial" && o.status === "active",
          );
          for (const id of trialObj?.trialCardIds ?? []) {
            const ct = cityOfCard(game, id);
            if (ct) {
              push(
                `room:loading-dock:${ct}`,
                `Take ${cityDef(ct).name} trial card to hand`,
                { t: "room-choice", choice: { room: "pearl-loading-dock", skip: false, trialCity: ct } },
              );
            }
          }
          break;
        }
        case "pearl-control-room": {
          push("room:skip", "Skip Control Room", {
            t: "room-choice",
            choice: { room: "pearl-control-room", skip: true },
          });
          for (const id of p.hand) {
            const ct = cityOfCard(game, id);
            if (ct && game.satellites.includes(cityDef(ct).region)) {
              push(
                `room:control-room:${ct}`,
                `Discard ${cityDef(ct).name} to destroy ${pack.regionNames[cityDef(ct).region]} Satellite`,
                { t: "room-choice", choice: { room: "pearl-control-room", skip: false, card: id } },
              );
            }
          }
          break;
        }
        case "pearl-courtyard":
          push("room:courtyard:skip", "Skip Courtyard", {
            t: "room-choice",
            choice: { room: "pearl-courtyard", take: false },
          });
          push("room:courtyard:take", "Scratch 1 cover to take 2 Action tokens", {
            t: "room-choice",
            choice: { room: "pearl-courtyard", take: true },
          });
          break;
        case "pearl-archives":
          for (const id of game.playerDiscard) {
            const ct = cityOfCard(game, id);
            if (ct) {
              push(`room:archives:${id}`, `Take ${cityDef(ct).name} (Keypad ${cityDef(ct).keypad}) from Player discard`, {
                t: "room-choice",
                choice: { room: "pearl-archives", card: id },
              });
            }
          }
          break;
        case "pearl-directors-office": {
          push("room:skip", "Skip Director's Office", {
            t: "room-choice",
            choice: { room: "pearl-directors-office", skip: true },
          });
          const cityDiscards = game.playerDiscard.filter((id) => cityOfCard(game, id) !== null);
          for (const take of selections(cityDiscards, 2)) {
            const item = officeOffer(player, take, cityDiscards.length === 2);
            if (compactSites && cityDiscards.length > 2) {
              item.payment = { pool: cityDiscards, count: 2, site: { choices: combinations(cityDiscards.length, 2) } };
            }
            addIfLegal(out, world, undoDepth, item);
            if (compactSites) break;
          }
          break;
        }
        case "pearl-access-panel": {
          push("room:skip", "Skip Access Panel", {
            t: "room-choice",
            choice: { room: "pearl-access-panel", skip: true },
          });
          const faceup = (game.infiltrationSites.pearl?.tokens ?? []).filter((t) => t.revealed);
          for (const pair of selections(faceup, 2)) {
            const a = pair[0]!;
            const b = pair[1]!;
            push(
              `room:swap:${a.id}|${b.id}`,
              `Swap ${formatSecuritySymbol(a.symbol)} ↔ ${formatSecuritySymbol(b.symbol)}`,
              { t: "room-choice", choice: { room: "pearl-access-panel", skip: false, tokenA: a.id, tokenB: b.id } },
            );
            if (compactSites) break;
          }
          break;
        }
        case "lg-briefing-room":
          push("room:skip", "Skip Langley Briefing Room", {
            t: "room-choice",
            choice: { room: "lg-briefing-room", skip: true },
          });
          for (const ev of activeEventsInReserve(world)) {
            push(
              `room:briefing:${ev}`,
              `Scratch 2 cover to take Event ${pack.eventById[ev].name}`,
              { t: "room-choice", choice: { room: "lg-briefing-room", skip: false, event: ev } },
            );
          }
          break;
        case "lg-armory":
          push("room:skip", "Skip Langley Armory", {
            t: "room-choice",
            choice: { room: "lg-armory", skip: true },
          });
          for (const { id: assetId } of assetStacks(c.availableAssets)) {
            const def = pack.assetById[assetId];
            if (!def.needsCity) {
              push(`room:armory:${assetId}`, `Add free ${def.name} to Allied alias`, {
                t: "room-choice",
                choice: { room: "lg-armory", skip: false, asset: assetId },
              });
            } else {
              for (const city of placementCities(assetId)) {
                push(
                  `room:armory:${assetId}:${city}`,
                  `Add free ${def.name} in ${cityDef(city).name}`,
                  { t: "room-choice", choice: { room: "lg-armory", skip: false, asset: assetId, city } },
                );
              }
            }
          }
          break;
      }
      break;
    }
  }
}

function addEventOptions(
  out: OptionItem[],
  world: World,
  player: PlayerId,
  seat: SeatId,
  undoDepth: number,
): void {
  const game = world.game;
  if (!game) return;
  const p = game.players[seat];

  const pushPlay = (key: string, label: string, play: Play) =>
    addIfLegal(out, world, undoDepth, {
      key,
      label,
      category: "event",
      command: { type: "PLAY", player, play },
    });

  for (const id of p.hand) {
    const card = game.playerCards[id];
    if (card?.kind !== "event") continue;
    const ev = card.event;
    switch (ev) {
      case "cover-of-darkness":
        pushPlay("play:cover-of-darkness", "Play Cover of Darkness", { e: "cover-of-darkness" });
        break;
      case "forecast":
        pushPlay("play:forecast", "Play Forecast (look at & reorder top 6 Threat cards)", {
          e: "forecast",
        });
        break;
      case "one-quiet-night":
        pushPlay("play:one-quiet-night", "Play One Quiet Night (skip Threat step this turn)", {
          e: "one-quiet-night",
        });
        break;
      case "extended-time":
        pushPlay("play:extended-time", "Play Extended Time (+2 Action tokens to active player)", {
          e: "extended-time",
        });
        break;
      case "border-security":
        pushPlay("play:border-security", "Play Border Security (each player places up to 2 Checkpoints)", {
          e: "border-security",
        });
        break;
      case "decryption-book":
        pushPlay("play:decryption-book", "Play Decryption Book (reveal 4 PEARL Security tokens)", {
          e: "decryption-book",
        });
        break;
      case "counter-intelligence":
        for (const tc of game.threatDiscard) {
          pushPlay(
            `play:counter-intelligence:${tc.id}`,
            `Play Counter-Intelligence on ${threatLabel(tc)}`,
            { e: "counter-intelligence", threatCardId: tc.id },
          );
        }
        break;
      case "undocumented-actions":
        for (const res of game.activeRestrictions) {
          pushPlay(
            `play:undocumented-actions:${res}`,
            `Play Undocumented Actions to remove ${pack.restrictionById[res].name}`,
            { e: "undocumented-actions", restriction: res },
          );
        }
        break;
      case "a-holdover-from-the-war": {
        const rel = game.supplies.safehouses <= 0
          ? pack.cities.find((ct) => game.locations[ct.id].safehouse)?.id
          : undefined;
        // Prioritize objective/exposed/control-center cities, then pawns/teams, then high-agent cities (all 48 cities remain legal via CLI)
        const highlights = new Set<CityId>();
        const addIfEligible = (cid: CityId) => {
          if (!game.locations[cid].safehouse) highlights.add(cid);
        };
        for (const obj of game.objectives) {
          if (obj.status !== "active") continue;
          if (obj.kind === "unknown-city" && !obj.targetRevealed) continue;
          for (const city of objectiveCities(world, obj)) addIfEligible(city);
        }
        addIfEligible(p.location);
        for (const s of game.seats) addIfEligible(game.players[s].location);
        for (const t of Object.values(game.teams)) {
          if (t.city) addIfEligible(t.city);
        }
        for (const ct of [...pack.cities].sort(
          (a, b) => game.locations[b.id].agents - game.locations[a.id].agents,
        )) {
          if (game.locations[ct.id].agents > 0) addIfEligible(ct.id);
        }
        for (const city of [...highlights].slice(0, 16)) {
          pushPlay(
            `play:holdover:${city}`,
            `Play A Holdover from the War -> safehouse in ${cityDef(city).name} (or 'play:holdover:<city>' for any city)`,
            { e: "a-holdover-from-the-war", city, relocateFrom: rel },
          );
        }
        break;
      }
      case "airlift": {
        // Show sample pawn & team airlifts; CLI accepts any seat/team and any city
        const targetCities = new Set<CityId>();
        for (const obj of game.objectives) {
          if (obj.status !== "active") continue;
          if (obj.kind !== "known-cities" && !obj.targetRevealed) continue;
          for (const city of objectiveCities(world, obj)) targetCities.add(city);
        }
        for (const ct of pack.cities) {
          if (game.locations[ct.id].pursuit || game.locations[ct.id].safehouse) {
            targetCities.add(ct.id);
          }
        }
        for (const ct of pack.cities) {
          if (game.locations[ct.id].agents >= 3 || game.locations[ct.id].diseaseCubes >= 2) {
            targetCities.add(ct.id);
          }
        }
        const cityList = [...targetCities].slice(0, 8);
        for (const s of game.seats) {
          const canCarry =
            s === game.active && currentSpecialization(world, s) === "transport-crew"
              ? Object.values(game.teams)
                  .filter((t) => t.city === game.players[s].location)
                  .map((t) => t.id)
              : [];
          for (const to of cityList) {
            pushPlay(
              `play:airlift:${s}:${to}`,
              `Play Airlift: move ${s} to ${cityDef(to).name} (or 'play:airlift:<seat|team>:<any-city>')`,
              {
                e: "airlift",
                target: { kind: "pawn", seat: s },
                to,
              },
            );
            if (canCarry.length > 0) {
              pushPlay(
                `play:airlift-carry:${s}:${to}`,
                `Play Airlift: move ${s} to ${cityDef(to).name} carrying ${canCarry.join("+")}`,
                {
                  e: "airlift",
                  target: { kind: "pawn", seat: s },
                  to,
                  carryTeams: canCarry,
                },
              );
            }
          }
        }
        for (const team of Object.values(game.teams)) {
          if (!team.city) continue;
          for (const to of cityList) {
            pushPlay(
              `play:airlift:${team.id}:${to}`,
              `Play Airlift: move ${team.id} to ${cityDef(to).name} (or 'play:airlift:<seat|team>:<any-city>')`,
              { e: "airlift", target: { kind: "team", team: team.id }, to },
            );
          }
        }
        break;
      }
      case "bureaucratic-entanglements": {
        const hot = pack.cities
          .filter((ct) => game.locations[ct.id].agents > 0)
          .sort((a, b) => game.locations[b.id].agents - game.locations[a.id].agents);
        if (hot.length > 0) {
          const first = hot[0]!.id;
          const secondSame = game.locations[first].agents >= 2 ? first : hot[1]?.id;
          const targets = secondSame ? [first, secondSame] : [first];
          const desc =
            targets.length === 2 && targets[0] === targets[1]
              ? `2 agents from ${cityDef(first).name}`
              : targets.map((c) => cityDef(c).name).join(", ");
          pushPlay(
            `play:bureaucratic:${targets.join("+")}`,
            `Play Bureaucratic Entanglements (remove ${desc})`,
            { e: "bureaucratic-entanglements", targets },
          );
          if (hot.length >= 2 && secondSame === first) {
            const split: CityId[] = [first, hot[1]!.id];
            pushPlay(
              `play:bureaucratic:${split.join("+")}`,
              `Play Bureaucratic Entanglements (split: ${split.map((c) => cityDef(c).name).join(", ")}; or 'play:bureaucratic:<c1>,<c2>' for any cities with agents)`,
              { e: "bureaucratic-entanglements", targets: split },
            );
          }
        }
        break;
      }
      case "encoded-messages": {
        for (let i = 0; i < game.seats.length; i++) {
          for (let j = i + 1; j < game.seats.length; j++) {
            const sa = game.seats[i]!;
            const sb = game.seats[j]!;
            const ca = game.players[sa].hand.find(
              (cid) => !isSymptomCard(game, cid) && !(sa === seat && cid === id),
            );
            const cb = game.players[sb].hand.find(
              (cid) => !isSymptomCard(game, cid) && !(sb === seat && cid === id),
            );
            if (ca && cb) {
              pushPlay(
                `play:encoded-messages:${sa}:${cityCardShort(world, ca)}:${sb}:${cityCardShort(world, cb)}`,
                `Play Encoded Messages: swap ${sa}'s ${cityCardShort(world, ca)} <-> ${sb}'s ${cityCardShort(world, cb)} (or 'play:encoded-messages:<seatA>:<cardA>:<seatB>:<cardB>' for any non-Symptom pair)`,
                { e: "encoded-messages", seatA: sa, cardA: ca, seatB: sb, cardB: cb },
              );
            }
          }
        }
        break;
      }
      case "weekend-rendezvous": {
        const seenAnchorCities = new Set<CityId>();
        for (const anchor of game.seats) {
          const ap = game.players[anchor];
          if (ap.infiltration || seenAnchorCities.has(ap.location)) continue;
          seenAnchorCities.add(ap.location);
          const movers = game.seats.filter(
            (s) => s !== anchor && !game.players[s].infiltration && game.players[s].location !== ap.location,
          );
          if (movers.length > 0) {
            pushPlay(
              `play:weekend-rendezvous:${ap.location}:${movers.join("+")}`,
              `Play Weekend Rendezvous: move ${movers.join(", ")} to ${cityDef(ap.location).name}`,
              { e: "weekend-rendezvous", to: ap.location, seats: movers },
            );
            if (movers.includes(game.active) && currentSpecialization(world, game.active) === "transport-crew") {
              const carry = Object.values(game.teams)
                .filter((t) => t.city === game.players[game.active].location)
                .map((t) => t.id);
              if (carry.length > 0) {
                pushPlay(
                  `play:weekend-rendezvous-carry:${ap.location}:${movers.join("+")}`,
                  `Play Weekend Rendezvous: move ${movers.join(", ")} to ${cityDef(ap.location).name} (${game.active} carries ${carry.join("+")})`,
                  { e: "weekend-rendezvous", to: ap.location, seats: movers, carryTeams: carry },
                );
              }
            }
            if (movers.length > 1) {
              for (const m of movers) {
                pushPlay(
                  `play:weekend-rendezvous:${ap.location}:${m}`,
                  `Play Weekend Rendezvous: move only ${m} to ${cityDef(ap.location).name}`,
                  { e: "weekend-rendezvous", to: ap.location, seats: [m] },
                );
              }
            }
          }
        }
        break;
      }
      case "scramble-teams": {
        const activeTeams = Object.values(game.teams).filter((t) => t.city !== null);
        if (activeTeams.length > 0) {
          const t = activeTeams[0]!;
          const nb = cityDef(t.city!).connections[0]!;
          pushPlay(
            `play:scramble-teams:${t.id}=${nb}`,
            `Play Scramble Teams (example: ${t.id}=${nb}; use 'play:scramble-teams:<team>=<city>,...' to move any teams up to 3 hops)`,
            { e: "scramble-teams", moves: [{ team: t.id, to: nb }] },
          );
        }
        break;
      }
      case "diversion": {
        const incCities = pack.cities.filter((ct) => game.locations[ct.id].incidents > 0);
        if (incCities.length > 0) {
          const src = incCities[0]!.id;
          // Prefer a destination already at max surveillance (3) with lowest agent count, else lowest-agent city
          const candidates = pack.cities
            .filter((ct) => ct.id !== src)
            .sort((a, b) => {
              const aMax = world.campaign.cities[a.id].surveillance === 3 ? 0 : 1;
              const bMax = world.campaign.cities[b.id].surveillance === 3 ? 0 : 1;
              if (aMax !== bMax) return aMax - bMax;
              return game.locations[a.id].agents - game.locations[b.id].agents;
            });
          const dest = candidates[0]!.id;
          pushPlay(
            `play:diversion:${src}->${dest}`,
            `Play Diversion: move Incident from ${cityDef(src).name} to ${cityDef(dest).name} (or 'play:diversion:<src1>,<src2>-><dest>' for any cities)`,
            { e: "diversion", sources: [src], to: dest },
          );
        }
        break;
      }
      case "trial-vaccine": {
        const cubeCities: CityId[] = [];
        for (const ct of pack.cities) {
          for (let k = 0; k < game.locations[ct.id].diseaseCubes; k++) {
            cubeCities.push(ct.id);
          }
        }
        if (cubeCities.length >= 2) {
          const pick = cubeCities.slice(0, 2);
          pushPlay(
            `play:trial-vaccine:${pick.join("+")}`,
            `Play Trial Vaccine (remove cubes: ${pick.map((c) => cityDef(c).name).join(", ")}; or 'play:trial-vaccine:<c1>,<c2>' for any 2 cubes)`,
            { e: "trial-vaccine", targets: pick },
          );
        }
        break;
      }
      case "spectrum-interference": {
        if (game.satellites.length > 0) {
          const pick = game.satellites.slice(0, 2);
          pushPlay(
            `play:spectrum-interference:${pick.join("+")}`,
            `Play Spectrum Interference (remove Satellite: ${pick.map((r) => pack.regionNames[r]).join(", ")})`,
            { e: "spectrum-interference", regions: pick },
          );
        }
        break;
      }
    }
  }
}

function addActionOptions(
  out: OptionItem[],
  world: World,
  player: PlayerId,
  seat: SeatId,
  undoDepth: number,
  compactSites: boolean,
): void {
  const game = world.game;
  if (!game || phaseOf(world) !== "playing.actions" || game.active !== seat || hasPendingWork(world)) {
    return;
  }

  const p = game.players[seat];
  const loc = p.location;
  const locDef = cityDef(loc);
  const handCityCards = p.hand.filter((id) => cityOfCard(game, id) !== null);
  const passengers = currentSpecialization(world, seat) === "transport-crew"
    ? Object.values(game.teams).filter(t => t.city === loc).map(t => t.id)
    : [];
  const pushAct = (key: string, label: string, action: Action, payment?: CityPayment) => {
    let to: CityId | null | undefined;
    let traveler = seat;
    let van: { team: TeamId; to: CityId } | undefined;
    switch (action.a) {
      case "drive-team": van = action; break;
      case "auth-405-move-team": van = { team: action.team, to: cityOfCard(game, action.card)! }; break;
      case "assemble-team": {
        const team = action.relocateTeam ?? unusedTeam(game, locDef.affiliation)?.id;
        if (team) van = { team, to: loc };
        break;
      }
      case "cobbler-convert": {
        const team = unusedTeam(game, cityDef(cityOfCard(game, action.cards[0]!)!).affiliation);
        if (team) van = { team: team.id, to: game.teams[action.team]!.city! };
        break;
      }
      case "coordinator-move":
        if (action.target.kind === "pawn") {
          to = action.to;
          traveler = action.target.seat;
        } else van = { team: action.target.team, to: action.to };
        break;
      case "commercial-flight": to = cityOfCard(game, action.card); break;
      case "visa-move": to = findAsset(world, seat, action.asset)?.city; break;
      case "drive":
      case "unrecorded-flight":
      case "clinic-planner-flight":
      case "cargo-pilot-flight": to = action.to; break;
    }
    const entry = to && cityEntrySymptomEffect(world, traveler, to);
    const removed = to ? agentsRemovedOnEntry(world, traveler, to, action.a)?.count : undefined;
    const block = to && entry && game.locations[to].agents > (removed ?? 0)
      ? neutralizeRestriction(world, traveler, to, entry) : undefined;
    const effect = van && pursuitPreview(world, [van]);
    const carry = passengers.length > 0 && canCarry(action);
    const passengerPursuit = carry && to ? pursuitPreview(world, passengers.map(team => ({ team, to }))) : undefined;
    addIfLegal(out, world, undoDepth, {
      key,
      label: effect ? label + " · " + effect.text : label,
      category: "action",
      command: { type: "ACTION", player, action },
      ...(van && { removesPursuit: !!effect }),
      ...(payment && { payment }),
      ...(entry && { symptomsOnArrival: entry.symptomsGained }),
      ...(block && { blockedOnArrival: { seat: traveler, reason: block } }),
      ...(carry && { passengers }),
      ...(carry && removed && { agentsRemovedOnArrival: removed }),
      ...(passengerPursuit && { passengerPursuit }),
    });
  };

  const priced = (key: string, label: string, action: PricedAction, payment: CityPayment) => {
    const cards = eligiblePayments(payment).next().value;
    if (cards) pushAct(key, label, pay(action, cards, payment.discardAfterReveal), payment);
  };

  // Free actions
  pushAct("spend-action-token", "Spend 1 Action token (+1 action, free)", {
    a: "spend-action-token",
  });
  pushAct("tracking-device", `Use Tracking Device: peek top ${TRACKING_DEVICE_LIMIT} Threat cards (free)`, { a: "tracking-device-peek" });
  const calls = world.campaign.helpFromSabikBoxesLeft;
  for (const res of calls ? game.activeRestrictions : []) {
    pushAct(
      `help-from-sabik:${res}`,
      `Use Help from Sabik: ignore ${pack.restrictionById[res].name} this turn (free) · ${calls === 1 ? "Last box · destroy this card" : `${calls} boxes left`}`,
      { a: "use-help-from-sabik", restriction: res },
    );
  }

  // If inside infiltration site
  if (p.infiltration) {
    const { site, room } = p.infiltration;
    pushAct("exit-infiltration", `Exit ${pack.sites[site].name}`, { a: "exit-infiltration" });
    const names = (ids: CardId[]) => ids.map((id) => cityDef(cityOfCard(game, id)!).name).join(" + ");
    let hatchways: ReturnType<typeof hatchwaySummary> | undefined;
    for (const edge of edgesOfRoom(site, room)) {
      const dest = otherRoom(edge, room);
      const title = roomTitle(world.campaign, dest);
      if (edge.hatchway && !world.campaign.pearlTunnels.includes(edge.id)) {
        if (!hasRule(world.campaign, "U") || !world.campaign.availableTunnels) continue;
        if (compactSites) {
          hatchways ??= hatchwaySummary(handCityCards);
          const { choices, examples } = hatchways;
          const cards = examples[0];
          if (!cards) continue;
          const item = siteOffer(player, { edgeId: edge.id }, title, cards);
          if (choices > 1) item.payment = {
            pool: handCityCards, count: cards.length, site: { title, choices, ...(examples.length > 1 && { examples }) },
          };
          addIfLegal(out, world, undoDepth, item);
        } else {
          const sets = [...selections(handCityCards, 1, handCityCards.length)].sort(comparePayments);
          for (const cards of sets) addIfLegal(out, world, undoDepth, siteOffer(player, { edgeId: edge.id }, title, cards));
        }
      } else {
        const count = edge.hatchway ? 1 : edge.securitySlots;
        for (const revealCards of selections(handCityCards, Math.min(1, count), count)) {
          pushAct(
            `infiltrate:${compactSites ? edge.id : dest}:${revealCards.join(",")}`,
            `${edge.hatchway ? "Tunnel" : "Infiltrate"} to ${title}${revealCards.length ? " · Reveal " + names(revealCards) : ""}`,
            { a: "infiltrate", to: dest, revealCards },
          );
        }
      }
    }
    for (const obj of game.objectives) {
      if (
        obj.kind === "infiltration" &&
        obj.status === "active" &&
        obj.infiltrationSite === site &&
        obj.infiltrationRoom === room
      ) {
        const need = obj.infiltrationDiscardCount ?? 3;
        const affiliation = obj.infiltrationDiscardAffiliation;
        const pool = affiliation ? handCityCards.filter(id => cityDef(cityOfCard(game, id)!).affiliation === affiliation) : handCityCards;
        for (const cards of selections(pool, need)) {
          const item = siteOffer(player, { objective: obj.id }, obj.title, cards);
          if (compactSites && pool.length > need) {
            item.payment = { pool, count: need, site: { title: obj.title, choices: combinations(pool.length, need) } };
          }
          addIfLegal(out, world, undoDepth, item);
          if (compactSites) break;
        }
      }
    }
    return;
  }

  // Regular map actions
  for (const nb of locDef.connections) {
    pushAct(`drive:${nb}`, `Drive/Ferry to ${cityDef(nb).name}`, { a: "drive", to: nb });
  }

  for (const id of handCityCards) {
    const dest = cityOfCard(game, id)!;
    if (dest === loc) continue;
    const destAff = cityDef(dest).affiliation;
    const cost = keepsFlightCard(game, dest) ? "Reveal and keep" : "Discard";
    const price = `${cost} ${cityDef(dest).name} to fly there`;
    const hesitant = destAff === "neutral" && isRestrictionActive(game, "hesitant");
    const key = `fly:${dest}`;
    const action = { a: "commercial-flight" as const, card: id };
    if (hesitant) {
      priced(key, `${price} · Hesitant`, action, { pool: handCityCards.filter(cid => cid !== id), count: 1 });
    } else pushAct(key, price, action);
  }

  const ownCityCard = handCityCards.find((id) => cityOfCard(game, id) === loc);
  if (ownCityCard) {
    for (const ct of pack.cities) {
      if (ct.id === loc) continue;
      pushAct(`unrecorded:${ct.id}`, `Unrecorded Flight to ${ct.name} (discard ${loc})`, {
        a: "unrecorded-flight",
        card: ownCityCard,
        to: ct.id,
      });
    }
  }

  if (game.locations[loc].agents > 0) {
    const agents = game.locations[loc].agents;
    const deep = currentSpecialization(world, seat) === "deep-cover";
    const choose = !deep && hasAsset(world, seat, "gunbrella") && agents > 1;
    const count = deep ? agents : choose ? 2 : 1;
    pushAct("neutralize", `Neutralize ${count} ${count === 1 ? "agent" : "agents"} in ${locDef.name}`,
      choose ? { a: "neutralize-agent", count: 2 } : { a: "neutralize-agent" });
    if (choose) pushAct("neutralize:1", `Neutralize 1 agent in ${locDef.name}`, { a: "neutralize-agent", count: 1 });
  }

  for (const { action, city } of intelExchanges(world, seat)) {
    const { target, card, direction } = action;
    const giving = direction === "give";
    const key = `share-${direction}:${target}:${city}`;
    const label = giving ? `Give ${cityDef(city).name} to ${target}` : `Take ${cityDef(city).name} from ${target}`;
    if (isRestrictionActive(game, "soft")) {
      priced(key, `${label} · Soft`, action, { pool: handCityCards.filter(id => !giving || id !== card), count: 1 });
    } else pushAct(key, label, action);
  }

  const relocations = game.supplies.safehouses <= 0
    ? pack.cities.filter(c => game.locations[c.id].safehouse)
      .sort((a, b) => Number(world.campaign.cities[a.id].permanentSafehouse) - Number(world.campaign.cities[b.id].permanentSafehouse))
      .map(c => c.id)
    : [undefined];
  const buildCard = currentOccupation(world, seat) === "clinic-planner" ? undefined : ownCityCard;
  for (const [index, source] of relocations.entries()) {
    const key = index ? `build-safehouse:from:${source}` : "build-safehouse";
    const move = source ? `Move the safehouse from ${cityDef(source).name} to` : "Build a safehouse in";
    const label = `${move} ${locDef.name}${buildCard ? ` · Discard ${locDef.name}` : ""}`;
    const action = { a: "build-safehouse" as const, ...(buildCard && { card: buildCard }), ...(source && { relocateFrom: source }) };
    if (isRestrictionActive(game, "passive")) {
      priced(key, `${label} · Passive`, action, { pool: handCityCards.filter(id => id !== buildCard), count: 1 });
    } else pushAct(key, label, action);
  }

  for (const obj of game.objectives) {
    if (obj.kind !== "unknown-city" || obj.status !== "active" || obj.targetRevealed || !obj.unknownRegion) continue;
    const cost = actionCost(world, seat, "identify-target-city");
    const matching = handCityCards.filter(id => cityDef(cityOfCard(game, id)!).region === obj.unknownRegion);
    if (matching.length < cost.matching) continue;
    const action = { a: "identify-target-city" as const, objective: obj.id };
    const key = `identify:${obj.id}`;
    const label = `Identify the target for ${obj.title}`;
    if (cost.extra && cost.reveal) {
      let first = true;
      for (const card of handCityCards) {
        const pool = matching.filter(id => id !== card);
        if (pool.length < cost.matching) continue;
        const discard = cityDef(cityOfCard(game, card)!).name;
        priced(first ? key : `${key}:${card}`, `${label} · Discard ${discard} for Evasive`, action,
          {
            pool, count: cost.matching, reveal: true, discardAfterReveal: card,
            instruction: priceText({ ...cost, extra: false }, pack.regionNames[obj.unknownRegion]),
          });
        first = false;
      }
    } else {
      priced(key, label, action, {
        count: cost.total, pool: cost.extra ? handCityCards : matching,
        instruction: priceText(cost, pack.regionNames[obj.unknownRegion]),
        ...(cost.extra && { matching }), ...(cost.reveal && { reveal: true }),
      });
    }
  }

  const matchingAffCards = cardsByAffiliation(game, seat)[locDef.affiliation];
  const { cost: assembly, team: affiliation, instruction } = assemblyRequirements(world, seat);
  if (matchingAffCards.length >= assembly.matching) {
    const teams = Object.values(game.teams).filter(t => t.affiliation === locDef.affiliation);
    const sources = teams.some(t => t.city === null) ? [undefined] : teams.filter(t => t.city !== loc);
    for (const [index, team] of sources.entries()) {
      const key = `assemble-team:${locDef.affiliation}${index ? `:${team!.id}` : ""}`;
      const piece = team?.city ? `Relocate ${team.id} from ${cityDef(team.city).name} to` : `Assemble ${locDef.affiliation === "allied" ? "an" : "a"} ${affiliation} team in`;
      priced(key, `${piece} ${locDef.name}`, { a: "assemble-team", ...(team && { relocateTeam: team.id }) }, {
        pool: assembly.extra ? handCityCards : matchingAffCards,
        instruction,
        count: assembly.total, ...(assembly.extra && { matching: matchingAffCards }),
      });
    }
  }

  // Drive/Ferry Team
  for (const team of Object.values(game.teams)) {
    if (!team.city) continue;
    for (const nb of cityDef(team.city).connections) {
      pushAct(
        `drive-team:${team.id}:${nb}`,
        `Drive/Ferry ${team.id} (${cityDef(team.city).name} -> ${cityDef(nb).name})`,
        { a: "drive-team", team: team.id, to: nb },
      );
    }
  }

  // Acquire Targets & Disrupt Trial
  for (const obj of game.objectives) {
    if (obj.status !== "active") continue;
    if (obj.kind === "disrupt-trial") {
      const { disrupted, remaining } = trialCoverage(world, obj);
      const names = (cities: CityId[]) => cities.map(id => cityDef(id).name).join(", ");
      const effect = hasRule(world.campaign, "F") ? "Left exposed" : "Left undisrupted";
      const risk = remaining.length ? ` ${effect} · ${names(remaining)}.` : "";
      const symptoms = !hasLiability(world, seat, "incautious") ? ""
        : !game.supplies.symptoms.length ? " No symptoms left in reserve."
        : game.supplies.symptoms.length === 1 ? " Gain the last symptom."
        : " Gain two symptoms.";
      pushAct(`disrupt-trial:${obj.id}`, `Disrupt in ${names(disrupted)}.${risk} This closes the objective.${symptoms}`, {
        a: "disrupt-trial",
        objective: obj.id,
      });
    } else if (obj.kind === "quarantine-exposed") {
      for (const city of objectiveCities(world, obj)) {
        pushAct(
          `acquire:${obj.id}:${city}`,
          `Acquire Targets (${obj.title}) in ${cityDef(city).name}`,
          { a: "acquire-targets", objective: obj.id, targetCity: city },
        );
      }
    } else if (usesAcquireTargets(obj)) {
      let label = obj.title;
      if (obj.kind === "unknown-city" && !obj.targetRevealed) {
        const candidates = objectiveCities(world, obj);
        const covered = candidates.filter(id => activeTeamsInCity(game, id).length >= objectiveTeamCount(obj));
        const risk = covered.length < candidates.length ? " A miss fails this objective." : "";
        label += ` · ${covered.length} of ${candidates.length} possible cities covered.${risk}`;
      }
      pushAct(`acquire:${obj.id}`, label, { a: "acquire-targets", objective: obj.id });
    }
  }

  // Unlocked actions
  pushAct("treat", `Treat 1 Disease cube in ${locDef.name}`, { a: "treat" });
  for (const aff of ["allied", "neutral", "soviet"] as const) {
    pushAct(`change-alias:${aff}`, `Change Alias to ${aff}`, { a: "change-alias", affiliation: aff });
  }
  if (matchingAffCards.length && hasRule(world.campaign, "N")) {
    const { price } = checkpointRequirements(world, seat);
    for (const neighbor of locDef.connections) {
      priced(`checkpoint:${neighbor}`, `Create checkpoint · ${locDef.name} ↔ ${cityDef(neighbor).name}`, {
        a: "create-checkpoint", neighbor,
        ...(game.supplies.checkpointTokens <= 0 && { relocateFrom: game.checkpoints[0] }),
      }, { pool: matchingAffCards, count: 1, instruction: price });
    }
  }
  for (const id of p.hand) {
    if (isSymptomCard(game, id)) {
      pushAct(`get-treatment:${id}`, `Get Treatment: return ${cityCardShort(world, id)}`, {
        a: "get-treatment",
        card: id,
      });
    }
  }
  pushAct("disable-satellite", `Disable Satellite in ${pack.regionNames[locDef.region]}`, {
    a: "disable-satellite",
  });
  for (const siteId of Object.keys(game.infiltrationSites) as InfiltrationSiteId[]) {
    pushAct(`enter-infiltration:${siteId}`, `Enter ${pack.sites[siteId].name}`, {
      a: "enter-infiltration",
      site: siteId,
    });
  }

  // Occupation actions
function seatDisplayName(world: World, seat: SeatId): string {
  const g = world.game;
  if (g) {
    const ps = g.players[seat];
    if (ps?.passport && ps.activeAlias) {
      const aliasName = world.campaign.passports[ps.passport].aliases[ps.activeAlias].name;
      if (aliasName) return aliasName;
    }
  }
  return world.table.seats.find((s) => s.seat === seat)?.name ?? seat;
}

  if (currentOccupation(world, seat) === "medical-conference-coordinator") {
    for (const team of Object.values(game.teams)) {
      if (!team.city) continue;
      for (const dest of citiesWithin(team.city, 3)) {
        pushAct(
          `coord-team:${team.id}:${dest}`,
          `Coordinator: move ${team.affiliation} team to ${cityDef(dest).name}`,
          { a: "coordinator-move", target: { kind: "team", team: team.id }, to: dest },
        );
      }
    }
    for (const otherSeat of game.seats) {
      if (otherSeat === seat || game.players[otherSeat].infiltration) continue;
      for (const dest of citiesWithin(game.players[otherSeat].location, 3)) {
        pushAct(
          `coord-pawn:${otherSeat}:${dest}`,
          `Coordinator: move ${seatDisplayName(world, otherSeat)} to ${cityDef(dest).name}`,
          { a: "coordinator-move", target: { kind: "pawn", seat: otherSeat }, to: dest },
        );
      }
    }
  }
  if (currentOccupation(world, seat) === "clinic-planner" && handCityCards.length > 0 && game.locations[loc].safehouse) {
    for (const ct of pack.cities) {
      if (ct.id === loc) continue;
      priced(`clinic-fly:${ct.id}`, `Clinic Planner flight to ${ct.name}`,
        { a: "clinic-planner-flight", to: ct.id }, { pool: handCityCards, count: 1 });
    }
  }
  if (currentOccupation(world, seat) === "aluminum-salesperson") {
    for (const otherSeat of game.seats) {
      if (otherSeat === seat) continue;
      for (const id of game.players[otherSeat].hand) {
        const ct = cityOfCard(game, id);
        if (ct) {
          pushAct(
            `aluminum-take:${otherSeat}:${ct}`,
            `Aluminum Salesperson: take ${cityDef(ct).name} from ${otherSeat}`,
            { a: "aluminum-take", from: otherSeat, card: id },
          );
        }
      }
    }
  }
  if (currentOccupation(world, seat) === "cargo-pilot") {
    for (const ct of pack.cities) {
      if (ct.id !== loc && game.locations[ct.id].safehouse) {
        pushAct(`cargo-fly:${ct.id}`, `Cargo Pilot: fly to safehouse in ${ct.name}`, {
          a: "cargo-pilot-flight",
          to: ct.id,
        });
      }
    }
  }
  if (currentOccupation(world, seat) === "first-assistant") {
    for (const id of game.playerDiscard) {
      const ct = cityOfCard(game, id);
      if (ct && cityDef(ct).affiliation === "soviet") {
        pushAct(
          `first-assistant:${ct}`,
          `First Assistant: draw ${cityDef(ct).name} from discard`,
          { a: "first-assistant-draw", card: id },
        );
      }
    }
  }

  // Asset actions
  for (const visaId of ["visa-1", "visa-2", "visa-3", "visa-4", "visa-5", "visa-6", "visa-7"] as AssetId[]) {
    const v = findAsset(world, seat, visaId);
    if (v?.city) {
      pushAct(`visa:${visaId}`, `Use Visa to move to ${cityDef(v.city).name}`, {
        a: "visa-move",
        asset: visaId,
      });
    }
  }
  if (findAsset(world, seat, "shop-owner")?.city === loc && handCityCards.length >= 2) {
    for (const takeCard of game.playerDiscard) {
      const ct = cityOfCard(game, takeCard);
      if (ct) priced(`shop-owner:${ct}`, `Take ${cityDef(ct).name} from the discard pile`,
        { a: "shop-owner-swap", takeCard }, { pool: handCityCards, count: 2 });
    }
  }
  const crimeBoss = findAsset(world, seat, "crime-boss");
  if (crimeBoss?.city) {
    for (const ct of [crimeBoss.city, ...cityDef(crimeBoss.city).connections]) {
      pushAct(`crime-boss:${ct}`, `Crime Boss: remove 1 agent from ${cityDef(ct).name}`, {
        a: "crime-boss-remove",
        city: ct,
      });
    }
  }
  if (findAsset(world, seat, "politician")) {
    for (const otherSeat of game.seats) {
      if (otherSeat === seat) continue;
      for (const id of handCityCards) {
        pushAct(
          `politician:${otherSeat}:${cityOfCard(game, id)}`,
          `Politician: give ${cityDef(cityOfCard(game, id)!).name} to ${otherSeat}`,
          { a: "politician-give", to: otherSeat, card: id },
        );
      }
    }
  }
  const fieldMedic = findAsset(world, seat, "field-medic");
  if (fieldMedic?.city) {
    for (const ct of [fieldMedic.city, ...cityDef(fieldMedic.city).connections]) {
      pushAct(`field-medic:${ct}`, `Field Medic: treat 1 Disease cube in ${cityDef(ct).name}`, {
        a: "field-medic-treat",
        city: ct,
      });
    }
  }
  const cobbler = findAsset(world, seat, "cobbler");
  if (cobbler?.city) {
    for (const team of Object.values(game.teams)) {
      if (team.city !== cobbler.city) continue;
      for (const aff of ["allied", "neutral", "soviet"] as const) {
        if (team.affiliation === aff) continue;
        const pool = handCityCards.filter(id => cityDef(cityOfCard(game, id)!).affiliation === aff);
        priced(`cobbler:${team.id}:${aff}`, `Convert ${team.id} to ${aff}`, { a: "cobbler-convert", team: team.id }, { pool, count: 3 });
      }
    }
  }
  if (findAsset(world, seat, "test-pilot")) {
    for (const r of game.satellites) {
      pushAct(`test-pilot:${r}`, `Test Pilot: remove ${pack.regionNames[r]} Satellite`, {
        a: "test-pilot-remove-satellite",
        region: r,
      });
    }
  }
  pushAct("spy-camera", `Spy Camera: draw ${locDef.name} from discard`, { a: "spy-camera-draw" });
  for (const nb of locDef.connections) {
    pushAct(`auth-424:${nb}`, `Auth Code 424: remove 1 agent from ${cityDef(nb).name}`, {
      a: "auth-424-remove",
      city: nb,
    });
  }
  for (const ct of pack.cities) {
    if (game.locations[ct.id].agents > 0 && activeTeamsInCity(game, ct.id).length > 0) {
      pushAct(`auth-715:${ct.id}`, `Auth Code 715: remove all agents from ${ct.name}`, {
        a: "auth-715-clear",
        city: ct.id,
      });
    }
  }
  if (hasAsset(world, seat, "auth-405")) {
    for (const team of Object.values(game.teams)) {
      if (!team.city) continue;
      for (const id of handCityCards) {
        pushAct(
          `auth-405:${team.id}:${cityOfCard(game, id)}`,
          `Discard ${cityDef(cityOfCard(game, id)!).name} to move ${team.id} there`,
          { a: "auth-405-move-team", card: id, team: team.id },
        );
      }
    }
  }
  if (hasAsset(world, seat, "black-book")) {
    for (const id of handCityCards) {
      const target = cityOfCard(game, id)!;
      for (const [i, source] of relocations.entries()) {
        const origin = source ? ` · Move from ${cityDef(source).name}` : "";
        pushAct(
          `black-book:${target}${i ? `:${source}` : ""}`,
          `Discard ${cityDef(target).name} to place a safehouse there${origin}`,
          { a: "black-book-safehouse", card: id, ...(source && { relocateFrom: source }) },
        );
      }
    }
  }
  pushAct("exp-medicine", `Experimental Medicine: remove all Disease cubes in ${locDef.name}`, {
    a: "experimental-medicine-treat",
  });
  for (const nb of locDef.connections) {
    pushAct(
      `supplements:${nb}`,
      `Unapproved Supplements: remove 1 Disease cube in ${cityDef(nb).name}`,
      { a: "unapproved-supplements-treat", city: nb },
    );
  }
}

function addUpkeepOptions(
  out: OptionItem[],
  world: World,
  player: PlayerId,
  undoDepth: number,
): void {
  const game = world.game;
  const c = world.campaign;
  if (!game?.upkeep) return;
  const pushBuy = (key: string, label: string, purchase: Purchase) =>
    addIfLegal(out, world, undoDepth, {
      key,
      label,
      category: "upkeep",
      command: { type: "PURCHASE", player, purchase },
    });

  const rem = game.upkeep.budget - game.upkeep.spent;
  if (rem >= 3 && c.availablePermanentSafehouses > 0) {
    for (const city of game.upkeep.safehouseCities) {
      pushBuy(
        `buy:safehouse:${city}`,
        `Buy Permanent Safehouse in ${cityDef(city).name} (3 budget)`,
        { t: "permanent-safehouse", city },
      );
    }
  }
  if (rem >= 1 && c.availableCounterSurveillance > 0) {
    for (const ct of pack.cities) {
      if (c.cities[ct.id].surveillance > 0) {
        pushBuy(
          `buy:counter-surv:${ct.id}`,
          `Buy Counter Surveillance in ${ct.name} (1 budget; sticker surv ${c.cities[ct.id].surveillance} -> ${c.cities[ct.id].surveillance - 1})`,
          { t: "counter-surveillance", city: ct.id },
        );
      }
    }
  }
  for (const assetId of c.availableAssets) {
    const def = pack.assetById[assetId];
    if (def.cost > rem) continue;
    for (const color of PASSPORT_COLORS) {
      for (const aff of ["allied", "neutral", "soviet"] as const) {
        const al = c.passports[color].aliases[aff];
        if (!al.created || al.burned || al.assets.length >= ASSET_SLOTS) continue;
        if (!def.needsCity) {
          pushBuy(
            `buy:asset:${assetId}:${color}:${aff}`,
            `Buy ${def.name} (${def.cost}b) for ${color} ${aff}`,
            { t: "asset", passport: color, affiliation: aff, asset: assetId },
          );
        } else {
          const sampleCity = placementCities(assetId)[0]!;
          pushBuy(
            `buy:asset:${assetId}:${color}:${aff}:${sampleCity}`,
            `Buy ${def.name} (${def.cost}b) for ${color} ${aff} in ${cityDef(sampleCity).name} (or 'buy:asset:${assetId}:${color}:${aff}:<city>' for any valid${def.sovietOnly ? " Soviet" : ""} city)`,
            { t: "asset", passport: color, affiliation: aff, asset: assetId, city: sampleCity },
          );
        }
      }
    }
  }
  game.upkeep.bought.forEach((b, idx) => {
    const p = b.purchase;
    const desc =
      p.t === "permanent-safehouse"
        ? `Permanent Safehouse in ${cityDef(p.city).name}`
        : p.t === "counter-surveillance"
          ? `Counter-Surveillance in ${cityDef(p.city).name}`
          : `${pack.assetById[p.asset].name}${p.city ? ` (${cityDef(p.city).name})` : ""} on ${p.passport}/${p.affiliation}`;
    addIfLegal(out, world, undoDepth, {
      key: `refund:${idx}`,
      label: `Refund #${idx}: ${desc} (${b.cost}b)`,
      category: "upkeep",
      command: { type: "REFUND", player, index: idx },
    });
  });
  addIfLegal(out, world, undoDepth, {
    key: "finish-upkeep",
    label: "Finish Spend Budget (confirm upkeep)",
    category: "upkeep",
    command: { type: "FINISH_UPKEEP", player },
  });
}

/** Enumerates legal options for `player` right now. Every returned command passes `reject(...) === null`. */
export function optionsFor(
  world: World,
  player: PlayerId,
  undoDepth = 0,
): OptionItem[] {
  return offersFor(world, player, undoDepth)
    .flatMap(item => checkpointOptions(item, world.game?.checkpoints ?? []))
    .flatMap(item => item.payment ? paymentOptions(item).map(p => p.item) : [item])
    .flatMap(item => item.passengers ? [item, withPassengers(item, item.passengers)] : [item]);
}

function briefcaseOptions(out: OptionItem[], world: World, player: PlayerId, undoDepth: number, category: "lobby" | "upkeep") {
  if (world.campaign.door14State !== "ignored") return;
  for (const choice of ["open", "blow-up"] as const) {
    addIfLegal(out, world, undoDepth, {
      key: `resolve-door14:${choice}`,
      label: choice === "open" ? "Open the briefcase" : "Blow up the briefcase",
      category,
      command: { type: "RESOLVE_DOOR_14", player, choice },
    });
  }
}

export function playerDrawLabel(left: number, second: boolean) {
  if (left < (second ? 1 : 2)) return "End mission";
  return second ? "Draw second card" : "Draw 2 cards";
}

export function offersFor(world: World, player: PlayerId, undoDepth = 0): OptionItem[] {
  return collectOffers(world, player, undoDepth, false);
}

/** Host-side compact commands. Only viewFor projects closed destinations onto printed edges. */
export function viewOffers(world: World, player: PlayerId, undoDepth: number): OptionItem[] {
  return collectOffers(world, player, undoDepth, true);
}

export function mopUpReturn({ site, room }: NonNullable<PlayerState["infiltration"]>) {
  const city = cityDef(pack.sites[site].city).name;
  const risk = pack.roomById[room].text.match(/Mop Up step, scratch (\d+) cover/);
  const destination = `Return to ${city}`;
  return risk ? [`Mop Up · risk ${risk[1]} cover`, destination] : [destination];
}

function endActionsLabel({ actionsLeft, players, active }: Game) {
  const { infiltration } = players[active];
  const remaining = `${actionsLeft} ${actionsLeft === 1 ? "action" : "actions"}`;
  if (!infiltration) return `End actions with ${remaining} left → Mop Up & Draw`;
  const end = actionsLeft ? `Forfeit ${remaining}` : "End actions";
  return `${end} · ${mopUpReturn(infiltration).join(" · ")} (Rule V) → Draw`;
}

function collectOffers(world: World, player: PlayerId, undoDepth: number, compactSites: boolean): OptionItem[] {
  const out: OptionItem[] = [];
  const phase = phaseOf(world);
  const seat = seatOfPlayer(world, player);
  if (world.table.undoVote) {
    addIfLegal(out, world, undoDepth, {
      key: "undo-vote:yes",
      label: "Allow undo",
      category: "turn",
      command: { type: "UNDO_VOTE", player, vote: "yes" },
    });
    addIfLegal(out, world, undoDepth, {
      key: "undo-vote:no",
      label: "Refuse undo",
      category: "turn",
      command: { type: "UNDO_VOTE", player, vote: "no" },
    });
    addIfLegal(out, world, undoDepth, {
      key: "undo-vote:cancel",
      label: "Withdraw undo request",
      category: "turn",
      command: { type: "CANCEL_UNDO_VOTE", player },
    });
    return out;
  }
  if (!seat) {
    if (phase === "lobby") {
      addIfLegal(out, world, undoDepth, {
        key: "join",
        label: "Join the table",
        category: "lobby",
        command: { type: "JOIN", player, name: player },
      });
    }
    return out;
  }

  const decisions = () => addDecisionOptions(out, world, player, seat, undoDepth, compactSites);
  switch (phase) {
    case "lobby":
      addIfLegal(out, world, undoDepth, {
        key: "start-game",
        label: `Start ${pack.monthNames[world.campaign.month]}`,
        category: "lobby",
        command: { type: "START_GAME", player },
      });
      if (world.campaign.month === 0) {
        addIfLegal(out, world, undoDepth, {
          key: "begin-january",
          label: "Advance from Prologue to January (start permanent campaign)",
          category: "lobby",
          command: { type: "BEGIN_JANUARY", player },
        });
      }
      for (const ts of world.table.seats) {
        const cur =
          world.campaign.seating.find((s) => s.seat === ts.seat)?.passport ??
          PASSPORT_COLORS[Number(ts.seat.split("-")[1] ?? 1) - 1] ??
          null;
        for (const color of PASSPORT_COLORS) {
          if (color === cur) continue;
          addIfLegal(out, world, undoDepth, {
            key: `assign-passport:${ts.seat}:${color}`,
            label: `Assign ${color} passport to ${ts.seat} (${ts.player})`,
            category: "lobby",
            command: { type: "ASSIGN_PASSPORT", player, seat: ts.seat, passport: color },
          });
        }
      }
      briefcaseOptions(out, world, player, undoDepth, phase);
      break;

    case "setup.legacy":
      decisions();
      break;

    case "setup.threat":
      decisions();
      addIfLegal(out, world, undoDepth, {
        key: "flip-threat",
        label: `Flip opening Threat card (${world.game?.openingThreatsLeft ?? 0} remaining)`,
        category: "setup",
        command: { type: "FLIP_OPENING_THREAT", player },
      });
      break;

    case "setup.events": {
      const c = world.campaign;
      const g = world.game!;
      decisions();
      const eventNames = g.pickedEvents.map((id) => pack.eventById[id]?.name ?? id);
      addIfLegal(out, world, undoDepth, {
        key: "confirm-events",
        label:
          eventNames.length > 0
            ? `Confirm ${eventNames.length} Event${eventNames.length === 1 ? "" : "s"} (${eventNames.slice(0, 2).join(", ")}${eventNames.length > 2 ? ` +${eventNames.length - 2}` : ""})`
            : "Confirm 0 Events",
        category: "setup",
        command: { type: "CONFIRM_EVENTS", player },
      });
      if (c.discretionaryBudgetBoxesLeft && c.discretionaryBudgetBoxesLeft > 0) {
        const extraPick = c.unlockedEvents.slice(0, Math.min(c.unlockedEvents.length, c.funding + 1));
        addIfLegal(out, world, undoDepth, {
          key: "pick-events:discretionary+1",
          label: `Use 1 Discretionary Budget box (+1 Event card: ${extraPick.length} total)`,
          category: "setup",
          command: { type: "PICK_EVENTS", player, events: extraPick, discretionaryBoxes: 1 },
        });
      }
      break;
    }

    case "setup.aliases": {
      decisions();
      const p = world.game?.players[seat];
      if (p && !p.passport) {
        for (const temporary of availableTempAliases(world.game!)) {
          addIfLegal(out, world, undoDepth, {
            key: `choose-temporary:${temporary}`,
            label: `Take ${pack.occupationById[temporary].name}`,
            category: "setup",
            command: { type: "CHOOSE_ALIAS", player, temporary },
          });
        }
        if (p.tempAlias) addIfLegal(out, world, undoDepth, {
          key: "return-temporary",
          label: `Return ${pack.occupationById[p.tempAlias].name}`,
          category: "setup",
          command: { type: "CHOOSE_ALIAS", player, temporary: null },
        });
      } else if (p?.passport) {
        for (const aff of createdUnburnedAliases(world.campaign, p.passport)) {
          const al = world.campaign.passports[p.passport].aliases[aff];
          addIfLegal(out, world, undoDepth, {
            key: `choose-alias:${aff}`,
            label: `Use ${aff} alias: ${al.name} (${al.occupation ? pack.occupationById[al.occupation].name : "?"})`,
            category: "setup",
            command: { type: "CHOOSE_ALIAS", player, affiliation: aff },
          });
        }
      }
      break;
    }

    case "playing.surveillance":
      decisions();
      addEventOptions(out, world, player, seat, undoDepth);
      addIfLegal(out, world, undoDepth, {
        key: "undo",
        label: "Undo last action",
        category: "turn",
        command: { type: "UNDO", player },
      });
      addIfLegal(out, world, undoDepth, {
        key: "begin-turn",
        label: "Begin Turn (Check Surveillance)",
        category: "turn",
        command: { type: "BEGIN_TURN", player },
      });
      break;

    case "playing.actions":
      decisions();
      addActionOptions(out, world, player, seat, undoDepth, compactSites);
      addEventOptions(out, world, player, seat, undoDepth);
      addIfLegal(out, world, undoDepth, {
        key: "undo",
        label: "Undo last action",
        category: "turn",
        command: { type: "UNDO", player },
      });
      addIfLegal(out, world, undoDepth, {
        key: "end-actions",
        label: endActionsLabel(world.game!),
        category: "turn",
        command: { type: "END_ACTIONS", player },
      });
      break;

    case "playing.draw":
      decisions();
      addEventOptions(out, world, player, seat, undoDepth);
      addIfLegal(out, world, undoDepth, {
        key: "undo",
        label: "Undo last action",
        category: "turn",
        command: { type: "UNDO", player },
      });
      addIfLegal(out, world, undoDepth, {
        key: "draw-cards",
        label: playerDrawLabel(world.game!.playerDeck.length, !!world.game!.firstDraw),
        category: "turn",
        command: { type: "DRAW_PLAYER_CARDS", player },
      });
      break;

    case "playing.threat":
      decisions();
      addEventOptions(out, world, player, seat, undoDepth);
      addIfLegal(out, world, undoDepth, {
        key: "undo",
        label: "Undo last action",
        category: "turn",
        command: { type: "UNDO", player },
      });
      addIfLegal(out, world, undoDepth, {
        key: "draw-threat",
        label: `Draw 1 Threat Card (${world.game?.threatsLeft ?? 0} left)`,
        category: "turn",
        command: { type: "DRAW_THREAT", player },
      });
      break;

    case "over":
      addIfLegal(out, world, undoDepth, {
        key: "continue",
        label: "Resolve Game End Steps (Evaluation, Cities, Legacy, Budget)",
        category: "turn",
        command: { type: "CONTINUE", player },
      });
      break;

    case "postgame":
      decisions();
      break;

    case "upkeep":
      decisions();
      briefcaseOptions(out, world, player, undoDepth, phase);
      addUpkeepOptions(out, world, player, undoDepth);
      break;

    case "finished":
      break;
  }

  return out;
}
