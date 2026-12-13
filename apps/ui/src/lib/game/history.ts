import {
  isTeamActive, pack, readingFundingDelta, type Action, type Affiliation, type CityId, type EventId, type LogEntry, type PassportColor,
  type PlayerView, type RegionId, type SeatId, type TeamId,
} from "@repo/game";
import { getCard, infection, threatCard, threatResult } from "#lib/cards/catalog.ts";
import { needsReading, readingTitle } from "#lib/story/digital.ts";
import { nameOf, orderName, readable, teamLabel, threatNames } from "./orders.ts";
import { seatForPassport } from "./seatHelpers.ts";

export function fundingNote({ readings, results, funding }: PlayerView["campaign"]) {
  const instruction = readings.findLast(r => r.gameIndex === results.length && readingFundingDelta(r.ref));
  if (!instruction) return;
  const delta = readingFundingDelta(instruction.ref);
  const previous = results.at(-1)?.fundingAfter;
  const change = delta > 0 ? "+" + delta : "−" + Math.abs(delta);
  const limited = previous !== undefined && previous + delta !== funding;
  const effect = limited ? (delta > 0 ? "capped at" : "minimum") : "now";
  return `Funding ${change} · ${effect} ${funding}`;
}

const moveActions: Record<string, Action["a"]> = {
  coordinator: "coordinator-move",
  "clinic-planner": "clinic-planner-flight",
  "cargo-pilot": "cargo-pilot-flight",
  visa: "visa-move",
  cobbler: "cobbler-convert",
  "auth-405": "auth-405-move-team",
};

type Recall = { team: TeamId; from: CityId };
type Relocation = Recall & { to: CityId };
type HistoryLine = LogEntry & { passengers?: string[]; recalls?: Recall[]; relocation?: Relocation };

export function recallRoute(view: PlayerView, bottomCard: string) {
  const moves = visibleHistory(view).find(line => line.t === "incident" && line.bottomCard === bottomCard)?.recalls;
  if (!moves?.length) return;
  if (moves.length > 1) return `${moves.length} teams recalled to Washington`;
  const move = moves[0]!;
  return `${teamLabel(move.team)} · ${pack.cityById[move.from].name} → Washington`;
}

export function recalledCities(view: PlayerView, line?: HistoryLine) {
  const cities = new Map<CityId, number>();
  if (!line?.recalls || !view.game) return cities;
  for (const move of line.recalls) {
    const team = view.game.teams.find(t => t.id === move.team);
    if (team && isTeamActive(team, move.from)) cities.set(move.from, 1 + (cities.get(move.from) ?? 0));
  }
  return cities;
}

export function turnActions(view: PlayerView, seat: SeatId) {
  const game = view.game;
  if (!game || game.active !== seat || !view.phase.startsWith("playing.")) return [];
  const start = game.recentLog.findLastIndex(entry => entry.t === "turn" && entry.turn === game.turn);
  if (start < 0) return [];
  return game.recentLog.slice(start + 1).flatMap(entry => entry.t === "action" && entry.seat === seat ? [entry] : []);
}

export function turnSteps(view: PlayerView) {
  const steps: { label: string; count: number; seq: number }[] = [];
  for (const entry of view.game ? turnActions(view, view.game.active) : []) {
    const label = orderName(entry.action);
    if (!label) continue;
    const last = steps.at(-1);
    if (last?.label === label) steps[steps.length - 1] = { label, count: last.count + 1, seq: entry.seq };
    else steps.push({ label, count: 1, seq: entry.seq });
  }
  return steps;
}

