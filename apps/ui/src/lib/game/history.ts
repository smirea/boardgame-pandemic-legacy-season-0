import { pack, type CityId, type EventId, type LogEntry, type PlayerView } from "@repo/game";
import { nameOf, readable } from "./orders.ts";

export function visibleHistory(view: PlayerView) {
  return (view.game?.recentLog ?? []).filter((item, i, all) => {
    if (item.t === "phase") return false;
    const prior = all[i - 1];
    return !(item.t === "move" && prior?.t === "action" && item.seat === prior.seat && prior.action === item.by);
  }).reverse();
}

export function drawName(id: string) {
  const [kind, value] = id.split(":");
  if (kind === "city") return pack.cityById[value as CityId]?.name ?? value;
  if (kind === "event") return pack.eventById[value as EventId]?.name ?? value;
  return id.replaceAll(":", " · ").replaceAll("-", " ");
}

export function entryText(view: PlayerView, entry: LogEntry): string {
  const who = "seat" in entry ? nameOf(view, entry.seat) : "";
  switch (entry.t) {
    case "turn": return `Turn ${entry.turn} · ${who}`;
    case "move": return `${who} → ${pack.cityById[entry.to].name}`;
    case "team-move": return `Team → ${pack.cityById[entry.to].name}`;
    case "threat": return `${pack.cityById[entry.city].name} · ${entry.effect.replace("opening setup: ", "").replace(/(\d+) agent\(s\)/, (_, n) => n === "1" ? "1 agent" : `${n} agents`)}`;
    case "incident": return `${entry.title} · ${pack.cityById[entry.city].name}`;
    case "outbreak": return `Outbreak · ${pack.cityById[entry.city].name}`;
    case "satellite": return `Satellite ${entry.action} · ${entry.region}`;
    case "draw": return `${who} drew ${entry.cards.map(drawName).join(", ")}`;
    case "action": return `${who} · ${readable(view, entry.detail)}`;
    case "reserve-cover": return `${view.campaign.passports[entry.passport].aliases[entry.alias].name} · ${entry.source} · ${entry.result}`;
    case "cover": return `${who} · ${entry.source} · ${entry.result}`;
    case "burned": return `${who} · ${entry.alias} cover blown`;
    case "symptom": return `${who} ${entry.action} ${entry.name}`;
    case "reading": return entry.title;
    case "note": return readable(view, entry.text);
    case "end": return entry.reason;
    case "phase": return entry.phase.replaceAll(".", " · ");
    default: return readable(view, entry.detail);
  }
}
