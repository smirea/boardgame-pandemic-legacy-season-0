import type { AnimationCue, CityId, PassportColor, PlayerView } from "@repo/game";
import { CueSequencer, type CueRunContext } from "@stefan.inc/boardgame-engine/svelte";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import type { Step } from "#lib/motion/sequence.ts";
import { LiveCueSequencer } from "#lib/session/cueSequencer.svelte.ts";
import { boardOf, type Board } from "./board.ts";
import { cardMoves, stockOf, type CardMove, type Hand } from "./cardMoves.ts";
import type { Table } from "./table.svelte.ts";

export function handSlot(root: HTMLElement, hand: Hand, id: string) {
  const label = CSS.escape(hand.owner + "'s hand");
  const section = root.querySelector<HTMLElement>(`[data-seat="${hand.seat}"], section[aria-label="${label}"]`);
  return section?.querySelector<HTMLElement>(`[data-hand-card="${CSS.escape(id)}"], button[aria-label="${CSS.escape(hand.label)}"]`);
}

type Flight = CardMove & { source?: DOMRect };
type Batch = { view: PlayerView; flights: Flight[]; spectator: boolean };

export class BoardMotion {
  readonly effects = new LiveCueSequencer();
  readonly table: Table;
  board = $state.raw<Board>(boardOf(null));
  stock = $state.raw(stockOf(null));
  flight = $state.raw<Flight>();
  reserved = $state.raw<Flight[]>([]);
  #last?: PlayerView;
  #queue = new CueSequencer<AnimationCue, Batch>();
  #backlog = 0;
  #release?: () => void;

  constructor(table: Table) {
    this.table = table;
    table.stage.add("transfer", { p: 1 });
    table.stage.add("flight", { p: 1 });
    table.stage.add("beat", { p: 1 });
  }