export function visibleHistory(view: PlayerView) {
  let event: EventId | undefined;
  const entries = (view.game?.recentLog ?? []).filter((entry, i, log) => {
    const prior = log[i - 1];
    if (entry.t === "phase") return false;
    if (entry.t === "reading") return needsReading(entry);
    if (entry.t === "event") event = entry.event;
    if (entry.t === "action" || entry.t === "turn") event = undefined;
    if (entry.t === "move" || entry.t === "team-move") {
      // Group events can interleave several moves with symptoms and pursuit. Carried teams have their own source.
      if (event === entry.by) return false;
      if (entry.t === "team-move" && entry.by === "assemble-team" && entry.from) return true;
      if (prior?.t !== "action" || prior.action !== (moveActions[entry.by] ?? entry.by)) return true;
      return entry.t === "move" && prior.seat !== entry.seat && entry.by !== "coordinator";
    }
    if (entry.t === "satellite") {
      if (entry.action === "disabled") return !(prior?.t === "action" && prior.action === "disable-satellite");
      if (entry.action === "destroyed") {
        const next = log[i + 1];
        return !(next?.t === "infiltration" && next.room === "pearl-control-room");
      }
      if (entry.action === "removed") {
        if (prior?.t === "action" && prior.action === "test-pilot-remove-satellite") return false;
        const summary = log.find((item, j) => j > i && item.t !== "satellite");
        return !(summary?.t === "event" && summary.event === "spectrum-interference");
      }
    }
    if (entry.t === "cover" && entry.result === "temp-discard-choice") {
      const next = log[i + 1];
      return !(next?.t === "note" && next.text.startsWith(`${entry.seat} discarded `) && next.text.endsWith(`(${entry.source})`));
    }
    if (entry.t === "objective" && prior?.t === "action") {
      return prior.action !== "acquire-targets" && prior.action !== "complete-infiltration-objective";
    }
    return true;
  });
  const lines: HistoryLine[] = [];
  let recalls: Recall[] = [];
  for (const entry of entries) {
    if (entry.t === "team-move" && entry.by === "teams-compromised") {
      if (entry.from && entry.from !== entry.to) recalls.push({ team: entry.team, from: entry.from });
      continue;
    }
    if (entry.t === "incident" && recalls.length) {
      lines.push({ ...entry, recalls });
      recalls = [];
      continue;
    }
    const last = lines.at(-1);
    if (entry.t === "action" && entry.action === "get-treatment" && entry.detail.startsWith("Returned Symptom card in ") &&
      last?.t === "symptom" && last.action === "returned" && last.seat === entry.seat && last.seq + 1 === entry.seq) {
      lines[lines.length - 1] = { ...entry, detail: entry.detail.replace("Symptom card", last.name) };
      continue;
    }
    if (entry.t === "team-move" && entry.by === "assemble-team" && entry.from) {
      const relocation = { team: entry.team, from: entry.from, to: entry.to };
      if (last?.t === "action" && last.action === entry.by) lines[lines.length - 1] = { ...last, relocation };
      else lines.push({ ...entry, relocation });
      continue;
    }
    if (entry.t === "team-move" && entry.by === "transport-crew" &&
      last?.t === "team-move" && last.by === entry.by && last.from === entry.from && last.to === entry.to) {
      lines[lines.length - 1] = { ...last, passengers: [...(last.passengers ?? [last.team]), entry.team] };
    } else lines.push(entry);
  }
  return lines.reverse();
}

export const satelliteEffect = "Each city in this region has +1 surveillance while the Satellite is active, up to 3.";

export function drawName(id: string) {
  const [kind, value] = id.split(":");
  if (kind === "city") return pack.cityById[value as CityId]?.name ?? "City card";
  if (kind === "event") return pack.eventById[value as EventId]?.name ?? "Event";
  if (kind === "satellite") {
    const region = pack.regionNames[value as RegionId];
    return region ? `Satellite · ${region}` : "Satellite";
  }
  if (id.startsWith("escalation-")) return "Escalation";
  if (id.startsWith("relapse-")) return "Relapse";
  return "Card";
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function teamName(view: PlayerView, id: string) {
  const team = view.game?.teams.find(t => t.id === id);
  return team ? `${capitalize(team.affiliation)} team` : "Team";
}

export function describe(view: PlayerView, text: string) {
  return readable(view, text
    .replace(/\b(?:city|event|satellite):[a-z-]+\b/g, drawName)
    .replace(/ team \((?:allied|neutral|soviet)-\d+\)/g, " team")
    .replace(/\b(?:team )?((?:allied|neutral|soviet)-\d+)\b/g, (_, id) => teamName(view, id))
    .replace(/\b(allied|neutral|soviet)\b/g, capitalize)
    .replace(/removed all 1 (agent|Disease cube)\b/g, "removed 1 $1")
    .replace(/(\d+) ([a-zA-Z ]+?)\((e?s)\)/g, (_, count, noun, suffix) => `${count} ${noun}${count === "1" ? "" : suffix}`)
    .replace(/forfeited \S+ reward/, "forfeited the reward")
    .replace(/revealed PEARL Security token \S+ /, "revealed a security token ")
    .replace(/Swapped Security tokens \S+ and \S+/, "Swapped two security tokens")
    .replace(/^Mop Up: active team removed/, "Mop-up · team removed")
    .replaceAll("RECOGNIZED", "Recognized"))
    .replace(/\b(black|green|pink|white) passport\b/g, (_, color: PassportColor) => {
      const seat = seatForPassport(view, color);
      return seat ? `${nameOf(view, seat)}’s passport` : `${capitalize(color)} passport`;
    })
    .replace(/\b(black|green|pink|white)(?:\/(Allied|Neutral|Soviet)\b| \((Allied|Neutral|Soviet)\)| (Allied|Neutral|Soviet)(?: alias)?\b)/g,
      (_, color: PassportColor, slash: string, parenthesized: string, plain: string) => {
        const label = slash ?? parenthesized ?? plain;
        const alias = view.campaign.passports[color].aliases[label.toLowerCase() as Affiliation];
        return alias.name || `${label} alias`;
      });
}

function lostBase(text: string) {
  const match = text.match(/removed safehouse in ([^()]+)\)?$/);
  return match && pack.cities.find(c => c.name === match[1]);
}

