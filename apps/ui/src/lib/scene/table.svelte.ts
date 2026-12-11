import { pack } from "@repo/game";
import type { Affiliation, CityId, PassportColor } from "@repo/game";
import type { SeatCorner } from "@stefan.inc/boardgame-engine";
import { CITY_POS, classifyTravelMode, computeSeaRoute } from "#lib/board/mapData.ts";
import type { Channels, Sequence, Step } from "#lib/motion/sequence.ts";
import { Stage } from "#lib/motion/stage.svelte.ts";
import { CALM_DREAD, dreadChannels, type DreadState } from "./dread.ts";
import {
  CAMERA,
  CAMPAIGN_MONTHS,
  DECK,
  MAP_D,
  passportRestForCorner,
  PILE,
  READING_DISTANCE,
  SEAT_DEFAULT_CORNER,
  SEATS,
  sheetToDesk,
  standingPose,
  THREAT_RATES,
  threatSlotPose,
} from "./layout.ts";
import {
  cardDiscarded,
  cardDrawn,
  cardsDealtToHand,
  cardsRestacked,
  cardTossedToDiscard,
  dreadShifted,
  monthToggled,
  passportClose,
  passportOpen,
  pawnHop,
  pawnPicked,
  ringTo,
  threatMoved,
} from "./sequences.ts";
import type { CardMove, PassportMove, Shuffle } from "./sequences.ts";

const cityName = (id: CityId) => pack.cities.find((city) => city.id === id)!.name;
const seatName = (seat: PassportColor) => `${seat[0]!.toUpperCase()}${seat.slice(1)} agent`;

export const TRIAL_CARDS: readonly CityId[] = ["london", "havana", "moscow", "cairo", "tokyo"];

/** Thicker than card stock, so a five-card deck still reads as a stack from the seat. */
export const CARD_THICKNESS = 0.0016;
const TURNS = [3, -4, 2, -2, 5];

/** Canonical bottom-to-top affiliation list for a seat's physical passport stack (active affiliation always on top). */
export function seatPassportAffiliations(active: Affiliation, count: 1 | 2 | 3): readonly Affiliation[] {
  const all: readonly Affiliation[] = ["allied", "neutral", "soviet"];
  const others = all.filter((aff) => aff !== active);
  if (count === 1) return [active];
  if (count === 2) return [others[0]!, active];
  return [others[1]!, others[0]!, active];
}

/** Actor name in `Stage` for a booklet in a seat's stack (`passport-${seat}` is always the top active booklet). */
export function passportActorName(seat: PassportColor, stackIndex: number, stackTotal: number): string {
  return stackIndex >= stackTotal - 1 ? `passport-${seat}` : `passport-${seat}-stack-${stackIndex}`;
}

// Clear of all four corner passport stacks and the player deck on the right.
const PASSPORT_OPEN: Channels = { x: 0.042, y: 0.02, z: MAP_D / 2 - 0.125, ry: -1.5 };
const CAMERA_LEAN: Channels = {
  x: PASSPORT_OPEN.x!,
  y: 0.52,
  z: PASSPORT_OPEN.z! + 0.28,
  tx: PASSPORT_OPEN.x!,
  ty: 0.02,
  tz: PASSPORT_OPEN.z! - 0.006,
};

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

type OpenPassportSlot = { seat: PassportColor; stackIndex: number };

type Snapshot = {
  at: Record<PassportColor, CityId>;
  inHand: PassportColor;
  open: PassportColor | null;
  openSlot: OpenPassportSlot | null;
  deck: number[];
  pile: number[];
  held: number | null;
  crossedMonths: boolean[];
  threatSlot: number;
  dread: DreadState;
};

/**
 * The trial's stand-in for a game: who is where, which passport is open, where each card is, and the live
 * Month and Threat track state. Every change goes out as a sequence, and each one remembers the state before
 * it so undo can put both the pieces and the facts back.
 */
