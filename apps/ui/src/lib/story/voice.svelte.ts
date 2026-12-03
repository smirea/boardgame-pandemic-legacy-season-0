import { untrack } from "svelte";
import type { BarkTrigger, RadioBark, StoryScene } from "../contracts.ts";
import { pickBark } from "./barks.ts";
import type { BarkContext } from "./barks.ts";
import { sceneForReading } from "./beats.ts";
import { voiceManifest } from "./voices.generated.ts";
import type { VoiceEntry } from "./voices.generated.ts";

export type DuckingListener = (active: boolean) => void;

export type PlayOptions = {
  onEnd?: () => void;
  onCut?: () => void;
  onDuckingChange?: DuckingListener;
};

class VoicePlayer {
  playingId = $state<string | null>(null);
  speaking = $state(false);
  enabled = $state(true);
  muted = $state(false);
  volume = $state(0.92);
  hushed = $state(false);

  private el: HTMLAudioElement | null = null;
  private token = 0;
  private active = false;
  private cut: (() => void) | null = null;
  private callDuckListener: DuckingListener | null = null;
  private duckListeners = new Set<DuckingListener>();
  private startListeners = new Set<(clipId: string) => void>();
  private lifecycleBound = false;

  private bindLifecycle() {
    if (this.lifecycleBound || typeof window === "undefined" || typeof document === "undefined") {
      return;
    }
    this.lifecycleBound = true;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.stop();
    });
    window.addEventListener("pagehide", () => {
      this.stop();
    });
  }

  private emitDucking(active: boolean) {
    this.callDuckListener?.(active);
    for (const fn of this.duckListeners) {
      fn(active);
    }
  }

  /** Subscribes to voice ducking state changes so the adaptive music engine can duck smoothly. */
  onDuckingChange(fn: DuckingListener): () => void {
    this.duckListeners.add(fn);
    return () => {
      this.duckListeners.delete(fn);
    };
  }

  onStart(fn: (clipId: string) => void): () => void {
    this.startListeners.add(fn);
    return () => {
      this.startListeners.delete(fn);
    };
  }

  hasAudio(clipId: string): boolean {
    return clipId in voiceManifest;
  }

  entryFor(clipId: string): VoiceEntry | null {
    return voiceManifest[clipId] ?? null;
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) this.stop();
  }

  toggleEnabled(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  setMuted(on: boolean) {
    this.muted = on;
    if (on) this.stop();
  }

  setVolume(level: number) {
    const clamped = Math.max(0, Math.min(1, level));
    this.volume = clamped;
    if (this.el) this.el.volume = clamped;
  }

  /** Silences all voice output during fast-forward replays without changing user preferences. */
  hush(on: boolean) {
    this.hushed = on;
    if (on) this.stop();
  }

  /**
   * Plays a synthesized MP3 clip from `voices.generated.ts`, notifying ducking subscribers while active.
   * Returns `true` if playback was initiated, or `false` if unavailable/disabled (graceful degradation).
   */
  play(clipId: string, opts: PlayOptions = {}): boolean {
    return untrack(() => {
      this.stop();
      if (typeof window === "undefined") return false;
      if (typeof document !== "undefined" && document.hidden) return false;
      if (this.hushed || this.muted || !this.enabled) return false;

      const entry = voiceManifest[clipId];
      if (!entry) return false;

      this.bindLifecycle();

      const run = ++this.token;
      for (const fn of this.startListeners) fn(clipId);

      const audio = new Audio(entry.src);
      audio.volume = Math.max(0, Math.min(1, this.volume));
      audio.preload = "auto";

      this.el = audio;
      this.active = true;
      this.cut = opts.onCut ?? null;
      this.callDuckListener = opts.onDuckingChange ?? null;
      this.playingId = clipId;
      this.speaking = true;
      this.emitDucking(true);

      const finish = () => {
        if (this.token !== run) return;
        const duckCb = this.callDuckListener;
        this.el = null;
        this.cut = null;
        this.callDuckListener = null;
        this.active = false;
        this.playingId = null;
        this.speaking = false;
        duckCb?.(false);
        for (const fn of this.duckListeners) fn(false);
        opts.onEnd?.();
      };

      audio.addEventListener("ended", finish, { once: true });
      audio.addEventListener("error", finish, { once: true });
      void audio.play().catch(finish);
      return true;
    });
  }

  stop() {
    untrack(() => {
      this.token++;
      if (this.el) {
        try {
          this.el.pause();
          this.el.currentTime = 0;
        } catch {
          // Element already released.
        }
        this.el = null;
      }
      const wasActive = this.active;
      const duckCb = this.callDuckListener;
      const cut = this.cut;
      this.active = false;
      this.playingId = null;
      this.speaking = false;
      this.callDuckListener = null;
      this.cut = null;

      if (wasActive) {
        duckCb?.(false);
        for (const fn of this.duckListeners) fn(false);
      }
      cut?.();
    });
  }
}

