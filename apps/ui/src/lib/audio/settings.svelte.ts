import { createSvelteLocalStorage } from "@stefan.inc/local-storage/svelte";
import type { AudioMixSettings } from "./contract.ts";

export const DEFAULT_MIX: AudioMixSettings = {
  muted: false,
  master: 0.8,
  music: 0.55,
  sfx: 0.85,
  voice: 0.95,
  voiceEnabled: true,
  voiceRate: 1,
};

/** The pre-mixer build kept only mute and one volume under this key; it seeds the mixer once. */
const LEGACY_KEY = "season0-audio-prefs-v1";

const { LS } = createSvelteLocalStorage<{ audio: AudioMixSettings }>({
  namespace: "season0-audio",
  getDefaults: () => ({ audio: seedMix() }),
});

function clamp01(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
}

function seedMix(): AudioMixSettings {
  if (typeof localStorage === "undefined") return { ...DEFAULT_MIX };
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return { ...DEFAULT_MIX };
    const old = JSON.parse(raw) as { muted?: unknown; volume?: unknown };
    return {
      ...DEFAULT_MIX,
      muted: typeof old.muted === "boolean" ? old.muted : DEFAULT_MIX.muted,
      master: clamp01(old.volume, DEFAULT_MIX.master),
    };
  } catch {
    return { ...DEFAULT_MIX };
  }
}

function sanitize(stored: Partial<AudioMixSettings> | undefined): AudioMixSettings {
  const s = stored ?? {};
  return {
    muted: typeof s.muted === "boolean" ? s.muted : DEFAULT_MIX.muted,
    master: clamp01(s.master, DEFAULT_MIX.master),
    music: clamp01(s.music, DEFAULT_MIX.music),
    sfx: clamp01(s.sfx, DEFAULT_MIX.sfx),
    voice: clamp01(s.voice, DEFAULT_MIX.voice),
    voiceEnabled: typeof s.voiceEnabled === "boolean" ? s.voiceEnabled : DEFAULT_MIX.voiceEnabled,
    voiceRate: typeof s.voiceRate === "number" && s.voiceRate >= 0.5 && s.voiceRate <= 2
      ? s.voiceRate : DEFAULT_MIX.voiceRate,
  };
}

/** Persisted mixer (scoped per `?DEBUG_ID=` tab by `@stefan.inc/local-storage`). */
class AudioSettings implements AudioMixSettings {
  muted = $state(DEFAULT_MIX.muted);
  master = $state(DEFAULT_MIX.master);
  music = $state(DEFAULT_MIX.music);
  sfx = $state(DEFAULT_MIX.sfx);
  voice = $state(DEFAULT_MIX.voice);
  voiceEnabled = $state(DEFAULT_MIX.voiceEnabled);
  voiceRate = $state(DEFAULT_MIX.voiceRate);

  #listeners = new Set<() => void>();

  constructor() {
    this.#load(sanitize(LS.get("audio")));
    LS.onChange((diff) => {
      if (!diff.audio) return;
      this.#load(sanitize(diff.audio));
      this.#emit();
    });
  }

  #load(mix: AudioMixSettings) {
    this.muted = mix.muted;
    this.master = mix.master;
    this.music = mix.music;
    this.sfx = mix.sfx;
    this.voice = mix.voice;
    this.voiceEnabled = mix.voiceEnabled;
    this.voiceRate = mix.voiceRate;
  }

  #emit() {
    for (const fn of this.#listeners) fn();
  }

  snapshot(): AudioMixSettings {
    return {
      muted: this.muted,
      master: this.master,
      music: this.music,
      sfx: this.sfx,
      voice: this.voice,
      voiceEnabled: this.voiceEnabled,
      voiceRate: this.voiceRate,
    };
  }

  subscribe(fn: () => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  update(patch: Partial<AudioMixSettings>) {
    const next = sanitize({ ...this.snapshot(), ...patch });
    if (patch.master !== undefined && next.master > 0 && patch.muted === undefined) next.muted = false;
    this.#load(next);
    LS.set({ audio: next });
    this.#emit();
  }

  toggleMute() {
    this.update({ muted: !this.muted });
  }

  toggleVoice() {
    this.update({ voiceEnabled: !this.voiceEnabled });
  }

  reset() {
    this.update({ ...DEFAULT_MIX });
  }
}

export const audioSettings = new AudioSettings();