export class Table {
  stage = new Stage();
  project?: (point: {x:number;y:number;z:number}) => {x:number;y:number};
  at = $state<Record<PassportColor, CityId>>({ black: "moscow", green: "washington", pink: "paris", white: "cairo" });
  inHand = $state<PassportColor>("green");
  open = $state<PassportColor | null>(null);
  openSlot = $state<OpenPassportSlot | null>(null);
  passportStackCount = $state<1 | 2 | 3>(2);
  seatCorners = $state<Record<PassportColor, SeatCorner>>({ ...SEAT_DEFAULT_CORNER });
  hovered = $state<CityId | null>(null);
  deck = $state<number[]>(TRIAL_CARDS.map((_, index) => index));
  pile = $state<number[]>([]);
  held = $state<number | null>(null);
  crossedMonths = $state<boolean[]>(CAMPAIGN_MONTHS.map(() => false));
  threatSlot = $state<number>(0);
  dread = $state<DreadState>({ ...CALM_DREAD });
  stats = $state({ fps: 0, calls: 0, triangles: 0 });

  #before: Snapshot[] = [];

  constructor() {
    this.stage.add("camera", { ...CAMERA.home });
    this.stage.add("ring", { x: 0, y: 0, z: 0, drawn: 0 });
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
      this.stage.add(`passport-${seat}`, this.#passport(seat, this.passportStackCount - 1).rest);
      for (let stackIndex = 0; stackIndex < 2; stackIndex++) {
        this.stage.add(
          `passport-${seat}-stack-${stackIndex}`,
          this.#passportRestPose(seat, Math.min(stackIndex, this.passportStackCount - 1), this.passportStackCount),
        );
      }
    }
    TRIAL_CARDS.forEach((_, index) => this.stage.add(`card-${index}`, this.#onDeck(index)));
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

  #passportRestPose(seat: PassportColor, stackIndex: number, stackTotal: number): Channels {
    const corner = this.seatCorners[seat] ?? SEAT_DEFAULT_CORNER[seat];
    const { ry, ...spot } = passportRestForCorner(corner, stackIndex, stackTotal);
    return { ...spot, ry, open: 0 };
  }

  #passport(seat: PassportColor, stackIndex = this.passportStackCount - 1): PassportMove {
    const clampedIndex = Math.max(0, Math.min(this.passportStackCount - 1, stackIndex));
    const actor = passportActorName(seat, clampedIndex, this.passportStackCount);
    const rest = this.#passportRestPose(seat, clampedIndex, this.passportStackCount);
    return { actor, who: seatName(seat), rest, open: PASSPORT_OPEN };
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
  }) {
    const prevPool = this.activeSeats;
    if (options.activeSeats && options.activeSeats.length > 0) {
      this.activeSeats = [...options.activeSeats];
    }
    const poolChanged =
      prevPool.length !== this.activeSeats.length ||
      prevPool.some((s, i) => s !== this.activeSeats[i]);
    const nextAt: Record<PassportColor, CityId> = { ...this.at, ...options.at };
    const movedSeats = this.activeSeats.filter((seat) => nextAt[seat] !== this.at[seat]);

    if (movedSeats.length > 0 || poolChanged) {
      if (options.animate && movedSeats.length > 0 && !poolChanged && !this.open) {
        const prevAt = { ...this.at };
        this.at = nextAt;
        const movingSet = new Set(movedSeats);
        for (const seat of movedSeats) {
          const actor = `pawn-${seat}`;
          const here = this.stage.poses[actor];
          const originCity = prevAt[seat];
          const destCity = nextAt[seat];
          const shuffles: Shuffle[] = this.activeSeats
            .filter(
              (other) =>
                !movingSet.has(other) && (prevAt[other] === originCity || prevAt[other] === destCity),
            )
            .map((other) => ({
              actor: `pawn-${other}`,
              to: this.#standing(other, nextAt),
              why:
                prevAt[other] === destCity
                  ? `slides over to make room in ${cityName(destCity)}`
                  : `takes the space left in ${cityName(prevAt[other])}`,
            }));
          const mode = classifyTravelMode(originCity, destCity);
          const seaSheetPath = mode === "sea" ? computeSeaRoute(originCity, destCity, CITY_POS) : null;
          const waypoints = seaSheetPath?.map((pt) => sheetToDesk(pt));
          if (here) {
            this.stage.play(
              pawnHop(
                actor,
                seatName(seat),
                { x: here.x!, y: here.y!, z: here.z! },
                this.#standing(seat, nextAt),
                cityName(destCity),
                shuffles,
                mode,
                waypoints,
              ),
              "passing",
            );
          }
        }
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
  }

  /** Updates how many unlocked passports sit in each seat's stack and which desk corner each seat owns. */
  configurePassports(
    stackCount: 1 | 2 | 3,
    corners?: Partial<Record<PassportColor, SeatCorner>>,
    options?: { glide?: boolean },
  ) {
    const nextCorners: Record<PassportColor, SeatCorner> = { ...SEAT_DEFAULT_CORNER, ...corners };
    const stackChanged = this.passportStackCount !== stackCount;
    const movedSeats = SEATS.filter((seat) => this.seatCorners[seat] !== nextCorners[seat]);
    const changed = stackChanged || movedSeats.length > 0;

    if (changed) {
      if (options?.glide && !stackChanged && !this.open) {
        this.seatCorners = nextCorners;
        const steps: Step[] = [];
        for (const seat of movedSeats) {
          steps.push({
            move: `passport-${seat}`,
            ms: 340,
            to: this.#passportRestPose(seat, stackCount - 1, stackCount),
            ease: "glide",
            as: `${seatName(seat)} passport glides to its desk corner`,
          });
          for (let slot = 0; slot < 2; slot++) {
            steps.push({
              move: `passport-${seat}-stack-${slot}`,
              ms: 340,
              to: this.#passportRestPose(seat, Math.min(slot, stackCount - 1), stackCount),
              ease: "glide",
              as: `${seatName(seat)} reserve passport glides to its desk corner`,
            });
          }
        }
        if (steps.length > 0) {
          this.stage.play({ name: "Passports glide to seats", steps: [{ together: steps }] }, "passing");
        }
      } else {
        // Settle any in-flight non-passport motion (pawns, cards, months) to its final pose before clearing history.
        this.stage.tick(100_000);
        this.#before = [];
        this.stage.reset();
        if (this.open) {
          this.open = null;
          this.openSlot = null;
        }
        const cam = this.stage.poses.camera;
        if (cam) Object.assign(cam, CAMERA.home);

        this.passportStackCount = stackCount;
        this.seatCorners = nextCorners;
        for (const seat of SEATS) {
          const topPose = this.#passportRestPose(seat, stackCount - 1, stackCount);
          const topTarget = this.stage.poses[`passport-${seat}`];
          if (topTarget) Object.assign(topTarget, topPose);
          for (let slot = 0; slot < 2; slot++) {
            const subPose = this.#passportRestPose(seat, Math.min(slot, stackCount - 1), stackCount);
            const subTarget = this.stage.poses[`passport-${seat}-stack-${slot}`];
            if (subTarget) Object.assign(subTarget, subPose);
          }
        }
        this.stage.onwake?.();
      }
    }
  }

  /** Live-play cue choreography: deals `count` face-down cards off the 3D Player Deck toward the hand dock. */
  animateCardDraw(count = 1) {
    // Keep bottom card (`deck[0]`) reserved for discard-pile staging so dealt cards never collide with it.
    const maxDeal = Math.max(1, this.deck.length - 1);
    const dealCount = Math.min(Math.max(1, count), maxDeal);
    if (this.deck.length === 0) return;
    const cards: { actor: string; deckRest: Channels }[] = [];
    for (let i = 0; i < dealCount; i++) {
      const pos = this.deck.length - 1 - i;
      const cardIdx = this.deck[pos]!;
      cards.push({ actor: `card-${cardIdx}`, deckRest: this.#onDeck(pos) });
    }
    const handTarget: Channels = { x: 0.02, y: 0.04, z: MAP_D / 2 + 0.16, rx: 12, ry: 0, rz: 180 };
    this.stage.play(cardsDealtToHand(cards, handTarget), "passing");
  }

  /** Live-play cue choreography: tosses a face-down card from the hand dock onto the 3D discard pile. */
  animateCardDiscard() {
    const cardIdx = this.deck[0];
    if (cardIdx === undefined) return;
    const fromHand: Channels = { x: 0.02, y: 0.04, z: MAP_D / 2 + 0.14, rx: 10, ry: 0, rz: 180 };
    this.stage.play(cardTossedToDiscard(`card-${cardIdx}`, fromHand, this.#onPile(0)), "passing");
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

  frameCity(city: CityId, strength=0.26) {
    if(this.open) return;
    const spot=sheetToDesk(CITY_POS[city]);
    const home=CAMERA.home;
    const x=spot.x*strength;
    const z=spot.z*strength;
    this.stage.play({name:`Follow ${cityName(city)}`,steps:[
      {move:"camera",to:{x,y:home.y*(1-strength),z:z+home.z*(1-strength),tx:x,ty:0,tz:z},ms:450,ease:"glide",place:cityName(city)},
      {wait:380,why:"Read the pieces at the destination"},
      {move:"camera",to:{...home},ms:650,ease:"glide",place:"the full table"}
    ]},"passing");
  }

  /** Live-play cue choreography: draws the attention ring around a city where board pieces changed. */
  pulseCity(city: CityId, label?: string) {
    const at = CITY_POS[city];
    if (!at) return;
    this.stage.play(ringTo(sheetToDesk({ x: at.x, y: at.y + 3 }), label ?? cityName(city)), "passing");
  }

  /** Live-play cue choreography: lifts and settles a pawn when its turn starts or its alias shifts. */
  nudgePawn(seat: PassportColor) {
    if (this.open) return;
    this.stage.play(pawnPicked(`pawn-${seat}`, seatName(seat), this.#standing(seat, this.at)), "passing");
  }

  #card(index: number): CardMove {
    return { actor: `card-${index}`, name: `the ${cityName(TRIAL_CARDS[index]!)} card` };
  }

  #onDeck(position: number): Channels {
    return { x: DECK.x, y: DECK.y + 0.0008 + position * CARD_THICKNESS, z: DECK.z, rx: 0, ry: DECK.ry + TURNS[position % TURNS.length]!, rz: 180 };
  }

  #onPile(position: number): Channels {
    return { x: PILE.x, y: PILE.y + 0.0008 + position * CARD_THICKNESS, z: PILE.z, rx: 0, ry: PILE.ry - TURNS[position % TURNS.length]! * 2.5, rz: 0 };
  }

  #act(sequence: Sequence, change: () => void) {
    this.#before.push(
      $state.snapshot({
        at: this.at,
        inHand: this.inHand,
        open: this.open,
        openSlot: this.openSlot,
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
    this.open = before.open;
    this.openSlot = before.openSlot;
    this.deck = before.deck;
    this.pile = before.pile;
    this.held = before.held;
    this.crossedMonths = before.crossedMonths;
    this.threatSlot = before.threatSlot;
    this.dread = before.dread;
  }

  hover(city: CityId | null) {
    if (city === this.hovered) return;
    this.hovered = city;
    const at = city && CITY_POS[city];
    this.stage.play(ringTo(at ? sheetToDesk({ x: at.x, y: at.y + 3 }) : null, city && cityName(city)), "passing");
  }

  clickCity(city: CityId) {
    if (this.open) return this.closePassport();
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
    const seaSheetPath = mode === "sea" ? computeSeaRoute(originCity, city, CITY_POS) : null;
    const waypoints = seaSheetPath?.map((pt) => sheetToDesk(pt));
    this.#act(
      pawnHop(
        actor,
        seatName(seat),
        { x: here.x!, y: here.y!, z: here.z! },
        this.#standing(seat, after),
        cityName(city),
        shuffles,
        mode,
        waypoints,
      ),
      () => {
        this.at[seat] = city;
      },
    );
  }

  pickPawn(seat: PassportColor) {
    if (this.open) return this.closePassport();
    this.inHand = seat;
    this.stage.play(pawnPicked(`pawn-${seat}`, seatName(seat), this.#standing(seat, this.at)), "passing");
  }

  toggleMonth(index: number) {
    if (this.open) return this.closePassport();
    const month = CAMPAIGN_MONTHS[index];
    if (!month) return;
    const next = !this.crossedMonths[index];
    this.#act(monthToggled(index, month.name, next), () => {
      this.crossedMonths[index] = next;
    });
  }

  selectThreat(index: number) {
    if (this.open) return this.closePassport();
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

  togglePassport(seat: PassportColor, stackIndex = this.passportStackCount - 1) {
    const targetSlot = Math.max(0, Math.min(this.passportStackCount - 1, stackIndex));
    if (this.openSlot && this.openSlot.seat === seat && this.openSlot.stackIndex === targetSlot) {
      return this.closePassport();
    }
    const closing = this.openSlot ? this.#passport(this.openSlot.seat, this.openSlot.stackIndex) : null;
    this.#act(passportOpen(this.#passport(seat, targetSlot), CAMERA_LEAN, closing), () => {
      this.open = seat;
      this.openSlot = { seat, stackIndex: targetSlot };
    });
  }

  closePassport() {
    if (!this.openSlot) return;
    const active = this.openSlot;
    this.#act(passportClose(this.#passport(active.seat, active.stackIndex), { ...CAMERA.home }), () => {
      this.open = null;
      this.openSlot = null;
    });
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
