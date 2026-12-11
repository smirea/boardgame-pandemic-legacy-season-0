import { pack, type AnimationCue, type CityId, type PlayerView } from "@repo/game";
import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { deriveAudioSnapshot } from "#lib/audio/contract.ts";
import { soundscape } from "#lib/audio/soundscape.svelte.ts";
import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
import { CALM_DREAD, type DreadState } from "#lib/scene/dread.ts";
import type { ExplosionKind, ExplosionSpec } from "#lib/scene/parts/ExplosionBurst.svelte";
import type { Table } from "#lib/scene/table.svelte.ts";

export type LiveLogLine = {
  id: number;
  text: string;
  at: number;
  kind: "routine" | "crisis" | "story";
};

/**
 * Unified tabletop choreography coordinator: translates engine `AnimationCue[]` into
 * animated 3D ExplosionBursts, camera shakes, DreadState atmosphere shifts,
 * Opus High's adaptive 1962 espionage score / 51 foley cues / 13 stingers, and field log lines.
 */
export class LiveCueSequencer {
  recentLines = $state.raw<LiveLogLine[]>([]);

  #nextId = 1;
  #stage = new Stage();
  #detachRaf: (() => void) | null = null;
  #burstMeta = $state<Record<string, { city: CityId; kind: ExplosionKind }>>({});
  #shakeAmp = $state(0);

  constructor() {
    this.#stage.add("shake", { p: 1 });
    if (typeof window !== "undefined") {
      this.#detachRaf = attachStageRaf(this.#stage);
    }
  }

