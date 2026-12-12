import { topDecision, trialBlankSummary, unusedTrialCards } from "./helpers";
import { intensifiedCards } from "./odds";
import type { Game, LogEntry, World } from "./state";

type Intensify = Extract<LogEntry, { t: "escalation" }>;

function missingReturn(entry: LogEntry): entry is Intensify {
  return entry.t === "escalation" && entry.step === "intensify" && entry.intensified === undefined;
}

export function needsRecordedDiscard(world: World) {
  return !!world.game?.log.some(missingReturn);
}

// Use an actual public discard or an already documented step. The hidden deck is never evidence.
export function recoverRecordedDiscard(world: World, evidence: World, predecessor = false): World {
  const game = world.game;
  const source = evidence.game;
  if (!game || !source || !needsRecordedDiscard(world) ||
      world.campaign.month !== evidence.campaign.month || world.campaign.attempt !== evidence.campaign.attempt) return world;
  if (!predecessor && (game.nextSeq !== source.nextSeq || game.turn !== source.turn ||
      world.campaign.rng.state !== evidence.campaign.rng.state)) return world;
  const pending = predecessor ? topDecision(evidence) : undefined;
  const log = game.log.map(entry => {
    if (!missingReturn(entry)) return entry;
    if (pending?.t === "escalation" && pending.step === "intensify" && entry.seq === source.nextSeq) {
      return { ...entry, intensified: intensifiedCards(source.threatDiscard) };
    }
    const previous = source.log.find(e => e.seq === entry.seq);
    if (previous?.t === "escalation" && previous.step === entry.step && previous.detail === entry.detail && previous.intensified) {
      return { ...entry, intensified: intensifiedCards(previous.intensified) };
    }
    return entry;
  });
  return { ...world, game: { ...game, log } };
}

// Legacy patches reference array offsets. Correct their history only after applying them.
function trialLog(game: Game) {
  const { log } = game;
  const end = log.findIndex(e => e.t === "note" && e.text.startsWith("Disrupt Trial cleanup:"));
  const stock = log[end + 1];
  if (end < 0 || stock?.t !== "reading") return;
  if (stock.ref === "legacy/02-06" || stock.ref === "legacy/06-09") {
    const pause = stock.ref === "legacy/02-06" ? "legacy/02-05" : "legacy/06-08";
    const start = log.findIndex(e => e.t === "reading" && e.ref === pause) + 1;
    if (!start || start > end || log.slice(start, end).some(e => e.t !== "note")) return;
    const updated = log.slice();
    for (let i = start; i <= end + 1; i++) {
      const entry = i === start ? stock : log[i - 1]!;
      updated[i] = { ...entry, seq: log[i]!.seq };
    }
    return updated;
  }
  if (stock.ref !== "legacy/09-10") return;
  const entry = log[end]!;
  const trial = game.objectives.find(o => o.kind === "disrupt-trial" && o.status === "failed");
  const loss = log.findIndex(e => e.t === "reading" && e.ref === "debrief/178");
  if (entry.t !== "note" || entry.text.includes("; destroyed") || !trial || loss < 0) return;
  const written = log.slice(loss + 1, end).filter(e => e.t === "note" && e.text.includes("became an Exposed City"));
  const count = unusedTrialCards(trial, written.length);
  if (count <= 0) return;
  const updated = log.slice();
  updated[end] = { ...entry, text: entry.text + trialBlankSummary(count) };
  return updated;
}

export function restoreTrialHistory(world: World): World {
  if (!world.game || ![2, 6, 9].includes(world.campaign.month)) return world;
  const log = trialLog(world.game);
  return log ? { ...world, game: { ...world.game, log } } : world;
}
