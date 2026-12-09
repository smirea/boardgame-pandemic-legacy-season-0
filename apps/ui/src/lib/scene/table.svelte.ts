import { pack } from "@repo/game";
import type { CityId, PassportColor } from "@repo/game";
import { CITY_POS, classifyTravelMode, computeSeaRoute } from "#lib/board/mapData.ts";
import type { Channels, Sequence } from "#lib/motion/sequence.ts";
import { Stage } from "#lib/motion/stage.svelte.ts";
import { CALM_DREAD, dreadChannels, type DreadState } from "./dread.ts";
import {
  CAMERA,
  CAMPAIGN_MONTHS,
  DECK,
  MAP_D,
  passportRest,
  PILE,
  READING_DISTANCE,
  SEATS,
  sheetToDesk,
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

// Clear of the peeking passports beneath and the player deck on the right.
const PASSPORT_OPEN: Channels = { x: 0.055, y: 0.02, z: MAP_D / 2 - 0.088, ry: -1.5 };
const CAMERA_LEAN: Channels = {
  x: PASSPORT_OPEN.x!,
  y: 0.62,
  z: PASSPORT_OPEN.z! + 0.34,
  tx: PASSPORT_OPEN.x!,
  ty: 0.02,
  tz: PASSPORT_OPEN.z! - 0.008,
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

type Snapshot = {
  at: Record<PassportColor, CityId>;
  inHand: PassportColor;
  open: PassportColor | null;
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
  at = $state<Record<PassportColor, CityId>>({ black: "moscow", green: "washington", pink: "paris", white: "cairo" });
  inHand = $state<PassportColor>("green");
  open = $state<PassportColor | null>(null);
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
      this.stage.add(`passport-${seat}`, this.#passport(seat).rest);
    }
    TRIAL_CARDS.forEach((_, index) => this.stage.add(`card-${index}`, this.#onDeck(index)));
    CAMPAIGN_MONTHS.forEach((_, index) => this.stage.add(`month-${index}`, { crossed: 0 }));
    this.stage.add("threat-marker", { ...threatSlotPose(this.threatSlot) });
    this.stage.add("dread", dreadChannels(this.dread));
  }

  #standing(seat: PassportColor, at: Record<PassportColor, CityId>) {
    const sharing = SEATS.filter((other) => at[other] === at[seat]);
    return standingPose(at[seat], sharing.indexOf(seat), sharing.length);
  }

  #passport(seat: PassportColor): PassportMove {
    const { ry, ...spot } = passportRest(SEATS.indexOf(seat));
    return { actor: `passport-${seat}`, who: seatName(seat), rest: { ...spot, ry, open: 0 }, open: PASSPORT_OPEN };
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
    const seq = dreadShifted(dreadChannels(next), label, threat);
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

  togglePassport(seat: PassportColor) {
    if (this.open === seat) return this.closePassport();
    const closing = this.open ? this.#passport(this.open) : null;
    this.#act(passportOpen(this.#passport(seat), CAMERA_LEAN, closing), () => {
      this.open = seat;
    });
  }

  closePassport() {
    if (!this.open) return;
    this.#act(passportClose(this.#passport(this.open), { ...CAMERA.home }), () => {
      this.open = null;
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
