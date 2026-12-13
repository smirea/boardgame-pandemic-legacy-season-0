import { formatSecuritySymbol, pack, type AnimationCue, type PlayerView, type PublicTokenView } from "@repo/game";
import type { Step } from "#lib/motion/sequence.ts";
import { Stage } from "#lib/motion/stage.svelte.ts";
import type { planFor } from "./plan.ts";

type Plan = NonNullable<ReturnType<typeof planFor>>;
type Area = Plan["areas"][number];
type Point = { x: number; y: number };
type Snapshot = { view: PlayerView; plan: Plan; anchors: Map<string, Point> };

// Use the untransformed slots and the drawing's coordinate system, even during a sheet fly or resize.
function positions(sheet: HTMLElement, { viewW, viewH }: Plan["layout"]) {
  const frame = sheet.getBoundingClientRect();
  const anchors = new Map<string, Point>();
  if (!frame.width || !frame.height) return anchors;
  for (const slot of sheet.querySelectorAll<HTMLElement>("[data-slot]")) {
    const box = slot.getBoundingClientRect();
    anchors.set(slot.dataset.slot!, {
      x: (box.left + box.width / 2 - frame.left) / frame.width * viewW,
      y: (box.top + box.height / 2 - frame.top) / frame.height * viewH,
    });
  }
  return anchors;
}

function offset(p: Point, end: Point, { viewW, viewH }: Plan["layout"]) {
  return { x: (p.x - end.x) * 100 / viewW, y: (p.y - end.y) * 100 / viewH };
}

function crossing(path: Plan["paths"][number], destination: Area) {
  const points = path.points.split(" ").map(pair => {
    const [x, y] = pair.split(",").map(Number);
    return { x: x!, y: y! };
  });
  return path.edge.b === destination.id ? points : points.reverse();
}

// The engine exchanges symbols in fixed slots. Only the accepted step distinguishes two identical faces.
function swapped(before: Plan, after: Plan, details: string[]) {
  const faces = after.paths.flatMap(p => p.tokens).filter(t => t.revealed);
  const prefix = "Swapped Security tokens ";
  const swap = details.find(detail => detail.startsWith(prefix));
  if (swap) {
    const ids = swap.slice(prefix.length).split(" and ");
    return faces.filter(t => ids.includes(t.id));
  }
  const old = new Map(before.paths.flatMap(p => p.tokens).filter(t => t.revealed).map(t => [t.id, formatSecuritySymbol(t.symbol!)]));
  return faces.filter(t => old.has(t.id) && old.get(t.id) !== formatSecuritySymbol(t.symbol!));
}

function samePieces(a: Plan, b: Plan) {
  return a.areas.length === b.areas.length && a.areas.every((area, i) => {
    const next = b.areas[i]!;
    return area.id === next.id && area.open === next.open && area.replaced === next.replaced &&
      area.seats.join() === next.seats.join();
  }) && a.paths.every((path, i) => path.marking === b.paths[i]!.marking);
}

export class Discovery {
  readonly stage = new Stage();
  flaps = $state.raw<Area[]>([]);
  #last?: Snapshot;
  #previous = $state.raw<Snapshot>();
  #pending = $state(false);
  #discAt = $state<Record<string, string>>({});
  #batches = new WeakMap<PlayerView, readonly AnimationCue[]>();

  // Keep the sealed button as the entered room so existing trigger returns follow either half.
  #doorOwners = new Map<number, Area["id"]>();

