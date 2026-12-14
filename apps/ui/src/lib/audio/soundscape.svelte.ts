import { AFFILIATIONS, peopleIds } from "@repo/game";
import { contactIds, contactReactions, type ContactLine } from "./contacts.ts";
import type { FieldLine } from "./fieldLines.ts";
import { teamReactions, type TeamLine } from "./teams.ts";
import { operativeId, reactions, type Reaction } from "./operatives.ts";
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
  resetSessionMix,
  setMusicDuck,
  setReplayHush,
  tableRecordings,
  unlockNow,
} from "./engine.ts";
import { DEFAULT_KEY, Fatigue, playCue, playStingerCue, STINGER_SECONDS, type KeyContext } from "./foley.ts";
import { MILESTONES, RADIO_LINES, radioLine, type Handler, type Milestone } from "./radio.ts";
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
export const RADIO_GAP = 18;
export const RADIO_REPEAT = 90;
const fieldClips = import.meta.glob<string>(["./operatives/*.mp3", "./contacts/*.mp3", "./teams/*.mp3"], { eager: true, query: "?url", import: "default" });
for (const person of peopleIds) {
  for (const affiliation of AFFILIATIONS) {
    for (const reaction of reactions) {
      const id = operativeId({ person, affiliation, reaction });
      if (!fieldClips[`./operatives/${id}.mp3`]) throw new Error(`Missing operative recording: ${id}`);
    }
  }
}
const contactTakes = new Map<string, ContactLine>();
for (const contact of contactIds) {
  for (const reaction of contactReactions) {
    const id = "contacts/" + contact + "-" + reaction;
    if (!fieldClips[`./${id}.mp3`]) throw new Error("Missing contact recording: " + id);
    contactTakes.set(id, { contact, reaction });
  }
}
const teamTakes = new Map<string, TeamLine>();
for (const team of AFFILIATIONS) {
  for (const reaction of teamReactions) {
    const id = "teams/" + team + "-" + reaction;
    if (!fieldClips[`./${id}.mp3`]) throw new Error("Missing team recording: " + id);
    teamTakes.set(id, { team, reaction });
  }
}

function variations(line: FieldLine): readonly (Reaction | ContactLine["reaction"] | TeamLine["reaction"])[] {
  if ("contact" in line) {
    if (line.reaction === "greet") return ["greet", "again"];
    if (line.reaction === "use") return ["use", "encore"];
  }
  if ("person" in line) {
    switch (line.reaction) {
      case "turn": return ["turn", "lead", "ready"];
      case "leave": return ["leave", "bye", "later"];
      case "thanks": return ["thanks", "favor", "rescue"];
      case "favor": return ["favor", "rescue"];
      case "greet": return line.reply ? ["greet", "again", "welcome", "early"] : ["greet", "again"];
    }
  }
  return [line.reaction];
}

const transmissions = import.meta.glob<string>("./radio/*.mp3", { eager: true, query: "?url", import: "default" });
for (const [event, lines] of Object.entries(RADIO_LINES)) {
  for (const handler of Object.keys(lines)) {
    if (!transmissions[`./radio/${handler}-${event}.mp3`]) throw new Error(`Missing radio call for ${handler}/${event}`);
  }
}

/**
 * One facade over the live score, foley, stingers and voice bus. The audio graph opens on the first gesture,
 * suspends with the tab (never tearing nodes down), and follows the table through `syncState`.
 */
class SoundscapeEngine {
  playing = $state(false);
  unlocked = $state(false);
  musicDuck = $state(1);
  auditioningCast = $state<CharacterId | null>(null);
  auditioningBeatId = $state<string | null>(null);
  voicePlaying = $state(false);
  voiceLoading = $state(false);
  voiceSeconds = $state(0);
  recordingsFailed = $state(false);
  retryingRecordings = $state(false);
  lastFoley = $state<FoleyCue | null>(null);
  lastFoleyAt = $state(0);
  lastStinger = $state<StingerKind | null>(null);
  meterLevel = $state(0);
  stepIndex = $state(0);
  scoreInfo = $state("");
  prefersReduced = $state(false);
  snapshot = $state<AudioStateSnapshot>({ ...DEFAULT_AUDIO_SNAPSHOT });
  replaySpeed = $state(1);

