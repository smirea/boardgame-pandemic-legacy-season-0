import { pack, retryOnCalendar, type AnimationCue, type CityId, type PassportColor, type PlayerView, type RegionId } from "@repo/game";
import { CueSequencer, type CueRunContext } from "@stefan.inc/boardgame-engine/svelte";
import { fieldLine } from "#lib/audio/fieldLines.ts";
import { soundscape } from "#lib/audio/soundscape.svelte.ts";
import { playerCard } from "#lib/cards/catalog.ts";
import { WARN_AGENTS } from "#lib/cards/tally.ts";
import { describe, recallRoute } from "#lib/game/history.ts";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import type { Step } from "#lib/motion/sequence.ts";
import { Stage } from "#lib/motion/stage.svelte.ts";
import { LiveCueSequencer, partitionCues } from "#lib/session/cueSequencer.svelte.ts";
import { boardOf, samePieces, travelMode, type Board } from "./board.ts";
import { cardMoves, stockOf, type CardMove, type Hand } from "./cardMoves.ts";
import { agentSlots } from "./supplyShelf.ts";
import type { Table } from "./table.svelte.ts";

export function handSlot(root: HTMLElement, hand: Hand, id: string) {
  const key = CSS.escape(id);
  return root.querySelector<HTMLElement>(`[data-seat="${hand.seat}"] :is([data-hand-card="${key}"], [data-hand-slot="${key}"])`);
}

export function cardAnchor(node: HTMLElement) {
  const rect = node.getBoundingClientRect();
  const matrix = new DOMMatrixReadOnly(getComputedStyle(node).transform);
  return {
    x: rect.x + rect.width / 2, y: rect.y + rect.height / 2,
    width: node.offsetWidth * Math.hypot(matrix.a, matrix.b) * Number(node.style.scale || 1),
    turn: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI,
  };
}

