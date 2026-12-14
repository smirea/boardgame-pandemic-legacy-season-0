import type { Camera } from "three";
import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { pack } from "@repo/game";
import type { MiniatureId } from "#lib/pieces/inventory.ts";
import type { CityId, PassportColor, RegionId, TeamId } from "@repo/game";
import { CITY_POS, classifyTravelMode, computeSeaRoute, type SheetPoint, type TravelMode } from "#lib/board/mapData.ts";
import type { Channels, Sequence } from "#lib/motion/sequence.ts";
import { Stage } from "#lib/motion/stage.svelte.ts";
import type { Board } from "./board.ts";
import { CALM_DREAD, dreadChannels, type DreadState } from "./dread.ts";
import type { ProjectedTarget } from "./feedback3d.ts";
import {
  CAMERA,
  CAMPAIGN_MONTHS,
  DECK,
  PILE,
  READING_DISTANCE,
  SEATS,
  sheetToDesk,
  type Spot,
  standingPose,
  THREAT_RATES,
  threatSlotPose,
} from "./layout.ts";
import {
  cardDiscarded,
  cardDrawn,
  cardsRestacked,
  dreadShifted,
  monthToggled,
  pawnHop,
  pawnPicked,
  ringTo,
  threatMoved,
} from "./sequences.ts";
import type { CardMove, Shuffle } from "./sequences.ts";

const cityName = (id: CityId) => pack.cities.find((city) => city.id === id)!.name;
const seatName = (seat: PassportColor) => `${seat[0]!.toUpperCase()}${seat.slice(1)} agent`;

function seaTurns(from: CityId, to: CityId) {
  return computeSeaRoute(from, to, CITY_POS)?.slice(1, -1).map((pt) => sheetToDesk(pt)) ?? [];
}

type Crossing = {
  from: CityId;
  landing: number;
  behind: Spot[];
  ahead: { at: number; spot: Spot }[];
};

export const CITY_DECK = pack.cities.map(({ id }) => id);
export const CARD_THICKNESS = 0.0005;
const TURNS = [3, -4, 2, -2, 5];

/**
 * Where something is held to be read: a fixed distance down the lens of the camera at home and square to it,
 * low and to the right so the middle of the map stays in view behind it.
 */
function readingPose(): Channels {
  const { x, y, z, tx, ty, tz } = CAMERA.home;
  const length = Math.hypot(tx - x, ty - y, tz - z);
  const forward = { x: (tx - x) / length, y: (ty - y) / length, z: (tz - z) / length };
  const pitch = Math.asin(-forward.y);
  const up = { y: Math.cos(pitch), z: -Math.sin(pitch) };
  const aside = 0.092;
  const below = -0.036;
  return {
    x: x + forward.x * READING_DISTANCE + aside,
    y: y + forward.y * READING_DISTANCE + up.y * below,
    z: z + forward.z * READING_DISTANCE + up.z * below,
    rx: 90 - (pitch * 180) / Math.PI,
    ry: 0,
    rz: 0,
  };
}


type Snapshot = {
  at: Record<PassportColor, CityId>;
  inHand: PassportColor;
  deck: number[];
  pile: number[];
  held: number | null;
  crossedMonths: boolean[];
  threatSlot: number;
  dread: DreadState;
};

export class Table {
  stage = new Stage();
  /** Pure 2D DOM overlay animations (card flights, beats, city rings, target cues) that never wake WebGL. */
  overlay = new Stage();
  previousBoard = $state.raw<Board>();
  reduceMotion = $state(false);
  get reduced() { return this.reduceMotion || prefersReducedMotion(); }
  renderedFrames?: () => number;
  onframe?: () => void;
  onoverlayframe?: () => void;
  feedbackCollectors = new Set<(camera: Camera, width: number, height: number, targets: ProjectedTarget[]) => void>();
  catchUp = 1;

