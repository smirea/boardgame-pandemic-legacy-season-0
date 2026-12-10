import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { CAST_ROSTER, type CharacterId } from "#lib/characters/cast.ts";
import { voiceManifest } from "#lib/characters/voices.generated.ts";

export type FoleyKind =
  | "paper-slide"
  | "paper-rip"
  | "folder-tuck"
  | "box-lid"
  | "door-peel"
  | "typewriter"
  | "foil-scratch"
  | "stamp-thump"
  | "radar-ping"
  | "radio-click"
  | "briefcase-clasp"
  | "briefcase-blast";

export type FoleySpec = {
  id: FoleyKind;
  label: string;
  family: "paper" | "hardware" | "ritual" | "radio";
  detail: string;
};

export const FOLEY_CATALOG: readonly FoleySpec[] = [
  { id: "paper-slide", label: "Paper Slide", family: "paper", detail: "Briefing slip or City card gliding across dark walnut desk" },
  { id: "paper-rip", label: "Paper Rip", family: "paper", detail: "Jagged fiber tear destroying a Field Report, Budget, or Legacy card" },
  { id: "folder-tuck", label: "Folder Tuck", family: "paper", detail: "Filing Coop's notes or completed Psych Eval into manila pockets" },
  { id: "door-peel", label: "Door Peel", family: "paper", detail: "Perforated Dossier Door separating along its dotted tear track" },
  { id: "box-lid", label: "Box Lid Lift", family: "hardware", detail: "Cardboard suction & slide opening the persistent 1962 Game Box" },
  { id: "briefcase-clasp", label: "Case Clasps", family: "hardware", detail: "Dual brass latches snapping open on Door 14's New Zealand briefcase" },
  { id: "briefcase-blast", label: "Detonation", family: "hardware", detail: "Contained charge blasting the bugged New Zealand briefcase (Door 24)" },
  { id: "typewriter", label: "Typewriter", family: "ritual", detail: "1962 mechanical carriage key strike on passport security paper" },
  { id: "foil-scratch", label: "Foil Scratch", family: "ritual", detail: "Metallic scrape flaking silver dust off a Passport Cover Track pip" },
  { id: "stamp-thump", label: "Stamp Slam", family: "ritual", detail: "Turned-wood rubber stamp impacting AUTHORIZED or ALIAS BURNED" },
  { id: "radar-ping", label: "Radar Ping", family: "radio", detail: "Soviet reconnaissance Satellite sweep across an active region" },
  { id: "radio-click", label: "Radio Click", family: "radio", detail: "Shortwave cipher handset click marking Nagra III debrief playback" },
];

export type ScoreMixState = {
  threatLevel: 2 | 3 | 4;
  primedCities: 0 | 1 | 2 | 3;
  medusaIntensity: number; // 0..1
  infiltration: boolean;
  decemberCrisis: boolean;
  confrontationDrop: boolean;
  replayHush: boolean;
};

const STORAGE_KEY = "season0-audio-prefs-v1";

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// D minor / D Phrygian 1962 espionage bass walking lines (MIDI notes)
const BASS_COOL = [38, 41, 45, 43, 38, 45, 48, 45];
const BASS_URGENT = [38, 38, 45, 44, 38, 41, 45, 39];
const BASS_DECEMBER = [38, 38, 38, 39, 38, 38, 45, 39];
const VIBE_CHORDS = [
  [62, 65, 69, 72], // Dm7
  [62, 65, 68, 72], // Dm7b5
  [61, 64, 69, 74], // A7sus4/C#
  [62, 65, 69, 76], // Dm9
];

/**
 * Shared live Web Audio API 1962 espionage score, procedural analog foley engine,
 * and priority-ducked voice audition bus. Pauses immediately on tab blur/hide and persists mute/volume.
 */
class SoundscapeEngine {
  playing = $state(false);
  muted = $state(false);
  volume = $state(0.75);
  ducked = $state(false);
  auditioningCast = $state<CharacterId | null>(null);
  auditioningBeatId = $state<string | null>(null);
  lastFoley = $state<FoleyKind | null>(null);
  lastFoleyAt = $state(0);
  meterLevel = $state(0);
  stepIndex = $state(0);
  prefersReduced = $state(false);
  mix = $state<ScoreMixState>({
    threatLevel: 2,
    primedCities: 0,
    medusaIntensity: 0,
    infiltration: false,
    decemberCrisis: false,
    confrontationDrop: false,
    replayHush: false,
  });

