import type {
  Affiliation,
  AssetId,
  CardId,
  CityId,
  Command,
  EventId,
  InfiltrationSiteId,
  OccupationId,
  PassportColor,
  PlayerId,
  RegionId,
  RoomId,
  SeatId,
  TeamId,
  World,
  Game,
} from "@repo/game";
import { cityOfCard, currentOccupation, isRoomDiscovered, optionsFor, pack, topDecision, phaseOf, passageRoom, PASSPORT_COLORS, seatOfPlayer, viewFor, viewOptions } from "@repo/game";

type Batch = "flip-all-threats" | "draw-all-threats" | "resolve-escalation";

export type ParsedDo =
  | { kind: "single"; command: Command }
  | { kind: "batch"; batch: Batch }
  | { kind: "error"; message: string };

function findCityCardInHand(world: World, seat: SeatId, cityOrId: string): CardId | null {
  const g = world.game;
  if (!g) return null;
  const hand = g.players[seat].hand;
  if (hand.includes(cityOrId)) return cityOrId;
  const byCity = hand.find((id) => cityOfCard(g, id) === cityOrId);
  return byCity ?? null;
}

function findCardInHand(world: World, seat: SeatId, token: string): CardId | null {
  const g = world.game;
  if (!g) return null;
  const hand = g.players[seat].hand;
  if (hand.includes(token)) return token;
  if (hand.includes(`city:${token}`)) return `city:${token}`;
  if (hand.includes(`event:${token}`)) return `event:${token}`;
  const norm = token.trim().toLowerCase().replace(/\s+/g, "-");
  for (const id of hand) {
    const c = g.playerCards[id];
    if (c?.kind === "symptom") {
      const nameNorm = c.name.toLowerCase().replace(/\s+/g, "-");
      if (id.toLowerCase() === norm || nameNorm === norm) return id;
    }
  }
  return null;
}

function findCityCardInDiscard(world: World, cityOrId: string): CardId | null {
  const g = world.game;
  if (!g) return null;
  if (g.playerDiscard.includes(cityOrId)) return cityOrId;
  return g.playerDiscard.find((id) => cityOfCard(g, id) === cityOrId) ?? null;
}

export function holdsCounterIntelligence(game: Game, seat: SeatId): boolean {
  return game.players[seat].hand.some(
    (id) => game.playerCards[id]?.kind === "event" && game.playerCards[id]?.event === "counter-intelligence",
  );
}

/** The next command of a batch helper after `done` steps, or null when the batch is over. */
export function nextBatchCommand(world: World, batch: Batch, player: PlayerId, done: number): Command | null {
  const top = topDecision(world);
  if (batch === "flip-all-threats") {
    return phaseOf(world) === "setup.threat" && !top ? { type: "FLIP_OPENING_THREAT", player } : null;
  }
  if (batch === "draw-all-threats") {
    return phaseOf(world) === "playing.threat" && !top ? { type: "DRAW_THREAT", player } : null;
  }
  if (!top || top.t !== "escalation") return null;
  // Pause at intensify if ANY player holds Counter-Intelligence!
  const g = world.game!;
  if (top.step === "intensify" && done > 0 && g.seats.some((seat) => holdsCounterIntelligence(g, seat))) return null;
  return { type: "DECIDE", player, answer: { t: "escalation" } };
}

