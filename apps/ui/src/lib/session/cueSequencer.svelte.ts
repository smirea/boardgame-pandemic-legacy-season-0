import { findInfiltrationEdge, pack, type AnimationCue, type CityId, type PassportColor, type PlayerView, type SeatId } from "@repo/game";
import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { evaluationMusic } from "#lib/audio/contract.ts";
import { liveHandler, type Milestone } from "#lib/audio/radio.ts";
import { soundscape } from "#lib/audio/soundscape.svelte.ts";
import { travelMode } from "#lib/scene/board.ts";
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

export type CueKind = AnimationCue["cue"];
type CueOf<K extends CueKind> = Extract<AnimationCue, { cue: K }>;

export type CueVisualChannel =
  | "stage-sequence"
  | "board-diff"
  | "overlay"
  | "hud-state";

export type CueHandlerContext = {
  before?: PlayerView;
  view: PlayerView;
  cues: readonly AnimationCue[];
  table: Table | null;
  spectator: boolean;
  pushLine: (text: string, kind: LiveLogLine["kind"]) => void;
  triggerExplosion: (city: CityId, kind: ExplosionKind) => void;
  triggerShake: (amp: number, durationMs: number) => void;
};

export type CueBinding<K extends CueKind> = {
  readonly visual: CueVisualChannel;
  readonly run: (item: CueOf<K>, ctx: CueHandlerContext) => void;
};

function cityName(city: CityId): string {
  const def = pack.cityById[city];
  if (!def) throw new Error(`Unknown city in animation cue: "${city}"`);
  return def.name;
}

function drawnCity(ctx: CueHandlerContext, city: CityId) {
  return ctx.cues.some(cue => (cue.cue === "threat-drawn" && cue.city === city)
    || (cue.cue === "escalation" && cue.step === "add-agents"));
}

function passportFor(view: PlayerView, seat: SeatId): PassportColor | null {
  return view.campaign.seating.find((s) => s.seat === seat)?.passport ?? null;
}

function stinger(ctx: Pick<CueHandlerContext, "spectator">, kind: Parameters<typeof soundscape.playStinger>[0]): void {
  if (!ctx.spectator || soundscape.replaySpeed <= 1) soundscape.playStinger(kind);
}

function react({ view, spectator, cues }: Pick<CueHandlerContext, "view" | "spectator"> & { cues?: CueHandlerContext["cues"] }, event: Milestone) {
  const live = !spectator && view.phase.startsWith("playing.") && !view.table.undoVote
    && !cues?.some((c) => c.cue === "reading-modal");
  soundscape.react(event, live ? liveHandler(view.campaign) : null);
}

/**
 * Exhaustive choreography registry: TypeScript fails compilation if any `AnimationCue` variant
 * from `@repo/game` lacks an explicit visual channel and runtime handler here.
 */
