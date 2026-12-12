import { keepsFlightCard, pack, type CityId, type Command, type OptionItem, type PlayerView, type SeatId } from "@repo/game";
import { agentRoster } from "#lib/agents/identity.svelte.ts";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import type { SymbolId } from "#lib/symbols/symbols.ts";
import type { CardUseOffer, PaintedHandCard, Season0ActionRow } from "./hudData.ts";

export function cleanOptionLabel(view: PlayerView, raw: string): string {
  const surname = (seat: SeatId) => agentRoster[passportForSeat(view, seat)].surname;
  return raw
    .replace(/\s*\(or\s+['"][^)]*\)?/gi, "")
    .replace(/(?:;\s*|\s+)or\s+['"][^)]*['"]/gi, "")
    .replace(/\b(Soft|Passive): also discards\b/g, "discard")
    .replace(/\s*<->\s*/g, " ↔ ")
    .replace(/\s*->\s*/g, " → ")
    .replace(/\b[a-z]+(?:-[a-z]+)*\b/g, (word) => pack.cityById[word as CityId]?.name ?? word)
    .replace(/\bseat-[1-4]\b/g, (seat) => surname(seat as SeatId))
    .replace(/\bAgent\s+([1-4])\b/g, (_match, num) => surname(`seat-${num}` as SeatId))
    .trim();
}

function travelStop(view: PlayerView, command: Command) {
  const game = view.game;
  if (!game || command.type !== "ACTION") return;
  const action = command.action;
  const player = game.players[game.active];
  const cardCity = (id: string) => {
    const card = player.hand.find((h) => h.id === id)?.card;
    if (card?.kind !== "city") throw new Error("Travel order requires a city card");
    return card.city;
  };
  if (action.a === "commercial-flight") {
    const targetCity = cardCity(action.card);
    const detail = keepsFlightCard(game, targetCity) ? "Reveal & keep" : "Discard";
    return {
      targetCity,
      detail: action.extraCard ? detail + " + " + pack.cityById[cardCity(action.extraCard)].name : detail,
    };
  }
  if (action.a === "drive") return { targetCity: action.to, detail: "" };
  if (action.a === "visa-move" && player.passport && player.activeAlias) {
    const alias = view.campaign.passports[player.passport].aliases[player.activeAlias];
    const targetCity = alias.assets.find((a) => a.id === action.asset)?.city;
    if (!targetCity) throw new Error("Visa order requires an assigned city");
    return { targetCity, detail: "Use visa" };
  }
}

function orderText(view: PlayerView, option: OptionItem) {
  const label = cleanOptionLabel(view, option.label);
  const stop = travelStop(view, option.command);
  if (stop) {
    const action = option.command.type === "ACTION" ? option.command.action : undefined;
    const carry = action && "carryTeams" in action && action.carryTeams?.length;
    return {
      ...stop,
      label: label.replace(/\s*\([^)]*\)$/, ""),
      detail: carry ? [stop.detail, "With teams"].filter(Boolean).join(" · ") : stop.detail,
    };
  }
  const cost = label.match(/\s*\(discard ([^)]+)\)$/i);
  if (cost) {
    return { label: label.slice(0, cost.index), detail: "Discard " + cost[1] };
  }
  return { label, detail: option.category === "event" ? "Event" : "" };
}

type CityOrder = {
  label: string;
  destinations: Map<CityId, { command: Command; label: string }>;
};

export function fieldOrders(view: PlayerView | null, options: readonly OptionItem[]) {
  const groups = new Map<string, CityOrder>();
  const choices: OptionItem[] = [];
  const game = view?.game;
  if (!view || !game) return { groups, choices };
  for (const opt of options) {
    if (opt.command.type !== "ACTION") {
      choices.push(opt);
      continue;
    }
    const action = opt.command.action;
    const carry = "carryTeams" in action && action.carryTeams?.length ? action.carryTeams.join("+") : "";
    let label: string;
    let cost = "";
    let key: string;
    switch (action.a) {
      case "coordinator-move": {
        const who = action.target;
        const name = who.kind === "pawn" ? agentRoster[passportForSeat(view, who.seat)].surname : who.team;
        key = action.a + ":" + who.kind + ":" + (who.kind === "pawn" ? who.seat : who.team);
        label = "Move " + name;
        break;
      }
      case "drive-team":
        key = action.a + ":" + action.team;
        label = "Drive " + action.team;
        break;
      case "cargo-pilot-flight":
        key = action.a;
        label = "Fly to a safehouse";
        break;
      case "clinic-planner-flight":
      case "unrecorded-flight": {
        key = action.a + ":" + action.card;
        label = action.a === "clinic-planner-flight" ? "Clinic planner flight" : "Unrecorded flight";
        const card = game.players[game.active].hand.find((h) => h.id === action.card)?.card;
        if (card?.kind !== "city") throw new Error("Flight requires a city card in hand");
        cost = " (discard " + pack.cityById[card.city].name + ")";
        break;
      }
      default:
        choices.push(opt);
        continue;
    }
    if (carry) {
      key += ":" + carry;
      label += " with " + carry;
    }
    let group = groups.get(key);
    if (!group) {
      group = { label, destinations: new Map() };
      groups.set(key, group);
      choices.push({ ...opt, key, label: label + " …" + cost });
    }
    group.destinations.set(action.to, { command: opt.command, label: cleanOptionLabel(view, opt.label) });
  }
  return { groups, choices };
}

function symbolForOption(opt: OptionItem): SymbolId {
  const k = opt.key;
  if (k.startsWith("neutralize")) return "agent";
  if (k.startsWith("treat") || k.startsWith("get-treatment")) return "medusa";
  if (k.startsWith("safehouse") || k.startsWith("build-safehouse")) return "safehouse";
  if (k.startsWith("identify")) return "target";
  if (k.startsWith("acquire")) return "target";
  if (k.startsWith("assemble-team:allied") || k.includes("van-allied")) return "van-allied";
  if (k.startsWith("assemble-team:neutral") || k.includes("van-neutral")) return "van-neutral";
  if (k.startsWith("assemble-team:soviet") || k.includes("van-soviet")) return "van-soviet";
  if (k.startsWith("drive-team")) return "van-allied";
  if (k.startsWith("change-alias")) return "cover";
  if (k.startsWith("disable-satellite")) return "satellite";
  if (k.startsWith("spend-action-token")) return "action";
  if (k.startsWith("enter-infiltration") || k.startsWith("exit-infiltration")) return "debrief";
  if (k.startsWith("event:") || k.startsWith("play:")) return "debrief";
  return "action";
}

/**
 * Projects exact engine `optionsFor()` items into Season0ActionRow entries for OperativeActionPanel,
 * plus blocked high-value actions with concise explanations so players always see what is legal and why.
 */
export function buildLiveActionRows(view: PlayerView | null, options: readonly OptionItem[]): Season0ActionRow[] {
  const g = view?.game;
  if (!view || !g) return [];
  const activeSeat = g.active;
  const pl = g.players[activeSeat];
  if (!pl) return [];
  const here = pack.cityById[pl.location];

  const rows: Season0ActionRow[] = [];
  const seen = new Set<string>();
  const familyCount = new Map<string, number>();

  function familyOf(opt: OptionItem): { family: string; cap: number } {
    if (opt.command.type === "PLAY") {
      return { family: `event:${opt.command.play.e}`, cap: 1 };
    }
    if (opt.command.type === "ACTION") {
      const a = opt.command.action.a;
      if (a === "share-intel") return { family: "share-intel", cap: 2 };
      if (a === "drive") return { family: "drive", cap: 3 };
      if (a === "commercial-flight") return { family: "flight", cap: 2 };
      return { family: `action:${a}`, cap: 2 };
    }
    return { family: opt.key, cap: 1 };
  }

  // Prioritize impactful field actions first, then distinct event cards, then Drive/Flight shortcuts,
  // capped at 5 total rows so the popover never overflows laptop viewports.
  const fieldActions = options.filter((o) => {
    if (o.category !== "action") return false;
    if (o.command.type === "ACTION") {
      const a = o.command.action.a;
      if (a === "drive" || a === "commercial-flight" || a === "unrecorded-flight") return false;
    }
    return true;
  });
  const eventActions = options.filter(
    (o) => o.category === "event" && o.command.type === "PLAY" && !TARGETED_EVENTS.has(o.command.play.e),
  );
  const travelOptions = options.filter(
    (o) =>
      o.category === "action" &&
      o.command.type === "ACTION" &&
      (o.command.action.a === "drive" || o.command.action.a === "commercial-flight"),
  );
  const candidates = [...fieldActions, ...eventActions, ...travelOptions];

  for (const opt of candidates) {
    if (rows.length >= 5) break;
    if (seen.has(opt.key)) continue;
    const { family, cap } = familyOf(opt);
    const used = familyCount.get(family) ?? 0;
    if (used >= cap) continue;
    seen.add(opt.key);
    familyCount.set(family, used + 1);

    const isFree =
      opt.category === "event" ||
      (opt.command.type === "ACTION" &&
        (opt.command.action.a === "spend-action-token" ||
          opt.command.action.a === "use-help-from-sabik" ||
          opt.command.action.a === "tracking-device-peek" ||
          opt.command.action.a === "aluminum-take" ||
          opt.command.action.a === "crime-boss-remove" ||
          opt.command.action.a === "politician-give"));

    rows.push({
      id: opt.key,
      ...orderText(view, opt),
      symbol: symbolForOption(opt),
      legal: true,
      free: isFree,
      command: opt.command,
    });
  }

  // Unavailable core actions derive refusal reasons exclusively from `@repo/game`'s `reject()` oracle in `view.unavailableReasons`.
  const reasons = view.unavailableReasons ?? {};

  if (reasons["neutralize-agent"]) {
    rows.push({
      id: "blocked-neutralize",
      label: "Neutralize Agent",
      detail: `Remove 1 enemy agent in ${here.name}`,
      symbol: "agent",
      legal: false,
      reason: reasons["neutralize-agent"],
    });
  }

  if (reasons.treat) {
    rows.push({
      id: "blocked-treat",
      label: "Treat MEDUSA",
      detail: `Remove disease cubes in ${here.name}`,
      symbol: "medusa",
      legal: false,
      reason: reasons.treat,
    });
  }

  if (reasons["build-safehouse"]) {
    rows.push({
      id: "blocked-safehouse",
      label: "Establish Safehouse",
      detail: `Build safehouse in ${here.name}`,
      symbol: "safehouse",
      legal: false,
      reason: reasons["build-safehouse"],
    });
  }

  if (reasons["assemble-team"]) {
    rows.push({
      id: "blocked-assemble",
      label: "Assemble Team Van",
      detail: "Build Allied, Neutral, or Soviet team van",
      symbol: "van-allied",
      legal: false,
      reason: reasons["assemble-team"],
    });
  }

  return rows;
}

/**
 * Returns ALL remaining legal field/team/travel action rows not already shown in the top-5 compact list,
 * for inline two-column expansion inside the printed Reference Card (no modal dialog).
 */
export function buildAllLiveActionRows(
  view: PlayerView | null,
  options: readonly OptionItem[],
  excludeIds: ReadonlySet<string>,
): Season0ActionRow[] {
  if (!view?.game) return [];
  const fieldRows: Season0ActionRow[] = [];
  const travelRows: Season0ActionRow[] = [];
  const travelKinds = new Set(["drive", "commercial-flight", "unrecorded-flight"]);
  for (const opt of options) {
    if (opt.category !== "action") continue;
    if (excludeIds.has(opt.key)) continue;
    const actKind = opt.command.type === "ACTION" ? opt.command.action.a : "";
    const isFree =
      actKind === "spend-action-token" ||
      actKind === "use-help-from-sabik" ||
      actKind === "tracking-device-peek" ||
      actKind === "aluminum-take" ||
      actKind === "crime-boss-remove" ||
      actKind === "politician-give";
    const row: Season0ActionRow = {
      id: opt.key,
      ...orderText(view, opt),
      symbol: symbolForOption(opt),
      legal: true,
      free: isFree,
      command: opt.command,
    };
    if (travelKinds.has(actKind)) {
      travelRows.push(row);
    } else {
      fieldRows.push(row);
    }
  }
  return [...fieldRows, ...travelRows];
}

const TARGETED_EVENTS = new Set([
  "airlift",
  "a-holdover-from-the-war",
  "bureaucratic-entanglements",
  "encoded-messages",
  "weekend-rendezvous",
  "scramble-teams",
  "diversion",
  "undocumented-actions",
  "trial-vaccine",
  "spectrum-interference",
  "counter-intelligence",
]);

/**
 * Maps every hovered card in the bottom hand dock to its exact legal engine Command offers
 * (Commercial Flight, Unrecorded Flight, Build Safehouse, Share Intel, Play Event).
 */
export function buildLiveCardUses(
  view: PlayerView,
  card: PaintedHandCard,
  options: readonly OptionItem[],
  isActiveSeat: boolean,
): CardUseOffer[] {
  if (card.kind === "symptom" || card.kind === "relapse") {
    return [
      {
        key: "symptom-locked",
        label: "Symptom · Locked",
        detail: "Counts toward hand limit; cannot discard.",
        symbol: "medusa",
        disabled: true,
      },
    ];
  }

  const offers: CardUseOffer[] = [];

  if (card.kind === "event" && card.eventId) {
    const match = options.find((o) => o.command.type === "PLAY" && o.command.play.e === card.eventId);
    const needsComposer = TARGETED_EVENTS.has(card.eventId);
    offers.push({
      key: `event-${card.eventId}`,
      label: match ? (needsComposer ? "Play Event…" : "Play Event") : "Event · Not Now",
      detail: card.rule ?? "",
      symbol: "debrief",
      disabled: !match,
      actionKind: needsComposer ? "event-composer" : "command",
      eventId: card.eventId,
      ...(match ? { command: match.command } : {}),
    });
    return offers;
  }

  if (!isActiveSeat || !card.cardId || !card.city) return offers;

  const flyOpt = options.find(
    (o) =>
      o.command.type === "ACTION" && o.command.action.a === "commercial-flight" && o.command.action.card === card.cardId,
  );
  if (flyOpt) {
    offers.push({
      key: `fly-${card.cardId}`,
      label: `Fly → ${card.label}`,
      detail: "Commercial Flight",
      symbol: card.affiliation ?? "allied",
      actionKind: "command",
      command: flyOpt.command,
    });
  }

  const shOpt = options.find(
    (o) => o.command.type === "ACTION" && o.command.action.a === "build-safehouse" && o.command.action.card === card.cardId,
  );
  if (shOpt) {
    offers.push({
      key: `sh-${card.cardId}`,
      label: "Build Safehouse",
      detail: `Discard ${card.label}`,
      symbol: "safehouse",
      actionKind: "command",
      command: shOpt.command,
    });
  }

  const shareOpt = options.find(
    (o) => o.command.type === "ACTION" && o.command.action.a === "share-intel" && o.command.action.card === card.cardId,
  );
  if (shareOpt) {
    offers.push({
      key: `share-${card.cardId}`,
      ...orderText(view, shareOpt),
      symbol: "debrief",
      actionKind: "command",
      command: shareOpt.command,
    });
  }

  const unrecOpts = options.filter(
    (o) =>
      o.command.type === "ACTION" && o.command.action.a === "unrecorded-flight" && o.command.action.card === card.cardId,
  );
  if (unrecOpts.length > 0) {
    offers.push({
      key: `unrec-${card.cardId}`,
      label: "Unrecorded Flight",
      detail: `Discard ${card.label} to fly anywhere (click a city)`,
      symbol: "action",
      actionKind: "unrecorded",
      city: card.city,
    });
  }

  return offers;
}

/**
 * Computes direct-click city actions on the 3D World Map:
 * - Click an adjacent city → Drive/Ferry (`drive`)
 * - Click the city you stand on → Neutralize Agent (if agents > 0) or Treat MEDUSA (if cubes > 0)
 * - Click a city matching a Commercial Flight card in hand → Commercial Flight
 */
export function buildDirectMapCommands(
  view: PlayerView | null,
  options: readonly OptionItem[],
): Map<CityId, { command: Command; label: string }> {
  const map = new Map<CityId, { command: Command; label: string }>();
  const g = view?.game;
  if (!view || !g || view.phase !== "playing.actions") return map;

  const pl = g.players[g.active];
  if (!pl) return map;

  // 1. Same-city single-click repeatable actions: Neutralize Agent or Treat MEDUSA
  const neutralizeHere = options.find((o) => o.command.type === "ACTION" && o.command.action.a === "neutralize-agent");
  const treatHere = options.find((o) => o.command.type === "ACTION" && o.command.action.a === "treat");
  if (neutralizeHere) {
    map.set(pl.location, { command: neutralizeHere.command, label: neutralizeHere.label });
  } else if (treatHere) {
    map.set(pl.location, { command: treatHere.command, label: treatHere.label });
  }

  // 2. Drive / Ferry to adjacent cities (preferred over flights)
  for (const opt of options) {
    if (opt.command.type === "ACTION" && opt.command.action.a === "drive") {
      if (!map.has(opt.command.action.to)) {
        map.set(opt.command.action.to, { command: opt.command, label: cleanOptionLabel(view, opt.label) });
      }
    }
  }

  // 3. Direct Commercial Flight, Visa Move, and Cargo Pilot Flight targets
  for (const opt of options) {
    if (opt.command.type !== "ACTION") continue;
    const a = opt.command.action;
    const destCity = a.a === "cargo-pilot-flight" ? a.to : travelStop(view, opt.command)?.targetCity;
    if (destCity && !map.has(destCity)) {
      map.set(destCity, { command: opt.command, label: cleanOptionLabel(view, opt.label) });
    }
  }

  return map;
}