  #sync(view: PlayerView, animate: boolean) {
    const game = view.game;
    if (!game) return 0;
    const at: Partial<Record<PassportColor, CityId>> = {};
    for (const id of game.seats) at[passportForSeat(view, id)] = game.players[id].location;
    return this.table.syncFromView({
      at, activeSeats: game.seats.map((id) => passportForSeat(view, id)),
      inHand: passportForSeat(view, game.active),
      crossedMonths: Array.from({ length: 12 }, (_, i) => i + 1 < view.campaign.month),
      threatSlot: game.threatLevelIndex, animate,
    });
  }

  #cancel() {
    this.#queue.cancel();
    this.#release?.();
    this.#backlog = 0;
    this.table.catchUp = 1;
    this.table.previousBoard = undefined;
    this.effects.reset();
    this.flight = undefined;
    this.reserved = [];
  }

  restore(view: PlayerView) {
    this.#cancel();
    this.table.resetMotion();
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
    if (before === view) return;
    const prev = before?.game;
    const game = view.game;
    if (!before || !prev || !game || document.hidden || prev.seats.join() !== game.seats.join() ||
        before.campaign.month !== view.campaign.month || before.campaign.attempt !== view.campaign.attempt) {
      this.restore(view);
      return;
    }
    if (game.totalLogCount < prev.totalLogCount || (game.turn === prev.turn && game.actionsLeft > prev.actionsLeft)) {
      this.#cancel();
    }
    if (this.#backlog >= 12) this.restore(before);
    this.#last = view;
    const flights = cardMoves(before, view, cues).map((move): Flight => ({
      ...move,
      source: typeof move.from === "object" ? handSlot(root, move.from, move.id)?.getBoundingClientRect() : undefined,
    }));
    this.reserved = [...this.reserved, ...flights.filter((move) => typeof move.to === "object")];
    this.#backlog++;
    this.#pace();
    this.#queue.enqueue(cues, { view, flights, spectator }, async (items, batch, context) => {
      await this.#perform(items, batch, context);
      if (context.alive()) {
        this.#backlog--;
        this.#pace();
      }
    });
  }

  #pace() {
    this.table.catchUp = Math.min(3, 1 + Math.max(0, this.#backlog - 1) * 0.45);
  }

  // Advance on the very frame the shared desk stage lands, even at inspection speed or after a GPU stall.
  #play(actor: "beat" | "transfer" | "flight", name: string, steps: Step[], onframe?: (p: number) => void) {
    const table = this.table;
    table.stage.poses[actor]!.p = 0;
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
        if (p >= 1) finish();
      };
    });
  }

  #progress(actor: "transfer" | "beat", name: string, ms: number) {
    return this.#play(actor, name, [{ move: actor, to: { p: 1 }, ms, ease: "linear" }]);
  }

  async #perform(cues: readonly AnimationCue[], batch: Batch, context: CueRunContext) {
    const { view, flights, spectator } = batch;
    const table = this.table;
    const reduced = context.reduceMotion();
    const pending = new Set(cues);
    const deliver = (cue?: AnimationCue) => {
      if (cue && pending.delete(cue)) this.effects.ingest([cue], view, table, spectator);
    };
    const board = boardOf(view.game);
    const change = async (target: Board) => {
      if (!reduced && JSON.stringify(this.board) !== JSON.stringify(target)) {
        table.previousBoard = this.board;
        this.board = target;
        await this.#progress("transfer", "Move the affected pieces", 480);
        if (!context.alive()) return;
        table.previousBoard = undefined;
      }
      this.board = target;
    };

    for (const item of cues) {
      if (item.cue === "event-played" || item.cue === "escalation") deliver(item);
    }
    for (const flight of flights) {
      const { from, to, cue, print } = flight;
      if (cue?.cue === "incident") {
        deliver(cue);
        await change({
          ...this.board,
          pieces: this.board.pieces.map((p) => p.city === cue.city ? { ...p, incidents: (p.incidents ?? 0) + 1 } : p),
        });
        if (!context.alive()) return;
      }
      if (cue?.cue === "card-drawn") deliver(cue);
      this.flight = flight;
      if (from === "player" || from === "threat") this.stock = { ...this.stock, [from]: Math.max(0, this.stock[from] - 1) };
      if (from === "first" || from === "playerDiscard" || from === "threatDiscard") {
        this.stock = { ...this.stock, [from]: to === "threat" ? [] : this.stock[from].slice(0, -1) };
      }
      const reveal = from === "player" || from === "threat" || from === "reserve";
      let focused = false;
      const focus = () => {
        if (focused || !flight.city) return;
        focused = true;
        if (cue) deliver(cue);
        else if (!reduced) table.pulseCity(flight.city);
      };
      if (reduced) {
        table.stage.poses.flight!.p = 0.5;
        focus();
        table.stage.tick(100_000);
        if (reveal) await this.#progress("beat", "Read " + print.title, 320);
      } else {
        const steps: Step[] = [];
        if (reveal) steps.push(
          { move: "flight", to: { p: 0.5 }, ms: 385, ease: "glide" },
          { wait: 325, why: "Read the face" },
        );
        if (flight.city) steps.push({ move: "flight", to: { p: 0.77 }, ms: 285, ease: "glide" });
        steps.push({ move: "flight", to: { p: 1 }, ms: flight.city ? 255 : 345, ease: "glide" });
        await this.#play("flight", "Place " + print.title, steps, (p) => { if (p >= 0.5) focus(); });
      }
      if (!context.alive()) return;
      if (to === "first" || to === "playerDiscard" || to === "threatDiscard" || to === "end") {
        this.stock = { ...this.stock, [to]: [...this.stock[to], print] };
      }
      this.flight = undefined;
      this.reserved = this.reserved.filter((move) => move !== flight);
    }
    this.stock = stockOf(view.game);
    for (const cue of pending) {
      if (cue.cue === "outbreak") {
        deliver(cue);
        await change({
          ...this.board,
          pieces: this.board.pieces.map((p) => p.city === cue.city ? { ...p, outbreaks: (p.outbreaks ?? 0) + 1 } : p),
        });
        if (!context.alive()) return;
      }
    }
    for (const cue of pending) if (cue.cue !== "turn-changed") deliver(cue);
    const travel = this.#sync(view, !reduced);
    const start = performance.now();
    await change(board);
    if (!context.alive()) return;
    this.effects.syncAtmosphere(view, table, { spectator });
    if (!reduced && travel > 0) {
      const remaining = travel - (performance.now() - start) * table.catchUp * table.stage.speed;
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