export const CUE_BINDINGS: { readonly [K in CueKind]: CueBinding<K> } = {
  "phase-change": {
    visual: "overlay",
    run: (item) => {
      if (item.to === "playing.draw") {
        soundscape.playFoley("paper-slide");
      }
    },
  },
  "turn-changed": {
    visual: "stage-sequence",
    run: (item, ctx) => {
      soundscape.playFoley("pawn-pickup");
      const color = passportFor(ctx.view, item.seat);
      if (color) ctx.table?.nudgePawn(color);
    },
  },
  "reading-modal": {
    visual: "overlay",
    run: (item, ctx) => {
      soundscape.stopBoardVoice();
      switch (item.ref) {
        case "door/14": soundscape.playFoley("briefcase-knock"); break;
        case "door/19": soundscape.playFoley("briefcase-clasp"); break;
        case "door/24": soundscape.playFoley("briefcase-blast"); break;
        case "legacy/05-01": stinger(ctx, "morris-takeover"); break;
        case "operations/76": stinger(ctx, "sabik-unmask"); break;
        case "legacy/12-06":
        case "legacy/sealed-12-06": stinger(ctx, "epilogue"); break;
        default: soundscape.playFoley("paper-slide");
      }
      ctx.pushLine(item.title, "story");
    },
  },
  "box-opened": {
    visual: "overlay",
    run: (item, ctx) => {
      soundscape.playFoley(item.box === "0003" ? "false-bottom-pry" : "box-lid");
      stinger(ctx, item.box === "0003" ? "false-bottom" : "box-reveal");
      ctx.pushLine(`Opened Safe Deposit Box ${item.box}`, "story");
    },
  },
  "box-destroyed": {
    visual: "overlay",
    run: (item, ctx) => {
      soundscape.playFoley("weapon-shredder");
      ctx.triggerShake(0.01, 280);
      ctx.pushLine(`Destroyed Box ${item.box} unopened`, "story");
    },
  },
  "door-opened": {
    visual: "overlay",
    run: (item, ctx) => {
      soundscape.playFoley("door-peel");
      ctx.pushLine(`Opened Door ${item.door}`, "story");
    },
  },
  "pawn-move": {
    visual: "stage-sequence",
    run: (item, ctx) => {
      const mode = travelMode(item);
      soundscape.playFoley(mode === "air" ? "vehicle-plane" : mode === "sea" ? "vehicle-boat" : "vehicle-car");
      ctx.table?.frameCity(item.to, mode === "air" ? 0.1 : 0.065);
      ctx.pushLine(`${cityName(item.to)} arrival`, "routine");
    },
  },
  "team-move": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("van-roll");
      const verb = item.by === "teams-compromised" ? "recalled" : "deployed";
      ctx.table?.pulseCity(item.to, `Team ${verb} to ${cityName(item.to)}`);
    },
  },
  "cards-revealed": {
    visual: "stage-sequence",
    run: () => soundscape.playFoley("card-flip"),
  },
  "card-drawn": {
    visual: "stage-sequence",
    run: () => soundscape.playFoley("card-deal"),
  },
  "threat-drawn": {
    visual: "stage-sequence",
    run: () => soundscape.playFoley("card-flip"),
  },
  "event-played": {
    visual: "stage-sequence",
    run: (item, ctx) => {
      soundscape.playFoley("card-play");
      ctx.pushLine(`Event: ${item.detail}`, "routine");
    },
  },
  "symptom-changed": {
    visual: "hud-state",
    run: (item, ctx) => {
      soundscape.playFoley(item.action === "gained" ? "symptom-lock" : "card-discard");
      ctx.pushLine(
        item.action === "gained" ? `Symptom gained: ${item.name}` : `Symptom cleared: ${item.name}`,
        item.action === "gained" ? "crisis" : "routine",
      );
    },
  },
  "agents-changed": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley(item.to > item.from ? "agent-add" : "agent-neutralize");
      if (drawnCity(ctx, item.city)) return;
      ctx.table?.pulseCity(
        item.city,
        item.to > item.from ? `Agent placed in ${cityName(item.city)}` : `Agent neutralized in ${cityName(item.city)}`,
      );
    },
  },
  "cubes-changed": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley(item.to > item.from ? "cube-add" : "cube-treat");
      if (drawnCity(ctx, item.city)) return;
      ctx.table?.pulseCity(
        item.city,
        item.to > item.from ? `MEDUSA spread in ${cityName(item.city)}` : `MEDUSA treated in ${cityName(item.city)}`,
      );
    },
  },
  "safehouse-changed": {
    visual: "board-diff",
    run: (item, ctx) => {
      if (item.present) {
        soundscape.playFoley("safehouse-build");
        ctx.table?.pulseCity(item.city, `Safehouse built in ${cityName(item.city)}`);
        ctx.pushLine(`Safehouse in ${cityName(item.city)}`, "routine");
      }
    },
  },
  "permanent-safehouse-changed": {
    visual: "board-diff",
    run: (item, ctx) => {
      if (item.present) {
        soundscape.playFoley("sticker-press");
        ctx.table?.pulseCity(item.city, `Permanent safehouse in ${cityName(item.city)}`);
        ctx.pushLine(`Permanent safehouse in ${cityName(item.city)}`, "story");
      }
    },
  },
  "surveillance-changed": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("sticker-press");
      ctx.table?.pulseCity(item.city, `Surveillance shifted in ${cityName(item.city)}`);
    },
  },
  "city-exposed": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("sticker-press");
      ctx.table?.pulseCity(item.city, `${cityName(item.city)} exposed`);
      ctx.pushLine(`${cityName(item.city)} exposed to MEDUSA`, "crisis");
    },
  },
  "city-quarantined": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("stamp-thump");
      ctx.table?.pulseCity(item.city, `${cityName(item.city)} quarantined`);
      ctx.pushLine(`${cityName(item.city)} quarantined`, "story");
    },
  },
  "city-contaminated": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("outbreak-surge");
      ctx.table?.pulseCity(item.city, `${cityName(item.city)} contaminated`);
      ctx.pushLine(`${cityName(item.city)} contaminated`, "crisis");
    },
  },
  "control-center-changed": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("sticker-press");
      ctx.table?.pulseCity(item.city, `Control center in ${cityName(item.city)}`);
    },
  },
  "control-center-bugged": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("radio-click");
      ctx.table?.pulseCity(item.city, `Control center bugged in ${cityName(item.city)}`);
      ctx.pushLine(`Bugged control center in ${cityName(item.city)}`, "story");
    },
  },
  "checkpoint-changed": {
    visual: "board-diff",
    run: (item, ctx) => {
      if (item.present) {
        soundscape.playFoley("checkpoint-place");
        ctx.table?.pulseCity(item.edge[0], `Checkpoint between ${cityName(item.edge[0])} and ${cityName(item.edge[1])}`);
      }
    },
  },
  "pursuit-changed": {
    visual: "board-diff",
    run: (item, ctx) => {
      if (item.present) ctx.table?.pulseCity(item.city, `Pursuit entered ${cityName(item.city)}`);
    },
  },
  "pursuit-spread": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("pursuit-step");
      ctx.pushLine(item.detail, "crisis");
    },
  },
  incident: {
    visual: "board-diff",
    run: (item, ctx) => ctx.pushLine(`INCIDENT in ${(item.cities ?? [item.city]).map(cityName).join(", ")}`, "crisis"),
  },
  outbreak: {
    visual: "stage-sequence",
    run: (item, ctx) => {
      react(ctx, "outbreak");
      ctx.triggerExplosion(item.city, "medusa");
      ctx.triggerShake(0.015, 420);
      ctx.pushLine(`MEDUSA OUTBREAK in ${cityName(item.city)}`, "crisis");
    },
  },
  escalation: {
    visual: "stage-sequence",
    run: (item, ctx) => {
      if (item.step === "intensify") {
        const entry = ctx.view.game?.recentLog.findLast(e => e.t === "escalation" && e.step === item.step);
        if (entry?.t === "escalation" && (entry.intensified?.length ?? 0) > 1) soundscape.playFoley("deck-shuffle");
      }
      ctx.triggerShake(0.008, 260);
      ctx.pushLine(`ESCALATION: ${item.detail}`, "crisis");
    },
  },
  satellite: {
    visual: "board-diff",
    run: (item, ctx) => {
      react(ctx, item.action === "launched" ? "satellite" : "offline");
      ctx.pushLine(`Satellite ${item.action} (${item.region})`, "crisis");
    },
  },
  "cover-scratch": {
    visual: "overlay",
    run: (item, ctx) => {
      const alias = item.passport && item.alias && ctx.view.campaign.passports[item.passport].aliases[item.alias];
      const low = alias && !alias.burned && alias.coverTrackLength - alias.coverScratched <= 2;
      react(ctx, low && item.result !== "burned" ? "cover" : "scratch");
    },
  },
  "alias-burned": {
    visual: "overlay",
    run: (item, ctx) => {
      react(ctx, "burned");
      ctx.triggerShake(0.009, 240);
      ctx.pushLine(`ALIAS BURNED (${item.passport.toUpperCase()})`, "crisis");
    },
  },
  "alias-created": {
    visual: "overlay",
    run: (item, ctx) => {
      soundscape.playFoley("stamp-thump");
      ctx.pushLine(`Forged ${item.alias} cover: ${item.name}`, "story");
    },
  },
  "alias-changed": {
    visual: "stage-sequence",
    run: (item, ctx) => {
      soundscape.playFoley("paper-slide");
      const color = passportFor(ctx.view, item.seat);
      if (color) ctx.table?.nudgePawn(color);
    },
  },
  "temp-alias-picked": {
    visual: "hud-state",
    run: () => soundscape.playFoley("paper-slide"),
  },
  "chronic-infection-added": {
    visual: "overlay",
    run: () => soundscape.playFoley("sticker-press"),
  },
  "contact-used": {
    visual: "hud-state",
    run: (item, ctx) => ctx.pushLine(pack.assetById[item.asset].name, "routine"),
  },
  "gear-used": {
    visual: "hud-state",
    run: (item, ctx) => ctx.pushLine(pack.assetById[item.asset].name, "routine"),
  },
  "passport-signed": {
    visual: "hud-state",
    run: () => soundscape.playFoley("paper-slide"),
  },
  "cover-saved": {
    visual: "hud-state",
    run: () => soundscape.playFoley("paper-slide"),
  },
  "contact-killed": {
    visual: "overlay",
    run: () => soundscape.playFoley("contact-strike"),
  },
  "asset-acquired": {
    visual: "hud-state",
    run: () => soundscape.playFoley("sticker-press"),
  },
  "liability-added": {
    visual: "hud-state",
    run: () => soundscape.playFoley("stamp-thump"),
  },
  "restriction-changed": {
    visual: "hud-state",
    run: (item, ctx) => {
      if (item.action === "added") {
        soundscape.playFoley("stamp-thump");
        ctx.pushLine(pack.restrictionById[item.restriction].name, "crisis");
      } else if (item === ctx.cues.find(cue => cue.cue === "restriction-changed" && cue.action === "removed")) {
        soundscape.playFoley("paper-rip");
        ctx.pushLine("Restrictions lifted", "story");
      }
    },
  },
  "card-destroyed": {
    visual: "overlay",
    run: (item, ctx) => {
      soundscape.playFoley("paper-rip");
      ctx.pushLine(`Destroyed ${item.title}`, "story");
    },
  },
  "intel-filed": {
    visual: "overlay",
    run: (item, ctx) => {
      soundscape.playFoley("folder-tuck");
      ctx.pushLine(`Filed intel: ${item.title}`, "story");
    },
  },
  "personnel-filed": {
    visual: "overlay",
    run: (item, ctx) => {
      soundscape.playFoley("folder-tuck");
      ctx.pushLine(`Filed personnel record: ${item.title}`, "story");
    },
  },
  "security-token-revealed": {
    visual: "overlay",
    run: (item, ctx) => {
      if (item === ctx.cues.find(c => c.cue === item.cue)) soundscape.playFoley("security-token-flip");
    },
  },
  "pearl-door-opened": {
    visual: "overlay",
    run: (item, ctx) => {
      react(ctx, "discovery");
      ctx.pushLine(`Opened PEARL Door ${item.door}`, "story");
    },
  },
  "pearl-tunnel-unlocked": {
    visual: "overlay",
    run: () => soundscape.playFoley("hatchway-unlock"),
  },
  "pearl-door41-placed": {
    visual: "overlay",
    run: (_item, ctx) => {
      soundscape.playFoley("stamp-thump");
      ctx.triggerShake(0.01, 260);
      ctx.pushLine("Records Room overlay placed (Door 41)", "story");
    },
  },
  "target-revealed": {
    visual: "board-diff",
    run: (item, ctx) => {
      soundscape.playFoley("stamp-thump");
      ctx.table?.pulseCity(item.city, `Target identified: ${cityName(item.city)}`);
      ctx.pushLine(`Target confirmed: ${cityName(item.city)}`, "story");
    },
  },
  "funding-changed": {
    visual: "hud-state",
    run: (item, ctx) => {
      react(ctx, "funding");
      ctx.pushLine(`Funding ${item.from} -> ${item.to}`, "routine");
    },
  },
  "action-tokens-changed": {
    visual: "hud-state",
    run: () => soundscape.playFoley("action-token-clink"),
  },
  "threat-level-changed": {
    visual: "stage-sequence",
    run: (item, ctx) => {
      soundscape.playFoley("stamp-thump");
      ctx.pushLine(`Threat level ${item.from} -> ${item.to}`, "crisis");
    },
  },
  "branch-chosen": {
    visual: "overlay",
    run: (item, ctx) => {
      ctx.pushLine(item.branch === "sabik" ? "Allied with Sabik" : "Remained with Langley", "story");
    },
  },
  "relapse-triggered": {
    visual: "stage-sequence",
    run: (_item, ctx) => {
      soundscape.playFoley("symptom-lock");
      ctx.triggerShake(0.008, 240);
      ctx.pushLine("MEDUSA relapse triggered", "crisis");
    },
  },
  "infiltration-step": {
    visual: "overlay",
    run: (item, ctx) => {
      // Opening a door and entering its room can describe the same crossing.
      if (item === ctx.cues.find(c => c.cue === item.cue && c.seat === item.seat && c.room === item.room)) {
        const from = ctx.before?.game?.players[item.seat].infiltration;
        // A burn may already have returned the pawn to Washington. The entry records the room it reached.
        const edge = from?.site === item.site && findInfiltrationEdge(item.site, from.room, item.room);
        if (!from && ctx.view.game?.players[item.seat].infiltration) react(ctx, "entry");
        else if (edge && edge.securitySlots) soundscape.playFoley("security-token-match", { intensity: 0.65 });
        else soundscape.playFoley("pawn-place");
      }
      ctx.pushLine(item.detail, "routine");
    },
  },
  "objective-resolved": {
    visual: "overlay",
    run: (item, ctx) => {
      if (item.status === "completed") {
        const goal = ctx.view.game?.objectives.find(o => o.id === item.objective);
        react(ctx, goal?.infiltrationRoom === "pearl-manufacturing-facility" ? "sabotage" : "objective");
      } else stinger(ctx, "objective-fail");
      ctx.pushLine(`${item.objective}: ${item.status.toUpperCase()}`, item.status === "completed" ? "story" : "crisis");
    },
  },
  "game-ended": {
    visual: "overlay",
    run: (item, ctx) => {
      const music = evaluationMusic(item.evaluation);
      if (music !== "upkeep") stinger(ctx, music);
      ctx.pushLine(item.reason, "story");
    },
  },
};