  #ctx: AudioContext | null = null;
  #master: GainNode | null = null;
  #scoreBus: GainNode | null = null;
  #foleyBus: GainNode | null = null;
  #noiseBuffer: AudioBuffer | null = null;
  #stepTimer: ReturnType<typeof setInterval> | null = null;
  #voiceTimer: ReturnType<typeof setTimeout> | null = null;
  #voicePulseTimer: ReturnType<typeof setInterval> | null = null;
  #voiceAudio: HTMLAudioElement | null = null;
  #meterDecay: ReturnType<typeof setInterval> | null = null;
  #droneOscA: OscillatorNode | null = null;
  #droneOscB: OscillatorNode | null = null;
  #droneGain: GainNode | null = null;
  #listenersBound = false;

  constructor() {
    if (typeof window !== "undefined") {
      this.prefersReduced = prefersReducedMotion();
      const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
      mq?.addEventListener?.("change", (ev) => {
        this.prefersReduced = ev.matches;
      });
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<{ muted: boolean; volume: number }>;
          if (typeof parsed.muted === "boolean") this.muted = parsed.muted;
          if (typeof parsed.volume === "number" && Number.isFinite(parsed.volume)) {
            this.volume = Math.max(0, Math.min(1, parsed.volume));
          }
        }
      } catch {
        // Ignore storage read errors in restricted contexts.
      }
    }
  }

  #persist() {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ muted: this.muted, volume: this.volume }));
    } catch {
      // Ignore storage write errors.
    }
  }

  #bindFocusGuards() {
    if (this.#listenersBound || typeof window === "undefined") return;
    this.#listenersBound = true;
    const halt = () => {
      if (this.playing) this.stopScore();
      if (this.auditioningCast) this.stopVoice();
    };
    window.addEventListener("blur", halt);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) halt();
    });
  }

  #ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    this.#bindFocusGuards();
    if (!this.#ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      const master = ctx.createGain();
      const scoreBus = ctx.createGain();
      const foleyBus = ctx.createGain();
      scoreBus.connect(master);
      foleyBus.connect(master);
      master.connect(ctx.destination);

      // Shared 2-second white noise buffer for brushes, paper rips, foil scrape, and blasts
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let seed = 0x1962_c0da;
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[i] = (seed / 4294967296) * 2 - 1;
      }

      this.#ctx = ctx;
      this.#master = master;
      this.#scoreBus = scoreBus;
      this.#foleyBus = foleyBus;
      this.#noiseBuffer = buffer;
    }
    if (this.#ctx.state === "suspended") {
      void this.#ctx.resume().catch(() => {});
    }
    this.#syncGains();
    return this.#ctx;
  }

  #syncGains() {
    if (!this.#ctx || !this.#master || !this.#scoreBus || !this.#foleyBus) return;
    const now = this.#ctx.currentTime;
    const masterGain = this.muted ? 0 : this.volume;
    const duckFactor = this.ducked || this.auditioningCast ? 0.24 : 1;
    const hushFactor = this.mix.replayHush ? 0.34 : 1;
    const dropFactor = this.mix.confrontationDrop ? 0.08 : 1;
    this.#master.gain.setTargetAtTime(masterGain, now, 0.03);
    this.#scoreBus.gain.setTargetAtTime(0.68 * duckFactor * hushFactor * dropFactor, now, 0.06);
    this.#foleyBus.gain.setTargetAtTime(0.92 * hushFactor, now, 0.03);
    if (this.#voiceAudio) {
      this.#voiceAudio.volume = this.muted ? 0 : this.volume;
    }
    if (this.#droneGain) {
      const targetDrone = this.playing ? (this.mix.medusaIntensity * 0.14 + this.mix.primedCities * 0.03) : 0;
      this.#droneGain.gain.setTargetAtTime(targetDrone, now, 0.18);
    }
  }

  setMuted(next: boolean) {
    this.muted = next;
    this.#persist();
    this.#syncGains();
  }

  setVolume(next: number) {
    this.volume = Math.max(0, Math.min(1, Math.round(next * 100) / 100));
    if (this.volume > 0 && this.muted) this.muted = false;
    this.#persist();
    this.#syncGains();
  }

  setDucked(next: boolean) {
    this.ducked = next;
    this.#syncGains();
  }

  updateMix(patch: Partial<ScoreMixState>) {
    this.mix = { ...this.mix, ...patch };
    this.#syncGains();
  }

  #bumpMeter(peak: number) {
    this.meterLevel = Math.max(this.meterLevel, Math.min(1, peak));
    if (!this.#meterDecay && typeof window !== "undefined") {
      this.#meterDecay = setInterval(() => {
        this.meterLevel = Math.max(0, this.meterLevel * 0.78 - 0.025);
        if (this.meterLevel <= 0.01 && !this.playing && !this.auditioningCast) {
          this.meterLevel = 0;
          if (this.#meterDecay) {
            clearInterval(this.#meterDecay);
            this.#meterDecay = null;
          }
        }
      }, 65);
    }
  }

  startScore() {
    if (this.playing) return;
    this.#bindFocusGuards();
    const ctx = this.#ensureContext();
    this.playing = true;
    this.stepIndex = 0;

    if (ctx && this.#scoreBus) {
      // Persistent MEDUSA & primed-city harmonic dread drone
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const droneFilter = ctx.createBiquadFilter();
      const droneGain = ctx.createGain();
      oscA.type = "sine";
      oscB.type = "triangle";
      oscA.frequency.value = 58.27; // Bb1 dread undertone
      oscB.frequency.value = 246.94; // B3 cold bio-harmonic
      droneFilter.type = "lowpass";
      droneFilter.frequency.value = 420;
      droneGain.gain.value = 0;
      oscA.connect(droneFilter);
      oscB.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(this.#scoreBus);
      oscA.start();
      oscB.start();
      this.#droneOscA = oscA;
      this.#droneOscB = oscB;
      this.#droneGain = droneGain;
      this.#syncGains();
    }

    const triggerStep = () => {
      if (!this.playing) return;
      const step = this.stepIndex % 16;
      this.stepIndex = this.stepIndex + 1;
      const mix = this.mix;
      const isQuarter = step % 2 === 0;
      const beat = Math.floor(step / 2);

      // Update live Nagra meter
      const baseEnergy = mix.confrontationDrop ? 0.14 : 0.35 + (mix.threatLevel - 2) * 0.14 + mix.medusaIntensity * 0.15;
      this.#bumpMeter(isQuarter ? baseEnergy + 0.18 : baseEnergy * 0.7);

      if (!this.#ctx || !this.#scoreBus || this.muted) return;
      const now = this.#ctx.currentTime;

      // 1. Upright acoustic bass walking line
      if (isQuarter || (mix.threatLevel === 4 && step % 4 === 3)) {
        const line = mix.decemberCrisis ? BASS_DECEMBER : mix.threatLevel >= 3 ? BASS_URGENT : BASS_COOL;
        const midi = line[beat % line.length]!;
        const osc = this.#ctx.createOscillator();
        const gain = this.#ctx.createGain();
        const filter = this.#ctx.createBiquadFilter();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(midiToHz(midi) * 1.015, now);
        osc.frequency.exponentialRampToValueAtTime(midiToHz(midi), now + 0.035);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(mix.infiltration ? 240 : 480, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.32, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.#scoreBus);
        osc.start(now);
        osc.stop(now + 0.36);
      }

      // 2. Brushed percussion / December relentless clockwork tick
      if (this.#noiseBuffer && !mix.confrontationDrop) {
        if (mix.decemberCrisis || (!mix.infiltration && (step % 2 === 0 || step % 4 === 3))) {
          const src = this.#ctx.createBufferSource();
          src.buffer = this.#noiseBuffer;
          const bp = this.#ctx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.value = mix.decemberCrisis ? 3600 : 4800;
          bp.Q.value = mix.decemberCrisis ? 4.5 : 1.8;
          const g = this.#ctx.createGain();
          const dur = mix.decemberCrisis ? 0.025 : step % 4 === 2 ? 0.11 : 0.055;
          const level = mix.decemberCrisis ? 0.18 : 0.07 + (mix.threatLevel - 2) * 0.025;
          g.gain.setValueAtTime(level, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + dur);
          src.connect(bp);
          bp.connect(g);
          g.connect(this.#scoreBus);
          src.start(now, (step * 0.07) % 1.2, dur + 0.02);
        }
      }

      // 3. Vibraphone espionage comping on downbeats
      if (step === 0 || step === 10) {
        const chord = VIBE_CHORDS[Math.floor(this.stepIndex / 16) % VIBE_CHORDS.length]!;
        const notes = mix.infiltration ? chord.slice(0, 2) : chord;
        for (const midi of notes) {
          const osc = this.#ctx.createOscillator();
          const g = this.#ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = midiToHz(midi);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.055, now + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
          osc.connect(g);
          g.connect(this.#scoreBus);
          osc.start(now);
          osc.stop(now + 0.9);
        }
      }
    };

    triggerStep();
    this.#stepTimer = setInterval(triggerStep, 268); // 112 BPM eighth-note pulse
  }

  stopScore() {
    this.playing = false;
    if (this.#stepTimer) {
      clearInterval(this.#stepTimer);
      this.#stepTimer = null;
    }
    if (this.#droneOscA) {
      try {
        this.#droneOscA.stop();
        this.#droneOscB?.stop();
      } catch {
        // Already stopped.
      }
      this.#droneOscA = null;
      this.#droneOscB = null;
      this.#droneGain = null;
    }
    this.#syncGains();
  }

  toggleScore() {
    if (this.playing) this.stopScore();
    else this.startScore();
  }

  auditionVoice(memberId: CharacterId, beatId?: string) {
    const member = CAST_ROSTER.find((c) => c.id === memberId);
    if (!member) return;
    const targetBeat = (beatId ? member.beats.find((b) => b.id === beatId) : undefined) ?? member.beats[0]!;
    if (this.auditioningCast === memberId && this.auditioningBeatId === targetBeat.id) {
      this.stopVoice();
      return;
    }
    this.playBeatVoice(memberId, targetBeat.id);
  }

  /** Plays a designed Gemini 3.8 MP3 clip (ducking the live score and halting immediately on window blur). */
  playBeatVoice(memberId: CharacterId, beatId: string, onEnd?: () => void) {
    this.stopVoice();
    this.#bindFocusGuards();
    this.#ensureContext();
    const member = CAST_ROSTER.find((c) => c.id === memberId);
    if (!member) return;
    const beat = member.beats.find((b) => b.id === beatId) ?? member.beats[0]!;
    const clip = voiceManifest[beat.id];

    this.auditioningCast = memberId;
    this.auditioningBeatId = beat.id;
    this.#syncGains();
    this.playFoley("radio-click");
    this.#bumpMeter(0.84);

    this.#voicePulseTimer = setInterval(() => {
      if (this.auditioningCast === memberId) {
        this.#bumpMeter(0.48 + Math.random() * 0.36);
      }
    }, 180);

    const finish = () => {
      if (this.auditioningBeatId !== beat.id) return;
      this.stopVoice();
      onEnd?.();
    };

    const fallbackDurationMs = Math.max(3200, Math.min(18000, Math.round(beat.line.length * 60)));

    if (typeof window !== "undefined" && clip?.src) {
      try {
        const audio = new Audio(clip.src);
        audio.volume = this.muted ? 0 : this.volume;
        this.#voiceAudio = audio;
        const armSafetyTimer = (ms: number) => {
          if (this.#voiceTimer) clearTimeout(this.#voiceTimer);
          this.#voiceTimer = setTimeout(finish, ms);
        };
        audio.onloadedmetadata = () => {
          if (this.#voiceAudio !== audio) return;
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            armSafetyTimer(Math.ceil(audio.duration * 1000) + 1500);
          }
        };
        audio.onended = () => finish();
        audio.onerror = () => {
          if (this.#voiceAudio !== audio) return;
          armSafetyTimer(fallbackDurationMs);
        };
        const playPromise = audio.play();
        if (playPromise) {
          playPromise.catch(() => {
            if (this.#voiceAudio !== audio) return;
            armSafetyTimer(fallbackDurationMs);
          });
        }
        armSafetyTimer(Math.max(30000, fallbackDurationMs + 10000));
        return;
      } catch {
        // Fall through to Web Speech / cadence fallback.
      }
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(beat.line);
        utter.rate = member.speechRate;
        utter.pitch = member.speechPitch;
        utter.volume = this.muted ? 0 : this.volume;
        utter.onend = () => finish();
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback cadence timer completes playback cleanly.
      }
    }

    this.#voiceTimer = setTimeout(finish, fallbackDurationMs);
  }

  stopVoice() {
    this.auditioningCast = null;
    this.auditioningBeatId = null;
    if (this.#voiceAudio) {
      try {
        this.#voiceAudio.pause();
        this.#voiceAudio.currentTime = 0;
      } catch {
        // Ignore audio stop issues.
      }
      this.#voiceAudio = null;
    }
    if (this.#voiceTimer) {
      clearTimeout(this.#voiceTimer);
      this.#voiceTimer = null;
    }
    if (this.#voicePulseTimer) {
      clearInterval(this.#voicePulseTimer);
      this.#voicePulseTimer = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech cancel issues.
      }
    }
    this.#syncGains();
  }

  playFoley(kind: FoleyKind) {
    this.lastFoley = kind;
    this.lastFoleyAt = Date.now();
    this.#bumpMeter(kind === "briefcase-blast" || kind === "stamp-thump" ? 0.96 : 0.72);
    const ctx = this.#ensureContext();
    if (!ctx || !this.#foleyBus || !this.#noiseBuffer || this.muted) return;

    const now = ctx.currentTime;
    const out = this.#foleyBus;
    const noise = (dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = "bandpass", offset = 0) => {
      const src = ctx.createBufferSource();
      src.buffer = this.#noiseBuffer!;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, now + offset);
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(gain, now + offset + Math.min(0.015, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + dur);
      src.connect(f);
      f.connect(g);
      g.connect(out);
      src.start(now + offset, (offset * 0.5) % 1, dur + 0.02);
    };
    const tone = (startHz: number, endHz: number, dur: number, gain: number, wave: OscillatorType = "sine", offset = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(startHz, now + offset);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), now + offset + dur);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(gain, now + offset + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    };

    switch (kind) {
      case "paper-slide":
        noise(0.18, 1600, 1.2, 0.24, "bandpass");
        break;
      case "paper-rip":
        noise(0.14, 2400, 1.6, 0.34, "bandpass", 0);
        noise(0.22, 3400, 1.2, 0.3, "highpass", 0.08);
        noise(0.12, 1800, 1.4, 0.26, "bandpass", 0.22);
        break;
      case "folder-tuck":
        noise(0.16, 1100, 1.1, 0.24, "lowpass", 0);
        tone(145, 78, 0.09, 0.22, "triangle", 0.11);
        break;
      case "box-lid":
        noise(0.26, 620, 1.5, 0.28, "bandpass", 0);
        tone(110, 62, 0.14, 0.24, "triangle", 0.18);
        break;
      case "door-peel":
        for (let i = 0; i < 4; i++) noise(0.055, 2200 + i * 280, 2.2, 0.22, "bandpass", i * 0.055);
        break;
      case "typewriter":
        tone(1480, 420, 0.032, 0.26, "square", 0);
        noise(0.04, 3200, 2.0, 0.28, "highpass", 0.004);
        break;
      case "foil-scratch":
        noise(0.16, 5200, 3.2, 0.22, "bandpass", 0);
        noise(0.12, 6400, 2.6, 0.18, "highpass", 0.06);
        break;
      case "stamp-thump":
        tone(160, 46, 0.14, 0.46, "sine", 0);
        noise(0.07, 480, 1.1, 0.3, "lowpass", 0.005);
        break;
      case "radar-ping":
        tone(1320, 1316, 0.55, 0.22, "sine", 0);
        tone(2640, 2632, 0.35, 0.08, "sine", 0.01);
        break;
      case "radio-click":
        noise(0.03, 2800, 3.0, 0.3, "bandpass", 0);
        tone(960, 440, 0.028, 0.2, "square", 0.015);
        break;
      case "briefcase-clasp":
        tone(1920, 880, 0.045, 0.26, "triangle", 0);
        tone(2180, 940, 0.05, 0.26, "triangle", 0.11);
        noise(0.08, 2200, 1.8, 0.16, "bandpass", 0.14);
        break;
      case "briefcase-blast":
        tone(125, 28, 0.48, 0.55, "sawtooth", 0);
        noise(0.55, 540, 0.7, 0.48, "lowpass", 0.01);
        noise(0.32, 2600, 1.2, 0.26, "bandpass", 0.08);
        break;
    }
  }
}

export const soundscape = new SoundscapeEngine();