function removedBase(view: PlayerView, text: string) {
  const city = lostBase(text);
  if (city && view.game?.cities[city.id].permanentSafehouse) return `${city.name} safehouse removed · Returns next setup`;
}

export function compromisedSafehouses(view: PlayerView) {
  const game = view.game!;
  const losses = new Set<CityId>();
  for (let i = game.recentLog.length - 1; i >= 0; i--) {
    const entry = game.recentLog[i];
    if (entry.t === "turn") break;
    if (entry.t !== "note" && entry.t !== "incident") continue;
    const city = lostBase(entry.t === "note" ? entry.text : entry.detail);
    if (city && !game.cities[city.id].safehouse) losses.add(city.id);
  }
  return [...losses].reverse();
}

function noteText(view: PlayerView, text: string, detail: boolean) {
  const check = "Step 2 (Check Cities): ";
  if (text.startsWith(check)) {
    const changes = text.slice(check.length).split("; ").filter(change => !change.endsWith(" in none"));
    return changes.length ? describe(view, changes.join(" · ")) : "City check · No changes";
  }
  const base = removedBase(view, text);
  if (base) return detail ? text.slice(0, text.indexOf("removed safehouse")) + base : base;
  const exposed = text.match(/^(.+) became an Exposed City \(intensity (\d+)\)/);
  if (exposed) {
    const level = exposed[2] === "0" ? "" : ` · Intensity ${exposed[2]}`;
    return `${exposed[1]} exposed${level}${detail ? " · Infection card filed in Game End" : ""}`;
  }
  const trial = text.match(/^Disrupt Trial cleanup: moved trial City cards \((.+)\) to Player discard(?:; destroyed (\d+))?/);
  if (trial) {
    const cards = detail ? `Discarded ${trial[1]}` : "Trial cards discarded";
    return trial[2] ? `${cards} · Tore ${trial[2]} blank${trial[2] === "1" ? "" : "s"}` : cards;
  }
  if (text.startsWith("Recorded Psych answers")) {
    return detail ? text.replace(/^Recorded Psych answers \([^)]+\): /, "Psych answers · ").replaceAll("=", " — ") : "Psych answers recorded";
  }
  const aliases = text.match(/^Created (allied|neutral|soviet) aliases: (.+)$/);
  if (aliases) {
    const heading = `Created ${capitalize(aliases[1]!)} aliases`;
    return detail ? `${heading} · ${aliases[2]!.replace(/\b(black|green|pink|white)=/g, "")}` : heading;
  }
  return describe(view, text
    .replace(/^Legacy sealed-[\d-]+ \(([^)]+)\)/, "$1")
    .replace(/^Door 24 \(New Zealand Briefcase\): reduced Surveillance in (.+) to (\d+)$/, "$1 · Surveillance down to $2")
    .replace(/^Spend Budget: (bought|refunded)/, (_, action) => capitalize(action))
    .replace("sticker surv ", "surveillance ")
    .replace(/([+-]\d+)b, (\d+)b left/, "budget $1 · $2 left"));
}

function recordedInfection(id: string) {
  const city = id.replace(/-\d+$/, "");
  return pack.cities.find(c => city === `inf-${c.id}`)?.id;
}