export const voicePlayer = new VoicePlayer();

export class StoryController {
  activeScene = $state<StoryScene | null>(null);
  activeBark = $state<RadioBark | null>(null);

  private sceneQueue: StoryScene[] = [];
  private recentBarkIds: string[] = [];
  private barkCursor = 0;
  private barkTimer: ReturnType<typeof setTimeout> | null = null;

  private clearBarkTimer() {
    if (this.barkTimer !== null) {
      clearTimeout(this.barkTimer);
      this.barkTimer = null;
    }
  }

  openScene(scene: StoryScene) {
    this.dismissBark();
    if (this.activeScene) {
      if (this.activeScene.id === scene.id) return;
      if (!this.sceneQueue.some((queued) => queued.id === scene.id)) {
        this.sceneQueue.push(scene);
      }
      return;
    }
    this.activeScene = scene;
  }

  presentReading(ref: string): StoryScene | null {
    const scene = sceneForReading(ref);
    if (!scene) return null;
    this.openScene(scene);
    return scene;
  }

  closeScene() {
    voicePlayer.stop();
    const next = this.sceneQueue.shift() ?? null;
    this.activeScene = next;
  }

  triggerBark(
    trigger: BarkTrigger,
    ctx: BarkContext,
    opts?: { onDuckingChange?: DuckingListener; holdMs?: number },
  ): RadioBark | null {
    if (this.activeScene) return null;
    const bark = pickBark(trigger, ctx, this.recentBarkIds, this.barkCursor++);
    if (!bark) return null;

    this.recentBarkIds = [bark.id, ...this.recentBarkIds.filter((id) => id !== bark.id)].slice(
      0,
      12,
    );
    this.clearBarkTimer();
    this.activeBark = bark;

    const holdAfterEnd = opts?.holdMs ?? 1200;
    const started = voicePlayer.play(bark.id, {
      onDuckingChange: opts?.onDuckingChange,
      onEnd: () => {
        if (this.activeBark?.id !== bark.id) return;
        this.clearBarkTimer();
        this.barkTimer = setTimeout(() => {
          if (this.activeBark?.id === bark.id) this.activeBark = null;
        }, holdAfterEnd);
      },
    });

    if (!started) {
      const words = bark.text.split(/\s+/).length;
      const fallbackMs = Math.max(3600, Math.min(6200, words * 280 + 1600));
      this.barkTimer = setTimeout(() => {
        if (this.activeBark?.id === bark.id) this.activeBark = null;
      }, fallbackMs);
    }

    return bark;
  }

  dismissBark() {
    this.clearBarkTimer();
    if (this.activeBark && voicePlayer.playingId === this.activeBark.id) {
      voicePlayer.stop();
    }
    this.activeBark = null;
  }

  reset() {
    this.sceneQueue = [];
    this.activeScene = null;
    this.dismissBark();
    voicePlayer.stop();
  }
}

export const storyController = new StoryController();