  #composer: Composer | null = null;
  #holdingScore = false;
  #pendingScore?: AudioStateSnapshot;
  #radioUntil = 0;
  #fieldUntil = 0;
  #alternates = new Map<string, number>();
  #exchange = 0;
  #lineUntil = new Map<string, number>();
  #repeatUntil = new Map<Milestone, number>();
  #boardVoiceLoading?: ReturnType<typeof setTimeout>;
  #lastAccent = -Infinity;
  #fatigue = new Fatigue();
  #autoplay = false;
  #voice: HTMLAudioElement | null = null;
  #voiceSource: MediaElementAudioSourceNode | null = null;
  voiceError = $state<string | null>(null);
  // Svelte teardown can read pre-exit rune values. Only the displayed gain is reactive.
  #ducked = false;
  #voiceDuck = 1;
  #stingerDip = 1;
  #stingerUntil = 0;
  #breathUntil = 0;
  #stingerTimer: ReturnType<typeof setTimeout> | null = null;
  #meterTimer: ReturnType<typeof setInterval> | null = null;
  #meterWatchers = 0;
  #meterUntil = 0;
  #lastFoleyClock = 0;
  #beforeDecember: AudioPeriod = "act1-espionage";
  #guardsBound = false;

  constructor() {
    if (typeof window === "undefined") return;
    audioSettings.subscribe(() => {
      if (!this.canSpeak) {
        this.stopVoice();
      } else if (this.#voice) {
        if (!this.#voiceSource) this.#voice.volume = audioSettings.master * audioSettings.voice;
        if (this.#voice.playbackRate !== audioSettings.voiceRate) this.#voice.playbackRate = audioSettings.voiceRate;
      }
      this.#syncMeter();
    });
    this.prefersReduced = prefersReducedMotion();
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.addEventListener?.("change", (ev) => {
      this.prefersReduced = ev.matches;
    });
  }

  get canSpeak() {
    return audioSettings.voiceEnabled && !audioSettings.muted && audioSettings.master > 0 && audioSettings.voice > 0;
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
      const rig = liveRig();
      if (rig) {
        this.#watchRecordings(rig.recordings);
        rig.ctx.addEventListener("statechange", () => this.#syncMeter());
      }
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
    const resume = () => this.#syncMeter();
    window.addEventListener("blur", halt);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) halt();
      else resume();
    });
  }

  /** Follows the live table. The first call arms the score to start as soon as audio is unlocked. */
  syncState(next: AudioStateSnapshot) {
    if (this.#holdingScore) {
      this.#pendingScore = next;
      return;
    }
    this.snapshot = { ...next };
    this.#composer?.setState(this.snapshot);
    this.#autoplay = true;
    if (this.unlocked && !this.playing) this.startScore();
  }

  // Campaign can receive a draw before its face turns. Wait for the desk to release the batch.
  holdScore(hold: boolean) {
    this.#holdingScore = hold;
    if (hold || !this.#pendingScore) return;
    const next = this.#pendingScore;
    this.#pendingScore = undefined;
    this.syncState(next);
  }

  interruptBoard() {
    this.holdScore(false);
    this.stopBoardVoice();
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
    if (sp > 1) this.stopBoardVoice();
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
  }

  setDucked(next: boolean) {
    this.#ducked = next;
    this.#applyDuck();
  }

  #applyDuck() {
    const gain = Math.min(this.#ducked ? VOICE_DUCK : 1, this.#voiceDuck, this.#stingerDip);
    this.musicDuck = gain;
    setMusicDuck(gain);
  }

  // ── Score ─────────────────────────────────────────────────────────────────

  #watchRecordings(recordings: Promise<AudioBuffer | null>) {
    void recordings.then(audio => {
      if (audio) return;
      this.recordingsFailed = true;
      this.#composer?.stop();
      this.playing = false;
    });
  }