  #crossings = new Map<PassportColor, Crossing>();
  #overlayRaf = 0;
  #overlayLast = 0;
  elapsed = 0;
  tick(ms: number): "shadow" | "view" | "none" {
    const step = Math.min(85, ms) * this.catchUp;
    this.elapsed += step * this.stage.speed;
    const shadow = this.stage.hasActiveActorOtherThan("camera");
    const moved = this.stage.tick(step);
    this.onframe?.();
    if (!moved) return "none";
    return shadow ? "shadow" : "view";
  }

  disposeOverlay() {
    if (this.#overlayRaf) {
      cancelAnimationFrame(this.#overlayRaf);
      this.#overlayRaf = 0;
      this.#overlayLast = 0;
    }
  }

  #wakeOverlay = () => {
    if (typeof window === "undefined" || this.#overlayRaf) return;
    this.#overlayLast = performance.now();
    const stepFrame = (now: number) => {
      const dt = this.#overlayLast ? Math.min(85, now - this.#overlayLast) : 16;
      this.#overlayLast = now;
      const moved = this.overlay.tick(dt * this.catchUp * this.stage.speed);
      this.onoverlayframe?.();
      if (moved) {
        this.#overlayRaf = requestAnimationFrame(stepFrame);
      } else {
        this.#overlayRaf = 0;
        this.#overlayLast = 0;
      }
    };
    this.#overlayRaf = requestAnimationFrame(stepFrame);
  };

  resetMotion() {
    this.stage.reset();
    this.overlay.reset();
    this.disposeOverlay();
    this.#crossings.clear();
    this.previousBoard = undefined;
    Object.assign(this.stage.poses.camera!, CAMERA.home);
    Object.assign(this.overlay.poses.ring!, { drawn: 0 });
    this.overlay.add("targets", this.#targetPose());
    Object.assign(this.stage.poses["threat-marker"]!, threatSlotPose(this.threatSlot));
    Object.assign(this.stage.poses.dread!, dreadChannels(this.dread));
    this.crossedMonths.forEach((crossed, i) => this.stage.poses[`month-${i}`]!.crossed = Number(crossed));
    this.hovered = null;
    this.hoveredPiece = null;
    this.activeSeats = [];
  }
  surface = $state.raw<{
    width: number;
    height: number;
    toScreen: (sheet: SheetPoint) => SheetPoint;
    toMap: (screen: SheetPoint) => SheetPoint;
  }>();
  at = $state<Record<PassportColor, CityId>>({ black: "moscow", green: "washington", pink: "paris", white: "cairo" });
  inHand = $state<PassportColor>("green");
  teamAnchor = $state.raw<(team: TeamId) => SheetPoint | undefined>();
  pawnAnchor = $state.raw<(color: PassportColor) => SheetPoint | undefined>();
  standBounds = $state.raw<{ city: CityId; west: number; east: number; north: number; south: number }>();
  puckDrop = $state<Partial<Record<CityId, number>>>({});
  hoveredPiece = $state.raw<{
    key: string;
    id: MiniatureId;
    city?: CityId;
    region?: RegionId;
    position: () => SheetPoint;
  } | null>(null);
  hovered = $state<CityId | null>(null);
  deck = $state<number[]>(CITY_DECK.map((_, index) => index));
  pile = $state<number[]>([]);
  held = $state<number | null>(null);
  crossedMonths = $state<boolean[]>(CAMPAIGN_MONTHS.map(() => false));
  threatSlot = $state<number>(0);
  dread = $state<DreadState>({ ...CALM_DREAD });
  stats = $state({ fps: 0, calls: 0, triangles: 0 });

  #before: Snapshot[] = [];

  constructor() {
    this.stage.add("camera", { ...CAMERA.home });
    this.overlay.add("ring", { index: -1, drawn: 0 });
    this.overlay.add("targets", this.#targetPose());
    this.overlay.onwake = this.#wakeOverlay;
    for (const seat of SEATS) {
      const stand = this.#standing(seat, this.at);
      this.stage.add(`pawn-${seat}`, {
        ...stand,
        rx: 0,
        vehRy: 0,
        vehPitch: 0,
        vehRoll: 0,
        car: 0,
        ferry: 0,
        plane: 0,
      });
    }
    CITY_DECK.forEach((_, index) => this.stage.add(`card-${index}`, this.#onDeck(index)));
    CAMPAIGN_MONTHS.forEach((_, index) => this.stage.add(`month-${index}`, { crossed: 0 }));
    this.stage.add("threat-marker", { ...threatSlotPose(this.threatSlot) });
    this.stage.add("dread", dreadChannels(this.dread));
  }

  activeSeats: PassportColor[] = [...SEATS];

  #standing(seat: PassportColor, at: Record<PassportColor, CityId>) {
    const pool = this.activeSeats.length > 0 ? this.activeSeats : SEATS;
    const sharing = pool.filter((other) => at[other] === at[seat]);
    const idx = sharing.indexOf(seat);
    return standingPose(at[seat], idx >= 0 ? idx : 0, Math.max(1, sharing.length));
  }

  pawnTraveling(seat: PassportColor) {
    const pose = this.stage.poses[`pawn-${seat}`]!;
    // The settling vehicle crosses zero before landing. Check the unfanned position at those crossings.
    if (pose.car || pose.ferry || pose.plane) return true;
    const stand = this.#standing(seat, this.at);
    return Math.hypot(pose.x! - stand.x, pose.z! - stand.z) > Number.EPSILON;
  }

  /** Non-undoable Threat Level sync used when switching scenarios or mounting a bench preset. */
  setThreatSlot(index: number) {
    const rate = THREAT_RATES[index];
    if (rate === undefined || index === this.threatSlot) return;
    this.threatSlot = index;
    const pose = threatSlotPose(index);
    const target = this.stage.poses["threat-marker"];
    if (target) {
      Object.assign(target, { x: pose.x, y: pose.y, z: pose.z, rx: pose.rx, rz: pose.rz });
    }
    this.stage.onwake?.();
  }

  /**
   * Synchronizes pawn cities, crossed campaign months, and Threat Level directly from a live
   * `PlayerView`. When `animate` is true, pawns whose city changed travel along their road/sea/air
   * route; otherwise positions snap immediately (milestone jump, restore, or replay scrub).
   */
  syncFromView(options: {
    at: Partial<Record<PassportColor, CityId>>;
    activeSeats?: readonly PassportColor[];
    inHand?: PassportColor;
    crossedMonths?: readonly boolean[];
    threatSlot?: number;
    animate?: boolean;
    modes?: Partial<Record<PassportColor, TravelMode>>;
  }) {
    let travelMs = 0;
    const prevPool = this.activeSeats;
    if (options.activeSeats && options.activeSeats.length > 0) {
      this.activeSeats = [...options.activeSeats];
    }
    const poolChanged =
      prevPool.length !== this.activeSeats.length ||
      prevPool.some((s, i) => s !== this.activeSeats[i]);
    const nextAt: Record<PassportColor, CityId> = { ...this.at, ...options.at };
    const movedSeats = this.activeSeats.filter((seat) => nextAt[seat] !== this.at[seat]);

    if (!options.animate || poolChanged) this.#crossings.clear();
    if (movedSeats.length > 0 || poolChanged) {
      if (options.animate && movedSeats.length > 0 && !poolChanged) {
        const prevAt = this.at;
        const movingSet = new Set(movedSeats);
        for (const seat of movedSeats) {
          const actor = `pawn-${seat}`;
          const here = this.stage.poses[actor];
          const originCity = prevAt[seat];
          const destCity = nextAt[seat];
          const shuffles: Shuffle[] = [];
          for (const other of this.activeSeats) {
            if (movingSet.has(other) || (prevAt[other] !== originCity && prevAt[other] !== destCity)) continue;
            this.#crossings.delete(other);
            shuffles.push({
              actor: `pawn-${other}`,
              to: this.#standing(other, nextAt),
              why:
                prevAt[other] === destCity
                  ? `slides over to make room in ${cityName(destCity)}`
                  : `takes the space left in ${cityName(prevAt[other])}`,
            });
          }
          const mode = options.modes?.[seat] ?? classifyTravelMode(originCity, destCity);
          const crossing = this.#crossings.get(seat);
          this.#crossings.delete(seat);
          if (here) {
            // A retry can itself interrupt Undo. Keep the untraveled remainder behind the returning launch.
            const returning = mode === "sea" && crossing?.from === destCity && this.elapsed < crossing.landing && this.pawnTraveling(seat);
            let turns: Spot[] = [];
            let behind: Spot[] = [];
            if (returning) {
              const passed = crossing.ahead.filter(turn => turn.at < this.elapsed).length;
              turns = [...crossing.behind, ...crossing.ahead.slice(0, passed).map(turn => turn.spot)].reverse();
              behind = crossing.ahead.slice(passed).map(turn => turn.spot).reverse();
            } else if (mode === "sea") {
              turns = seaTurns(originCity, destCity);
            }
            const trip = this.stage.play(
              pawnHop(
                actor,
                seatName(seat),
                { x: here.x!, y: here.y!, z: here.z! },
                this.#standing(seat, nextAt),
                cityName(destCity),
                shuffles,
                mode,
                turns,
                returning ? here.vehRy : undefined,
              ),
              "passing",
            );
            if (mode === "sea") {
              const legs = trip.segments.filter(segment => segment.actor === actor && "x" in segment.to);
              this.#crossings.set(seat, {
                from: originCity,
                landing: this.elapsed + legs.at(-1)!.end,
                behind,
                ahead: turns.map((spot, i) => ({ spot, at: this.elapsed + legs[i]!.end })),
              });
            }
            travelMs = Math.max(travelMs, trip.duration);
          }
        }
        this.at = nextAt;
      } else {
        this.at = nextAt;
        for (const seat of SEATS) {
          const stand = this.#standing(seat, nextAt);
          const pose = this.stage.poses[`pawn-${seat}`];
          if (pose) {
            Object.assign(pose, {
              ...stand,
              rx: 0,
              vehRy: 0,
              vehPitch: 0,
              vehRoll: 0,
              car: 0,
              ferry: 0,
              plane: 0,
            });
          }
        }
        this.stage.onwake?.();
      }
    }

    if (options.inHand && options.inHand !== this.inHand) {
      this.inHand = options.inHand;
    }

    if (options.crossedMonths) {
      const nextMonths = CAMPAIGN_MONTHS.map((_, idx) => Boolean(options.crossedMonths?.[idx]));
      let snapped = false;
      for (let i = 0; i < nextMonths.length; i++) {
        if (this.crossedMonths[i] !== nextMonths[i]) {
          if (options.animate) {
            this.animateMonthCross(i, nextMonths[i]!);
          } else {
            snapped = true;
            const mPose = this.stage.poses[`month-${i}`];
            if (mPose) mPose.crossed = nextMonths[i] ? 1 : 0;
          }
        }
      }
      if (snapped) {
        this.crossedMonths = nextMonths;
        this.stage.onwake?.();
      }
    }

    if (options.threatSlot !== undefined) {
      const clamped = Math.max(0, Math.min(THREAT_RATES.length - 1, options.threatSlot));
      if (clamped !== this.threatSlot) {
        if (options.animate) {
          this.animateThreatMove(clamped);
        } else {
          this.setThreatSlot(clamped);
        }
      }
    }
    return travelMs;
  }

  /** Live-play cue choreography: glides the 3D Threat Level marker along the track. */
  animateThreatMove(index: number) {
    const rate = THREAT_RATES[index];
    if (rate === undefined || index === this.threatSlot) return;
    this.threatSlot = index;
    this.stage.play(threatMoved(threatSlotPose(index), index, rate), "passing");
  }

  /** Live-play cue choreography: strokes a grease-pencil cross-off onto a campaign month chit. */
  animateMonthCross(index: number, crossed: boolean) {
    const month = CAMPAIGN_MONTHS[index];
    if (!month || this.crossedMonths[index] === crossed) return;
    this.crossedMonths[index] = crossed;
    this.stage.play(monthToggled(index, month.name, crossed), "passing");
  }

  frameCity(city: CityId, strength = 0.1) {
    const spot = sheetToDesk(CITY_POS[city]);
    const home = CAMERA.home;
    // Keep the pitch steady and the opposite coast reachable even on a trans-Pacific flight.
    const lean = strength / 3;
    const dx = (spot.x - home.tx) * lean / 3;
    const dz = (spot.z - home.tz) * lean / 3;
    const to = {
      x: home.x + dx,
      y: home.y - (home.y - home.ty) * lean,
      z: home.z - (home.z - home.tz) * lean + dz,
      tx: home.tx + dx, ty: home.ty, tz: home.tz + dz,
    };
    this.stage.play({
      name: `Follow ${cityName(city)}`,
      steps: [
        { move: "camera", to, ms: 340, ease: "glide", place: cityName(city) },
        { wait: 180, why: "Read the pieces at the destination" },
        { move: "camera", to: { ...home }, ms: 440, ease: "glide", place: "the full table" },
      ],
    }, "passing");
  }

  /** Live-play cue choreography: draws the attention ring around a city where board pieces changed. */
  pulseCity(city: CityId, label?: string) {
    const pulse = ringTo(CITY_DECK.indexOf(city), label ?? cityName(city));
    pulse.steps.push({ wait: 360 }, { move: "ring", to: { drawn: 0 }, ms: 210 });
    this.overlay.play(pulse, "passing");
  }

  /** Live-play cue choreography: lifts and settles a pawn when its turn starts or its alias shifts. */
  nudgePawn(seat: PassportColor) {
    this.stage.play(pawnPicked(`pawn-${seat}`, seatName(seat), this.#standing(seat, this.at)), "passing");
  }

  #card(index: number): CardMove {
    return { actor: `card-${index}`, name: `the ${cityName(CITY_DECK[index]!)} card` };
  }

  #onDeck(position: number): Channels {
    return { x: DECK.x, y: DECK.y + (position + 0.5) * CARD_THICKNESS, z: DECK.z, rx: 0, ry: DECK.ry + TURNS[position % TURNS.length]!, rz: 180 };
  }

  #onPile(position: number): Channels {
    return { x: PILE.x, y: PILE.y + (position + 0.5) * CARD_THICKNESS, z: PILE.z, rx: 0, ry: PILE.ry - TURNS[position % TURNS.length]! * 2.5, rz: 0 };
  }

  #act(sequence: Sequence, change: () => void) {
    this.#before.push(
      $state.snapshot({
        at: this.at,
        inHand: this.inHand,
        deck: this.deck,
        pile: this.pile,
        held: this.held,
        crossedMonths: this.crossedMonths,
        threatSlot: this.threatSlot,
        dread: this.dread,
      }),
    );
    this.stage.play(sequence);
    change();
  }

  undo() {
    const before = this.#before.pop();
    if (!before || !this.stage.undo()) return;
    this.at = before.at;
    this.inHand = before.inHand;
    this.deck = before.deck;
    this.pile = before.pile;
    this.held = before.held;
    this.crossedMonths = before.crossedMonths;
    this.threatSlot = before.threatSlot;
    this.dread = before.dread;
  }

  #targets = new Set<CityId>();

  #targetPose() {
    return Object.fromEntries(CITY_DECK.map(city => [city, Number(this.#targets.has(city))]));
  }

  markTargets(cities: readonly CityId[]) {
    if (cities.length === this.#targets.size && cities.every(city => this.#targets.has(city))) return;
    this.#targets = new Set(cities);
    this.overlay.play({
      name: cities.length ? "Mark objective cities" : "Lift objective marks",
      steps: [{ move: "targets", to: this.#targetPose(), ms: this.reduced ? 0 : 185, ease: "glide" }],
    }, "passing");
  }

  hover(city: CityId | null) {
    this.hoveredPiece = null;
    this.hovered = city;
  }

  clickCity(city: CityId) {
    const seat = this.inHand;
    const actor = `pawn-${seat}`;
    if (this.at[seat] === city) {
      this.stage.play(pawnPicked(actor, seatName(seat), this.#standing(seat, this.at)), "passing");
      return;
    }
    const here = this.stage.poses[actor]!;
    const after = { ...this.at, [seat]: city };
    // Whoever shared the city it left closes up, and whoever is already in the city it enters makes room.
    const shuffles: Shuffle[] = SEATS.filter((other) => other !== seat && (this.at[other] === this.at[seat] || this.at[other] === city)).map(
      (other) => ({
        actor: `pawn-${other}`,
        to: this.#standing(other, after),
        why: this.at[other] === city ? `slides over to make room in ${cityName(city)}` : `takes the space left in ${cityName(this.at[other])}`,
      }),
    );
    const originCity = this.at[seat];
    const mode = classifyTravelMode(originCity, city);
    this.#act(
      pawnHop(
        actor,
        seatName(seat),
        { x: here.x!, y: here.y!, z: here.z! },
        this.#standing(seat, after),
        cityName(city),
        shuffles,
        mode,
        mode === "sea" ? seaTurns(originCity, city) : [],
      ),
      () => {
        this.at[seat] = city;
      },
    );
  }

  pickPawn(seat: PassportColor) {
    this.inHand = seat;
    this.stage.play(pawnPicked(`pawn-${seat}`, seatName(seat), this.#standing(seat, this.at)), "passing");
  }

  toggleMonth(index: number) {
    const month = CAMPAIGN_MONTHS[index];
    if (!month) return;
    const next = !this.crossedMonths[index];
    this.#act(monthToggled(index, month.name, next), () => {
      this.crossedMonths[index] = next;
    });
  }

  selectThreat(index: number) {
    const rate = THREAT_RATES[index];
    if (rate === undefined || index === this.threatSlot) return;
    this.#act(threatMoved(threatSlotPose(index), index, rate), () => {
      this.threatSlot = index;
    });
  }

  /** Smoothly shifts desk lighting, tension rings, and optionally the Threat marker in one atomic undoable sequence. */
  setDread(
    next: DreadState,
    label = "Atmosphere shifts",
    options: { kind?: "action" | "passing"; threatSlot?: number } = {},
  ) {
    const kind = options.kind ?? "action";
    const slot = options.threatSlot;
    const rate = slot !== undefined ? THREAT_RATES[slot] : undefined;
    const threat =
      slot !== undefined && rate !== undefined && slot !== this.threatSlot
        ? { to: threatSlotPose(slot), slot, rate }
        : undefined;
    const targetChannels = dreadChannels(next);
    const prevChannels = dreadChannels(this.dread);
    const dreadChanged = Object.entries(targetChannels).some(([k, v]) => Math.abs((prevChannels[k] ?? 0) - v) > 1e-6);
    if (!threat && !dreadChanged) {
      this.dread = next;
      return;
    }
    const seq = dreadShifted(targetChannels, label, threat);
    const apply = () => {
      this.dread = next;
      if (threat) this.threatSlot = threat.slot;
    };
    if (kind === "passing") {
      apply();
      this.stage.play(seq, "passing");
    } else {
      this.#act(seq, apply);
    }
  }

  clickDeck() {
    const top = this.deck.at(-1);
    if (top === undefined) return this.#restack();
    const held = this.held === null ? null : { card: this.#card(this.held), pile: this.#onPile(this.pile.length) };
    this.#act(cardDrawn(this.#card(top), this.#onDeck(this.deck.length - 1).y!, readingPose(), held), () => {
      if (this.held !== null) this.pile.push(this.held);
      this.deck.pop();
      this.held = top;
    });
  }

  clickCard(index: number) {
    if (index === this.held) {
      this.#act(cardDiscarded(this.#card(index), this.#onPile(this.pile.length)), () => {
        this.pile.push(index);
        this.held = null;
      });
    } else if (this.deck.includes(index) || this.deck.length === 0) {
      this.clickDeck();
    }
  }

  #restack() {
    const returning = [...(this.held === null ? [] : [this.held]), ...this.pile.toReversed()];
    if (returning.length === 0) return;
    this.#act(cardsRestacked(returning.map((index, position) => ({ card: this.#card(index), deck: this.#onDeck(position) }))), () => {
      this.deck = returning;
      this.pile = [];
      this.held = null;
    });
  }
}