/** Parses a CLI `do <args...>` expression into a concrete @repo/game Command (or batch helper). */
export function parseDoCommand(
  world: World,
  player: PlayerId,
  undoDepth: number,
  rawArgs: string[],
): ParsedDo {
  // Strip optional `why: ...` suffix
  const whyIdx = rawArgs.findIndex((a) => a === "why:" || a.startsWith("why:"));
  const args = whyIdx === -1 ? rawArgs : rawArgs.slice(0, whyIdx);
  if (args.length === 0) return { kind: "error", message: "Missing command after 'do'" };

  const head = args[0]!;

  // 1. Batch convenience commands (each step runs an explicit engine command transition)
  if (head === "flip-all-threats") return { kind: "batch", batch: "flip-all-threats" };
  if (head === "draw-all-threats") return { kind: "batch", batch: "draw-all-threats" };
  if (head === "resolve-escalation") return { kind: "batch", batch: "resolve-escalation" };

  // 2. Raw JSON escape hatch
  if (head === "raw") {
    const jsonStr = args.slice(1).join(" ");
    try {
      const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
      return { kind: "single", command: { ...parsed, player } as Command };
    } catch (err) {
      return { kind: "error", message: `Invalid raw JSON: ${String(err)}` };
    }
  }

  const passage = head.startsWith("infiltrate:") ? viewFor(world, player, 30, undoDepth) : null;
  if (args.length === 1) {
    const opts = passage ? viewOptions(passage) : optionsFor(world, player, undoDepth);
    const exact = opts.find((o) => o.key === head);
    if (exact) return { kind: "single", command: exact.command };
  }

  // Known static command keys so stale/out-of-turn attempts hit reject() with a clear reason
  const staticCommands: Record<string, Command> = {
    "start-game": { type: "START_GAME", player },
    "begin-january": { type: "BEGIN_JANUARY", player },
    "flip-threat": { type: "FLIP_OPENING_THREAT", player },
    "confirm-events": { type: "CONFIRM_EVENTS", player },
    "begin-turn": { type: "BEGIN_TURN", player },
    undo: { type: "UNDO", player },
    "end-actions": { type: "END_ACTIONS", player },
    "draw-cards": { type: "DRAW_PLAYER_CARDS", player },
    "draw-threat": { type: "DRAW_THREAT", player },
    continue: { type: "CONTINUE", player },
    "finish-upkeep": { type: "FINISH_UPKEEP", player },
  };
  if (head in staticCommands) {
    return { kind: "single", command: staticCommands[head]! };
  }
  if (head.startsWith("escalation:")) {
    return { kind: "single", command: { type: "DECIDE", player, answer: { t: "escalation" } } };
  }

  const seat = seatOfPlayer(world, player);
  const g = world.game;

  // 4. Custom parameterized commands for full flexibility across all cities/cards/events/choices
  if (head === "pick-events") {
    const evList = (args[1] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean) as EventId[];
    let discretionaryBoxes = 0;
    for (const tok of args.slice(2)) {
      if (tok.startsWith("disc=")) discretionaryBoxes = Number(tok.slice(5));
    }
    return {
      kind: "single",
      command: { type: "PICK_EVENTS", player, events: evList, discretionaryBoxes },
    };
  }

  if (head === "psych") {
    const answers: Record<number, "AGREE" | "DISAGREE" | 1 | 2 | 3 | 4 | 5> = {};
    // Accept either `psych legacy/01-05 1=AGREE 2=DISAGREE` or `psych 1=AGREE 2=DISAGREE`
    const tokens = args.slice(1).filter((t) => t.includes("="));
    for (const tok of tokens) {
      const [k, v] = tok.split("=");
      const qNum = Number(k);
      if (!Number.isInteger(qNum) || !v) continue;
      const upper = v.toUpperCase();
      if (upper === "AGREE" || upper === "DISAGREE") {
        answers[qNum] = upper;
      } else {
        answers[qNum] = Number(v) as 1 | 2 | 3 | 4 | 5;
      }
    }
    return {
      kind: "single",
      command: { type: "DECIDE", player, answer: { t: "psych-questions", answers } },
    };
  }

  if (head === "create-aliases") {
    // Accept either keyed: create-aliases [<aff>] black=<name>:<occ> green=<name>:<occ> pink=<name>:<occ> white=<name>:<occ>
    // or positional (GUIDE.md): create-aliases <aff> <blackName>:<occ> <greenName>:<occ> <pinkName>:<occ> <whiteName>:<occ>
    const entries = {} as Record<PassportColor, { name: string; occupation: OccupationId }>;
    const positional: { name: string; occupation: OccupationId }[] = [];
    for (const tok of args.slice(1)) {
      if (tok.includes("=")) {
        const [color, rest] = tok.split("=") as [PassportColor, string];
        if (!PASSPORT_COLORS.includes(color) || !rest) continue;
        const [name, occ] = rest.split(":");
        if (name && occ) entries[color] = { name, occupation: occ as OccupationId };
      } else if (tok.includes(":")) {
        const [name, occ] = tok.split(":");
        if (name && occ) positional.push({ name, occupation: occ as OccupationId });
      }
    }
    if (Object.keys(entries).length === 0 && positional.length === PASSPORT_COLORS.length) {
      PASSPORT_COLORS.forEach((color, idx) => {
        entries[color] = positional[idx]!;
      });
    }
    return {
      kind: "single",
      command: { type: "DECIDE", player, answer: { t: "create-aliases", entries } },
    };
  }

  if (head.startsWith("assign-passport:")) {
    const [, targetSeat, color] = head.split(":");
    return {
      kind: "single",
      command: {
        type: "ASSIGN_PASSPORT",
        player,
        seat: targetSeat as SeatId,
        passport: color as PassportColor,
      },
    };
  }

  if (head === "assign-passport" && args.length >= 3) {
    return {
      kind: "single",
      command: {
        type: "ASSIGN_PASSPORT",
        player,
        seat: args[1] as SeatId,
        passport: args[2] as PassportColor,
      },
    };
  }

  if (!g || !seat) {
    return { kind: "error", message: `Unknown or currently unavailable option '${head}'` };
  }

  // Action shortcuts with custom parameters (also route stale action keys to reject() instead of parse error)
  if (head === "neutralize" || head === "neutralize-agent") {
    return { kind: "single", command: { type: "ACTION", player, action: { a: "neutralize-agent" } } };
  }
  if (head === "build-safehouse") {
    const loc = g.players[seat].location;
    const ownCard =
      currentOccupation(world, seat) === "clinic-planner"
        ? undefined
        : (findCityCardInHand(world, seat, loc) ?? undefined);
    const extraTok = args.find((a) => a.startsWith("extra:"));
    const extraCard = extraTok ? (findCityCardInHand(world, seat, extraTok.slice(6)) ?? undefined) : undefined;
    const relTok = args.find((a) => a.startsWith("relocate:"));
    const relocateFrom = relTok
      ? (relTok.slice(9) as CityId)
      : g.supplies.safehouses <= 0
        ? (pack.cities.find((ct) => g.locations[ct.id].safehouse && !world.campaign.cities[ct.id].permanentSafehouse)?.id ??
          pack.cities.find((ct) => g.locations[ct.id].safehouse)?.id)
        : undefined;
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "build-safehouse", card: ownCard, extraCard, relocateFrom },
      },
    };
  }
  if (head === "treat" || head === "disable-satellite" || head === "spend-action-token" || head === "exit-infiltration") {
    return { kind: "single", command: { type: "ACTION", player, action: { a: head } } };
  }
  if (head.startsWith("help-from-sabik:")) {
    const restriction = head.slice("help-from-sabik:".length) as import("@repo/game").RestrictionId;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "use-help-from-sabik", restriction } },
    };
  }
  if (head.startsWith("share-give:")) {
    const [, target, cityRaw] = head.split(":");
    const card = findCityCardInHand(world, seat, cityRaw ?? "") ?? `city:${cityRaw ?? ""}`;
    const extraTok = args.find((a) => a.startsWith("extra:"));
    const extraDiscard = extraTok ? findCityCardInHand(world, seat, extraTok.slice(6)) ?? undefined : undefined;
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "share-intel", target: target as SeatId, card, direction: "give", extraDiscard },
      },
    };
  }
  if (head.startsWith("share-take:")) {
    const [, target, cityRaw] = head.split(":");
    const targetSeat = target as SeatId;
    const card =
      (g.seats.includes(targetSeat) ? findCityCardInHand(world, targetSeat, cityRaw ?? "") : null) ??
      `city:${cityRaw ?? ""}`;
    const extraTok = args.find((a) => a.startsWith("extra:"));
    const extraDiscard = extraTok ? findCityCardInHand(world, seat, extraTok.slice(6)) ?? undefined : undefined;
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "share-intel", target: targetSeat, card, direction: "take", extraDiscard },
      },
    };
  }
  if (head.startsWith("enter-infiltration:")) {
    const site = head.slice("enter-infiltration:".length) as InfiltrationSiteId;
    return { kind: "single", command: { type: "ACTION", player, action: { a: "enter-infiltration", site } } };
  }
  if (head.startsWith("change-alias:")) {
    const affiliation = head.slice("change-alias:".length) as Affiliation;
    return { kind: "single", command: { type: "ACTION", player, action: { a: "change-alias", affiliation } } };
  }
  if (head.startsWith("get-treatment:")) {
    const cardRaw = head.slice("get-treatment:".length);
    const card = findCardInHand(world, seat, cardRaw) ?? cardRaw;
    return { kind: "single", command: { type: "ACTION", player, action: { a: "get-treatment", card } } };
  }
  if (head.startsWith("drive:")) {
    const to = head.slice("drive:".length) as CityId;
    return { kind: "single", command: { type: "ACTION", player, action: { a: "drive", to } } };
  }
  if (head.startsWith("drive-team:")) {
    const [, team, to] = head.split(":");
    if (team && to) {
      return {
        kind: "single",
        command: { type: "ACTION", player, action: { a: "drive-team", team: team as TeamId, to: to as CityId } },
      };
    }
  }
  const parseCarry = (teamsRaw?: string): TeamId[] => {
    if (teamsRaw && teamsRaw.trim().length > 0) {
      return teamsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean) as TeamId[];
    }
    const loc = g.players[seat].location;
    return Object.values(g.teams)
      .filter((t) => t.city === loc)
      .map((t) => t.id);
  };
  if (head.startsWith("drive-carry:")) {
    const [, to, teamsRaw] = head.split(":");
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "drive", to: to as CityId, carryTeams: parseCarry(teamsRaw) },
      },
    };
  }
  if (head.startsWith("unrecorded-carry:")) {
    const [, to, teamsRaw] = head.split(":");
    const ownCard = findCityCardInHand(world, seat, g.players[seat].location);
    if (!ownCard) return { kind: "error", message: "You do not hold your current city's card" };
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "unrecorded-flight", card: ownCard, to: to as CityId, carryTeams: parseCarry(teamsRaw) },
      },
    };
  }
  if (head.startsWith("fly-carry:")) {
    const [, to, teamsRaw] = head.split(":");
    const card = findCityCardInHand(world, seat, to ?? "");
    if (!card) return { kind: "error", message: `You do not hold the City card for ${to ?? ""}` };
    const extraTok = args.find((a) => a.startsWith("extra:"));
    const extraCard = extraTok ? findCardInHand(world, seat, extraTok.slice(6)) ?? undefined : undefined;
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "commercial-flight", card, extraCard, carryTeams: parseCarry(teamsRaw) },
      },
    };
  }
  if (head.startsWith("cargo-fly-carry:")) {
    const [, to, teamsRaw] = head.split(":");
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "cargo-pilot-flight", to: to as CityId, carryTeams: parseCarry(teamsRaw) },
      },
    };
  }
  if (head.startsWith("cargo-fly:")) {
    const to = head.slice("cargo-fly:".length) as CityId;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "cargo-pilot-flight", to } },
    };
  }
  if (head.startsWith("visa-carry:")) {
    const [, asset, teamsRaw] = head.split(":");
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "visa-move", asset: asset as AssetId, carryTeams: parseCarry(teamsRaw) },
      },
    };
  }
  if (head.startsWith("checkpoint:")) {
    const [, nb, cardRaw] = head.split(":");
    const locAff = pack.cityById[g.players[seat].location].affiliation;
    const card = cardRaw
      ? findCityCardInHand(world, seat, cardRaw)
      : g.players[seat].hand.find((id) => {
          const ct = cityOfCard(g, id);
          return ct !== null && pack.cityById[ct].affiliation === locAff;
        }) ?? null;
    const relCp = g.supplies.checkpointTokens <= 0 ? g.checkpoints[0] : undefined;
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: {
          a: "create-checkpoint",
          neighbor: nb as CityId,
          card: card ?? (cardRaw ?? ""),
          relocateFrom: relCp,
        },
      },
    };
  }
  if (head.startsWith("visa:")) {
    const asset = head.slice("visa:".length) as AssetId;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "visa-move", asset } },
    };
  }

  if (head.startsWith("unrecorded:")) {
    const to = head.slice("unrecorded:".length) as CityId;
    const ownCard = findCityCardInHand(world, seat, g.players[seat].location);
    if (!ownCard) return { kind: "error", message: "You do not hold your current city's card" };
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "unrecorded-flight", card: ownCard, to } },
    };
  }

  if (head.startsWith("fly:")) {
    const to = head.slice("fly:".length) as CityId;
    const card = findCityCardInHand(world, seat, to);
    if (!card) return { kind: "error", message: `You do not hold the City card for ${to}` };
    const extraTok = args.find((a) => a.startsWith("extra:"));
    const extraCard = extraTok ? findCardInHand(world, seat, extraTok.slice(6)) ?? undefined : undefined;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "commercial-flight", card, extraCard } },
    };
  }

  const cityCards = (raw: string | undefined) =>
    (raw ?? "")
      .split(",")
      .map((c) => findCityCardInHand(world, seat, c.trim()))
      .filter((x): x is CardId => x !== null);

  if (head.startsWith("identify:")) {
    const [, objId, cardsRaw] = head.split(":");
    const cards = cityCards(cardsRaw);
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "identify-target-city", objective: objId!, cards },
      },
    };
  }

  if (head.startsWith("assemble-team:")) {
    const cardsRaw = head.slice("assemble-team:".length);
    const cards = cityCards(cardsRaw);
    const relTok = args.find((a) => a.startsWith("relocate:"));
    const relocateTeam = relTok ? (relTok.slice(9) as TeamId) : undefined;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "assemble-team", cards, relocateTeam } },
    };
  }

  if (head.startsWith("complete-infiltration:")) {
    const [, objId, cardsRaw] = head.split(":");
    const cards = cityCards(cardsRaw);
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "complete-infiltration-objective", objective: objId!, cards },
      },
    };
  }

  if (head.startsWith("unlock-hatchway:")) {
    const [, edgeId, cardsRaw] = head.split(":");
    const cards = cityCards(cardsRaw);
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "unlock-hatchway", edgeId: edgeId!, cards } },
    };
  }

  if (passage) {
    const [, target, ...cost] = head.split(":");
    let to: RoomId;
    const room = pack.roomById[target as RoomId];
    if (room && isRoomDiscovered(passage.campaign, room.site, room.id)) {
      to = room.id;
    } else {
      if (!target || !passage.game?.corridors.some(c => c.edgeId === target)) {
        return { kind: "error", message: "Choose a connected passage from sites or an open room." };
      }
      to = passageRoom(passage, target);
    }
    const revealCards: CardId[] = [];
    const cards = cost.join(":");
    for (const token of cards ? cards.split(",") : []) {
      const id = findCityCardInHand(world, seat, token.trim());
      if (!id) return { kind: "error", message: "Choose City cards from your hand." };
      revealCards.push(id);
    }
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "infiltrate", to, revealCards } },
    };
  }

  if (head.startsWith("coord-team:")) {
    const [, team, to] = head.split(":");
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "coordinator-move", target: { kind: "team", team: team! }, to: to as CityId },
      },
    };
  }

  if (head.startsWith("coord-pawn:")) {
    const [, targetSeat, to] = head.split(":");
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: {
          a: "coordinator-move",
          target: { kind: "pawn", seat: targetSeat as SeatId },
          to: to as CityId,
        },
      },
    };
  }

  if (head.startsWith("clinic-fly:")) {
    const parts = head.split(":");
    let card: CardId | null = null;
    let to: string | undefined;
    if (parts.length >= 3) {
      card = findCityCardInHand(world, seat, parts[1]!);
      to = parts[2];
    } else if (parts.length === 2 && seat && g) {
      // Shorthand clinic-fly:<dest> defaults to first city card in hand
      card = g.players[seat].hand.find((id) => g.playerCards[id]?.kind === "city") ?? null;
      to = parts[1];
    }
    if (!card) return { kind: "error", message: `Card ${parts[1] ?? ""} not in hand` };
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "clinic-planner-flight", card, to: to as CityId } },
    };
  }

  if (head.startsWith("shop-owner:") && head.includes("->")) {
    const body = head.slice("shop-owner:".length);
    const [discRaw, takeRaw] = body.split("->");
    const disc = cityCards(discRaw);
    const takeCard = findCityCardInDiscard(world, (takeRaw ?? "").trim());
    if (disc.length !== 2 || !takeCard) {
      return { kind: "error", message: "Usage: shop-owner:<city1>,<city2>-><discardCity>" };
    }
    return {
      kind: "single",
      command: {
        type: "ACTION",
        player,
        action: { a: "shop-owner-swap", discardCards: [disc[0]!, disc[1]!], takeCard },
      },
    };
  }

  if (head.startsWith("cobbler:") && head.includes(",")) {
    const [, team, cardsRaw] = head.split(":");
    const cards = cityCards(cardsRaw);
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "cobbler-convert", team: team!, cards } },
    };
  }

  if (head.startsWith("remove-safehouse:")) {
    const city = head.slice("remove-safehouse:".length) as CityId;
    return {
      kind: "single",
      command: { type: "DECIDE", player, answer: { t: "remove-safehouse", city } },
    };
  }

  if (head.startsWith("free-checkpoint:")) {
    const [, a, b] = head.split(":");
    if (a && b) {
      const rel = g.supplies.checkpointTokens <= 0 ? g.checkpoints[0] : undefined;
      return {
        kind: "single",
        command: {
          type: "DECIDE",
          player,
          answer: { t: "place-free-checkpoint", a: a as CityId, b: b as CityId, relocateFrom: rel },
        },
      };
    }
  }

  if (head.startsWith("crime-boss:")) {
    const city = head.slice("crime-boss:".length) as CityId;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "crime-boss-remove", city } },
    };
  }

  if (head.startsWith("field-medic:")) {
    const city = head.slice("field-medic:".length) as CityId;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "field-medic-treat", city } },
    };
  }

  if (head.startsWith("supplements:")) {
    const city = head.slice("supplements:".length) as CityId;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "unapproved-supplements-treat", city } },
    };
  }

  if (head.startsWith("test-pilot:")) {
    const region = head.slice("test-pilot:".length) as RegionId;
    return {
      kind: "single",
      command: { type: "ACTION", player, action: { a: "test-pilot-remove-satellite", region } },
    };
  }

  if (head.startsWith("buy:safehouse:")) {
    const city = head.slice("buy:safehouse:".length) as CityId;
    return {
      kind: "single",
      command: { type: "PURCHASE", player, purchase: { t: "permanent-safehouse", city } },
    };
  }

  if (head.startsWith("buy:counter-surv:")) {
    const city = head.slice("buy:counter-surv:".length) as CityId;
    return {
      kind: "single",
      command: { type: "PURCHASE", player, purchase: { t: "counter-surveillance", city } },
    };
  }

  if (head.startsWith("refund:")) {
    const index = Number(head.slice("refund:".length));
    return {
      kind: "single",
      command: { type: "REFUND", player, index },
    };
  }

  if (head.startsWith("buy:asset:")) {
    const [, , asset, passport, affiliation, city] = head.split(":");
    return {
      kind: "single",
      command: {
        type: "PURCHASE",
        player,
        purchase: {
          t: "asset",
          asset: asset as AssetId,
          passport: passport as PassportColor,
          affiliation: affiliation as Affiliation,
          city: city as CityId | undefined,
        },
      },
    };
  }

  // Event cards with custom targets
  if (head.startsWith("play:counter-intelligence:")) {
    const threatCardId = head.slice("play:counter-intelligence:".length);
    return {
      kind: "single",
      command: { type: "PLAY", player, play: { e: "counter-intelligence", threatCardId } },
    };
  }
  if (head.startsWith("play:holdover:") || head.startsWith("play:a-holdover-from-the-war:")) {
    const city = head.replace(/^play:(?:a-holdover-from-the-war|holdover):/, "") as CityId;
    const relTok = args.find((a) => a.startsWith("relocate:"));
    const relocateFrom = relTok ? (relTok.slice(9) as CityId) : undefined;
    return {
      kind: "single",
      command: { type: "PLAY", player, play: { e: "a-holdover-from-the-war", city, relocateFrom } },
    };
  }

  if (head.startsWith("play:airlift:") || head.startsWith("play:airlift-carry:")) {
    const isCarry = head.startsWith("play:airlift-carry:");
    const [, , targetId, to] = head.split(":");
    const isSeat = targetId?.startsWith("seat-");
    const carryTok = args.find((a) => a.startsWith("carry:"));
    const carryTeams = carryTok
      ? (carryTok.slice(6).split(/[,+]/).filter(Boolean) as TeamId[])
      : isCarry && isSeat && g.players[targetId as SeatId]
        ? Object.values(g.teams)
            .filter((t) => t.city === g.players[targetId as SeatId].location)
            .map((t) => t.id)
        : undefined;
    return {
      kind: "single",
      command: {
        type: "PLAY",
        player,
        play: {
          e: "airlift",
          target: isSeat
            ? { kind: "pawn", seat: targetId as SeatId }
            : { kind: "team", team: targetId! },
          to: to as CityId,
          carryTeams,
        },
      },
    };
  }

  if (head.startsWith("play:bureaucratic:") || head.startsWith("play:bureaucratic-entanglements:")) {
    const targets = head
      .replace(/^play:(?:bureaucratic-entanglements|bureaucratic):/, "")
      .split(/[,+]/)
      .filter(Boolean) as CityId[];
    return {
      kind: "single",
      command: { type: "PLAY", player, play: { e: "bureaucratic-entanglements", targets } },
    };
  }

  if (head.startsWith("play:trial-vaccine:")) {
    const targets = head
      .slice("play:trial-vaccine:".length)
      .split(/[,+]/)
      .filter(Boolean) as CityId[];
    return {
      kind: "single",
      command: { type: "PLAY", player, play: { e: "trial-vaccine", targets } },
    };
  }

  if (head.startsWith("play:spectrum-interference:")) {
    const regions = head
      .slice("play:spectrum-interference:".length)
      .split(/[,+]/)
      .filter(Boolean) as RegionId[];
    return {
      kind: "single",
      command: { type: "PLAY", player, play: { e: "spectrum-interference", regions } },
    };
  }

  if (head.startsWith("play:diversion:")) {
    const body = head.slice("play:diversion:".length);
    const [srcPart, destPart] = body.split("->");
    const sources = (srcPart ?? "").split(/[,+]/).filter(Boolean) as CityId[];
    return {
      kind: "single",
      command: { type: "PLAY", player, play: { e: "diversion", sources, to: destPart as CityId } },
    };
  }

  if (head.startsWith("play:scramble-teams:")) {
    const moves = head
      .slice("play:scramble-teams:".length)
      .split(",")
      .filter(Boolean)
      .map((pair) => {
        const [team, to] = pair.includes("=") ? pair.split("=") : pair.split(":");
        return { team: team!, to: to as CityId };
      });
    return {
      kind: "single",
      command: { type: "PLAY", player, play: { e: "scramble-teams", moves } },
    };
  }

  if (head.startsWith("play:encoded-messages:")) {
    const [, , seatA, cA, seatB, cB] = head.split(":");
    const cardA = findCardInHand(world, seatA as SeatId, cA!);
    const cardB = findCardInHand(world, seatB as SeatId, cB!);
    if (!cardA || !cardB) return { kind: "error", message: "Could not find specified cards in hands" };
    return {
      kind: "single",
      command: {
        type: "PLAY",
        player,
        play: {
          e: "encoded-messages",
          seatA: seatA as SeatId,
          cardA,
          seatB: seatB as SeatId,
          cardB,
        },
      },
    };
  }

  if (head.startsWith("play:weekend-rendezvous:") || head.startsWith("play:weekend-rendezvous-carry:")) {
    const isCarry = head.startsWith("play:weekend-rendezvous-carry:");
    const [, , to, seatsRaw] = head.split(":");
    const seats = (seatsRaw ?? "").split(/[,+]/).filter(Boolean) as SeatId[];
    const carryTok = args.find((a) => a.startsWith("carry:"));
    const carryTeams = carryTok
      ? (carryTok.slice(6).split(/[,+]/).filter(Boolean) as TeamId[])
      : isCarry
        ? Object.values(g.teams)
            .filter((t) => t.city === g.players[g.active].location)
            .map((t) => t.id)
        : undefined;
    return {
      kind: "single",
      command: {
        type: "PLAY",
        player,
        play: { e: "weekend-rendezvous", to: to as CityId, seats, carryTeams },
      },
    };
  }

  if (head === "return-symptom:skip") {
    return {
      kind: "single",
      command: { type: "DECIDE", player, answer: { t: "choose-return-symptom", skip: true } },
    };
  }

  if (head.startsWith("forecast:")) {
    const order = head
      .slice("forecast:".length)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      kind: "single",
      command: { type: "DECIDE", player, answer: { t: "forecast", order } },
    };
  }

  if (head.startsWith("room:armory:")) {
    const [, , asset, city] = head.split(":");
    return {
      kind: "single",
      command: {
        type: "DECIDE",
        player,
        answer: {
          t: "room-choice",
          choice: {
            room: "lg-armory",
            skip: false,
            asset: asset as AssetId,
            city: city as CityId | undefined,
          },
        },
      },
    };
  }

  if (head.startsWith("room:directors-office:")) {
    const cards = head
      .slice("room:directors-office:".length)
      .split(/[,+]/)
      .map((c) => findCityCardInDiscard(world, c.trim()))
      .filter((x): x is CardId => x !== null);
    return {
      kind: "single",
      command: {
        type: "DECIDE",
        player,
        answer: {
          t: "room-choice",
          choice: { room: "pearl-directors-office", skip: false, cards },
        },
      },
    };
  }

  if (head.startsWith("room:swap:")) {
    const body = head.slice("room:swap:".length);
    const sep = body.includes("|") ? "|" : body.includes("<->") ? "<->" : ",";
    const [tokenA, tokenB] = body.split(sep).map((s) => s.trim());
    return {
      kind: "single",
      command: {
        type: "DECIDE",
        player,
        answer: {
          t: "room-choice",
          choice: { room: "pearl-access-panel", skip: false, tokenA: tokenA!, tokenB: tokenB! },
        },
      },
    };
  }

  // Fallback check if user tried a city name without checking pack
  void pack;
  return {
    kind: "error",
    message: `Could not parse '${args.join(" ")}'. Run 'status' to see exact legal option keys or check GUIDE.md.`,
  };
}
