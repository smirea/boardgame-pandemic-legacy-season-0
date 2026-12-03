import type { AnimationCue, Phase, PlayerView } from "@repo/game";
import type { AudioBridge, AudioDirectorState, FoleyId, SpeakerId, StingerId } from "../contracts.ts";
import { CueGate, cueSounds, JUMP_CUE_COUNT, type SoundRequest } from "./cues.ts";
import { deriveDirectorState, idleDirectorState } from "./director.ts";
import { activeAudio, bindAudioUnlock, dipMusic, setVoiceDucking } from "./engine.ts";
import { renderFoley } from "./foley.ts";
import { filmScore } from "./score.ts";
import { renderStinger } from "./stingers.ts";

export function playFoley(id: FoleyId, intensity = 1, delay = 0) {
  const g = activeAudio();
  if (!g) return;
  renderFoley(id, { ctx: g.ctx, noise: g.noise, out: g.sfx, send: g.reverb }, g.ctx.currentTime + 0.005 + delay, intensity);
}

export function playStinger(id: StingerId, delay = 0) {
  const g = activeAudio();
  if (!g) return;
  if (delay > 0) {
    setTimeout(() => playStinger(id), delay * 1000);
    return;
  }
  const t0 = g.ctx.currentTime + 0.02;
  const score = renderStinger(
    { ctx: g.ctx, noise: g.noise, out: g.stingers, send: g.reverb },
    { ctx: g.ctx, noise: g.noise, out: g.sfx, send: g.reverb },
    id,
    filmScore.keyRoot(),
    t0,
  );
  dipMusic(g, score.duck.db, score.duck.hold);
}

/**
 * The table's sound department. Every `observe` re-reads the board into the score director; only live transitions
 * make noise, so a reload, an undo, or a replay seek moves the music without replaying a single stamp or stinger.
 */
export class GameAudio implements AudioBridge {
  director = $state<AudioDirectorState>(idleDirectorState());
  private gate = new CueGate();
  private voiceDucking = false;

  constructor() {
    bindAudioUnlock();
    filmScore.start();
  }

  observe(
    view: PlayerView,
    phase: Phase,
    cues: readonly AnimationCue[],
    live: boolean,
    opts: { storySpeaker?: SpeakerId | null; dramaticSilence?: boolean; voiceDucking?: boolean } = {},
  ) {
    const state = deriveDirectorState(view, phase, { ...opts, voiceDucking: opts.voiceDucking ?? this.voiceDucking });
    this.director = state;
    filmScore.update(state);
    if (!live || cues.length === 0 || cues.length > JUMP_CUE_COUNT) return;
    const requests = cues.flatMap((cue) => cueSounds(cue, view));
    for (const req of this.gate.admit(requests, performance.now() / 1000)) this.play(req);
  }

  playFoley(id: FoleyId, intensity = 1) {
    playFoley(id, intensity);
  }

  playStinger(id: StingerId) {
    playStinger(id);
  }

  setVoiceDucking(active: boolean) {
    this.voiceDucking = active;
    setVoiceDucking(active);
    const state = { ...filmScore.getState(), voiceDucking: active };
    this.director = state;
    filmScore.update(state);
  }

  stop() {
    filmScore.stop();
  }

  private play(req: SoundRequest) {
    if (req.kind === "foley") playFoley(req.id, req.intensity, req.delay);
    else playStinger(req.id, req.delay);
  }
}
