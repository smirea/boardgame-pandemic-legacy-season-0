import { pack, type AnimationCue, type CityId, type PlayerView } from "@repo/game";
import { deriveAudioSnapshot } from "#lib/audio/contract.ts";
import { soundscape } from "#lib/audio/soundscape.svelte.ts";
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
  explosions = $state.raw<ExplosionSpec[]>([]);
  cameraShake = $state.raw<readonly [number, number, number]>([0, 0, 0]);
  recentLines = $state.raw<LiveLogLine[]>([]);

  #nextId = 1;
  #timers = new Set<ReturnType<typeof setTimeout>>();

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
    const id = `burst-${this.#nextId++}`;
    const start = performance.now();
    const duration = 1050;
    const step = () => {
      const p = (performance.now() - start) / duration;
      if (p >= 1) {
        this.explosions = this.explosions.filter((e) => e.id !== id);
        return;
      }
      const nextSpec: ExplosionSpec = { id, city, kind, progress: Math.max(0.02, p) };
      this.explosions = [...this.explosions.filter((e) => e.id !== id), nextSpec];
      const t = setTimeout(() => {
        this.#timers.delete(t);
        step();
      }, 33);
      this.#timers.add(t);
    };
    step();
  }

  #triggerShake(amp: number, durationMs: number): void {
    const start = performance.now();
    const step = () => {
      const elapsed = performance.now() - start;
      if (elapsed >= durationMs) {
        this.cameraShake = [0, 0, 0];
        return;
      }
      const decay = 1 - elapsed / durationMs;
      const sx = (Math.random() - 0.5) * 2 * amp * decay;
      const sy = (Math.random() - 0.5) * 2 * amp * decay * 0.6;
      const sz = (Math.random() - 0.5) * 2 * amp * decay;
      this.cameraShake = [sx, sy, sz];
      const t = setTimeout(() => {
        this.#timers.delete(t);
        step();
      }, 28);
      this.#timers.add(t);
    };
    step();
  }

  dispose(): void {
    for (const t of this.#timers) clearTimeout(t);
    this.#timers.clear();
  }
}