export type Placement = { kind: "incident" | "outbreak"; cities: CityId[]; bottom?: { title: string; effect: string; detail?: string; recall?: string } };
type Flight = CardMove & { source?: ReturnType<typeof cardAnchor>; arrival?: Flight; throughHand?: boolean };
type Kept = { id: string; hand: Hand; queued: boolean; reverseAt?: number; print: ReturnType<typeof playerCard>; source?: ReturnType<typeof cardAnchor> };
type Modes = NonNullable<Parameters<Table["syncFromView"]>[0]["modes"]>;
type Batch = { line?: ReturnType<typeof fieldLine>; hold: "shown" | "flight" | "threat" | "incident" | "deal" | "turn" | null; reversing: boolean; before: PlayerView; view: PlayerView; deferred: AnimationCue[]; flights: Flight[]; shown: Map<AnimationCue, Kept[]>; spectator: boolean; modes: Modes };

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
  placement = $state.raw<Placement>();
  impact = $state.raw<Placement & { from: number; outbreaks: boolean }>();
  introduction = $state.raw<{ view: PlayerView; done: () => void }>();
  increase = $state.raw<{ from: number; to: number }>();
  spread = $state.raw<string[]>([]);
  row = $state.raw<CardMove["row"]>();
  gathering = $state(false);
  reserved = $state.raw<Flight[]>([]);
  showing = $state.raw<Kept[]>([]);
  waiting = $state.raw<Flight[]>([]);
  readonly captions = new Stage();
  launches = $state.raw<RegionId[]>([]);
  #draws = $state.raw<Batch[]>([]);
  #holds = $state.raw<Batch[]>([]);
  #last?: PlayerView;
  #landed = $state.raw<PlayerView>();
  #queue = new CueSequencer<AnimationCue, Batch>({ reduceMotion: () => this.table.reduced });
  #scheduled = new Set<Batch>();
  #running?: Batch;
  #backlog = $state(0);

  get turnPending() {
    return this.#holds.some(batch => batch.hold === "turn");
  }
  get revealing() {
    return this.#holds.length > 0;
  }
  get lastSettled() {
    return this.busy ? this.#landed : undefined;
  }
  get movingTeam() {
    if (!this.busy) return false;
    const moves = ({ before, view }: Batch) => before.game!.teams.some(team =>
      view.game!.teams.find(next => next.id === team.id)?.city !== team.city);
    return !!(this.#running && moves(this.#running)) || [...this.#scheduled].some(moves);
  }
  get pendingDraw() {
    const draw = this.#draws[0]?.before.game;
    const report = this.pendingReport?.before.game;
    return report && draw && report.totalLogCount <= draw.totalLogCount ? undefined : draw;
  }
  get pendingPair() {
    return this.#draws.find(batch => batch.before.phase === "playing.draw" && !batch.view.game?.firstDraw);
  }
  get pendingReport() {
    return this.#holds.find(batch => batch.hold === "incident" || batch.hold === "threat" || batch.hold === "deal");
  }
  get payment() {
    const batch = this.#holds[0];
    return batch?.hold === "shown" && batch.before.phase === "playing.actions" && !batch.before.game?.pendingTop
      ? batch.before : undefined;
  }
  #release?: () => void;

  constructor(table: Table) {
    this.table = table;
    table.stage.add("transfer", { p: 1 });
    this.captions.add("launch", { opacity: 0 });
    table.overlay.add("flight", { p: 1 });
    table.overlay.add("show", { p: 1 });
    table.overlay.add("beat", { p: 1 });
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
        view.campaign.results.some(r => r.month === i + 1 && !retryOnCalendar(r, view.campaign.readings))),
      threatSlot: game.threatLevelIndex, animate, modes,
    });
  }

  #cancel(keepTransfer = false) {
    soundscape.cancelReply();
    this.#queue.cancel();
    this.#scheduled.clear();
    this.#running = undefined;
    this.#release?.();
    this.#backlog = 0;
    this.table.catchUp = 1;
    if (!keepTransfer) this.table.previousBoard = undefined;
    this.effects.reset();
    this.introduction = undefined;
    this.increase = undefined;
    this.spread = [];
    this.row = undefined;
    this.gathering = false;
    this.flight = undefined;
    this.showing = [];
    this.reserved = [];
    this.waiting = [];
    this.placement = undefined;
    this.impact = undefined;
    this.#holds = [];
    this.#draws = [];
    this.captions.reset();
    this.launches = [];
  }

  // An Undo can revoke a queued action while an earlier, committed reveal is still on stage.
  #retractQueued(view: PlayerView) {
    const queued = [...this.#scheduled];
    // Replay frames have no undo stack. Their log still advances and returns to the same boundary.
    const first = queued.findLastIndex(({ before, view: next }) =>
      (next.undoDepth > before.undoDepth || next.game!.totalLogCount > before.game!.totalLogCount) &&
      before.undoDepth === view.undoDepth &&
      before.game?.totalLogCount === view.game?.totalLogCount && before.game?.turn === view.game?.turn);
    if (first < 0) return false;
    for (const batch of queued.slice(first)) {
      this.#scheduled.delete(batch);
      this.#draws = this.#draws.filter(draw => draw !== batch);
      if (batch.hold) this.#holds = this.#holds.filter(item => item !== batch);
      this.#backlog--;
      this.waiting = this.waiting.filter(move => !batch.flights.includes(move));
      this.reserved = this.reserved.filter(move => !batch.flights.includes(move));
    }
    this.#pace();
    this.#last = view;
    return true;
  }

  restore(view: PlayerView) {
    this.#cancel();
    this.table.resetMotion();
    this.table.stage.poses.transfer!.p = 1;
    for (const actor of ["flight", "show", "beat"]) this.table.overlay.poses[actor]!.p = 1;
    this.#last = this.#landed = view;
    this.board = boardOf(view.game, view.campaign);
    this.stock = stockOf(view.game, view.campaign.reserve.infections);
    this.#sync(view, false);
    this.effects.syncAtmosphere(view, this.table);
    this.table.stage.tick(100_000);
    this.table.overlay.tick(100_000);
  }

  accept(cues: readonly AnimationCue[], view: PlayerView, root: HTMLElement, spectator: boolean) {
    const before = this.#last;
    const { overlay, sequenced } = partitionCues(cues);
    if (before === view) return;
    if (cues.length || before?.game?.totalLogCount !== view.game?.totalLogCount) soundscape.cancelReply();
    this.introduction?.done();
    const prev = before?.game;
    const game = view.game;
    // Shared readings can open doors and boxes before there is a board to animate.
    if (before && !document.hidden && (!prev || !game)) {
      this.restore(view);
      this.effects.ingest(cues, view, this.table, spectator);
      const line = !spectator && fieldLine(before, view, cues);
      if (line) soundscape.fieldVoice(line);
      return;
    }
    if (!before || !prev || !game || document.hidden || !!before.viewerSeat !== !!view.viewerSeat ||
        prev.seats.join() !== game.seats.join() ||
        before.campaign.month !== view.campaign.month || before.campaign.attempt !== view.campaign.attempt) {
      this.restore(view);
      return;
    }
    // Editing the funded set must not hide and remount the sheet while the board is stationary.
    if (before.phase === "setup.events" && view.phase === before.phase && !cues.length) {
      this.#last = view;
      if (!this.busy) this.#landed = view;
      return;
    }
    const modes: Modes = {};
    let returning: Flight | undefined;
    const stationary = new Set<string>();
    for (const cue of cues) {
      if (cue.cue === "pawn-move") modes[passportForSeat(view, cue.seat)] = travelMode(cue);
    }
    const reversing = game.totalLogCount < prev.totalLogCount ||
      (game.totalLogCount === prev.totalLogCount && game.turn === prev.turn && view.undoDepth < before.undoDepth && game.actionsLeft > prev.actionsLeft);
    if (!spectator && !!before.table.undoVote !== !!view.table.undoVote) {
      soundscape.stopBoardVoice();
      soundscape.react(view.table.undoVote ? "tribunal" : "resolved", null);
    }
    const followingReturn = reversing && (this.#running?.reversing || [...this.#scheduled].some(batch => batch.reversing));
    if (reversing) {
      soundscape.stopBoardVoice();
      if (!spectator && view.undoDepth < before.undoDepth) soundscape.playFoley("ui-undo");
      if (this.#retractQueued(view)) return;
      for (const entry of prev.recentLog) {
        if (entry.t === "move" && entry.from === game.players[entry.seat].location && entry.to === prev.players[entry.seat].location) {
          modes[passportForSeat(view, entry.seat)] = travelMode(entry);
        }
      }
      if (!followingReturn) {
        const card = root.querySelector<HTMLElement>("[data-in-flight]");
        if (card && this.flight) returning = { ...this.flight, source: cardAnchor(card) };
        for (const move of this.waiting) {
          if (!move.arrival || !this.reserved.includes(move.arrival)) stationary.add(move.id);
        }
        for (const move of this.reserved) {
          if (move.from === "playerDiscard" && this.stock.playerDiscard.some(c => c.id === move.id)) stationary.add(move.id);
        }
        const returningToHand = this.showing;
        this.#cancel(!!this.table.previousBoard && samePieces(this.table.previousBoard, boardOf(game)));
        this.showing = returningToHand;
      }
    }
    this.#last = view;
    const shown = new Map<AnimationCue, Kept[]>();
    for (const cue of cues) {
      if (cue.cue !== "cards-revealed") continue;
      const hand = { seat: cue.seat };
      shown.set(cue, cue.cards.map(id => {
        const held = prev.players[cue.seat].hand.find(item => item.id === id);
        if (!held || held.card.kind !== "city") throw new Error("Revealed City card absent from prior hand: " + id);
        const slot = handSlot(root, hand, id);
        return { id, hand, queued: this.busy, print: playerCard(held.card), source: slot ? cardAnchor(slot) : undefined };
      }));
    }
    const flights = cardMoves(before, view, cues).filter(move => !stationary.has(move.id)).map((move): Flight => {
      if (move.objective) {
        const note = root.querySelector<HTMLElement>(`[data-objective="${CSS.escape(move.objective.id)}"]`);
        if (note) {
          const anchor = cardAnchor(note);
          return { ...move, source: { ...anchor, width: Math.min(84, anchor.width * 0.45, note.offsetHeight * 5 / 7) } };
        }
      }
      const slot = typeof move.from === "object" && handSlot(root, move.from, move.id);
      const source = returning?.id === move.id ? returning.source : slot ? cardAnchor(slot) : undefined;
      // A second Undo can remove the destination slot while the recovery is still in flight.
      const hand = move.from;
      const arrival = typeof hand === "object" ? this.reserved.findLast(other =>
        other.id === move.id && typeof other.to === "object" && other.to.seat === hand.seat) : undefined;
      // The layout stage and hover transitions can outlast the shared row.
      const movingSlot = !!slot && (slot.hasAttribute("data-hand-shared") || !!slot.style.translate ||
        !!slot.style.scale || slot.getAnimations().length > 0);
      const measuredReturn = followingReturn && arrival === this.flight && source;
      const throughHand = returning?.id !== move.id && (movingSlot || (!!arrival && !measuredReturn));
      return { ...move, source, arrival, throughHand };
    });
    if (reversing && flights.length > 1) {
      // The last card may still be above the discard. Return that face before lifting the stack from the top.
      const stack = (followingReturn ? prev : this.stock).playerDiscard.map(card => card.id);
      if (returning) stack.push(returning.id);
      flights.sort((a, b) => stack.lastIndexOf(b.id) - stack.lastIndexOf(a.id));
    }
    // A shortage ends the game without a token to animate. Its Threat still needs to turn over.
    const incident = (view.phase === "over" && flights.some(move => move.from === "threat")) ||
      cues.some(cue => cue.cue === "outbreak") || flights.some(move => move.cue?.cue === "incident") ||
      (!reversing && game.supplies.incidentOutbreakTokens < prev.supplies.incidentOutbreakTokens &&
        pack.cities.some(({ id }) => game.cities[id].incidents > prev.cities[id].incidents));
    this.waiting = [...this.waiting, ...flights.filter(move => typeof move.from === "object" && (move.source || move.arrival))];
    this.reserved = [...this.reserved, ...flights.filter((move) => typeof move.to === "object")];
    this.#backlog++;
    this.#pace();
    const transfer = !reversing && flights.some(move => move.objective || move.from === "end" ||
      (move.from === "reserve" && move.to === "playerDiscard" && move.print.face.kind === "relapse"));
    const deal = flights.some(move => move.deal);
    const threat = flights.some(move => move.from === "threat" || move.to === "threat") ||
      cues.some(cue => cue.cue === "escalation" && cue.step === "increase");
    const turn = cues.some(cue => cue.cue === "turn-changed");
    const hold = incident ? "incident" : threat ? "threat" : turn ? "turn" : deal ? "deal" : transfer ? "flight" : shown.size ? "shown" : null;
    const defer = hold !== null || this.revealing;
    const deferred = defer ? overlay : [];
    const gift = flights.find(f => typeof f.from === "object" && typeof f.to === "object" && f.from.seat !== f.to.seat);
    let line = spectator || reversing ? undefined : fieldLine(before, view, cues, typeof gift?.to === "object" ? gift.to.seat : undefined);
    if (!defer && overlay.length) {
      if (line?.reaction === "burned") {
        soundscape.fieldVoice(line);
        line = undefined;
      }
      this.effects.ingest(overlay, view, this.table, spectator, before);
    }
    const next: Batch = { line, hold, reversing, before, view, deferred, flights, shown, spectator, modes };
    // Mask the same log boundary for every face. A delay only for Satellites would give away the draw.
    if (cues.some(cue => cue.cue === "card-drawn")) this.#draws = [...this.#draws, next];
    if (hold) this.#holds = [...this.#holds, next];
    this.#scheduled.add(next);
    this.#queue.enqueue(sequenced, next, async (items, batch, context) => {
      if (!this.#scheduled.delete(batch)) return;
      this.#running = batch;
      try {
        await this.#perform(items, batch, context, root);
      } catch (error) {
        if (context.alive()) this.restore(this.#last!);
        throw error;
      }
      if (context.alive()) {
        // A cancelled trip never earns its destination, even when Undo starts there in the command history.
        this.#landed = batch.view;
        this.#running = undefined;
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
    soundscape.holdScore(this.busy);
  }

  // Advance on the very frame the target stage lands: 3D transfers ride `table.stage`, while 2D card flights ride `table.overlay` without waking WebGL.
  #play(actor: "beat" | "transfer" | "flight" | "show", name: string, steps: Step[], onframe?: (p: number) => void, reverse = false) {
    const target = actor === "transfer" ? this.table.stage : this.table.overlay;
    if (!reverse) target.poses[actor]!.p = 0;
    target.play({ name, steps }, "passing");
    return this.#landing(actor, onframe, reverse);
  }

  #landing(actor: "beat" | "transfer" | "flight" | "show", onframe?: (p: number) => void, reverse = false) {
    const table = this.table;
    const is3d = actor === "transfer";
    const target = is3d ? table.stage : table.overlay;
    return new Promise<void>((resolve) => {
      const finish = () => {
        if (is3d) table.onframe = undefined;
        else table.onoverlayframe = undefined;
        this.#release = undefined;
        resolve();
      };
      this.#release = finish;
      const tick = () => {
        const p = target.poses[actor]!.p!;
        onframe?.(p);
        if (reverse ? p <= 0 : p >= 1) finish();
      };
      if (is3d) table.onframe = tick;
      else table.onoverlayframe = tick;
    });
  }

  #progress(actor: "transfer" | "beat", name: string, ms: number) {
    return this.#play(actor, name, [{ move: actor, to: { p: 1 }, ms, ease: "linear" }]);
  }

  async #perform(cues: readonly AnimationCue[], batch: Batch, context: CueRunContext, root: HTMLElement) {
    const { view, flights, spectator } = batch;
    const table = this.table;
    const catchingUp = this.#backlog >= 12;
    const reduced = context.reduceMotion() || catchingUp;
    const pending = new Set(cues);
    const deliver = (cue?: AnimationCue) => {
      if (cue && pending.delete(cue)) this.effects.ingest([cue], view, table, spectator, batch.before, cues);
    };
    const board = boardOf(view.game, view.campaign);
    const change = async (target: Board, duration = 480) => {
      const from = this.board.supplies?.incidentOutbreakTokens;
      const left = target.supplies?.incidentOutbreakTokens;
      if (!catchingUp && this.placement && from !== undefined && left !== undefined && left < from) {
        this.impact = { ...this.placement, from, outbreaks: view.campaign.rules.includes("Y") };
      }
      if (!reduced && !samePieces(this.board, target)) {
        table.previousBoard = this.board;
        this.board = target;
        await this.#progress("transfer", "Move the affected pieces", duration);
        if (!context.alive()) return;
        table.previousBoard = undefined;
      }
      this.board = target;
      if (this.impact) {
        if (this.impact.kind === "incident") this.effects.incidentLanded(this.impact.cities, table, spectator, view, batch.line?.reaction === "recall");
        await this.#progress("beat", "Mark the spent tokens", reduced ? 100 : left! <= 2 ? 1650 : 1100);
        if (context.alive()) this.impact = undefined;
      }
    };

    if (this.showing.length) {
      if (!reduced) {
        const p = table.overlay.poses.show!.p!;
        // During descent the original run is already returning to the hand with the right velocity.
        if (p > 0.5 && p < 1) await this.#landing("show");
        else if (p <= 0.5) {
          this.showing = this.showing.map(card => ({ ...card, reverseAt: card.reverseAt ?? p }));
          await this.#play("show", "Return the shown cards", [
            { move: "show", to: { p: 0 }, ms: 185, ease: "glide" },
          ], undefined, true);
        }
        if (!context.alive()) return;
      }
      this.showing = [];
    }
    for (const [cue, cards] of batch.shown) {
      deliver(cue);
      if (catchingUp || !cards.length) continue;
      // A payment ahead of this reveal can move the fan. Keep the accepted origin
      // only when a later command has already removed the slot.
      this.showing = cards.map(card => {
        if (!card.queued && card.source) return card;
        const slot = handSlot(root, card.hand, card.id);
        return slot ? { ...card, source: cardAnchor(slot) } : card;
      });
      if (reduced) {
        table.overlay.poses.show!.p = 0.5;
        await this.#progress("beat", "Read the shown cards", 290);
      } else {
        await this.#play("show", "Show the selected cards together and return them", [
          { move: "show", to: { p: 0.5 }, ms: 215, ease: "glide" },
          { wait: 290, why: "Read the selected faces" },
          { move: "show", to: { p: 1 }, ms: 195, ease: "glide" },
        ]);
      }
      if (!context.alive()) return;
      this.showing = [];
    }
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      if (batch.hold) this.#holds = this.#holds.filter(item => item !== batch);
      // A peer may already be on a later reading. Physical effects still belong to their own batch.
      const overlay = batch.deferred.filter(item => item.cue !== "reading-modal" || view === this.#last);
      if (overlay.length) this.effects.ingest(overlay, view, table, spectator, batch.before);
    };
    if (!batch.hold || batch.hold === "shown") release();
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
    const gather = async () => {
      if (!this.spread.length) return;
      if (!reduced) {
        this.gathering = true;
        await this.#progress("beat", "Gather the Threat discard", 380);
        if (!context.alive()) return;
        this.gathering = false;
      }
      this.spread = [];
      this.row = undefined;
    };
    for (const item of cues) {
      if (item.cue === "event-played" || item.cue === "escalation") deliver(item);
    }
    if (!catchingUp && cues.some(item => item.cue === "escalation" && item.step === "increase")) {
      const from = batch.before.game!.threatLevelIndex;
      const to = view.game!.threatLevelIndex;
      const marker = cues.find(item => item.cue === "threat-level-changed");
      // The full alarm belongs to a higher number. Otherwise the marker slides one space and play goes on.
      const higher = pack.threatTrack[from] !== pack.threatTrack[to];
      if (higher) this.increase = { from, to };
      await this.#play("beat", "Advance the Threat marker", [
        { move: "beat", to: { p: 1 }, ms: reduced ? 100 : higher ? 2700 : 700, ease: "linear" },
      ], p => {
        if (!reduced && (!higher || p >= 0.31) && table.threatSlot !== to) table.animateThreatMove(to);
        if (reduced || p >= 0.52) deliver(marker);
      });
      if (!context.alive()) return;
      this.increase = undefined;
    }
    if (batch.hold === "deal") {
      this.stock = { ...this.stock, player: view.game!.playerDeckCount + flights.filter((f) => f.from === "player").length };
    }
    for (const flight of flights) {
      const { from, to, cue, print } = flight;
      if (this.spread.length && (from === "threatDiscard" || (to === "threatDiscard" && !flight.row))) {
        await gather();
        if (!context.alive()) return;
      }
      if (flight.placements?.length) {
        const cities = flight.placements;
        this.placement = { kind: "incident", cities };
        for (const delta of pending) {
          if (delta.cue !== "agents-changed" || !cities.includes(delta.city) || delta.to <= delta.from) continue;
          deliver(delta);
          const supplies = this.board.supplies!;
          const agents = Math.max(0, supplies.agents - (delta.to - delta.from));
          await change({
            ...this.board,
            supplies: { ...supplies, agents },
            shelf: this.board.shelf.map((group) => group.item.key === "agents"
              ? { ...group, slots: agentSlots(agents), item: { ...group.item, count: agents, warn: agents <= WARN_AGENTS } }
              : group),
            pieces: this.board.pieces.map((p) => p.city === delta.city ? { ...p, agents: delta.to } : p),
          });
          if (!context.alive()) return;
        }
        await change(cities.reduce((current, city) => withToken(current, city, "incidents"), this.board));
        if (!context.alive()) return;
      }
      if (cue?.cue === "incident") deliver(cue);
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
      if (flight.throughHand && typeof from === "object") {
        const slot = handSlot(root, from, flight.id);
        if (slot) flight.source = cardAnchor(slot);
      }
      this.waiting = this.waiting.filter((move) => move !== flight);
      if (flight.row && !this.spread.length) this.row = flight.row;
      this.flight = flight;
      if (from === "reserve" && to === "threatDiscard") this.stock = { ...this.stock, infections: view.campaign.reserve.infections };
      if (from === "reserve" && print.face.kind === "symptom") {
        this.board = {
          ...this.board,
          shelf: this.board.shelf.map((group) => group.item.key === "symptoms"
            ? { ...group, item: { ...group.item, count: Math.max(0, group.item.count - 1) } }
            : group),
        };
      }
      if (from === "player" || from === "threat") this.stock = { ...this.stock, [from]: Math.max(0, this.stock[from] - 1) };
      if (!flight.source && (from === "first" || from === "end" || from === "playerDiscard" || from === "threatDiscard")) {
        const lifted = new Set(flight.packet?.map(card => card.id) ?? [flight.id]);
        this.stock = { ...this.stock, [from]: to === "threat" ? [] : this.stock[from].filter(c => !lifted.has(c.id)) };
      }
      const escalation = print.face.kind === "escalation" && from === "player";
      const direct = from === "player" && typeof to === "object" && !flight.turnDraw;
      const reveal = !flight.deal && !direct && (from === "player" || from === "threat" || from === "reserve" || !!flight.packet);
      let focused = false;
      const focus = () => {
        if (focused) return;
        focused = true;
        if (escalation && !catchingUp) this.effects.escalationRevealed(view, spectator);
        if (batch.hold === "threat" && from === "threat" && view.phase === "setup.threat") release();
        if (cue?.cue === "incident") {
          const effect = print.face.kind === "infection" ? "No Incident effect" : cue.title;
          const detail = print.face.kind === "infection" ? undefined : describe(view, cue.detail);
          const recall = recallRoute(view, cue.bottomCard);
          this.placement = { kind: "incident", cities: cue.cities ?? [cue.city], bottom: { title: print.title, effect, detail, recall } };
        }
        if (cue?.cue === "threat-drawn") deliver(cue);
      };
      const matchesCity = (city: CityId) => !flight.city || city === flight.city;
      const burnRevealed = (from === "threat" || flight.bottom || flight === flights.at(-1)) &&
        batch.deferred.some(item => item.cue === "alias-burned");
      const dramatic = escalation || flight.bottom || batch.hold === "incident" || burnRevealed ||
        (from === "threat" && print.face.kind === "infection" &&
          cues.some(item => item.cue === "cubes-changed" && matchesCity(item.city) && item.to > item.from && item.to >= 3));
      const warning = from === "threat" && cues.some(item =>
        ((item.cue === "agents-changed" || item.cue === "cubes-changed") && matchesCity(item.city) && item.to === 3 && item.to > item.from) ||
        (item.cue === "cubes-changed" && print.face.kind === "infection" && matchesCity(item.city) && item.to > item.from) ||
        (item.cue === "surveillance-changed" && matchesCity(item.city) && item.to > item.from) ||
        (item.cue === "pursuit-changed" && matchesCity(item.city) && item.present) || item.cue === "pursuit-spread");
      const readingTime = dramatic ? 1250 : warning ? 800 : from === "threat" || from === "player" ? 500 : 325;
      if (reduced) {
        table.overlay.poses.flight!.p = 0.5;
        focus();
        table.stage.tick(100_000);
        table.overlay.tick(100_000);
        if ((reveal || flight.placements?.length) && !catchingUp) await this.#progress("beat", "Read " + print.title, 100);
      } else {
        const steps: Step[] = [];
        if (reveal) steps.push(
          { move: "flight", to: { p: 0.5 }, ms: flight.turnDraw || from === "threat" ? 365 : 275, ease: "glide" },
          { wait: readingTime, why: "Read the face" },
        );
        if (to === "threat") steps.push(
          { move: "flight", to: { p: 0.42 }, ms: 395, ease: "glide" },
          { move: "flight", to: { p: 0.72 }, ms: 610, ease: "linear" },
        );
        const landing = flight.deal ? 190 : direct ? 430 : reveal && !dramatic ? 265 : 345;
        steps.push({ move: "flight", to: { p: 1 }, ms: landing, ease: "glide" });
        await this.#play("flight", "Place " + print.title, steps, (p) => { if (p >= 0.5) focus(); });
      }
      if (!context.alive()) return;
      if (from === "end" && to === "reserve") this.stock = { ...this.stock, infections: view.campaign.reserve.infections };
      if (to === "threat") {
        this.stock = { ...this.stock, threat: view.game!.threatDeckCount };
        if (batch.hold === "threat") release();
      } else if (to === "first" || to === "playerDiscard" || to === "threatDiscard" || to === "end") {
        const pile = this.stock[to].slice();
        // A recovered card goes back beneath the payment that is about to lift off.
        const at = to === "playerDiscard" && batch.reversing
          ? view.game!.playerDiscard.findIndex(card => card.id === flight.id)
          : to === "threatDiscard" && batch.reversing
            ? view.game!.threatDiscard.findIndex(card => card.id === flight.id)
            : pile.length;
        if (at < 0) throw new Error("Missing discard position for " + flight.id);
        pile.splice(at, 0, ...(flight.packet ?? [{ id: flight.id, print }]));
        this.stock = { ...this.stock, [to]: pile };
      }
      if (flight.row) {
        this.spread = [...this.spread, flight.id];
      }
      this.flight = undefined;
      this.reserved = this.reserved.filter((move) => move !== flight);
    }
    this.stock = stockOf(view.game, view.campaign.reserve.infections);
    if (this.#draws[0] === batch) this.#draws = this.#draws.slice(1);
    if (batch.hold === "flight" || batch.hold === "deal") release();
    for (const cue of pending) {
      if (cue.cue === "outbreak") {
        this.placement = { kind: "outbreak", cities: [cue.city] };
        deliver(cue);
        await change(withToken(this.board, cue.city, "outbreaks"));
        if (!context.alive()) return;
      }
    }
    // A single gesture can retire multiple restrictions. Keep simultaneous effects together.
    const changes = [...pending].filter(cue => cue.cue !== "turn-changed");
    for (const cue of changes) pending.delete(cue);
    if (changes.length) this.effects.ingest(changes, view, table, spectator, batch.before, cues);
    const travel = this.#sync(view, !reduced, batch.modes);
    // A cover loss or an empty deck can leave a placement with no bottom-card flight.
    const remainingIncidents = batch.hold === "incident" ? board.pieces.flatMap((piece, i) =>
      (piece.incidents ?? 0) > (this.board.pieces[i]?.incidents ?? 0) ? [piece.city] : []) : [];
    if (remainingIncidents.length) this.placement = { kind: "incident", cities: remainingIncidents };
    const start = table.elapsed;
    const recall = cues.some(item => item.cue === "team-move" && item.by === "teams-compromised");
    const launches = changes.flatMap(item => item.cue === "satellite" && item.action === "launched" ? [item.region] : []);
    const announce = () => {
      if (!launches.length || catchingUp) return;
      const caption = this.captions.poses.launch!;
      this.launches = caption.opacity ? [...new Set([...this.launches, ...launches])] : launches;
      caption.opacity = 1;
      this.captions.play({ name: "Read the Satellite launch", steps: [
        { wait: 2200, why: "Read the regional surveillance change" },
        { move: "launch", to: { opacity: 0 }, ms: reduced ? 1 : 160, ease: "linear" },
      ] }, "passing");
    };
    if (!reduced) announce();
    const fleetChanged = board.shelf.some(({ item }) => item.miniature.startsWith("van-") &&
      this.board.shelf.find(group => group.item.key === item.key)?.item.count !== item.count);
    // The card has landed and the ring has found its city. Give the eye time to follow the piece there.
    const deployed = flights.some(flight => flight.from === "threat");
    await change(board, recall ? 900 : fleetChanged ? 820 : deployed ? 760 : 480);
    if (!context.alive()) return;
    this.effects.syncAtmosphere(view, table);
    if (!reduced && travel > 0) {
      const remaining = travel - (table.elapsed - start);
      if (remaining > 0) await this.#progress("beat", "Arrive", remaining);
      if (!context.alive()) return;
    }
    for (const cue of pending) deliver(cue);
    if (batch.line && !catchingUp && !this.#scheduled.size) soundscape.fieldVoice(batch.line);
    if (reduced) {
      table.stage.tick(100_000);
      table.overlay.tick(100_000);
      announce();
    }
    if (this.spread.length && view.phase !== "playing.threat" && view.phase !== "setup.threat") {
      await gather();
      if (!context.alive()) return;
    }
    if (batch.hold === "threat") release();
    if (batch.hold === "turn") {
      if (!catchingUp && !this.#scheduled.size) {
        await new Promise<void>(done => {
          this.#release = done;
          this.introduction = { view, done };
        });
        if (!context.alive()) return;
        this.#release = undefined;
        this.introduction = undefined;
      }
      release();
    }
    if (batch.hold === "incident") {
      this.placement = undefined;
      release();
    }
  }

  dispose() {
    this.#cancel();
    this.table.disposeOverlay();
    this.effects.dispose();
  }
}
