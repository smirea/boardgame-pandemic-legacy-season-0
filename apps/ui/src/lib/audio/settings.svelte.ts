import { createLocalStorage } from "@stefan.inc/local-storage";
import { clamp01 } from "./theory.ts";

export type AudioPrefs = {
  muted: boolean;
  master: number;
  music: number;
  sfx: number;
  voice: number;
};

export type VolumeChannel = Exclude<keyof AudioPrefs, "muted">;

const DEFAULTS: AudioPrefs = { muted: false, master: 0.8, music: 0.6, sfx: 0.85, voice: 0.95 };

const LS = createLocalStorage<{ audio: AudioPrefs }>({
  namespace: "pandemic-legacy-s0",
  getDefaults: () => ({ audio: { ...DEFAULTS } }),
});

function load(): AudioPrefs {
  const stored = LS.get("audio") as Partial<AudioPrefs> | null;
  if (!stored || typeof stored !== "object") return { ...DEFAULTS };
  const num = (key: VolumeChannel) => (typeof stored[key] === "number" ? clamp01(stored[key]) : DEFAULTS[key]);
  return {
    muted: typeof stored.muted === "boolean" ? stored.muted : DEFAULTS.muted,
    master: num("master"),
    music: num("music"),
    sfx: num("sfx"),
    voice: num("voice"),
  };
}

class AudioSettings {
  muted = $state(DEFAULTS.muted);
  master = $state(DEFAULTS.master);
  music = $state(DEFAULTS.music);
  sfx = $state(DEFAULTS.sfx);
  voice = $state(DEFAULTS.voice);

  private listeners = new Set<() => void>();

  constructor() {
    const prefs = typeof window === "undefined" ? DEFAULTS : load();
    this.muted = prefs.muted;
    this.master = prefs.master;
    this.music = prefs.music;
    this.sfx = prefs.sfx;
    this.voice = prefs.voice;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private commit() {
    if (typeof window !== "undefined") {
      LS.set({ audio: { muted: this.muted, master: this.master, music: this.music, sfx: this.sfx, voice: this.voice } });
    }
    for (const fn of this.listeners) fn();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.commit();
  }

  set(channel: VolumeChannel, value: number) {
    this[channel] = clamp01(value);
    if (channel === "master" && this.master > 0 && this.muted) this.muted = false;
    this.commit();
  }
}

export const audioSettings = new AudioSettings();