function incidentCard(view: PlayerView, entry: Extract<HistoryLine, { t: "incident" }>) {
  if (entry.infection) return threatCard(entry.infection);
  const id = entry.bottomCard;
  const game = view.game!;
  const face = game.gameEndArea.find(c => c.id === id) ?? game.threatDiscard.find(c => c.id === id);
  if (face) return threatCard(face);
  const city = pack.cities.find(c => id === `threat-${c.id}`);
  if (city) return getCard(`threat/${city.id}`);
  const known = recordedInfection(id);
  if (known && game.cities[known].exposedIntensity !== null) return infection(known, game.cities[known].exposedIntensity);
}

function incidentText(view: PlayerView, entry: Extract<HistoryLine, { t: "incident" }>, detail: boolean) {
  const trigger = (entry.cities ?? [entry.city]).map(id => pack.cityById[id].name).join(" + ");
  const bottom = incidentCard(view, entry)?.face;
  const city = bottom && "city" in bottom ? bottom.city : recordedInfection(entry.bottomCard);
  const card = city && pack.cityById[city];
  const title = entry.title.toLowerCase().replace(/\b\w/g, capitalize);
  if (!card) return `${trigger} incident · ${title} · ${describe(view, entry.detail)}`;
  const source = detail
    ? `Incident in ${trigger} · Bottom Threat card — ${card.name}`
    : `${trigger} incident · ${card.name} card`;
  if (!bottom || bottom.kind === "infection") return `${source} · Infection, no incident effect`;

  // The printed rule belongs to the bottom card. Only the log records its targets at resolution time.
  const outcome = entry.detail.replace(card.incidentText, "").trim().replace(/^\((.*)\)$/, "$1");
  const effect = card.incidentEffect;
  const full = (result: string) => `${source} · ${title} · ${describe(view, result)}`;
  switch (effect.kind) {
    case "sleeper-cells": {
      const region = pack.regionNames[effect.region];
      if (outcome === "affected no cities") return detail ? full(`No cities with incidents in ${region}`) : `${source} · No targets in ${region}`;
      if (detail) return full(`One agent per city with an incident in ${region} · Targeted ${outcome.replace(/^affected /, "")}`);
      return `${source} · Sleepers in ${region}`;
    }
    case "recognized": {
      const targets = outcome.replace(/^affected: /, "");
      if (detail) return full(`${card.incidentText} ${targets === "none" ? "No one affected." : "Affected — " + targets}`);
      return `${source} · ${targets === "none" ? "No one recognized" : "Recognized · " + describe(view, targets)}`;
    }
    case "safehouse-compromised": {
      const change = removedBase(view, outcome) ?? capitalize(outcome);
      return detail ? full(change) : `${source} · ${change}`;
    }
    case "teams-compromised": {
      if (entry.recalls) {
        const moves = entry.recalls.map(({ team, from }) => `${teamLabel(team)} from ${pack.cityById[from].name}`);
        if (detail) return full(`Teams under surveillance outside safehouses return to Washington. ${moves.join(" · ")}`);
        return `${source} · ${moves.length} ${moves.length === 1 ? "team" : "teams"} recalled to Washington`;
      }
      const shifted = outcome.replace(/^shifted: /, "");
      if (detail) return full(`Teams under surveillance outside safehouses return to Washington. ${shifted === "none" ? "No teams moved." : shifted}`);
      return `${source} · ${shifted === "none" ? "No teams moved" : "Teams sent to Washington"}`;
    }
  }
}

function coverResult(view: PlayerView, result: string) {
  switch (result) {
    case "temp-no-cards": return "No cards to discard";
    case "temp-discard": return "Discarded 1 card";
    case "temp-discard-choice": return "Discard required";
    case "empty": return "Lost 1 cover";
    case "discard": return "Lost 1 cover · discard symbol";
    case "liability": return "Lost 1 cover · liability symbol";
    case "burned": return "Cover blown";
    default: return describe(view, result.replace("mitigated via", "Protected by"));
  }
}