  areaKey(area: Area) {
    const door = pack.roomById[area.id].pearlDoor;
    return door && (area.ids.length > 1 || (area.open && this.#doorOwners.get(door) === area.id)) ? door : area.id;
  }

  accept = (cues: readonly AnimationCue[], view: PlayerView) => {
    this.#batches.set(view, cues);
    const site = this.#last?.plan.def.id;
    if (site === "pearl") {
      for (const cue of cues) {
        if (cue.cue !== "infiltration-step" || cue.site !== site) continue;
        const flap = this.#last?.plan.areas.find(a => a.ids.length > 1 && a.ids.includes(cue.room));
        if (flap) this.#doorOwners.set(pack.roomById[cue.room].pearlDoor!, cue.room);
      }
    }
    if (site && this.#last?.view !== view && cues.some(c => ((c.cue === "infiltration-step" || c.cue === "security-token-revealed") && c.site === site) ||
      (site === "pearl" && (c.cue === "pearl-door-opened" || c.cue === "pearl-tunnel-unlocked" || c.cue === "pearl-door41-placed")))) {
      if (!this.presenting) this.#previous = this.#last;
      this.#pending = true;
    }
  };

  reset() {
    this.stage.reset();
    for (const id of Object.keys(this.stage.poses)) delete this.stage.poses[id];
    this.flaps = [];
    this.#discAt = {};
    this.#last = undefined;
    this.#previous = undefined;
    this.#pending = false;
  }

  get previous() {
    return this.presenting ? this.#previous : undefined;
  }

  get presenting() {
    return this.#pending || Object.values(this.stage.poses).some(pose =>
      (pose.progress ?? 1) < 1 || !!(pose.x || pose.y || pose.lift || pose.dx || pose.dy));
  }

  progress(id: string) {
    return this.stage.poses[id]?.progress ?? 1;
  }

