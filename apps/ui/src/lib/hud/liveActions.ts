import {
  pack,
  type CityId,
  type Command,
  type OptionItem,
  type PlayerId,
  type PlayerView,
  type SeatId,
} from "@repo/game";
import { agentRoster } from "#lib/agents/identity.svelte.ts";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import type { SymbolId } from "#lib/symbols/symbols.ts";
import type { CardUseOffer, PaintedHandCard, Season0ActionRow } from "./hudData.ts";

function cleanOptionLabel(view: PlayerView, raw: string): string {
  // Strip playtest CLI hints like "(or 'play:holdover:<city>' for any city)"
  let text = raw.replace(/\s*\(or\s+['"][^)]*\)?/gi, "").replace(/\s*->\s*/g, " · ").trim();
  const nameForSeat = (seatId: SeatId): string => {
    const pColor = passportForSeat(view, seatId);
    return agentRoster[pColor].surname;
  };
  // Replace raw internal seat IDs ("seat-1") or generic debug placeholders ("Agent 2") with the operative's actual surname
  text = text.replace(/\bseat-([1-4])\b/g, (match) => nameForSeat(match as SeatId));
  text = text.replace(/\bAgent\s+([1-4])\b/g, (_match, num) => nameForSeat(`seat-${num}` as SeatId));
  return text;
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
export function buildLiveActionRows(
  view: PlayerView | null,
  options: readonly OptionItem[],
): Season0ActionRow[] {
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
  // capped cleanly at 7 total rows so the popover never overflows laptop viewports.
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
      label: cleanOptionLabel(view, opt.label),
      detail: opt.category === "event" ? "Event · free play" : "",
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
      label: cleanOptionLabel(view, opt.label),
      detail: "",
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
    const match = options.find(
      (o) => o.command.type === "PLAY" && o.command.play.e === card.eventId,
    );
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
      o.command.type === "ACTION" &&
      o.command.action.a === "commercial-flight" &&
      o.command.action.card === card.cardId,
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
    (o) =>
      o.command.type === "ACTION" &&
      o.command.action.a === "build-safehouse" &&
      o.command.action.card === card.cardId,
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
    (o) =>
      o.command.type === "ACTION" &&
      o.command.action.a === "share-intel" &&
      o.command.action.card === card.cardId,
  );
  if (shareOpt) {
    offers.push({
      key: `share-${card.cardId}`,
      label: shareOpt.label,
      detail: "Share Intel",
      symbol: "debrief",
      actionKind: "command",
      command: shareOpt.command,
    });
  }

  const unrecOpts = options.filter(
    (o) =>
      o.command.type === "ACTION" &&
      o.command.action.a === "unrecorded-flight" &&
      o.command.action.card === card.cardId,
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
 * - When `pendingUnrecordedCardId` is armed, click ANY other city → Unrecorded Flight!
 */
export function buildDirectMapCommands(
  view: PlayerView | null,
  options: readonly OptionItem[],
  activePlayer: PlayerId,
  pendingUnrecordedCardId: string | null = null,
): Map<CityId, { command: Command; label: string }> {
  const map = new Map<CityId, { command: Command; label: string }>();
  const g = view?.game;
  if (!view || !g || view.phase !== "playing.actions") return map;

  if (pendingUnrecordedCardId) {
    for (const opt of options) {
      if (
        opt.command.type === "ACTION" &&
        opt.command.action.a === "unrecorded-flight" &&
        opt.command.action.card === pendingUnrecordedCardId
      ) {
        map.set(opt.command.action.to, {
          command: opt.command,
          label: `Unrecorded Flight → ${pack.cityById[opt.command.action.to].name}`,
        });
      }
    }
    return map;
  }

  const pl = g.players[g.active];
  if (!pl) return map;

  // 1. Same-city single-click repeatable actions: Neutralize Agent or Treat MEDUSA
  const neutralizeHere = options.find(
    (o) => o.command.type === "ACTION" && o.command.action.a === "neutralize-agent",
  );
  const treatHere = options.find(
    (o) => o.command.type === "ACTION" && o.command.action.a === "treat",
  );
  if (neutralizeHere) {
    map.set(pl.location, { command: neutralizeHere.command, label: neutralizeHere.label });
  } else if (treatHere) {
    map.set(pl.location, { command: treatHere.command, label: treatHere.label });
  }

  // 2. Drive / Ferry to adjacent cities (preferred over flights)
  for (const opt of options) {
    if (opt.command.type === "ACTION" && opt.command.action.a === "drive") {
      if (!map.has(opt.command.action.to)) {
        map.set(opt.command.action.to, { command: opt.command, label: opt.label });
      }
    }
  }

  // 3. Direct Commercial Flight, Visa Move, and Cargo Pilot Flight targets
  for (const opt of options) {
    if (opt.command.type !== "ACTION") continue;
    if (opt.command.action.a === "commercial-flight") {
      const cardId = opt.command.action.card;
      const cardEntry = pl.hand.find((h) => h.id === cardId);
      const destCity = cardEntry?.card.kind === "city" ? cardEntry.card.city : null;
      if (destCity && !map.has(destCity)) {
        map.set(destCity, { command: opt.command, label: cleanOptionLabel(view, opt.label) });
      }
    } else if (opt.command.action.a === "cargo-pilot-flight") {
      const destCity = opt.command.action.to;
      if (!map.has(destCity)) {
        map.set(destCity, { command: opt.command, label: cleanOptionLabel(view, opt.label) });
      }
    } else if (opt.command.action.a === "visa-move" && pl.passport && pl.activeAlias) {
      const assetId = opt.command.action.asset;
      const passport = view.campaign.passports[pl.passport];
      const alias = passport?.aliases[pl.activeAlias];
      const visaCity = alias?.assets.find((a) => a.id === assetId)?.city;
      if (visaCity && !map.has(visaCity)) {
        map.set(visaCity, { command: opt.command, label: cleanOptionLabel(view, opt.label) });
      }
    }
  }

  void activePlayer;
  return map;
}