function bindingFor<K extends CueKind>(kind: K): CueBinding<K> {
  const binding = CUE_BINDINGS[kind] as CueBinding<K> | undefined;
  if (!binding || !Object.hasOwn(CUE_BINDINGS, kind)) {
    throw new Error(`Unhandled AnimationCue "${String(kind)}" in CUE_BINDINGS`);
  }
  return binding;
}

export function partitionCues(cues: readonly AnimationCue[]) {
  const overlay: AnimationCue[] = [];
  const sequenced: AnimationCue[] = [];
  for (const item of cues) {
    if (bindingFor(item?.cue).visual === "overlay") overlay.push(item);
    else sequenced.push(item);
  }
  return { overlay, sequenced };
}

/**
 * Unified tabletop choreography coordinator translating every `@repo/game` `AnimationCue`
 * into 3D `Table` sequences, `ExplosionBurst` effects, camera shakes, atmosphere shifts,
 * adaptive espionage audio, and field log lines.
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

  get stage(): Stage {
    return this.#stage;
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

  escalationRevealed(view: PlayerView, spectator: boolean) {
    react({ view, spectator }, "escalation");
  }

  // Cover loss can interrupt a wave before its bottom-card cue exists.
  incidentLanded(cities: readonly CityId[], table: Table, spectator: boolean, view: PlayerView, teamReporting: boolean) {
    if (teamReporting) soundscape.react("incident", null);
    else react({ view, spectator }, "incident");
    if (table.reduced) return;
    for (const city of cities) this.#triggerExplosion(city, "incident");
    this.#triggerShake(0.012, 340);
  }

  syncAtmosphere(view: PlayerView | null, table: Table): void {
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

    table.setDread(nextDread, "Atmosphere synchronized", { kind: "passing" });
  }

  ingest(cues: readonly AnimationCue[], view: PlayerView, table: Table | null = null, spectator = false, before?: PlayerView, sequence = cues): void {
    const bindings = cues.map(item => bindingFor(item?.cue));
    const reduced = table?.reduced;
    const ctx: CueHandlerContext = {
      before, view, cues: sequence,
      table: reduced ? null : table,
      spectator,
      pushLine: (text, kind) => this.#pushLine(text, kind),
      triggerExplosion: (city, kind) => { if (!reduced) this.#triggerExplosion(city, kind); },
      triggerShake: (amp, durationMs) => { if (!reduced) this.#triggerShake(amp, durationMs); },
    };
    bindings.forEach((binding, i) => binding.run(cues[i]!, ctx));
  }

  #pushLine(text: string, kind: LiveLogLine["kind"]): void {
    const line: LiveLogLine = { id: this.#nextId++, text, at: Date.now(), kind };
    this.recentLines = [line, ...this.recentLines].slice(0, 12);
  }

  #pruneCompletedBursts(): void {
    const remaining: Record<string, { city: CityId; kind: ExplosionKind }> = {};
    let pruned = false;
    for (const [id, meta] of Object.entries(this.#burstMeta)) {
      const p = this.#stage.poses[id]?.p ?? 1;
      if (p < 1) {
        remaining[id] = meta;
      } else {
        pruned = true;
        delete this.#stage.poses[id];
      }
    }
    if (pruned) this.#burstMeta = remaining;
  }

  #triggerExplosion(city: CityId, kind: ExplosionKind): void {
    if (typeof window !== "undefined" && prefersReducedMotion()) return;
    this.#pruneCompletedBursts();
    const id = `burst-${this.#nextId++}`;
    this.#burstMeta = { ...this.#burstMeta, [id]: { city, kind } };
    this.#stage.add(id, { p: 0.02 });
    this.#stage.play({
      name: `Explosion burst (${kind}) in ${city}`,
      steps: [{ move: id, to: { p: 1 }, ms: 860, ease: "linear" }],
    }, "passing");
  }

  #triggerShake(amp: number, durationMs: number): void {
    if (typeof window !== "undefined" && prefersReducedMotion()) return;
    this.#shakeAmp = Math.max(this.#shakeAmp * 0.5, amp);
    if (this.#stage.poses.shake) this.#stage.poses.shake.p = 0;
    this.#stage.play({
      name: `Table impact shake`,
      steps: [{ move: "shake", to: { p: 1 }, ms: durationMs, ease: "linear" }],
    }, "passing");
  }

  reset() {
    soundscape.interruptBoard();
    this.#stage.reset();
    for (const id of Object.keys(this.#burstMeta)) delete this.#stage.poses[id];
    this.#burstMeta = {};
    this.#shakeAmp = 0;
    this.recentLines = [];
  }

  dispose(): void {
    this.#detachRaf?.();
    this.#detachRaf = null;
    this.#burstMeta = {};
    this.#shakeAmp = 0;
  }
}
