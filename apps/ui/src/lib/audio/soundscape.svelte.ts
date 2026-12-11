import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { CAST_ROSTER, type CharacterId } from "#lib/characters/cast.ts";
import { voiceManifest } from "#lib/characters/voices.generated.ts";
import { Composer } from "./composer.ts";
import { DEFAULT_AUDIO_SNAPSHOT, type AudioMixSettings, type AudioPeriod, type AudioStateSnapshot, type FoleyCue, type StingerKind } from "./contract.ts";
import {
  bindAudioUnlock,
  isAudible,
  liveContext,
  liveRig,
  onAudioUnlocked,
  readMeter,
  setMusicDuck,
  setReplayHush,
  unlockNow,
} from "./engine.ts";
import { DEFAULT_KEY, Fatigue, playCue, playStingerCue, STINGER_SECONDS, type KeyContext } from "./foley.ts";
import { audioSettings } from "./settings.svelte.ts";

export { FOLEY_CATALOG, STINGER_CATALOG, type FoleyFamily, type FoleySpec, type StingerSpec } from "./foley.ts";

/** Every tabletop foley cue; kept under its original name for existing callers. */
export type FoleyKind = FoleyCue;

/** The /debug console's coarse mixer view, mapped onto `AudioStateSnapshot`. */
export type ScoreMixState = {
  threatLevel: 2 | 3 | 4;
  primedCities: 0 | 1 | 2 | 3;
  medusaIntensity: number;
  infiltration: boolean;
  decemberCrisis: boolean;
  confrontationDrop: boolean;
  replayHush: boolean;
};

export type VoiceOptions = { onEnd?: () => void; duck?: number };

const VOICE_DUCK = 0.3;

/**
 * One facade over the live score, foley, stingers and voice bus. The audio graph opens on the first gesture,
 * suspends with the tab (never tearing nodes down), and follows the table through `syncState`.
 */
class SoundscapeEngine {
  playing = $state(false);
  unlocked = $state(false);
  ducked = $state(false);
  auditioningCast = $state<CharacterId | null>(null);
  auditioningBeatId = $state<string | null>(null);
  voicePlaying = $state(false);
  lastFoley = $state<FoleyCue | null>(null);
  lastFoleyAt = $state(0);
  lastStinger = $state<StingerKind | null>(null);
  meterLevel = $state(0);
  stepIndex = $state(0);
  prefersReduced = $state(false);
  snapshot = $state<AudioStateSnapshot>({ ...DEFAULT_AUDIO_SNAPSHOT });
  replaySpeed = $state(1);

  #composer: Composer | null = null;
  #fatigue = new Fatigue();
  #autoplay = false;
  #voice: HTMLAudioElement | null = null;
  #voiceSource: MediaElementAudioSourceNode | null = null;
  #voiceTimer: ReturnType<typeof setTimeout> | null = null;
  #voiceDuck = 1;
  #stingerDip = 1;
  #stingerTimer: ReturnType<typeof setTimeout> | null = null;
  #meterTimer: ReturnType<typeof setInterval> | null = null;
  #meterBump = 0;
  #lastFoleyClock = 0;
  #beforeDecember: AudioPeriod = "act1-espionage";
  #guardsBound = false;

  constructor() {
    if (typeof window === "undefined") return;
    this.prefersReduced = prefersReducedMotion();
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.addEventListener?.("change", (ev) => {
      this.prefersReduced = ev.matches;
    });
  }

  get muted(): boolean {
    return audioSettings.muted;
  }

  /** Master level (the original single volume control). */
  get volume(): number {
    return audioSettings.master;
  }

  get settings(): AudioMixSettings {
    return audioSettings.snapshot();
  }

  get period(): AudioPeriod {
    return this.snapshot.period;
  }

  get mix(): ScoreMixState {
    const s = this.snapshot;
    return {
      threatLevel: s.threatLevel,
      primedCities: Math.min(3, s.primedAgentCities) as 0 | 1 | 2 | 3,
      medusaIntensity: Math.min(1, s.primedMedusaCities / 3),
      infiltration: s.inInfiltration,
      decemberCrisis: s.period === "december-crisis",
      confrontationDrop: s.confrontationDrop,
      replayHush: this.replaySpeed > 1,
    };
  }

