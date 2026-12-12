import { getsLateAttempt, type AnimationCue, type CityId, type PassportColor, type PlayerView } from "@repo/game";
import { CueSequencer, type CueRunContext } from "@stefan.inc/boardgame-engine/svelte";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import type { Step } from "#lib/motion/sequence.ts";
import { LiveCueSequencer, partitionCues } from "#lib/session/cueSequencer.svelte.ts";
import { boardOf, samePieces, travelMode, type Board, type Game } from "./board.ts";
import { cardMoves, stockOf, type CardMove, type Hand } from "./cardMoves.ts";
import type { Table } from "./table.svelte.ts";

export function handSlot(root: HTMLElement, hand: Hand, id: string) {
  return root.querySelector<HTMLElement>(`[data-seat="${hand.seat}"] [data-hand-card="${CSS.escape(id)}"]`);
}

type Flight = CardMove & { source?: DOMRect };
type Modes = NonNullable<Parameters<Table["syncFromView"]>[0]["modes"]>;
type Batch = { view: PlayerView; flights: Flight[]; spectator: boolean; modes: Modes };

// A peer can receive the latest projection with only its final transition's cues.
function missedTransition(prev: Game, game: Game, cues: readonly AnimationCue[]) {
  const count = game.totalLogCount - prev.totalLogCount;
  if (game.turn > prev.turn + 1 || count > game.recentLog.length) return true;
  if (count <= 0) return false;
  const logged = game.recentLog.slice(-count).filter(({ t }) =>
    t === "draw" || t === "threat" || t === "turn" || t === "move" || t === "team-move" || t === "escalation");
  const announced = cues.filter(({ cue }) =>
    cue === "card-drawn" || cue === "threat-drawn" || cue === "turn-changed" ||
    cue === "pawn-move" || cue === "team-move" || cue === "escalation");
  return logged.length > announced.length;
}

function withToken(board: Board, city: CityId, kind: "incidents" | "outbreaks"): Board {
  const supplies = board.supplies!;
  return {
    ...board,
    supplies: { ...supplies, incidentOutbreakTokens: supplies.incidentOutbreakTokens - 1 },
    pieces: board.pieces.map((p) => p.city === city ? { ...p, [kind]: (p[kind] ?? 0) + 1 } : p),
  };
}

export class BoardMotion {
  readonly effects = new LiveCueSequencer();
  readonly table: Table;
  board = $state.raw<Board>(boardOf(null));
  stock = $state.raw(stockOf(null));
  flight = $state.raw<Flight>();
  reserved = $state.raw<Flight[]>([]);
  waiting = $state.raw<Flight[]>([]);
  pendingReports = $state.raw<{ before: PlayerView; until: Flight }[]>([]);
  #last?: PlayerView;
  #queue = new CueSequencer<AnimationCue, Batch>({ reduceMotion: () => this.table.reduced });
  #backlog = $state(0);
  #release?: () => void;

  constructor(table: Table) {
    this.table = table;
    table.stage.add("transfer", { p: 1 });
    table.stage.add("flight", { p: 1 });
    table.stage.add("beat", { p: 1 });
  }