  face(token: PublicTokenView) {
    return token.revealed && this.progress(this.#discAt[token.id] ?? token.id) >= 0.5;
  }

  transform(id: string) {
    const pose = this.stage.poses[this.#discAt[id] ?? id];
    if (!pose) return;
    const { x = 0, y = 0, lift = 0, progress = 1, dx = 0, dy = 0 } = pose;
    if (!x && !y && !lift && progress === 1 && !dx && !dy) return;
    const turn = (progress < 0.5 ? progress : progress - 1) * 180;
    const scale = 1 + lift + 0.18 * Math.sin(Math.PI * progress);
    return `translate(${x}cqw, ${y}cqh) translate(${dx}%, ${dy}%) scale(${scale}) perspective(12rem) rotateY(${turn}deg)`;
  }

  update(sheet: HTMLElement, plan: Plan, view: PlayerView, subscribed: boolean) {
    const last = this.#last;
    if (!this.presenting) this.#previous = last;
    this.#pending = false;
    if (last?.view === view && last.plan.def.id === plan.def.id) return;
    const cues = this.#batches.get(view);
    this.#batches.delete(view);
    const anchors = positions(sheet, plan.layout);
    const prev = last?.view;
    const game = view.game!;
    const count = game.totalLogCount - (prev?.game?.totalLogCount ?? 0);
    const changedContext = !last || !prev || document.hidden || !anchors.size ||
      prev.viewer !== view.viewer || prev.viewerSeat !== view.viewerSeat || plan.def.id !== last.plan.def.id ||
      prev.campaign.month !== view.campaign.month || prev.campaign.attempt !== view.campaign.attempt ||
      count < 0 || count > game.recentLog.length || game.turn !== prev.game?.turn;
    if (!changedContext && !cues && count === 0 && samePieces(last.plan, plan)) {
      this.#last = { view, plan, anchors };
      return;
    }
    const restore = changedContext || (!cues && (subscribed || count === 0));
    if (restore) this.reset();
    this.#last = { view, plan, anchors };
    if (restore || !last || !prev) return;

    const site = plan.def.id;
    const together: Step[] = [];
    const reveal = (move: string, wait: number, ms: number) => {
      this.stage.add(move, { progress: 0 });
      together.push({ inOrder: [{ wait }, { move, ms, to: { progress: 1 }, ease: "linear" }] });
    };

    const opening = last.plan.areas.filter(a => !a.open && plan.areas.some(b => b.open && b.id === a.id) &&
      (!cues || cues.some(c => c.cue === "pearl-door-opened" && c.door === pack.roomById[a.id].pearlDoor)));
    if (opening.length) {
      this.flaps = [...this.flaps.filter(a => this.progress(a.id) < 1), ...opening];
      for (const flap of opening) reveal(flap.id, 70, 370);
    }
    const records = plan.areas.find(a => a.replaced);
    if (records && !last.plan.areas.some(a => a.replaced) &&
        (opening.length || !cues || cues.some(c => c.cue === "pearl-door41-placed"))) {
      reveal("overlay", opening.length ? 370 : 0, 350);
    }

    const steps = cues?.filter(c => c.cue === "infiltration-step").filter(c => c.site === site);
    let landing = 0;
    for (const area of plan.areas) {
      for (const seat of area.seats) {
        const from = last.plan.areas.find(a => a.seats.includes(seat));
        const end = anchors.get(seat);
        if (!end || from?.id === area.id || (steps && !steps.some(s => s.seat === seat && s.room === area.id))) continue;
        const path = plan.paths.find(p => (p.edge.a === from?.id && p.edge.b === area.id) ||
          (p.edge.b === from?.id && p.edge.a === area.id));
        if (from && !path) continue;
        const start = last.anchors.get(seat) ?? { x: area.x, y: area.y + area.h / 2 };
        const pos = offset(start, end, plan.layout);
        const current = this.stage.poses[seat];
        const route = path ? crossing(path, area) : [];
        const duration = opening.length ? 540 : 320 + route.length * 28;
        landing = Math.max(landing, duration);
        this.stage.add(seat, {
          x: pos.x + (current?.x ?? 0), y: pos.y + (current?.y ?? 0), lift: current?.lift ?? 0,
        });
        const points = [...route, end];
        const lengths = points.map((p, i) => {
          const prior = points[i - 1] ?? start;
          return Math.hypot(p.x - prior.x, p.y - prior.y);
        });
        const total = lengths.reduce((a, b) => a + b, 0);
        together.push({ inOrder: points.map((p, i) => ({
          move: seat, to: offset(p, end, plan.layout), ms: duration * lengths[i]! / total, ease: "linear",
        })) }, { inOrder: [
          { move: seat, to: { lift: 0.24 }, ms: 110, ease: "toss" },
          { wait: duration - 230 },
          { move: seat, to: { lift: 0 }, ms: 120, ease: "drop" },
        ] });
      }
    }

    const backs = new Set(last.plan.paths.flatMap(p => p.tokens).filter(t => !t.revealed).map(t => t.id));
    let index = 0;
    for (const path of plan.paths) {
      if (path.tunnel && !prev.campaign.pearlTunnels.includes(path.edge.id) &&
          (!cues || cues.some(c => c.cue === "pearl-tunnel-unlocked" && c.edgeId === path.edge.id))) {
        reveal(path.edge.id, 0, 390);
      }
      for (const token of path.tokens) {
        if (!token.revealed || !backs.has(token.id)) continue;
        if (cues && !cues.some(c => c.cue === "security-token-revealed" && c.site === site && c.tokenId === token.id)) continue;
        reveal(this.#discAt[token.id] ?? token.id, Math.max(0, landing - 90) + index++ * 65, 300);
      }
    }

    const details = steps?.map(c => c.detail) ?? game.recentLog.slice(game.recentLog.length - count)
      .flatMap(e => e.t === "infiltration" && e.site === site ? [e.detail] : []);
    const pair = swapped(last.plan, plan, details);
    if (pair.length === 2) {
      // The flip and the speed belong to the physical disc, even while its destination changes.
      const actors = pair.map(t => this.#discAt[t.id] ?? t.id);
      pair.forEach(({ id: slot }, i) => {
        const id = actors[1 - i]!;
        this.#discAt[slot] = id;
        const source = last.anchors.get(pair[1 - i]!.id);
        const end = anchors.get(slot);
        if (!source || !end) return;
        const angle = Math.atan2(end.y - source.y, end.x - source.x);
        const dx = -75 * Math.sin(angle);
        const dy = 75 * Math.cos(angle);
        const pos = offset(source, end, plan.layout);
        const current = this.stage.poses[id];
        this.stage.add(id, {
          dx: 0, dy: 0, lift: 0, ...current,
          x: pos.x + (current?.x ?? 0), y: pos.y + (current?.y ?? 0),
        });
        together.push({ move: id, to: { x: 0, y: 0 }, ms: 540 }, { inOrder: [
          { move: id, to: { dx, dy, lift: 0.28 }, ms: 270, ease: "toss" },
          { move: id, to: { dx: 0, dy: 0, lift: 0 }, ms: 270, ease: "drop" },
        ] });
      });
    }
    if (together.length) this.stage.play({ name: plan.def.name, steps: [{ together }] }, "passing");
  }
}