  /** Opens audio on the first pointer or key press anywhere. Call once from the app shell. */
  bindUnlock() {
    if (typeof window === "undefined") return;
    bindAudioUnlock();
    this.#bindGuards();
    onAudioUnlocked(() => {
      this.unlocked = true;
      if (this.#autoplay && !this.playing) this.startScore();
    });
  }

  #bindGuards() {
    if (this.#guardsBound || typeof window === "undefined") return;
    this.#guardsBound = true;
    // Narration is a timeline, not a bed: a hidden tab would let it run on unheard, so it stops instead.
    // Also halt the reactive meter loop while blurred/hidden so unfocused tabs burn zero CPU.
    const halt = () => {
      if (this.voicePlaying || this.auditioningCast) this.stopVoice();
      this.#stopMeter();
    };
    const resume = () => {
      if (!document.hidden && document.hasFocus() && (this.playing || this.voicePlaying)) {
        this.#runMeter();
      }
    };
    window.addEventListener("blur", halt);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) halt();
      else resume();
    });
  }

  /** Follows the live table. The first call arms the score to start as soon as audio is unlocked. */
  syncState(next: AudioStateSnapshot) {
    this.snapshot = { ...next };
    this.#composer?.setState(this.snapshot);
    if (next.replaySpeed !== this.replaySpeed) this.hushForReplay(next.replaySpeed);
    this.#autoplay = true;
    if (this.unlocked && !this.playing) this.startScore();
  }

  #patchSnapshot(patch: Partial<AudioStateSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.#composer?.setState(this.snapshot);
  }

  setPeriod(period: AudioPeriod) {
    this.#patchSnapshot({ period });
  }

  updateSnapshot(patch: Partial<AudioStateSnapshot>) {
    this.#patchSnapshot(patch);
  }

  updateMix(patch: Partial<ScoreMixState>) {
    const s: Partial<AudioStateSnapshot> = {};
    if (patch.threatLevel !== undefined) s.threatLevel = patch.threatLevel;
    if (patch.primedCities !== undefined) s.primedAgentCities = patch.primedCities;
    if (patch.medusaIntensity !== undefined) s.primedMedusaCities = Math.round(patch.medusaIntensity * 3);
    if (patch.infiltration !== undefined) s.inInfiltration = patch.infiltration;
    if (patch.confrontationDrop !== undefined) s.confrontationDrop = patch.confrontationDrop;
    if (patch.decemberCrisis !== undefined) {
      if (patch.decemberCrisis && this.snapshot.period !== "december-crisis") {
        this.#beforeDecember = this.snapshot.period;
        s.period = "december-crisis";
      } else if (!patch.decemberCrisis && this.snapshot.period === "december-crisis") {
        s.period = this.#beforeDecember;
      }
    }
    this.#patchSnapshot(s);
    if (patch.replayHush !== undefined) this.hushForReplay(patch.replayHush ? 4 : 1);
  }

  /** Fast-forward replays keep the score under the action and thin the foley. */
  hushForReplay(speed: number) {
    const sp = Number.isFinite(speed) && speed > 0 ? speed : 1;
    this.replaySpeed = sp;
    setReplayHush(sp <= 1 ? 1 : sp <= 2 ? 0.55 : 0.32);
  }

  // ── Mixer ─────────────────────────────────────────────────────────────────

  setMuted(next: boolean) {
    audioSettings.update({ muted: next });
  }

  toggleMute() {
    audioSettings.toggleMute();
  }

  setVolume(next: number) {
    audioSettings.update({ master: Math.round(next * 100) / 100 });
  }

  setMaster(next: number) {
    this.setVolume(next);
  }

  setMusic(next: number) {
    audioSettings.update({ music: next });
  }

  setSfx(next: number) {
    audioSettings.update({ sfx: next });
  }

  setVoice(next: number) {
    audioSettings.update({ voice: next });
  }

  toggleVoice() {
    audioSettings.toggleVoice();
    if (!audioSettings.voiceEnabled) this.stopVoice();
  }

  setDucked(next: boolean) {
    this.ducked = next;
    this.#applyDuck();
  }

  #applyDuck() {
    const manual = this.ducked ? VOICE_DUCK : 1;
    setMusicDuck(Math.min(manual, this.#voiceDuck, this.#stingerDip));
  }

  // ── Score ─────────────────────────────────────────────────────────────────

  startScore() {
    if (this.playing) return;
    unlockNow();
    this.unlocked = true;
    const rig = liveRig();
    if (!rig) return;
    this.#composer ??= new Composer(rig);
    this.#composer.setState(this.snapshot);
    this.#composer.start();
    this.playing = true;
    this.#autoplay = true;
    this.#runMeter();
  }

  stopScore() {
    this.playing = false;
    this.#autoplay = false;
    this.#composer?.stop();
  }

  toggleScore() {
    if (this.playing) this.stopScore();
    else this.startScore();
  }

  #key(): KeyContext {
    return this.#composer?.harmony() ?? DEFAULT_KEY;
  }

  // ── Foley & stingers ──────────────────────────────────────────────────────

  playFoley(cue: FoleyCue, opts: { intensity?: number; pan?: number } = {}) {
    this.lastFoley = cue;
    this.lastFoleyAt = Date.now();
    this.#bump(cue === "briefcase-blast" || cue === "stamp-thump" || cue === "incident-hit" ? 0.95 : 0.6);
    const rig = this.unlocked && isAudible() ? liveRig() : null;
    if (!rig) return;
    const now = rig.ctx.currentTime;
    // At replay speed the table fires cues faster than ears can follow: keep one per beat of replay.
    if (this.replaySpeed > 1 && now - this.#lastFoleyClock < 0.05 * this.replaySpeed) return;
    this.#lastFoleyClock = now;
    const { gain, rate } = this.#fatigue.again(cue, now);
    playCue(rig, cue, { ...opts, gain, rate, key: this.#key() });
    this.#runMeter();
  }

  playStinger(kind: StingerKind) {
    this.lastStinger = kind;
    this.#bump(1);
    const rig = this.unlocked && isAudible() ? liveRig() : null;
    if (!rig) return;
    playStingerCue(rig, kind, { key: this.#key() });
    // The band steps back for the stinger; Alias Burned opens on a near-silent held breath.
    this.#stingerDip = kind === "alias-burned" ? 0.12 : 0.5;
    this.#applyDuck();
    if (this.#stingerTimer) clearTimeout(this.#stingerTimer);
    if (kind === "alias-burned") {
      this.#stingerTimer = setTimeout(() => {
        this.#stingerDip = 0.5;
        this.#applyDuck();
        this.#stingerTimer = setTimeout(() => this.#releaseStinger(), STINGER_SECONDS[kind] * 1000 - 400);
      }, 400);
    } else {
      this.#stingerTimer = setTimeout(() => this.#releaseStinger(), STINGER_SECONDS[kind] * 1000);
    }
    this.#runMeter();
  }

  #releaseStinger() {
    this.#stingerTimer = null;
    this.#stingerDip = 1;
    this.#applyDuck();
  }

  // ── Voice ─────────────────────────────────────────────────────────────────

  /** Plays a narration clip on the voice bus, ducking the score until it ends. */
  playVoiceUrl(url: string, opts: VoiceOptions = {}) {
    this.#stopVoiceElement();
    if (typeof window === "undefined") return;
    if (!audioSettings.voiceEnabled) {
      queueMicrotask(() => opts.onEnd?.());
      return;
    }
    this.#bindGuards();
    unlockNow();
    this.unlocked = true;
    const audio = new Audio(url);
    audio.preload = "auto";
    const ctx = liveContext();
    const rig = liveRig();
    if (ctx && rig) {
      try {
        this.#voiceSource = ctx.createMediaElementSource(audio);
        this.#voiceSource.connect(rig.voice);
      } catch {
        this.#voiceSource = null;
      }
    }
    if (!this.#voiceSource) audio.volume = audioSettings.muted ? 0 : audioSettings.master * audioSettings.voice;
    this.#voice = audio;
    this.voicePlaying = true;
    this.#voiceDuck = opts.duck ?? VOICE_DUCK;
    this.#applyDuck();
    this.#runMeter();
    const done = () => {
      if (this.#voice !== audio) return;
      this.#stopVoiceElement();
      opts.onEnd?.();
    };
    audio.onended = done;
    audio.onerror = done;
    void audio.play().catch(done);
  }

  #stopVoiceElement() {
    if (this.#voice) {
      const audio = this.#voice;
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
      } catch {
        // Already stopped.
      }
      this.#voiceSource?.disconnect();
    }
    this.#voice = null;
    this.#voiceSource = null;
    this.voicePlaying = false;
    this.#voiceDuck = 1;
    this.#applyDuck();
  }

  stopVoice() {
    this.#stopVoiceElement();
    this.auditioningCast = null;
    this.auditioningBeatId = null;
    if (this.#voiceTimer) {
      clearTimeout(this.#voiceTimer);
      this.#voiceTimer = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Nothing queued.
      }
    }
  }

  auditionVoice(memberId: CharacterId, beatId?: string) {
    const member = CAST_ROSTER.find((c) => c.id === memberId);
    if (!member) return;
    const target = (beatId ? member.beats.find((b) => b.id === beatId) : undefined) ?? member.beats[0]!;
    if (this.auditioningCast === memberId && this.auditioningBeatId === target.id) {
      this.stopVoice();
      return;
    }
    this.playBeatVoice(memberId, target.id);
  }

  /** Plays a campaign story beat MP3 clip through the voice bus, ducking the score until finished. */
  playStoryVoice(memberId: CharacterId, beatId: string, voiceUrl: string, onEnd?: () => void) {
    this.stopVoice();
    this.auditioningCast = memberId;
    this.auditioningBeatId = beatId;
    this.playFoley("radio-click");
    const finish = () => {
      if (this.auditioningBeatId !== beatId) return;
      this.stopVoice();
      onEnd?.();
    };
    this.playVoiceUrl(voiceUrl, { onEnd: finish });
    if (this.voicePlaying) {
      this.#voiceTimer = setTimeout(finish, 60000);
    } else {
      finish();
    }
  }

  /** Plays a cast member's designed clip, falling back to speech synthesis when the clip is missing. */
  playBeatVoice(memberId: CharacterId, beatId: string, onEnd?: () => void) {
    this.stopVoice();
    const member = CAST_ROSTER.find((c) => c.id === memberId);
    if (!member) return;
    const beat = member.beats.find((b) => b.id === beatId) ?? member.beats[0]!;
    const clip = voiceManifest[beat.id];
    this.auditioningCast = memberId;
    this.auditioningBeatId = beat.id;
    this.playFoley("radio-click");

    const finish = () => {
      if (this.auditioningBeatId !== beat.id) return;
      this.stopVoice();
      onEnd?.();
    };
    const fallbackMs = Math.max(3200, Math.min(18000, Math.round(beat.line.length * 60)));

    if (clip?.src) {
      this.playVoiceUrl(clip.src, { onEnd: finish });
      if (this.voicePlaying) {
        this.#voiceTimer = setTimeout(finish, Math.max(30000, fallbackMs + 10000));
        return;
      }
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window && audioSettings.voiceEnabled) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(beat.line);
        utter.rate = member.speechRate;
        utter.pitch = member.speechPitch;
        utter.volume = audioSettings.muted ? 0 : audioSettings.master * audioSettings.voice;
        utter.onend = finish;
        window.speechSynthesis.speak(utter);
        this.#voiceDuck = VOICE_DUCK;
        this.#applyDuck();
      } catch {
        // The cadence timer below still completes the beat.
      }
    }
    this.#voiceTimer = setTimeout(finish, fallbackMs);
  }

  // ── Meter ─────────────────────────────────────────────────────────────────

  #bump(peak: number) {
    this.#meterBump = Math.max(this.#meterBump, Math.min(1, peak));
    this.#runMeter();
  }

  #stopMeter() {
    if (this.#meterTimer) {
      clearInterval(this.#meterTimer);
      this.#meterTimer = null;
    }
    this.meterLevel = 0;
  }

  /** Samples the real output level for the Nagra needle; stops itself once quiet or unfocused. */
  #runMeter() {
    if (this.#meterTimer || typeof window === "undefined") return;
    if (document.hidden || !document.hasFocus() || audioSettings.muted) return;
    this.#meterTimer = setInterval(() => {
      if (document.hidden || !document.hasFocus() || audioSettings.muted) {
        this.#stopMeter();
        return;
      }
      this.#meterBump = Math.max(0, this.#meterBump * 0.78 - 0.02);
      const live = readMeter();
      this.meterLevel = Math.max(live, this.#meterBump * (live > 0 ? 0.4 : 1));
      if (this.#composer?.running) {
        const pos = this.#composer.position();
        this.stepIndex = pos.bar * 4 + pos.beat;
      }
      const active = this.playing || this.voicePlaying || this.auditioningCast !== null;
      if (!active && this.meterLevel < 0.01 && this.#meterBump <= 0) {
        this.#stopMeter();
      }
    }, 66);
  }
}

export const soundscape = new SoundscapeEngine();