export function entryText(view: PlayerView, entry: HistoryLine, detail = false): string {
  const who = "seat" in entry ? nameOf(view, entry.seat) : "";
  if (entry.relocation) {
    const { team, from, to } = entry.relocation;
    return `${who ? who + " · " : ""}Relocated ${teamLabel(team)} · ${pack.cityById[from].name} → ${pack.cityById[to].name}`;
  }
  switch (entry.t) {
    case "turn": return `Turn ${entry.turn} · ${who}`;
    case "move": return `${who} → ${pack.cityById[entry.to].name}`;
    case "team-move": {
      const party = entry.passengers;
      const label = !party ? teamLabel(entry.team) : detail ? party.map(teamLabel).join(", ") : `${party.length} teams`;
      return `${label} → ${pack.cityById[entry.to].name}`;
    }
    case "threat": return `${pack.cityById[entry.city].name} · ${threatResult(entry.effect)}`;
    case "incident-cover": return `${pack.cityById[entry.city].name} · Incident token placed · Check cover`;
    case "incident": return incidentText(view, entry, detail);
    case "outbreak": return `${entry.chain ? "Chain outbreak" : "Outbreak"} · ${pack.cityById[entry.city].name}`;
    case "satellite": {
      const title = `Satellite ${entry.action} · ${pack.regionNames[entry.region]}`;
      if (entry.action !== "launched") return title;
      return detail ? `${title} · ${satelliteEffect}` : `${title} · +1 surveillance per city (max 3) while active`;
    }
    case "draw": return `${who} drew ${entry.cards.map(drawName).join(", ")}`;
    case "action": {
      const action = describe(view, entry.detail
        .replace(/^Acquire Targets on (.+) \(target was (.+)\): (COMPLETED|FAILED)$/, (_, title, city, status) =>
          `${capitalize(status.toLowerCase())} ${title} in ${city}`)
        .replace(/^Acquire Targets completed /, "Completed ")
        .replace(/^Completed Infiltration objective: /, "Completed "));
      if (entry.action === "get-treatment") return `${who} · ${action} · ${entry.cost} action${entry.cost === 1 ? "" : "s"}`;
      if (detail) return `${who} · ${action}`;
      if (entry.action === "drive") return `${who} ${action.replace(/^Drove to /, "→ ")}`;
      return `${who} · ${action.replace(/^Medical Conference Coordinator moved /, "Moved ")
        .replace(/^Drove (.+ team) to /, "$1 → ")
        .replace(/^(Commercial|Unrecorded) Flight to (.+?) \(.+\)$/, "$1 flight → $2")}`;
    }
    case "reserve-cover":
    case "cover": {
      const name = entry.t === "cover" ? who : view.campaign.passports[entry.passport].aliases[entry.alias].name;
      return `${name} · ${describe(view, entry.source)} · ${coverResult(view, entry.result)}`;
    }
    case "burned": return `${who} · ${capitalize(entry.alias)} cover blown`;
    case "symptom": return `${who} ${entry.action} ${entry.name}`;
    case "reading": return readingTitle(entry);
    case "event": {
      const title = pack.eventById[entry.event].name;
      const removal = entry.detail.match(/^Removed (.+?)\(s\) (from|in) (.+)$/);
      if (removal) {
        const targets = removal[3]!.split(", ");
        const count = targets.length;
        const what = `${count} ${removal[1]!.replace("Satellite token", "satellite")}${count === 1 ? "" : "s"}`;
        const where = [...new Set(targets)].join(", ");
        return detail ? `${who} · ${title} · Removed ${what} ${removal[2]} ${where}` : `${who} · ${title} · −${what} · ${where}`;
      }
      const effect = describe(view, entry.detail);
      if (!detail && entry.event === "airlift") return `${who} · ${effect}`;
      if (!detail && (entry.event === "cover-of-darkness" || entry.event === "border-security" || entry.event === "one-quiet-night")) {
        return `${who} played ${title}`;
      }
      return `${who} · ${title} · ${effect}`;
    }
    case "escalation":
      if (entry.intensified?.length) {
        const names = threatNames(entry.intensified);
        if (detail || names.length <= 56) return `Intensified · ${names} shuffled on top`;
      }
      return describe(view, entry.detail
        .replace(/Threat Level marker advanced to slot (\S+) \(Threat Level (\d+)\)/, "Threat level $2 · slot $1")
        .replace("Bottom Threat card ", "Escalation · ").replace(" + INCIDENT", " · incident")
        .replace(/Shuffled (\d+) Threat discard card\(s\) onto top of Threat deck/, "Intensified · $1 card(s) back on top"));
    case "objective": {
      const result = describe(view, entry.detail);
      return /completed |failed at game end/i.test(result) ? result : `${capitalize(entry.status)} · ${result}`;
    }
    case "infiltration": return `${who} · ${describe(view, entry.detail)}`;
    case "pursuit": return describe(view, entry.detail);
    case "note": return noteText(view, entry.text, detail);
    case "end": return describe(view, entry.reason);
    case "phase": return entry.phase.replaceAll(".", " · ");
  }
}
