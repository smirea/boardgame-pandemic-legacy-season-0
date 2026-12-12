import { cityDef, counterIntelligenceMove, topDecision, trialBlankSummary, unusedTrialCards } from "./helpers";
import { intensifiedCards } from "./odds";
import type { Game, LogEntry, World } from "./state";
import { validateWardrobe } from "./wardrobe";

type Intensify = Extract<LogEntry, { t: "escalation" }>;

function missingReturn(entry: LogEntry): entry is Intensify {
  return entry.t === "escalation" && entry.step === "intensify" && entry.intensified === undefined;
}

function missingKind(entry: LogEntry): entry is Extract<LogEntry, { t: "event" }> {
  return entry.t === "event" && entry.event === "counter-intelligence" && !entry.detail.includes(") from Threat discard");
}

export function needsRecordedDiscard(world: World) {
  return !!world.game?.log.some(entry => missingReturn(entry) || missingKind(entry));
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
    if (missingKind(entry)) {
      const card = game.gameEndArea.at(-1);
      if (predecessor && card && entry.seq === source.nextSeq && source.threatDiscard.some(t => t.id === card.id)
          && entry.detail === `Moved ${cityDef(card.city).name} from Threat discard to Game End area`) {
        return { ...entry, detail: counterIntelligenceMove(card) };
      }
      const prior = source.log.find(e => e.seq === entry.seq);
      if (prior?.t === "event" && prior.event === entry.event && prior.seat === entry.seat
          && prior.detail.replace(/ \((City|Infection)\) from Threat discard/, " from Threat discard") === entry.detail) {
        return { ...entry, detail: prior.detail };
      }
      return entry;
    }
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

export function restoreSavedWorld(world: World, previous?: World): World {
  const { table, stack, campaign, game } = world;
  if (!Array.isArray(stack) || stack.some(frame => typeof frame?.t !== "string")) {
    throw new Error("Invalid save: missing world.stack");
  }
  if (!Array.isArray(table?.seats) || table.seats.some(seat =>
    typeof seat?.name !== "string" || typeof seat.player !== "string" || typeof seat.seat !== "string")) {
    throw new Error("Invalid save: missing seats");
  }
  if (!Array.isArray(campaign?.results) || !Array.isArray(campaign.readings) ||
    !Array.isArray(campaign.seating) || !campaign.passports || !campaign.cities) {
    throw new Error("Invalid save: incomplete campaign");
  }
  if (game !== null && (!game?.players || !Array.isArray(game.log) || !Array.isArray(game.objectives))) {
    throw new Error("Invalid save: incomplete game");
  }
  if (!previous || campaign.wardrobe !== previous.campaign.wardrobe) validateWardrobe(campaign.wardrobe);
  const training = game?.prologueRestore;
  if (training && training.wardrobe !== previous?.game?.prologueRestore?.wardrobe) validateWardrobe(training.wardrobe);

  if (!world.game || ![2, 6, 9].includes(world.campaign.month)) return world;
  const log = trialLog(world.game);
  return log ? { ...world, game: { ...world.game, log } } : world;
}