  async retryRecordings() {
    const rig = liveRig();
    if (!rig || !this.recordingsFailed || this.retryingRecordings) return;
    this.retryingRecordings = true;
    rig.recordings = tableRecordings(rig.ctx);
    const loaded = await rig.recordings;
    this.retryingRecordings = false;
    if (!loaded) return;
    this.recordingsFailed = false;
    if (this.#autoplay) this.startScore();
  }

  startScore() {
    if (this.playing || this.recordingsFailed) return;
    unlockNow();
    this.unlocked = true;
    this.#autoplay = true;
    const rig = liveRig();
    if (!rig) return;
    this.#composer ??= new Composer(rig);
    this.#composer.setState(this.snapshot);
    this.#composer.start();
    this.playing = true;
    this.#runMeter();
  }

  stopScore() {
    this.playing = false;
    this.scoreInfo = "";
    this.#autoplay = false;
    this.#composer?.stop();
  }

  endSession() {
    this.stopScore();
    this.#composer = null;
    this.#holdingScore = false;
    this.#pendingScore = undefined;
    this.stopBoardVoice();
    this.#radioUntil = this.#fieldUntil = 0;
    this.#lineUntil.clear();
    this.#alternates.clear();
    this.#repeatUntil.clear();
    this.#lastAccent = -Infinity;
    this.#stingerUntil = this.#breathUntil = this.#meterUntil = 0;
    this.#clearStingerTimer();
    this.#stingerDip = 1;
    this.#ducked = false;
    this.stopVoice();
    this.#stopMeter();
    this.stepIndex = 0;
    this.replaySpeed = 1;
    this.#fatigue = new Fatigue();
    this.#lastFoleyClock = this.lastFoleyAt = 0;
    this.lastFoley = this.lastStinger = null;
    this.snapshot = { ...DEFAULT_AUDIO_SNAPSHOT };
    resetSessionMix();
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
    const rig = this.unlocked && isAudible() ? liveRig() : null;
    if (!rig) return;
    const now = rig.ctx.currentTime;
    // At replay speed the table fires cues faster than ears can follow: keep one per beat of replay.
    if (this.replaySpeed > 1 && now - this.#lastFoleyClock < 0.05 * this.replaySpeed) return;
    this.#lastFoleyClock = now;
    const { gain, rate } = this.#fatigue.again(cue, now);
    playCue(rig, cue, { ...opts, gain, rate, key: this.#key() });
    this.#meterUntil = Math.max(this.#meterUntil, now + 1.5);
    this.#runMeter();
  }

  get speakingContact() {
    return this.voiceLoading ? undefined : contactTakes.get(this.auditioningBeatId ?? "");
  }

  get speakingTeam() {
    return this.voiceLoading ? undefined : teamTakes.get(this.auditioningBeatId ?? "");
  }

  get boardVoice() {
    return teamTakes.has(this.auditioningBeatId ?? "") || contactTakes.has(this.auditioningBeatId ?? "") || this.auditioningBeatId?.startsWith("radio/") || this.auditioningBeatId?.startsWith("operatives/");
  }

  stopBoardVoice() {
    if (this.boardVoice) this.stopVoice();
  }

  cancelReply() {
    this.#exchange++;
  }

  fieldVoice(line: FieldLine, mode: "live" | "select" | "audition" = "live") {
    const contact = "contact" in line;
    const team = "team" in line;
    const actor = contact ? "contacts/" + line.contact : team ? "teams/" + line.team : "operatives/" + line.person + "-" + line.affiliation;
    const key = actor + "-" + line.reaction;
    const takes = mode === "live" ? variations(line) : [line.reaction];
    const index = (this.#alternates.get(key) ?? 0) % takes.length;
    const reaction = takes[index]!;
    const id = actor + "-" + reaction;
    if (mode === "audition" && this.auditioningBeatId === id) {
      this.stopVoice();
      return;
    }
    if (!this.canSpeak || !this.unlocked || !isAudible()) return;
    if (mode !== "audition" && (this.#ducked || this.replaySpeed > 1)) return;
    const personal = ["burned", "switch", "select", "signed", "sick", "well", "escaped", "target", "retry"].includes(reaction);
    const interrupt = mode === "audition" || contact || personal;
    if (this.voicePlaying && !(interrupt && this.boardVoice)) return;
    if (mode === "live") {
      const ctx = liveContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const ambient = ["turn", "greet", "leave", "clear", "souvenir", "arrive"].includes(line.reaction);
      if (!contact && ((ambient && now < this.#fieldUntil) || now < (this.#lineUntil.get(id) ?? 0))) return;
      if (takes.length > 1) this.#alternates.set(key, index + 1);
      this.#fieldUntil = now + (line.reaction === "turn" ? 2 : 5);
      this.#lineUntil.set(id, now + (line.reaction === "turn" ? 180 : 55));
    }
    if (team) this.playFoley("radio-static", { intensity: 0.4 });
    const reply = reaction === "early" && "reply" in line ? line.reply : undefined;
    const exchange = ++this.#exchange;
    this.playStoryVoice(null, id, fieldClips[`./${id}.mp3`]!, () => {
      if (!reply || this.voiceError || exchange !== this.#exchange || !isAudible()) return;
      if (mode === "live" && (this.#ducked || this.replaySpeed > 1)) return;
      const answer = "operatives/" + operativeId(reply);
      this.playStoryVoice(null, answer, fieldClips[`./${answer}.mp3`]!);
    });
  }

  react(event: Milestone, handler: Handler | null, audition = false) {
    if (!this.unlocked || !isAudible()) return;
    const rig = liveRig();
    if (!rig) return;
    const now = rig.ctx.currentTime;
    const { foley, stinger } = MILESTONES[event];
    if (foley) this.playFoley(foley);
    if (this.replaySpeed > 1) return;
    if (stinger && (audition || now - this.#lastAccent >= 1.8)) {
      if (!audition) this.#lastAccent = now;
      this.playStinger(stinger);
    }
    if (!handler || !radioLine(event, handler) || !this.canSpeak || (!audition && this.#ducked)) return;
    if (audition) this.stopBoardVoice();
    if (this.voicePlaying || (!audition && (now < this.#radioUntil || now < (this.#repeatUntil.get(event) ?? 0)))) return;
    if (!audition) {
      this.#radioUntil = now + RADIO_GAP;
      this.#repeatUntil.set(event, now + RADIO_REPEAT);
    }
    const id = `radio/${handler}-${event}`;
    this.playFoley("radio-static", { intensity: 0.7 });
    this.playStoryVoice(handler, id, transmissions[`./${id}.mp3`]!);
  }

  playStinger(kind: StingerKind) {
    this.lastStinger = kind;
    const rig = this.unlocked && isAudible() ? liveRig() : null;
    if (!rig || !audioSettings.sfx) return;
    const requested = rig.ctx.currentTime;
    const key = this.#key();
    void rig.recordings.then((audio) => {
      if (!audio || rig !== liveRig() || !isAudible() || !audioSettings.sfx || rig.ctx.currentTime - requested > 0.4) return;
      playStingerCue(rig, kind, { key });
      const now = rig.ctx.currentTime;
      // Overlapping phrases share the longest hold. The audio clock pauses with the tab.
      this.#stingerUntil = Math.max(this.#stingerUntil, now + STINGER_SECONDS[kind]);
      if (kind === "alias-burned") this.#breathUntil = now + 0.4;
      this.#meterUntil = Math.max(this.#meterUntil, this.#stingerUntil);
      this.#updateStinger(now);
      this.#runMeter();
    });
  }

  #clearStingerTimer() {
    if (this.#stingerTimer !== null) {
      clearTimeout(this.#stingerTimer);
      this.#stingerTimer = null;
    }
  }

  #scheduleStingerRelease() {
    this.#clearStingerTimer();
    const ctx = liveContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const nextEdge = now < this.#breathUntil ? this.#breathUntil : now < this.#stingerUntil ? this.#stingerUntil : 0;
    if (!nextEdge) return;
    const delayMs = Math.max(16, Math.ceil((nextEdge - now) * 1000) + 16);
    this.#stingerTimer = setTimeout(() => {
      this.#stingerTimer = null;
      const live = liveContext();
      if (!live) return;
      this.#updateStinger(live.currentTime);
      this.#scheduleStingerRelease();
    }, delayMs);
  }

  #updateStinger(now: number) {
    const dip = now < this.#breathUntil ? 0.12 : now < this.#stingerUntil ? 0.5 : 1;
    if (dip !== this.#stingerDip) {
      this.#stingerDip = dip;
      this.#applyDuck();
    }
    if (dip < 1) this.#scheduleStingerRelease();
    else this.#clearStingerTimer();
  }

  // ── Voice ─────────────────────────────────────────────────────────────────

  /** Plays a narration clip on the voice bus, ducking the score until it ends. */
  playVoiceUrl(url: string, opts: VoiceOptions = {}) {
    this.#stopVoiceElement();
    if (typeof window === "undefined") return;
    this.voiceError = null;
    if (!this.canSpeak || document.hidden || !document.hasFocus()) {
      queueMicrotask(() => opts.onEnd?.());
      return;
    }
    this.#bindGuards();
    unlockNow();
    this.unlocked = true;
    const audio = new Audio(url);
    audio.preload = "auto";
    audio.playbackRate = audioSettings.voiceRate;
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
    const buffering = (loading: boolean) => {
      if (this.#voice !== audio) return;
      clearTimeout(this.#boardVoiceLoading);
      if (loading && this.boardVoice) {
        this.#boardVoiceLoading = setTimeout(() => this.stopBoardVoice(), 1200);
      }
      this.voiceLoading = loading;
      this.#voiceDuck = loading ? 1 : opts.duck ?? VOICE_DUCK;
      this.#applyDuck();
    };
    buffering(true);
    audio.onwaiting = () => buffering(true);
    audio.onplaying = () => buffering(false);
    audio.ontimeupdate = () => {
      if (this.#voice === audio) this.voiceSeconds = audio.currentTime;
    };
    this.#runMeter();
    const done = () => {
      if (this.#voice !== audio) return;
      this.#stopVoiceElement();
      opts.onEnd?.();
    };
    audio.onended = done;
    const failed = () => {
      if (this.#voice !== audio) return;
      this.voiceError = url;
      done();
    };
    audio.onerror = failed;
    audio.onpause = () => {
      if (audio.paused && !audio.ended) failed();
    };
    void audio.play().catch(failed);
  }

  #stopVoiceElement() {
    clearTimeout(this.#boardVoiceLoading);
    if (this.#voice) {
      const audio = this.#voice;
      audio.onwaiting = audio.onplaying = null;
      audio.ontimeupdate = null;
      audio.onended = audio.onpause = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch {
        // Already stopped.
      }
      this.#voiceSource?.disconnect();
    }
    this.#voice = null;
    this.#voiceSource = null;
    this.voicePlaying = false;
    this.voiceSeconds = 0;
    this.voiceLoading = false;
    this.#voiceDuck = 1;
    this.#applyDuck();
  }

  stopVoice() {
    this.#stopVoiceElement();
    this.auditioningCast = null;
    this.auditioningBeatId = null;
    this.voiceError = null;
  }

  auditionVoice(memberId: CharacterId, beatId?: string) {
    const id = beatId ?? CAST_ROSTER.find((actor) => actor.id === memberId)?.beats[0]?.id;
    if (!id) throw new Error(`Missing voice for ${memberId}`);
    if (this.auditioningCast === memberId && this.auditioningBeatId === id) this.stopVoice();
    else this.playBeatVoice(memberId, id);
  }

  playStoryVoice(memberId: CharacterId | null, beatId: string, voiceUrl: string, onEnd?: () => void) {
    this.stopVoice();
    if (!this.canSpeak || typeof document === "undefined" || document.hidden || !document.hasFocus()) {
      onEnd?.();
      return;
    }
    this.auditioningCast = memberId;
    this.auditioningBeatId = beatId;
    if (memberId === "narrator") this.playFoley("radio-click", { intensity: 0.4 });
    this.playVoiceUrl(voiceUrl, {
      onEnd: () => {
        this.auditioningCast = null;
        this.auditioningBeatId = null;
        onEnd?.();
      },
    });
  }

  playBeatVoice(memberId: CharacterId, beatId: string, onEnd?: () => void) {
    const clip = voiceManifest[beatId];
    if (!clip || clip.speaker !== memberId) throw new Error(`Missing recording for ${memberId}/${beatId}`);
    this.playStoryVoice(memberId, beatId, clip.src, onEnd);
  }

  // ── Meter ─────────────────────────────────────────────────────────────────

  /** Subscribes a live VU/score readout (debug audio panel). Without watchers, zero polling runs. */
  observeMeter(): () => void {
    this.#meterWatchers++;
    this.#syncMeter();
    return () => {
      this.#meterWatchers = Math.max(0, this.#meterWatchers - 1);
      if (this.#meterWatchers === 0) this.#stopMeter();
    };
  }

  #stopMeter() {
    if (this.#meterTimer) {
      clearInterval(this.#meterTimer);
      this.#meterTimer = null;
    }
    this.meterLevel = 0;
  }

  #syncMeter() {
    const ctx = liveContext();
    if (ctx && this.#stingerDip < 1) this.#updateStinger(ctx.currentTime);
    if (this.#meterWatchers <= 0 || !ctx || ctx.state !== "running" || !isAudible()) this.#stopMeter();
    else if (this.playing || this.voicePlaying || this.#stingerDip < 1 || ctx.currentTime < this.#meterUntil) this.#runMeter();
  }

  /** Samples the real output level for the Nagra needle; stops itself once quiet, unwatched, or unfocused. */
  #runMeter() {
    if (this.#meterWatchers <= 0 || this.#meterTimer || typeof window === "undefined") return;
    const ctx = liveContext();
    if (!ctx || ctx.state !== "running" || document.hidden || !document.hasFocus() || audioSettings.muted) return;
    this.#meterTimer = setInterval(() => {
      if (this.#meterWatchers <= 0 || document.hidden || !document.hasFocus() || audioSettings.muted) {
        this.#stopMeter();
        return;
      }
      this.#updateStinger(ctx.currentTime);
      this.meterLevel = readMeter();
      if (this.#composer?.running) {
        const pos = this.#composer.position();
        this.stepIndex = pos.bar * 4 + pos.beat;
        this.scoreInfo = `${Math.round(this.#composer.bpm)} bpm · ${this.#composer.harmony().mode}`;
      }
      const active = this.playing || this.voicePlaying || this.auditioningCast !== null;
      if (!active && this.meterLevel < 0.01 && ctx.currentTime >= this.#meterUntil) {
        this.#stopMeter();
      }
    }, 66);
  }
}

export const soundscape = new SoundscapeEngine();