  #sync(view: PlayerView, animate: boolean, modes: Modes = {}) {
    const game = view.game;
    if (!game) return 0;
    const at: Partial<Record<PassportColor, CityId>> = {};
    for (const id of game.seats) at[passportForSeat(view, id)] = game.players[id].location;
    return this.table.syncFromView({
      at, activeSeats: game.seats.map((id) => passportForSeat(view, id)),
      inHand: passportForSeat(view, game.active),
      crossedMonths: Array.from({ length: 12 }, (_, i) => i + 1 < view.campaign.month ||
        view.campaign.results.some(r => r.month === i + 1 && !getsLateAttempt(r, r.evaluation))),
      threatSlot: game.threatLevelIndex, animate, modes,
    });
  }

  #cancel(keepTransfer = false) {
    this.#queue.cancel();
    this.#release?.();
    this.#backlog = 0;
    this.table.catchUp = 1;
    if (!keepTransfer) this.table.previousBoard = undefined;
    this.effects.reset();
    this.flight = undefined;
    this.reserved = [];
    this.waiting = [];
    this.pendingReports = [];
  }

  restore(view: PlayerView) {
    this.#cancel();
    this.table.resetMotion();
    for (const actor of ["transfer", "flight", "beat"]) this.table.stage.poses[actor]!.p = 1;
    this.#last = view;
    this.board = boardOf(view.game);
    this.stock = stockOf(view.game);
    this.#sync(view, false);
    this.effects.syncAtmosphere(view, this.table);
    this.table.stage.tick(100_000);
  }

  reconcile(view: PlayerView, root: HTMLElement, spectator: boolean) {
    if (this.#last === view) return;
    const old = this.#last?.game;
    const next = view.game;
    // Snapshots without a transition include replay seeks and reconnects, but also cue-less discards and undo.
    if (!spectator && old && next && old.turn === next.turn && this.#last?.campaign.month === view.campaign.month &&
        old.playerDeckCount === next.playerDeckCount && old.threatDeckCount === next.threatDeckCount &&
        (old.actionsLeft !== next.actionsLeft || old.playerDiscard.length !== next.playerDiscard.length ||
          old.seats.some((id) => old.players[id].hand.length !== next.players[id]?.hand.length))) {
      this.accept([], view, root, spectator);
    } else this.restore(view);
  }

  accept(cues: readonly AnimationCue[], view: PlayerView, root: HTMLElement, spectator: boolean) {
    const before = this.#last;
    const { overlay, sequenced } = partitionCues(cues);
    if (before === view) return;
    const prev = before?.game;
    const game = view.game;
    // Shared readings can open doors and boxes before there is a board to animate.
    if (before && !document.hidden && (!prev || !game)) {
      this.restore(view);
      this.effects.ingest(cues, view, this.table, spectator);
      return;
    }
    if (!before || !prev || !game || document.hidden || missedTransition(prev, game, cues) || prev.seats.join() !== game.seats.join() ||
        before.campaign.month !== view.campaign.month || before.campaign.attempt !== view.campaign.attempt) {
      this.restore(view);
      return;
    }
    const modes: Modes = {};
    let returning: { id: string; source: DOMRect } | undefined;
    for (const cue of cues) {
      if (cue.cue === "pawn-move") modes[passportForSeat(view, cue.seat)] = travelMode(cue);
    }
    if (game.totalLogCount < prev.totalLogCount || (game.turn === prev.turn && game.actionsLeft > prev.actionsLeft)) {
      for (const entry of prev.recentLog) {
        if (entry.t === "move" && entry.from === game.players[entry.seat].location && entry.to === prev.players[entry.seat].location) {
          modes[passportForSeat(view, entry.seat)] = travelMode(entry);
        }
      }
      const card = root.querySelector("[data-in-flight]");
      if (card && this.flight) returning = { id: this.flight.id, source: card.getBoundingClientRect() };
      this.#cancel(!!this.table.previousBoard && samePieces(this.table.previousBoard, boardOf(game)));
    }
    this.#last = view;
    const flights = cardMoves(before, view, cues).map((move): Flight => ({
      ...move,
      source: returning?.id === move.id ? returning.source : typeof move.from === "object" ? handSlot(root, move.from, move.id)?.getBoundingClientRect() : undefined,
    }));
    const incident = flights.findLast(move => move.cue?.cue === "incident");
    if (incident) this.pendingReports = [...this.pendingReports, { before, until: incident }];
    this.waiting = [...this.waiting, ...flights.filter((move) => move.source && typeof move.from === "object" &&
      !this.reserved.some((arrival) => arrival.id === move.id))];
    this.reserved = [...this.reserved, ...flights.filter((move) => typeof move.to === "object")];
    this.#backlog++;
    this.#pace();
    // A shared page can advance again before a previous card flight has landed.
    if (overlay.length) this.effects.ingest(overlay, view, this.table, spectator);
    this.#queue.enqueue(sequenced, { view, flights, spectator, modes }, async (items, batch, context) => {
      try {
        await this.#perform(items, batch, context);
      } catch (error) {
        if (context.alive()) this.restore(this.#last!);
        throw error;
      }
      if (context.alive()) {
        this.#backlog--;
        this.#pace();
      }
    });
  }

  get busy() {
    return this.#backlog > 0;
  }

  #pace() {
    this.table.catchUp = Math.min(3, 1 + Math.max(0, this.#backlog - 1) * 0.45);
  }

  // Advance on the very frame the shared desk stage lands, even at inspection speed or after a GPU stall.
  #play(actor: "beat" | "transfer" | "flight", name: string, steps: Step[], onframe?: (p: number) => void, reverse = false) {
    const table = this.table;
    if (!reverse) table.stage.poses[actor]!.p = 0;
    table.stage.play({ name, steps }, "passing");
    return new Promise<void>((resolve) => {
      const finish = () => {
        table.onframe = undefined;
        this.#release = undefined;
        resolve();
      };
      this.#release = finish;
      table.onframe = () => {
        const p = table.stage.poses[actor]!.p!;
        onframe?.(p);
        if (reverse ? p <= 0 : p >= 1) finish();
      };
    });
  }

  #progress(actor: "transfer" | "beat", name: string, ms: number) {
    return this.#play(actor, name, [{ move: actor, to: { p: 1 }, ms, ease: "linear" }]);
  }

  async #perform(cues: readonly AnimationCue[], batch: Batch, context: CueRunContext) {
    const { view, flights, spectator } = batch;
    const table = this.table;
    const catchingUp = this.#backlog >= 12;
    const reduced = context.reduceMotion() || catchingUp;
    const pending = new Set(cues);
    const deliver = (cue?: AnimationCue) => {
      if (cue && pending.delete(cue)) this.effects.ingest([cue], view, table, spectator);
    };
    const board = boardOf(view.game);
    const change = async (target: Board, duration = 480) => {
      if (!reduced && !samePieces(this.board, target)) {
        table.previousBoard = this.board;
        this.board = target;
        await this.#progress("transfer", "Move the affected pieces", duration);
        if (!context.alive()) return;
        table.previousBoard = undefined;
      }
      this.board = target;
    };

    if (table.previousBoard) {
      this.#sync(view, !reduced, batch.modes);
      if (!reduced) {
        const ms = Math.max(220, 420 * table.stage.poses.transfer!.p!);
        await this.#play("transfer", "Return the pieces", [{ move: "transfer", to: { p: 0 }, ms, ease: "glide" }], undefined, true);
        if (!context.alive()) return;
      }
      this.board = board;
      table.previousBoard = undefined;
    }
    for (const item of cues) {
      if (item.cue === "event-played" || item.cue === "escalation") deliver(item);
    }
    if (flights.some((f) => f.deal)) {
      this.stock = { ...this.stock, player: view.game!.playerDeckCount + flights.filter((f) => f.from === "player").length };
    }
    for (const flight of flights) {
      const { from, to, cue, print } = flight;
      if (cue?.cue === "incident") {
        const cities = cue.cities ?? [cue.city];
        for (const delta of pending) {
          if (delta.cue !== "agents-changed" || !cities.includes(delta.city) || delta.to <= delta.from) continue;
          deliver(delta);
          const supplies = this.board.supplies!;
          await change({
            ...this.board,
            supplies: { ...supplies, agents: supplies.agents - (delta.to - delta.from) },
            pieces: this.board.pieces.map((p) => p.city === delta.city ? { ...p, agents: delta.to } : p),
          });
          if (!context.alive()) return;
        }
        deliver(cue);
        await change(cities.reduce((current, city) => withToken(current, city, "incidents"), this.board));
        if (!context.alive()) return;
      }
      if (cue?.cue === "card-drawn") {
        pending.delete(cue);
        this.effects.ingest([{ ...cue, cards: [flight.id] }], view, table, spectator);
      }
      if (print.face.kind === "symptom") {
        for (const item of pending) {
          if (item.cue === "relapse-triggered") deliver(item);
          if (item.cue === "symptom-changed" && item.name === print.title) {
            deliver(item);
            break;
          }
        }
      }
      this.waiting = this.waiting.filter((move) => move !== flight);
      this.flight = flight;
      if (from === "player" || from === "threat") this.stock = { ...this.stock, [from]: Math.max(0, this.stock[from] - 1) };
      if (!flight.source && (from === "first" || from === "end" || from === "playerDiscard" || from === "threatDiscard")) {
        const liftedPile = to === "threat" || (from === "end" && flight.infections);
        this.stock = { ...this.stock, [from]: liftedPile ? [] : this.stock[from].filter((c) => c.id !== flight.id) };
      }
      const reveal = !flight.deal && (from === "player" || from === "threat" || from === "reserve" || !!flight.infections);
      let focused = false;
      const focus = () => {
        if (focused || !flight.city) return;
        focused = true;
        if (cue) deliver(cue);
        else if (!reduced) table.pulseCity(flight.city);
      };
      const readingTime = cue?.cue === "incident" ? 1100 : 325;
      if (reduced) {
        table.stage.poses.flight!.p = 0.5;
        focus();
        table.stage.tick(100_000);
        if (reveal && !catchingUp) await this.#progress("beat", "Read " + print.title, readingTime);
      } else {
        const steps: Step[] = [];
        if (reveal) steps.push(
          { move: "flight", to: { p: 0.5 }, ms: 385, ease: "glide" },
          { wait: readingTime, why: "Read the face" },
        );
        if (flight.city) steps.push({ move: "flight", to: { p: 0.77 }, ms: 285, ease: "glide" });
        steps.push({ move: "flight", to: { p: 1 }, ms: flight.deal ? 190 : flight.city ? 255 : 345, ease: "glide" });
        await this.#play("flight", "Place " + print.title, steps, (p) => { if (p >= 0.5) focus(); });
      }
      if (!context.alive()) return;
      if (to === "first" || to === "playerDiscard" || to === "threatDiscard" || to === "end") {
        this.stock = { ...this.stock, [to]: [...this.stock[to], { id: flight.id, print }] };
      }
      this.flight = undefined;
      if (cue?.cue === "incident") this.pendingReports = this.pendingReports.filter(item => item.until !== flight);
      this.reserved = this.reserved.filter((move) => move !== flight);
    }
    this.stock = stockOf(view.game);
    for (const cue of pending) {
      if (cue.cue === "outbreak") {
        deliver(cue);
        await change(withToken(this.board, cue.city, "outbreaks"));
        if (!context.alive()) return;
      }
    }
    for (const cue of pending) if (cue.cue !== "turn-changed") deliver(cue);
    const travel = this.#sync(view, !reduced, batch.modes);
    const start = table.elapsed;
    const recall = cues.some(item => item.cue === "team-move" && item.by === "teams-compromised");
    await change(board, recall ? 900 : 480);
    if (!context.alive()) return;
    this.effects.syncAtmosphere(view, table);
    if (!reduced && travel > 0) {
      const remaining = travel - (table.elapsed - start);
      if (remaining > 0) await this.#progress("beat", "Arrive", remaining);
      if (!context.alive()) return;
    }
    for (const cue of pending) deliver(cue);
    if (reduced) table.stage.tick(100_000);
  }

  dispose() {
    this.#cancel();
    this.effects.dispose();
  }
}