  get explosions(): ExplosionSpec[] {
    const out: ExplosionSpec[] = [];
    for (const [id, meta] of Object.entries(this.#burstMeta)) {
      const p = this.#stage.poses[id]?.p ?? 1;
      if (p < 1) {
        out.push({ id, city: meta.city, kind: meta.kind, progress: Math.max(0.02, p) });
      }
    }
    return out;
  }

  get cameraShake(): readonly [number, number, number] {
    const sp = this.#stage.poses.shake?.p ?? 1;
    if (sp >= 1 || this.#shakeAmp <= 0) return [0, 0, 0];
    const decay = 1 - sp;
    const t = sp * 38;
    return [
      Math.sin(t * 1.7) * this.#shakeAmp * decay,
      Math.cos(t * 2.3) * this.#shakeAmp * decay * 0.6,
      Math.sin(t * 2.9 + 0.7) * this.#shakeAmp * decay,
    ];
  }

  syncAtmosphere(
    view: PlayerView | null,
    table: Table,
    options: { confrontationDrop?: boolean; replaySpeed?: number; spectator?: boolean } = {},
  ): void {
    const snap = deriveAudioSnapshot(view, options);
    soundscape.syncState(snap);

    const g = view?.game;
    const c = view?.campaign;
    if (!g || !c) {
      table.setDread(CALM_DREAD, "Situation room at rest", { kind: "passing" });
      return;
    }

    const primedAgents: CityId[] = [];
    const primedMedusa: CityId[] = [];
    let totalCubes = 0;
    for (const city of pack.cities) {
      const st = g.cities[city.id];
      if (!st) continue;
      if (st.agents >= 3) primedAgents.push(city.id);
      if (st.diseaseCubes >= 3) primedMedusa.push(city.id);
      totalCubes += st.diseaseCubes;
    }

    const medusaIntensity: 0 | 1 | 2 | 3 =
      totalCubes >= 14 ? 3 : totalCubes >= 7 ? 2 : c.openedBoxes.includes("0001") ? 1 : 0;

    const nextDread: DreadState = {
      threatRate: g.threatLevel >= 4 ? 4 : g.threatLevel >= 3 ? 3 : 2,
      primedAgents,
      primedMedusa,
      medusaIntensity,
      satelliteRegion: g.satellites[0] ?? null,
      december: c.month >= 12,
    };

    table.setDread(nextDread, "Atmosphere synchronized", {
      kind: "passing",
      threatSlot: g.threatLevelIndex,
    });
  }

  ingest(cues: readonly AnimationCue[], view: PlayerView, spectator = false): void {
    for (const item of cues) {
      switch (item.cue) {
        case "pawn-move":
          if (!spectator) soundscape.playFoley("vehicle-car");
          this.#pushLine(`${pack.cityById[item.to]?.name ?? item.to} arrival`, "routine");
          break;
        case "agents-changed":
          if (!spectator) {
            soundscape.playFoley(item.to > item.from ? "agent-add" : "agent-neutralize");
          }
          break;
        case "cubes-changed":
          if (!spectator) {
            soundscape.playFoley(item.to > item.from ? "cube-add" : "cube-treat");
          }
          break;
        case "team-move":
          if (!spectator) soundscape.playFoley("van-roll");
          break;
        case "safehouse-changed":
        case "permanent-safehouse-changed":
          if (!spectator && item.present) soundscape.playFoley("safehouse-build");
          if (item.present) {
            this.#pushLine(`Safehouse in ${pack.cityById[item.city]?.name ?? item.city}`, "routine");
          }
          break;
        case "checkpoint-changed":
          if (!spectator && item.present) soundscape.playFoley("checkpoint-place");
          break;
        case "incident":
          if (!spectator) {
            soundscape.playFoley("incident-hit");
            soundscape.playStinger("incident");
          }
          this.#triggerExplosion(item.city, "incident");
          this.#triggerShake(0.012, 340);
          this.#pushLine(`INCIDENT in ${pack.cityById[item.city]?.name ?? item.city}!`, "crisis");
          break;
        case "outbreak":
          if (!spectator) {
            soundscape.playFoley("outbreak-surge");
            soundscape.playStinger("outbreak");
          }
          this.#triggerExplosion(item.city, "medusa");
          this.#triggerShake(0.015, 420);
          this.#pushLine(`MEDUSA OUTBREAK in ${pack.cityById[item.city]?.name ?? item.city}!`, "crisis");
          break;
        case "escalation":
          if (!spectator) soundscape.playStinger("escalation");
          this.#triggerShake(0.008, 260);
          this.#pushLine(`ESCALATION: ${item.detail}`, "crisis");
          break;
        case "satellite":
          if (!spectator) soundscape.playFoley("radar-ping");
          this.#pushLine(`Satellite ${item.action} (${item.region})`, "crisis");
          break;
        case "cover-scratch":
          if (!spectator) soundscape.playFoley("foil-scratch");
          break;
        case "alias-burned":
          if (!spectator) {
            soundscape.playFoley("stamp-thump");
            soundscape.playStinger("alias-burned");
          }
          this.#pushLine(`ALIAS BURNED (${item.passport.toUpperCase()})!`, "crisis");
          break;
        case "box-opened":
          if (!spectator) {
            soundscape.playFoley("box-lid");
            soundscape.playStinger(item.box === "0003" ? "false-bottom" : "box-reveal");
          }
          this.#pushLine(`Opened Safe Deposit Box ${item.box}`, "story");
          break;
        case "door-opened":
        case "pearl-door-opened":
          if (!spectator) soundscape.playFoley("door-peel");
          this.#pushLine(`Opened Door ${item.door}`, "story");
          break;
        case "pearl-tunnel-unlocked":
          if (!spectator) soundscape.playFoley("hatchway-unlock");
          break;
        case "contact-killed":
          if (!spectator) soundscape.playFoley("contact-strike");
          break;
        case "chronic-infection-added":
          if (!spectator) soundscape.playFoley("sticker-press");
          break;
        case "relapse-triggered":
          if (!spectator) soundscape.playFoley("symptom-lock");
          break;
        case "objective-resolved":
          if (!spectator) {
            soundscape.playStinger(
              item.status === "completed" ? "objective-complete" : "objective-fail",
            );
          }
          this.#pushLine(`${item.objective}: ${item.status.toUpperCase()}`, item.status === "completed" ? "story" : "crisis");
          break;
        case "card-drawn":
          if (!spectator) soundscape.playFoley("card-deal");
          break;
        case "event-played":
          if (!spectator) soundscape.playFoley("card-play");
          this.#pushLine(`Event: ${item.detail}`, "routine");
          break;
        case "game-ended":
          if (!spectator) {
            const evaln = view.game?.outcome?.evaluation;
            soundscape.playStinger(evaln === "FAILING" ? "defeat" : "victory");
          }
          this.#pushLine(item.reason, "story");
          break;
      }
    }
  }

  #pushLine(text: string, kind: LiveLogLine["kind"]): void {
    const line: LiveLogLine = { id: this.#nextId++, text, at: Date.now(), kind };
    this.recentLines = [line, ...this.recentLines].slice(0, 12);
  }

  #triggerExplosion(city: CityId, kind: ExplosionKind): void {
    if (typeof window !== "undefined" && prefersReducedMotion()) return;
    const id = `burst-${this.#nextId++}`;
    this.#burstMeta = { ...this.#burstMeta, [id]: { city, kind } };
    this.#stage.add(id, { p: 0.02 });
    this.#stage.play({
      name: `Explosion burst (${kind}) in ${city}`,
      steps: [{ move: id, to: { p: 1 }, ms: 1050, ease: "linear" }],
    });
  }

  #triggerShake(amp: number, durationMs: number): void {
    if (typeof window !== "undefined" && prefersReducedMotion()) return;
    this.#shakeAmp = Math.max(this.#shakeAmp * 0.5, amp);
    if (this.#stage.poses.shake) this.#stage.poses.shake.p = 0;
    this.#stage.play({
      name: `Table impact shake`,
      steps: [{ move: "shake", to: { p: 1 }, ms: durationMs, ease: "linear" }],
    });
  }

  dispose(): void {
    this.#detachRaf?.();
    this.#detachRaf = null;
    this.#burstMeta = {};
    this.#shakeAmp = 0;
  }
}
