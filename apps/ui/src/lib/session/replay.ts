import { buildAnimationCues, parseGameRecording, phaseOf, recordingFrames, type AnimationCue, type GameRecording, type World } from "@repo/game";
import type { ReplayMarker } from "@stefan.inc/boardgame-engine";
import { disclosedWorld, interruptedReplay, presentTransition, type Moment, type ReadingPosition } from "./presentation.ts";

export type LoadedReplay = {
  record: GameRecording;
  frames: { world: World; moment: Moment | null; step: number; cues: readonly AnimationCue[] }[];
  markers: ReplayMarker[];
};

export function replayTurn(world: World) {
  return phaseOf(world).startsWith("setup.") ? 0 : world.game?.turn;
}

export function loadReplay(raw: unknown): LoadedReplay {
  const record = parseGameRecording(raw);
  const states = recordingFrames(record);
  const frames: LoadedReplay["frames"] = [{ world: states[0]!, moment: null, step: 0, cues: [] }];
  const markers: ReplayMarker[] = [];
  const limit = record.meta.reading as (ReadingPosition & { step: number }) | undefined;
  if (limit && (!Number.isSafeInteger(limit.step) || limit.step < 1 || limit.step > record.steps.length ||
    !Number.isSafeInteger(limit.index) || limit.index < 0)) throw new Error("Invalid disclosure point in recording");

  for (let i = 0; i < record.steps.length; i++) {
    const step = record.steps[i]!;
    const before = states[i]!;
    const after = states[i + 1]!;
    const cues = buildAnimationCues(before, after, step.command ?? undefined);
    if (limit?.step === i + 1 && step.command?.type === "UNDO") throw new Error("A recording cannot stop on a reading during undo");
    const stop = limit?.step === i + 1 ? interruptedReplay(before, after, limit, cues) : null;
    const sequence = step.command?.type === "UNDO" ? null : stop?.pending ?? presentTransition(before, after, cues);
    const moments = stop?.moments ?? sequence?.moments ?? [];
    for (const [index, moment] of moments.entries()) {
      frames.push({ world: disclosedWorld(sequence!, index), step: i + 1, moment, cues: sequence!.cues[index] ?? [] });
    }
    if (stop) {
      if (stop.stopped) frames.push({ world: stop.stopped, step: i + 1, moment: null, cues: [] });
      return { record, frames, markers };
    }
    const frameIndex = frames.length;
    frames.push({ world: after, moment: null, step: i + 1, cues: sequence ? sequence.cues[moments.length] ?? [] : cues.filter(c => c.cue !== "reading-modal") });
    const phase = phaseOf(after);
    if (after.game && (phase === "playing.surveillance" || phase === "playing.actions") && after.game.turn !== replayTurn(before)) {
      markers.push({
        frame: frameIndex,
        kind: "turn",
        label: `Turn ${after.game.turn}`,
      });
    }
    if (
      after?.game &&
      before?.game &&
      after.game.stats.incidents > before.game.stats.incidents
    ) {
      markers.push({
        frame: frameIndex,
        kind: "incident",
        label: `Incident #${after.game.stats.incidents}`,
      });
    }
    if (
      after?.game &&
      before?.game &&
      after.game.stats.outbreaks > before.game.stats.outbreaks
    ) {
      markers.push({
        frame: frameIndex,
        kind: "outbreak",
        label: `Outbreak #${after.game.stats.outbreaks}`,
      });
    }
    if (after?.game?.outcome && !before?.game?.outcome) {
      markers.push({
        frame: frameIndex,
        kind: "outcome",
        label: after.game.outcome.evaluation ?? "Mission Complete",
      });
    }
    if (step.command?.type === "DECIDE" && step.command.answer.t === "sabik-offer") {
      markers.push({
        frame: frameIndex,
        kind: "schism",
        label: `Sabik Offer: ${step.command.answer.choice === "accept" ? "Accepted" : "Declined"}`,
      });
    }
  }

  return { record, frames, markers };
}
