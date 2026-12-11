import type { TravelMode } from "#lib/board/mapData.ts";
import type { Channels, Sequence, Step } from "#lib/motion/sequence.ts";
import type { SheetPose, Spot, StandingPose } from "./layout.ts";

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Every motion on the desk is one of these: plain data built from where things are and where they are going.
 * Common input stays under about half a second; only the camera and anything thrown takes longer.
 */

export type Shuffle = { actor: string; to: StandingPose; why: string };

const VEHICLE_CHANNEL: Record<TravelMode, "car" | "ferry" | "plane"> = {
  land: "car",
  sea: "ferry",
  air: "plane",
};

const VEHICLE_LABEL: Record<TravelMode, string> = {
  land: "1962 spy roadster",
  sea: "coastal spy launch",
  air: "twin-prop covert airliner",
};

function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
}

export function pawnHop(
  actor: string,
  who: string,
  from: Spot,
  to: StandingPose,
  city: string,
  shuffles: Shuffle[],
  mode: TravelMode = "air",
  waypoints?: readonly Spot[],
): Sequence {
  // Multi-waypoint open-water ocean voyage avoiding all land masses
  const pathSpots: Spot[] =
    mode === "sea" && waypoints && waypoints.length >= 2
      ? [from, ...waypoints.slice(1, -1), { x: to.x, y: to.y, z: to.z }]
      : [from, { x: to.x, y: to.y, z: to.z }];

  const segLengths: number[] = [];
  let distance = 0;
  for (let i = 0; i < pathSpots.length - 1; i++) {
    const a = pathSpots[i]!;
    const b = pathSpots[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    segLengths.push(len);
    distance += len;
  }

  const baseMs = mode === "air" ? 560 : mode === "sea" ? 520 : 440;
  const maxMs = mode === "sea" && pathSpots.length > 2 ? 1750 : 940;
  const ms = Math.round(clamp(baseMs + distance * (mode === "sea" ? 960 : 740), 460, maxMs));
  const initialDx = pathSpots[1]!.x - pathSpots[0]!.x;
  const initialDz = pathSpots[1]!.z - pathSpots[0]!.z;
  const initialHeading = Math.round((Math.atan2(-initialDz, initialDx) * 180) / Math.PI);
  const channel = VEHICLE_CHANNEL[mode];
  const arc =
    mode === "air"
      ? clamp(0.055 + distance * 0.16, 0.055, 0.125)
      : mode === "sea"
        ? 0.005
        : clamp(0.014 + distance * 0.03, 0.014, 0.024);

  // Build continuous movement track (single segment for land/air; multi-waypoint land-avoiding track for sea voyages)
  const moveSteps: Step[] = [];
  let totalMoveMs = ms;
  if (pathSpots.length > 2 && distance > 1e-5) {
    let runningHeading = initialHeading;
    totalMoveMs = 0;
    for (let i = 0; i < pathSpots.length - 1; i++) {
      const a = pathSpots[i]!;
      const b = pathSpots[i + 1]!;
      const segLen = segLengths[i]!;
      const segMs = Math.max(45, Math.round((segLen / distance) * ms));
      totalMoveMs += segMs;
      const rawHeading = (Math.atan2(-(b.z - a.z), b.x - a.x) * 180) / Math.PI;
      const turnDelta = shortestAngleDelta(runningHeading, rawHeading);
      runningHeading = Math.round((runningHeading + turnDelta) * 10) / 10;
      const isLast = i === pathSpots.length - 2;
      const bankRoll = isLast ? 0 : Math.round(clamp(turnDelta * 0.24, -11, 11) * 10) / 10;
      moveSteps.push({
        move: actor,
        to: isLast
          ? { x: to.x, y: to.y, z: to.z, ry: to.ry, rz: to.rz, scale: to.scale, vehRy: runningHeading, vehRoll: 0, vehPitch: 0 }
          : { x: b.x, y: b.y + 0.003, z: b.z, vehRy: runningHeading, vehRoll: bankRoll, vehPitch: 1.5 },
        ms: segMs,
        ease: i === 0 ? "snap" : isLast ? "settle" : "linear",
        arc: isLast ? 0.003 : 0,
        ...(isLast ? { place: city } : { as: `steers open water past waypoint ${i + 1}` }),
      });
    }
    moveSteps.push({ mark: "pawn lands" });
  } else {
    moveSteps.push(
      {
        move: actor,
        to: { x: to.x, y: to.y, z: to.z, ry: to.ry, rz: to.rz, scale: to.scale },
        ms,
        ease: "glide",
        arc,
        place: city,
      },
      { mark: "pawn lands" },
    );
  }

  const morphMs = Math.min(140, Math.round(totalMoveMs * 0.2));
  const cruiseMs = Math.max(80, totalMoveMs - morphMs * 2);

  const pitchSteps: Step[] =
    mode === "air"
      ? [
          { move: actor, to: { vehPitch: 17, vehRoll: 0 }, ms: Math.round(ms * 0.34), ease: "glide", as: "noses up into climb" },
          { move: actor, to: { vehPitch: -15, vehRoll: 0 }, ms: Math.round(ms * 0.48), ease: "glide", as: "dips nose onto approach" },
          { move: actor, to: { vehPitch: 0, vehRoll: 0 }, ms: Math.round(ms * 0.18) + 80, ease: "settle", as: "levels on touchdown" },
        ]
      : mode === "sea"
        ? pathSpots.length > 2
          ? []
          : [
              { move: actor, to: { vehRoll: 8, vehPitch: 2 }, ms: Math.round(ms * 0.28), ease: "glide", as: "heels into the swell" },
              { move: actor, to: { vehRoll: -8, vehPitch: -1 }, ms: Math.round(ms * 0.36), ease: "glide", as: "rolls across the wake" },
              { move: actor, to: { vehRoll: 0, vehPitch: 0 }, ms: Math.round(ms * 0.36), ease: "settle", as: "settles into harbor" },
            ]
        : [
            { move: actor, to: { vehPitch: 4, vehRoll: 0 }, ms: Math.round(ms * 0.28), ease: "snap", as: "accelerates down the highway" },
            { move: actor, to: { vehPitch: -3, vehRoll: 0 }, ms: Math.round(ms * 0.44), ease: "glide", as: "brakes into town" },
            { move: actor, to: { vehPitch: 0, vehRoll: 0 }, ms: Math.round(ms * 0.28), ease: "settle", as: "suspends level" },
          ];

  const parallelTracks: Step[] = [
    { inOrder: moveSteps },
    {
      inOrder: [
        { move: actor, to: { [channel]: 1 }, ms: morphMs, ease: "snap", as: `morphs into ${VEHICLE_LABEL[mode]}` },
        { wait: cruiseMs, why: `cruises to ${city}` },
        { move: actor, to: { [channel]: 0 }, ms: morphMs, ease: "settle", as: "morphs back into passport standee" },
      ],
    },
    ...(pitchSteps.length > 0 ? [{ inOrder: pitchSteps } satisfies Step] : []),
    ...shuffles.map(
      (other): Step => ({
        move: other.actor,
        to: { x: other.to.x, y: other.to.y, z: other.to.z, ry: other.to.ry, rz: other.to.rz, scale: other.to.scale },
        ms: 260,
        ease: "glide",
        as: other.why,
      }),
    ),
  ];

  return {
    name: `${who} travels to ${city} by ${VEHICLE_LABEL[mode]}`,
    steps: [
      {
        move: actor,
        to: { vehRy: initialHeading, car: 0, ferry: 0, plane: 0 },
        ms: 0,
        as: `aligns ${VEHICLE_LABEL[mode]} toward ${city}`,
      },
      { together: parallelTracks },
    ],
  };
}

export function pawnPicked(actor: string, who: string, at: StandingPose): Sequence {
  return {
    name: `${who} is taken in hand`,
    steps: [
      {
        together: [
          { move: actor, to: { y: at.y }, ms: 300, ease: "glide", arc: 0.022, as: "bobs 2 cm off the map and back" },
          {
            inOrder: [
              { move: actor, to: { rz: at.rz + 8 }, ms: 110, ease: "snap", as: "tips 8°" },
              { move: actor, to: { rz: at.rz }, ms: 380, ease: "settle", as: "rocks back into its fan slot" },
            ],
          },
        ],
      },
    ],
  };
}

export function ringTo(spot: Spot | null, city: string | null): Sequence {
  const steps: Step[] = [{ move: "ring", to: { drawn: 0 }, ms: 90, ease: "linear", as: "is rubbed out" }];
  if (spot && city) {
    steps.push(
      { move: "ring", to: { x: spot.x, y: spot.y, z: spot.z }, ms: 0, as: `is put down, undrawn, at ${city}` },
      { move: "ring", to: { drawn: 1 }, ms: 210, ease: "glide", as: `draws itself once round ${city}` },
    );
  }
  return { name: city ? `Highlight ${city}` : "Highlight cleared", steps };
}

export type PassportMove = { actor: string; who: string; rest: Channels; open: Channels };

/** Thrown from the edge of the desk, opening in the air, while the camera leans in to read it. */
export function passportOpen(passport: PassportMove, lean: Channels, closing: PassportMove | null): Sequence {
  const steps: Step[] = [
    { move: passport.actor, to: { x: passport.open.x!, y: passport.open.y!, z: passport.open.z!, ry: passport.open.ry! }, ms: 460, ease: "toss", arc: 0.07, place: "the open desk in front of the seat" },
    {
      inOrder: [
        { wait: 150, why: "the passport is in the air before its cover moves" },
        { move: passport.actor, to: { open: 1 }, ms: 520, ease: "settle", as: "cover swings open and slaps flat" },
        { mark: "passport lands open" },
      ],
    },
    { move: "camera", to: lean, ms: 640, ease: "glide", as: "leans in over the open passport" },
  ];
  if (closing) steps.push(...putAway(closing));
  return { name: `${passport.who} throws their passport open`, steps: [{ together: steps }] };
}

function putAway(passport: PassportMove): Step[] {
  return [
    { move: passport.actor, to: { open: 0 }, ms: 260, ease: "snap", as: "cover snaps shut" },
    {
      inOrder: [
        { wait: 120, why: "it closes before it is slid away" },
        { move: passport.actor, to: { x: passport.rest.x!, y: passport.rest.y!, z: passport.rest.z!, ry: passport.rest.ry! }, ms: 380, ease: "glide", place: "its place on the edge of the desk" },
      ],
    },
  ];
}

export function passportClose(passport: PassportMove, home: Channels): Sequence {
  return {
    name: `${passport.who} puts their passport away`,
    steps: [{ together: [...putAway(passport), { move: "camera", to: home, ms: 520, ease: "glide", as: "sits back to see the whole map" }] }],
  };
}

export type CardMove = { actor: string; name: string };

export function cardDrawn(card: CardMove, deckTop: number, reading: Channels, held: { card: CardMove; pile: Channels } | null): Sequence {
  const steps: Step[] = [
    {
      inOrder: [
        { move: card.actor, to: { y: deckTop + 0.03 }, ms: 110, ease: "snap", as: "peels 3 cm off the deck" },
        { move: card.actor, to: reading, ms: 430, ease: "glide", arc: 0.025, place: "reading distance, square to the lens" },
        { mark: "card readable" },
      ],
    },
  ];
  if (held) steps.push(...discard(held.card, held.pile));
  return { name: `Draw ${card.name}`, steps: [{ together: steps }] };
}

function discard(card: CardMove, pile: Channels): Step[] {
  return [
    {
      inOrder: [
        { move: card.actor, to: pile, ms: 420, ease: "toss", arc: 0.04, place: "the discard pile" },
        { mark: "card lands" },
      ],
    },
  ];
}

export function cardDiscarded(card: CardMove, pile: Channels): Sequence {
  return { name: `Discard ${card.name}`, steps: discard(card, pile) };
}

/**
 * Live-play deal choreography: peels `cards.length` face-down cards off the 3D Player Deck and
 * glides them toward the bottom hand dock before resetting them face-down onto the deck stack
 * so live play never displays placeholder demo faces or leaves a card hovering in front of the lens.
 */
export function cardsDealtToHand(
  cards: readonly { actor: string; deckRest: Channels }[],
  handTarget: Channels,
): Sequence {
  return {
    name: cards.length === 1 ? "Deal 1 card to hand" : `Deal ${cards.length} cards to hand`,
    steps: [
      {
        together: cards.map(({ actor, deckRest }, index) => ({
          inOrder: [
            ...(index === 0 ? [] : [{ wait: index * 90, why: "second card follows behind the first" }]),
            { move: actor, to: deckRest, ms: 0, as: "starts at the top of the deck" },
            { move: actor, to: { y: (deckRest.y ?? 0.01) + 0.032 }, ms: 100, ease: "snap", as: "peels face-down off the deck" },
            { move: actor, to: handTarget, ms: 340, ease: "glide", arc: 0.035, place: "the active hand dock" },
            { move: actor, to: deckRest, ms: 0, as: "returns to the deck stack off-edge" },
          ] satisfies Step[],
        })),
      },
    ],
  };
}

/** Live-play discard choreography: tosses a face-down card from the hand edge onto the 3D discard pile. */
export function cardTossedToDiscard(actor: string, fromHand: Channels, pileRest: Channels): Sequence {
  return {
    name: "Discard card to pile",
    steps: [
      { move: actor, to: fromHand, ms: 0, as: "leaves the hand dock" },
      { move: actor, to: { ...pileRest, rz: 180 }, ms: 340, ease: "toss", arc: 0.04, place: "the discard pile" },
    ],
  };
}

/** The discard pile goes back on the deck one card at a time, each a beat behind the last. */
export function cardsRestacked(cards: { card: CardMove; deck: Channels }[]): Sequence {
  return {
    name: "Discards go back on the deck",
    steps: [
      {
        together: cards.map(({ card, deck }, index) => ({
          inOrder: [
            ...(index === 0 ? [] : [{ wait: index * 90, why: "one card behind the last" }]),
            { move: card.actor, to: deck, ms: 380, ease: "glide", arc: 0.05, place: "the deck, face down" },
          ] satisfies Step[],
        })),
      },
    ],
  };
}

export function monthToggled(index: number, name: string, crossed: boolean): Sequence {
  return {
    name: crossed ? `${name} is crossed off` : `${name} is unmarked`,
    steps: [
      {
        move: `month-${index}`,
        to: { crossed: crossed ? 1 : 0 },
        ms: 180,
        ease: "snap",
        as: crossed ? "is crossed off in grease pencil" : "cross-off is rubbed out",
      },
    ],
  };
}

export function threatMoved(to: SheetPose, slot: number, rate: number): Sequence {
  return {
    name: `Threat level moves to slot ${slot + 1} (rate ${rate})`,
    steps: [
      {
        move: "threat-marker",
        to: { x: to.x, y: to.y, z: to.z, rx: to.rx, rz: to.rz },
        ms: 260,
        ease: "glide",
        arc: 0.018,
        place: `slot ${slot + 1} (rate ${rate})`,
      },
    ],
  };
}

export function dreadShifted(
  to: Channels,
  label: string,
  threat?: { to: SheetPose; slot: number; rate: number },
): Sequence {
  const steps: Step[] = [
    {
      move: "dread",
      to,
      ms: 460,
      ease: "glide",
      as: `tightens desk lighting and tension markings (${label.toLowerCase()})`,
    },
  ];
  if (threat) {
    steps.push({
      move: "threat-marker",
      to: { x: threat.to.x, y: threat.to.y, z: threat.to.z, rx: threat.to.rx, rz: threat.to.rz },
      ms: 280,
      ease: "glide",
      arc: 0.018,
      place: `slot ${threat.slot + 1} (rate ${threat.rate})`,
    });
  }
  return {
    name: label,
    steps: steps.length > 1 ? [{ together: steps }] : steps,
  };
}
